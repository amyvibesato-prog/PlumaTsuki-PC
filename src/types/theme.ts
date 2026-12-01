export type ThemeId = 'minimalist-dark';

export interface ThemeTokens {
  bg: string;
  bgChrome: string;
  surface: string;
  surface2: string;
  surface3: string;
  border: string;
  borderStrong: string;
  text: string;
  muted: string;
  accent: string;
  accentHover: string;
  accentText: string;
  accentSoft: string;
  accentBorder: string;
  radiusSm: string;
  radiusMd: string;
  statusNotStarted: string;
  statusInProgress: string;
  statusCompleted: string;
  statusReplayed: string;
  statusPaused: string;
  statusDropped: string;
  starGold: string;
}

export interface ThemeDefinition {
  id: ThemeId;
  name: string;
  mode: 'dark' | 'light';
  tokens: ThemeTokens;
}

export const DEFAULT_THEME_ID: ThemeId = 'minimalist-dark';

export const MINIMALIST_DARK_THEME: ThemeDefinition = {
  id: 'minimalist-dark',
  name: 'Minimalist Dark',
  mode: 'dark',
  tokens: {
    bg: '#09090B',
    bgChrome: '#0C0C0F',
    surface: '#121215',
    surface2: '#18181C',
    surface3: '#1C1C21',
    border: '#27272A',
    borderStrong: '#3F3F46',
    text: '#F4F4F5',
    muted: '#A1A1AA',
    accent: '#84CC16',
    accentHover: '#9BE028',
    accentText: '#09090B',
    accentSoft: 'rgba(132, 204, 22, 0.13)',
    accentBorder: 'rgba(132, 204, 22, 0.42)',
    radiusSm: '4px',
    radiusMd: '6px',
    statusNotStarted: '#94A3B8',
    statusInProgress: '#38BDF8',
    statusCompleted: '#34D399',
    statusReplayed: '#FBBF24',
    statusPaused: '#FB923C',
    statusDropped: '#F87171',
    starGold: '#FFCA28',
  },
};

export const THEME_REGISTRY: Record<ThemeId, ThemeDefinition> = {
  'minimalist-dark': MINIMALIST_DARK_THEME,
};

export interface AccentPreset {
  id: string;
  label: string;
  hex: string;
}

export const DEFAULT_ACCENT_PRESET_ID = 'lime';
export const DEFAULT_ACCENT_HEX = '#84CC16';

export const ACCENT_COLOR_PRESETS: readonly AccentPreset[] = [
  { id: 'lime', label: 'Лаймовий (За замовчуванням)', hex: '#84CC16' },
  { id: 'purple', label: 'Місячний фіолетовий', hex: '#A855F7' },
  { id: 'cyan', label: 'Неоновий ціан', hex: '#22D3EE' },
  { id: 'sakura', label: 'Сакура рожевий', hex: '#F472B6' },
  { id: 'indigo', label: 'Космічний індиго', hex: '#6366F1' },
  { id: 'emerald', label: 'Смарагдовий зелений', hex: '#10B981' },
  { id: 'ruby', label: 'Рубіновий червоний', hex: '#F43F5E' },
  { id: 'orange', label: 'Вогняний помаранчевий', hex: '#F97316' },
  { id: 'blue', label: 'Сапфіровий синій', hex: '#3B82F6' },
  { id: 'amber', label: 'Золотий бурштин', hex: '#F59E0B' },
] as const;

export function findAccentPreset(presetId: string): AccentPreset | undefined {
  return ACCENT_COLOR_PRESETS.find((preset) => preset.id === presetId);
}

export interface BackgroundPreset {
  id: string;
  label: string;
  colors: readonly string[];
}

export const BACKGROUND_PRESETS: readonly BackgroundPreset[] = [
  {
    id: 'preset_deep_space',
    label: 'Deep Space (Космос)',
    colors: ['#0F0C20', '#1A103C', '#0B192C'],
  },
  {
    id: 'preset_sunset_glow',
    label: 'Sunset Glow (Захід сонця)',
    colors: ['#2D122D', '#4A1525', '#1A0B2E'],
  },
  {
    id: 'preset_neon_cyber',
    label: 'Neon Cyber (Кіберпанк)',
    colors: ['#0D1B2A', '#1B263B', '#415A77'],
  },
  {
    id: 'preset_dark_emerald',
    label: 'Dark Emerald (Смарагд)',
    colors: ['#062319', '#0A3A2A', '#03160E'],
  },
  {
    id: 'preset_minimal_charcoal',
    label: 'Minimal Charcoal (Вугільний)',
    colors: ['#18181B', '#27272A', '#09090B'],
  },
  {
    id: 'preset_amethyst_dusk',
    label: 'Amethyst Dusk (Аметист)',
    colors: ['#20102B', '#381546', '#120819'],
  },
] as const;

