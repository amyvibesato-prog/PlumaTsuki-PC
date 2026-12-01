import {
  DEFAULT_LANGUAGE,
  isValidLanguage,
  type AppLanguage,
} from '../i18n/types';
import type { RouteId } from '../types/navigation';
import type { PlumaTsukiDatabase } from '../types/schema';
import {
  DEFAULT_ACCENT_PRESET_ID,
  DEFAULT_DESIGN_STYLE_ID,
  DEFAULT_MOTION_MODE_ID,
  DEFAULT_THEME_ID,
  findAccentPreset,
  findDesignStyleMeta,
  isValidDesignStyleId,
  isValidMotionModeId,
  type AppDesignStyleId,
  type MotionModeId,
  type ThemeId,
} from '../types/theme';
import { normalizeHexColor } from '../utils/themeEngine';

export type StorageAdapterType = 'indexeddb' | 'filesystem' | 'native';

export interface StorageAdapterInfo {
  type: StorageAdapterType;
  label: string;
  location: string;
  isPersistent: boolean;
  isConnected: boolean;
  lastSavedAt: number | null;
}

export type LibraryViewMode = 'grid' | 'list' | 'compact';

export type AutoBackupMode = 'off' | 'daily' | 'weekly' | 'on_item_created';

export type ThemeMode = 'dark' | 'light' | 'system';

export interface AppSettings {
  themeId: ThemeId;
  appDesignStyle: AppDesignStyleId;
  motionMode: MotionModeId;
  themeMode: ThemeMode;
  accentPresetId: string;
  customAccentHex: string | null;
  customBaseColorHex: string | null;
  isGlobalBgEnabled: boolean;
  globalBgUriOrPreset: string | null;
  globalBgDimming: number;
  globalBgOpacity: number;
  applyGlobalBgToProjects: boolean;
  sidebarCollapsed: boolean;
  lastRoute: RouteId;
  libraryViewMode: LibraryViewMode;
  autoBackupMode: AutoBackupMode;
  maxBackupCount: number;
  lastAutoBackupAt: number;
  profileName: string;
  profileBio: string;
  hasSeenOnboarding: boolean;
  language: AppLanguage;
  tmdbApiKey?: string;
  steamApiKey?: string;
  steamId?: string;
  steamSessionCookies?: string;
  cdnlibsToken?: string;
  animelibToken?: string;
  mangalibToken?: string;
  updatedAt: number;
}

export const DEFAULT_APP_SETTINGS: AppSettings = {
  themeId: DEFAULT_THEME_ID,
  appDesignStyle: DEFAULT_DESIGN_STYLE_ID,
  motionMode: DEFAULT_MOTION_MODE_ID,
  themeMode: 'dark',
  accentPresetId: DEFAULT_ACCENT_PRESET_ID,
  customAccentHex: null,
  customBaseColorHex: null,
  isGlobalBgEnabled: false,
  globalBgUriOrPreset: null,
  globalBgDimming: 0.4,
  globalBgOpacity: 1.0,
  applyGlobalBgToProjects: true,
  sidebarCollapsed: false,
  lastRoute: 'library',
  libraryViewMode: 'grid',
  autoBackupMode: 'on_item_created',
  maxBackupCount: 7,
  lastAutoBackupAt: 0,
  profileName: 'Мій Профіль',
  profileBio: 'Колекціонер PlumaTsuki',
  hasSeenOnboarding: false,
  language: DEFAULT_LANGUAGE,
  updatedAt: 0,
};

export interface StorageAdapter {
  loadDatabase(): Promise<PlumaTsukiDatabase>;
  saveDatabase(db: PlumaTsukiDatabase): Promise<void>;
  loadSettings(): Promise<AppSettings>;
  saveSettings(settings: AppSettings): Promise<void>;
  getAdapterInfo(): StorageAdapterInfo;
}

export function clampMaxBackupCount(value: number): number {
  if (!Number.isFinite(value)) return 7;
  return Math.min(50, Math.max(1, Math.round(value)));
}

export function clampBgDimming(value: number): number {
  if (!Number.isFinite(value)) return 0.4;
  return Math.min(0.9, Math.max(0, Math.round(value * 100) / 100));
}

export function clampBgOpacity(value: number): number {
  if (!Number.isFinite(value)) return 1.0;
  return Math.min(1.0, Math.max(0.1, Math.round(value * 100) / 100));
}

