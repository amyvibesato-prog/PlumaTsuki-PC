import type { ThemeMode } from '../storage/StorageAdapter';
import {
  DEFAULT_ACCENT_HEX,
  DEFAULT_DESIGN_STYLE_ID,
  DEFAULT_MOTION_MODE_ID,
  findAccentPreset,
  findBackgroundPreset,
  isValidDesignStyleId,
  isValidMotionModeId,
  type AppDesignStyleId,
  type MotionModeId,
} from '../types/theme';
import { resolveSafeCoverUrl } from './mediaHelpers';

export type EffectiveThemeMode = 'dark' | 'light';

export interface ResolvedAccentTokens {
  accent: string;
  accentHover: string;
  accentText: string;
  accentSoft: string;
  accentBorder: string;
  accentInk: string;
}

export function getSystemPrefersDark(): boolean {
  if (
    typeof window === 'undefined' ||
    typeof window.matchMedia !== 'function'
  ) {
    return true;
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

export function resolveEffectiveThemeMode(
  mode: ThemeMode,
  systemPrefersDark = getSystemPrefersDark(),
  allowSystem = true,
): EffectiveThemeMode {
  if (mode === 'light') return 'light';
  if (mode === 'dark') return 'dark';
  if (!allowSystem) return 'dark';
  return systemPrefersDark ? 'dark' : 'light';
}

export function applyThemeModeToDocument(
  mode: ThemeMode,
  style: AppDesignStyleId = DEFAULT_DESIGN_STYLE_ID,
): EffectiveThemeMode {
  const allowSystem = style !== 'monovoice';
  const effective = resolveEffectiveThemeMode(
    mode,
    getSystemPrefersDark(),
    allowSystem,
  );
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.theme = effective;
    document.documentElement.style.colorScheme = effective;
  }
  return effective;
}

export function applyDesignStyleToDocument(
  style: AppDesignStyleId,
): AppDesignStyleId {
  const resolved = isValidDesignStyleId(style) ? style : DEFAULT_DESIGN_STYLE_ID;
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.style = resolved;
  }
  return resolved;
}

export function applyMotionModeToDocument(
  motion: MotionModeId,
): MotionModeId {
  const resolved = isValidMotionModeId(motion) ? motion : DEFAULT_MOTION_MODE_ID;
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.motion = resolved;
  }
  return resolved;
}

export function subscribeToSystemThemeChange(
  callback: (prefersDark: boolean) => void,
): () => void {
  if (
    typeof window === 'undefined' ||
    typeof window.matchMedia !== 'function'
  ) {
    return () => {};
  }

  const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
  const listener = (event: MediaQueryListEvent) => {
    callback(event.matches);
  };

  if (typeof mediaQuery.addEventListener === 'function') {
    mediaQuery.addEventListener('change', listener);
    return () => mediaQuery.removeEventListener('change', listener);
  }

  mediaQuery.addListener(listener);
  return () => mediaQuery.removeListener(listener);
}

export function normalizeHexColor(input: string): string | null {
  if (typeof input !== 'string') return null;
  let cleaned = input.trim();
  if (cleaned.startsWith('#')) {
    cleaned = cleaned.slice(1);
  }
  if (/^[0-9A-Fa-f]{3}$/.test(cleaned)) {
    cleaned = cleaned
      .split('')
      .map((ch) => `${ch}${ch}`)
      .join('');
  }
  if (!/^[0-9A-Fa-f]{6}$/.test(cleaned)) {
    return null;
  }
  return `#${cleaned.toUpperCase()}`;
}

export function hexToRgb(
  hex: string,
): { r: number; g: number; b: number } | null {
  const normalized = normalizeHexColor(hex);
  if (!normalized) return null;
  const raw = normalized.slice(1);
  return {
    r: Number.parseInt(raw.slice(0, 2), 16),
    g: Number.parseInt(raw.slice(2, 4), 16),
    b: Number.parseInt(raw.slice(4, 6), 16),
  };
}

function toLinearChannel(channel255: number): number {
  const srgb = channel255 / 255;
  return srgb <= 0.03928
    ? srgb / 12.92
    : Math.pow((srgb + 0.055) / 1.055, 2.4);
}