export function findBackgroundPreset(
  presetId: string,
): BackgroundPreset | undefined {
  return BACKGROUND_PRESETS.find((preset) => preset.id === presetId);
}

export interface BaseColorPreset {
  hex: string;
  label: string;
}

export const BASE_COLOR_PRESETS: readonly BaseColorPreset[] = [
  { hex: '#0F172A', label: 'Глибокий сланець' },
  { hex: '#120F24', label: 'Нічний індиго' },
  { hex: '#18181B', label: 'Графіт' },
  { hex: '#0D1B2A', label: 'Північний океан' },
  { hex: '#0E2019', label: 'Темний ліс' },
  { hex: '#1E1B4B', label: 'Ультрамарин' },
  { hex: '#2D1221', label: 'Винна ніч' },
  { hex: '#1F1D2B', label: 'Сливовий темний' },
  { hex: '#FAFAFA', label: 'Світлий папір' },
  { hex: '#F3F5FA', label: 'Хмарний білий' },
  { hex: '#E2E8F0', label: 'Крижаний сірий' },
  { hex: '#000000', label: 'Чистий OLED' },
] as const;

export type AppDesignStyleId = 'minimalist' | 'classic' | 'monovoice';

export interface AppDesignStyleMeta {
  id: AppDesignStyleId;
  title: string;
  badge: string;
  subtitle: string;
  allowsColorCustomization: boolean;
  allowsSystemThemeMode: boolean;
}

export const DEFAULT_DESIGN_STYLE_ID: AppDesignStyleId = 'minimalist';

export const APP_DESIGN_STYLES: readonly AppDesignStyleMeta[] = [
  {
    id: 'minimalist',
    title: 'Мінімалістичний дизайн',
    badge: 'МІНІМАЛІЗМ',
    subtitle: 'Мінімалістичний стиль із чіткими гранями та вибором кольорів',
    allowsColorCustomization: true,
    allowsSystemThemeMode: true,
  },
  {
    id: 'classic',
    title: 'Класичний дизайн',
    badge: 'КЛАСИЧНИЙ',
    subtitle:
      "М'які заокруглені форми, космічно-темна палітра та вільний вибір кольорів",
    allowsColorCustomization: true,
    allowsSystemThemeMode: true,
  },
  {
    id: 'monovoice',
    title: 'Контрастний дизайн',
    badge: 'КОНТРАСТНИЙ',
    subtitle:
      'Скошені кути та фіксована фірмова палітра (тільки світла і темна теми)',
    allowsColorCustomization: false,
    allowsSystemThemeMode: false,
  },
] as const;

export function isValidDesignStyleId(value: unknown): value is AppDesignStyleId {
  return value === 'minimalist' || value === 'classic' || value === 'monovoice';
}

export function findDesignStyleMeta(
  styleId: AppDesignStyleId,
): AppDesignStyleMeta {
  return (
    APP_DESIGN_STYLES.find((style) => style.id === styleId) ??
    APP_DESIGN_STYLES[0]
  );
}

export type MotionModeId = 'smooth' | 'balanced' | 'reduced';

export interface MotionModeMeta {
  id: MotionModeId;
  label: string;
  description: string;
  durationMs: number;
}

export const DEFAULT_MOTION_MODE_ID: MotionModeId = 'balanced';

export const MOTION_MODE_OPTIONS: readonly MotionModeMeta[] = [
  {
    id: 'smooth',
    label: 'Плавний',
    description:
      'М’які розгорнуті переходи для карток, модальних вікон і гілок графа (280 мс).',
    durationMs: 280,
  },
  {
    id: 'balanced',
    label: 'Збалансований',
    description:
      'Оптимальний баланс швидкості та плавності для щоденної роботи (170 мс).',
    durationMs: 170,
  },
  {
    id: 'reduced',
    label: 'Мінімум анімацій',
    description:
      'Миттєвий відгук інтерфейсу без переходів та анімацій (0 мс).',
    durationMs: 0,
  },
] as const;

export function isValidMotionModeId(value: unknown): value is MotionModeId {
  return value === 'smooth' || value === 'balanced' || value === 'reduced';
}

export function findMotionModeMeta(motionId: MotionModeId): MotionModeMeta {
  return (
    MOTION_MODE_OPTIONS.find((item) => item.id === motionId) ??
    MOTION_MODE_OPTIONS[1]
  );
}