export function normalizeAppSettings(raw: unknown): AppSettings {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_APP_SETTINGS };
  }
  const data = raw as Partial<AppSettings>;
  const validViewMode: LibraryViewMode =
    data.libraryViewMode === 'grid' ||
    data.libraryViewMode === 'list' ||
    data.libraryViewMode === 'compact'
      ? data.libraryViewMode
      : 'grid';

  const validAutoBackupMode: AutoBackupMode =
    data.autoBackupMode === 'off' ||
    data.autoBackupMode === 'daily' ||
    data.autoBackupMode === 'weekly' ||
    data.autoBackupMode === 'on_item_created'
      ? data.autoBackupMode
      : 'on_item_created';

  const validThemeMode: ThemeMode =
    data.themeMode === 'dark' ||
    data.themeMode === 'light' ||
    data.themeMode === 'system'
      ? data.themeMode
      : 'dark';

  const normalizedName =
    typeof data.profileName === 'string' && data.profileName.trim()
      ? data.profileName.trim()
      : DEFAULT_APP_SETTINGS.profileName;

  const normalizedBio =
    typeof data.profileBio === 'string'
      ? data.profileBio
      : DEFAULT_APP_SETTINGS.profileBio;

  const validAccentPresetId =
    typeof data.accentPresetId === 'string' &&
    findAccentPreset(data.accentPresetId)
      ? data.accentPresetId
      : DEFAULT_ACCENT_PRESET_ID;

  const validCustomAccentHex =
    typeof data.customAccentHex === 'string'
      ? normalizeHexColor(data.customAccentHex)
      : null;

  const validCustomBaseColorHex =
    typeof data.customBaseColorHex === 'string'
      ? normalizeHexColor(data.customBaseColorHex)
      : null;

  const validGlobalBgUriOrPreset =
    typeof data.globalBgUriOrPreset === 'string' &&
    data.globalBgUriOrPreset.trim()
      ? data.globalBgUriOrPreset.trim()
      : null;

  const validDesignStyle: AppDesignStyleId = isValidDesignStyleId(
    data.appDesignStyle,
  )
    ? data.appDesignStyle
    : DEFAULT_DESIGN_STYLE_ID;

  const validMotionMode: MotionModeId = isValidMotionModeId(data.motionMode)
    ? data.motionMode
    : DEFAULT_MOTION_MODE_ID;

  const clampedThemeMode: ThemeMode =
    !findDesignStyleMeta(validDesignStyle).allowsSystemThemeMode &&
    validThemeMode === 'system'
      ? 'dark'
      : validThemeMode;

  const normalizeOptionalCredential = (value: unknown): string | undefined => {
    if (typeof value !== 'string') return undefined;
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : undefined;
  };

  return {
    themeId: data.themeId === 'minimalist-dark' ? data.themeId : DEFAULT_THEME_ID,
    appDesignStyle: validDesignStyle,
    motionMode: validMotionMode,
    themeMode: clampedThemeMode,
    accentPresetId: validAccentPresetId,
    customAccentHex: validCustomAccentHex,
    customBaseColorHex: validCustomBaseColorHex,
    isGlobalBgEnabled: Boolean(data.isGlobalBgEnabled),
    globalBgUriOrPreset: validGlobalBgUriOrPreset,
    globalBgDimming:
      typeof data.globalBgDimming === 'number'
        ? clampBgDimming(data.globalBgDimming)
        : DEFAULT_APP_SETTINGS.globalBgDimming,
    globalBgOpacity:
      typeof data.globalBgOpacity === 'number'
        ? clampBgOpacity(data.globalBgOpacity)
        : DEFAULT_APP_SETTINGS.globalBgOpacity,
    applyGlobalBgToProjects:
      data.applyGlobalBgToProjects !== undefined
        ? Boolean(data.applyGlobalBgToProjects)
        : DEFAULT_APP_SETTINGS.applyGlobalBgToProjects,
    sidebarCollapsed: Boolean(data.sidebarCollapsed),
    lastRoute: typeof data.lastRoute === 'string' ? (data.lastRoute as RouteId) : 'library',
    libraryViewMode: validViewMode,
    autoBackupMode: validAutoBackupMode,
    maxBackupCount:
      typeof data.maxBackupCount === 'number'
        ? clampMaxBackupCount(data.maxBackupCount)
        : 7,
    lastAutoBackupAt:
      typeof data.lastAutoBackupAt === 'number' && Number.isFinite(data.lastAutoBackupAt)
        ? data.lastAutoBackupAt
        : 0,
    profileName: normalizedName,
    profileBio: normalizedBio,
    hasSeenOnboarding: Boolean(data.hasSeenOnboarding),
    language: isValidLanguage(data.language) ? data.language : DEFAULT_LANGUAGE,
    tmdbApiKey: normalizeOptionalCredential(data.tmdbApiKey),
    steamApiKey: normalizeOptionalCredential(data.steamApiKey),
    steamId: normalizeOptionalCredential(data.steamId),
    steamSessionCookies: normalizeOptionalCredential(data.steamSessionCookies),
    cdnlibsToken: normalizeOptionalCredential(data.cdnlibsToken),
    animelibToken: normalizeOptionalCredential(data.animelibToken),
    mangalibToken: normalizeOptionalCredential(data.mangalibToken),
    updatedAt: typeof data.updatedAt === 'number' ? data.updatedAt : Date.now(),
  };
}