export function computeRelativeLuminance(hex: string): number {
  const rgb = hexToRgb(hex);
  if (!rgb) return 0;
  const r = toLinearChannel(rgb.r);
  const g = toLinearChannel(rgb.g);
  const b = toLinearChannel(rgb.b);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function channelToHex(value: number): string {
  const clamped = Math.max(0, Math.min(255, Math.round(value)));
  return clamped.toString(16).padStart(2, '0').toUpperCase();
}

/**
 * Positive factor brightens toward white (+0.12 = +12%);
 * negative factor darkens toward black (-0.12 = -12%).
 */
export function adjustHexBrightness(hex: string, factor: number): string {
  const rgb = hexToRgb(hex) ?? hexToRgb(DEFAULT_ACCENT_HEX)!;
  const bounded = Math.max(-1, Math.min(1, factor));
  const r =
    bounded >= 0
      ? rgb.r + (255 - rgb.r) * bounded
      : rgb.r * (1 + bounded);
  const g =
    bounded >= 0
      ? rgb.g + (255 - rgb.g) * bounded
      : rgb.g * (1 + bounded);
  const b =
    bounded >= 0
      ? rgb.b + (255 - rgb.b) * bounded
      : rgb.b * (1 + bounded);
  return `#${channelToHex(r)}${channelToHex(g)}${channelToHex(b)}`;
}

export function computeAccentTokens(
  hex: string,
  effectiveMode: EffectiveThemeMode,
): ResolvedAccentTokens {
  const resolved = normalizeHexColor(hex) ?? DEFAULT_ACCENT_HEX;
  const rgb = hexToRgb(resolved) ?? hexToRgb(DEFAULT_ACCENT_HEX)!;
  const luminance = computeRelativeLuminance(resolved);

  const accentHover =
    effectiveMode === 'dark'
      ? adjustHexBrightness(resolved, 0.12)
      : adjustHexBrightness(resolved, -0.12);

  const accentText = luminance > 0.42 ? '#09090B' : '#FFFFFF';

  const softAlpha = effectiveMode === 'dark' ? 0.14 : 0.16;
  const borderAlpha = effectiveMode === 'dark' ? 0.42 : 0.48;
  const accentSoft = `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${softAlpha})`;
  const accentBorder = `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${borderAlpha})`;

  let accentInk = resolved;
  if (effectiveMode === 'light' && luminance > 0.32) {
    let darken = -0.2;
    let candidate = adjustHexBrightness(resolved, darken);
    while (computeRelativeLuminance(candidate) > 0.22 && darken > -0.76) {
      darken -= 0.08;
      candidate = adjustHexBrightness(resolved, darken);
    }
    accentInk = candidate;
  }

  return {
    accent: resolved,
    accentHover,
    accentText,
    accentSoft,
    accentBorder,
    accentInk,
  };
}

const ACCENT_CSS_VARS = [
  '--pt-accent',
  '--pt-accent-hover',
  '--pt-accent-text',
  '--pt-accent-soft',
  '--pt-accent-border',
  '--pt-accent-ink',
] as const;

export function clearAccentColorOverridesOnDocument(): void {
  if (typeof document !== 'undefined') {
    const rootStyle = document.documentElement.style;
    for (const cssVar of ACCENT_CSS_VARS) {
      rootStyle.removeProperty(cssVar);
    }
  }
}

export function applyAccentColorToDocument(
  hex: string,
  effectiveMode: EffectiveThemeMode,
): ResolvedAccentTokens {
  const tokens = computeAccentTokens(hex, effectiveMode);
  if (typeof document !== 'undefined') {
    const rootStyle = document.documentElement.style;
    rootStyle.setProperty('--pt-accent', tokens.accent);
    rootStyle.setProperty('--pt-accent-hover', tokens.accentHover);
    rootStyle.setProperty('--pt-accent-text', tokens.accentText);
    rootStyle.setProperty('--pt-accent-soft', tokens.accentSoft);
    rootStyle.setProperty('--pt-accent-border', tokens.accentBorder);
    rootStyle.setProperty('--pt-accent-ink', tokens.accentInk);
  }
  return tokens;
}

export function resolveActiveAccentHex(
  accentPresetId: string,
  customAccentHex: string | null,
): string {
  const normalizedCustom = customAccentHex
    ? normalizeHexColor(customAccentHex)
    : null;
  if (normalizedCustom) {
    return normalizedCustom;
  }
  return findAccentPreset(accentPresetId)?.hex ?? DEFAULT_ACCENT_HEX;
}

export interface ResolvedBaseTokens {
  surfaceMode: EffectiveThemeMode;
  bg: string;
  bgChrome: string;
  sidebar: string;
  topbar: string;
  surface: string;
  surface2: string;
  surface3: string;
  border: string;
  borderStrong: string;
  text: string;
  muted: string;
}

const BASE_CSS_VARS = [
  '--pt-bg',
  '--pt-bg-chrome',
  '--pt-sidebar',
  '--pt-topbar',
  '--pt-surface',
  '--pt-surface-2',
  '--pt-surface-3',
  '--pt-border',
  '--pt-border-strong',
  '--pt-text',
  '--pt-muted',
  '--pt-bg-text',
  '--pt-bg-muted',
] as const;

export function computeCustomBaseTokens(
  baseHex: string,
): ResolvedBaseTokens | null {
  const normalized = normalizeHexColor(baseHex);
  if (!normalized) return null;

  const luminance = computeRelativeLuminance(normalized);
  const isDarkBase = luminance <= 0.42;

  if (isDarkBase) {
    const chrome = adjustHexBrightness(normalized, 0.03);
    return {
      surfaceMode: 'dark',
      bg: normalized,
      bgChrome: chrome,
      sidebar: chrome,
      topbar: chrome,
      surface: adjustHexBrightness(normalized, 0.07),
      surface2: adjustHexBrightness(normalized, 0.11),
      surface3: adjustHexBrightness(normalized, 0.16),
      border: adjustHexBrightness(normalized, 0.2),
      borderStrong: adjustHexBrightness(normalized, 0.28),
      text: '#FAFAFA',
      muted: '#B4B4BE',
    };
  }

  const chrome = adjustHexBrightness(normalized, -0.04);
  return {
    surfaceMode: 'light',
    bg: normalized,
    bgChrome: chrome,
    sidebar: chrome,
    topbar: chrome,
    surface: luminance > 0.88 ? '#FFFFFF' : adjustHexBrightness(normalized, 0.45),
    surface2: adjustHexBrightness(normalized, -0.05),
    surface3: adjustHexBrightness(normalized, -0.1),
    border: adjustHexBrightness(normalized, -0.12),
    borderStrong: adjustHexBrightness(normalized, -0.2),
    text: '#09090B',
    muted: '#52525B',
  };
}

export function applyCustomBaseColorToDocument(
  baseHex: string | null,
  effectiveMode: EffectiveThemeMode,
): EffectiveThemeMode {
  const tokens = baseHex ? computeCustomBaseTokens(baseHex) : null;

  if (typeof document !== 'undefined') {
    const rootStyle = document.documentElement.style;
    if (!tokens) {
      for (const cssVar of BASE_CSS_VARS) {
        rootStyle.removeProperty(cssVar);
      }
      rootStyle.colorScheme = effectiveMode;
    } else {
      rootStyle.setProperty('--pt-bg', tokens.bg);
      rootStyle.setProperty('--pt-bg-chrome', tokens.bgChrome);
      rootStyle.setProperty('--pt-sidebar', tokens.sidebar);
      rootStyle.setProperty('--pt-topbar', tokens.topbar);
      rootStyle.setProperty('--pt-surface', tokens.surface);
      rootStyle.setProperty('--pt-surface-2', tokens.surface2);
      rootStyle.setProperty('--pt-surface-3', tokens.surface3);
      rootStyle.setProperty('--pt-border', tokens.border);
      rootStyle.setProperty('--pt-border-strong', tokens.borderStrong);
      rootStyle.setProperty('--pt-text', tokens.text);
      rootStyle.setProperty('--pt-muted', tokens.muted);
      rootStyle.setProperty('--pt-bg-text', tokens.text);
      rootStyle.setProperty('--pt-bg-muted', tokens.muted);
      rootStyle.colorScheme = tokens.surfaceMode;
    }
  }

  return tokens ? tokens.surfaceMode : effectiveMode;
}

export interface ParsedCustomBackground {
  kind: 'gradient' | 'image';
  cssValue: string;
  presetId?: string;
  gradientColors?: string[];
  safeImageUrl?: string;
}

export function parseCustomBackground(
  uriOrPreset: string | null | undefined,
): ParsedCustomBackground | null {
  if (!uriOrPreset || typeof uriOrPreset !== 'string') return null;
  const trimmed = uriOrPreset.trim();
  if (!trimmed) return null;

  const preset = findBackgroundPreset(trimmed);
  if (preset) {
    return {
      kind: 'gradient',
      cssValue: `linear-gradient(135deg, ${preset.colors.join(', ')})`,
      presetId: preset.id,
      gradientColors: [...preset.colors],
    };
  }

  if (trimmed.toUpperCase().startsWith('GRADIENT:')) {
    const rawList = trimmed.slice('GRADIENT:'.length);
    const colors = rawList
      .split(',')
      .map((part) => normalizeHexColor(part))
      .filter((color): color is string => color !== null);

    if (colors.length >= 2) {
      return {
        kind: 'gradient',
        cssValue: `linear-gradient(135deg, ${colors.join(', ')})`,
        gradientColors: colors,
      };
    }
    return null;
  }

  const safeUrl = resolveSafeCoverUrl(trimmed);
  if (!safeUrl) return null;

  const escapedUrl = safeUrl.replace(/"/g, '\\"');
  return {
    kind: 'image',
    cssValue: `url("${escapedUrl}")`,
    safeImageUrl: safeUrl,
  };
}

export function resolveBackgroundCss(
  uriOrPreset: string | null | undefined,
): string | null {
  return parseCustomBackground(uriOrPreset)?.cssValue ?? null;
}


