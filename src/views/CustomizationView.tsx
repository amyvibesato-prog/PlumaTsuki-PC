import React, { useState } from 'react';
import {
  Check,
  Image,
  Lock,
  Monitor,
  Moon,
  Palette,
  RotateCcw,
  Sparkles,
  Sun,
  Wind,
} from 'lucide-react';
import { BackgroundPickerModal } from '../components/customization/BackgroundPickerModal';
import { useApp } from '../context/AppContext';
import { useI18n } from '../i18n';
import { ThemeMode } from '../storage/StorageAdapter';
import {
  ACCENT_COLOR_PRESETS,
  APP_DESIGN_STYLES,
  AppDesignStyleId,
  BASE_COLOR_PRESETS,
  DEFAULT_ACCENT_PRESET_ID,
  findDesignStyleMeta,
  MOTION_MODE_OPTIONS,
  MotionModeId,
} from '../types/theme';
import { normalizeHexColor } from '../utils/themeEngine';

export const CustomizationView: React.FC = () => {
  const { settings, updateSettings, showToast } = useApp();
  const { t } = useI18n();

  const [customAccentInput, setCustomAccentInput] = useState(
    settings.customAccentHex || '',
  );
  const [customBaseInput, setCustomBaseInput] = useState(
    settings.customBaseColorHex || '',
  );
  const [isBgPickerOpen, setIsBgPickerOpen] = useState(false);

  const activeStyleMeta = findDesignStyleMeta(settings.appDesignStyle);
  const isContrastStyle = !activeStyleMeta.allowsColorCustomization;

  const handleSelectDesignStyle = async (styleId: AppDesignStyleId) => {
    const meta = findDesignStyleMeta(styleId);
    const nextThemeMode: ThemeMode =
      !meta.allowsSystemThemeMode && settings.themeMode === 'system'
        ? 'dark'
        : settings.themeMode;

    await updateSettings({
      appDesignStyle: styleId,
      themeMode: nextThemeMode,
    });
    showToast('success', t('toasts.designStyleUpdated'));
  };

  const handleSelectThemeMode = async (mode: ThemeMode) => {
    if (!activeStyleMeta.allowsSystemThemeMode && mode === 'system') return;
    await updateSettings({ themeMode: mode });
  };

  const handleSelectAccentPreset = async (presetId: string) => {
    if (isContrastStyle) return;
    setCustomAccentInput('');
    await updateSettings({
      accentPresetId: presetId,
      customAccentHex: null,
    });
  };

  const handleApplyCustomAccent = async () => {
    if (isContrastStyle) return;
    const normalized = normalizeHexColor(customAccentInput);
    if (!normalized) {
      showToast('warning', t('toasts.invalidHexColor'));
      return;
    }
    setCustomAccentInput(normalized);
    await updateSettings({
      customAccentHex: normalized,
    });
    showToast('success', t('toasts.customAccentApplied'));
  };

  const handleSelectBaseColor = async (hex: string | null) => {
    if (isContrastStyle) return;
    setCustomBaseInput(hex || '');
    await updateSettings({ customBaseColorHex: hex });
  };

  const handleApplyCustomBase = async () => {
    if (isContrastStyle) return;
    if (!customBaseInput.trim()) {
      await handleSelectBaseColor(null);
      return;
    }
    const normalized = normalizeHexColor(customBaseInput);
    if (!normalized) {
      showToast('warning', t('toasts.invalidHexColor'));
      return;
    }
    setCustomBaseInput(normalized);
    await updateSettings({ customBaseColorHex: normalized });
    showToast('success', t('toasts.customBaseApplied'));
  };

  const handleResetAllVisuals = async () => {
    setCustomAccentInput('');
    setCustomBaseInput('');
    await updateSettings({
      appDesignStyle: 'minimalist',
      themeMode: 'dark',
      motionMode: 'balanced',
      accentPresetId: DEFAULT_ACCENT_PRESET_ID,
      customAccentHex: null,
      customBaseColorHex: null,
      isGlobalBgEnabled: false,
      globalBgUriOrPreset: null,
      globalBgDimming: 0.4,
      globalBgOpacity: 1,
      applyGlobalBgToProjects: false,
    });
    showToast('info', t('toasts.visualsReset'));
  };

  const styleLabels: Record<
    AppDesignStyleId,
    { titleKey: string; badgeKey: string; subtitleKey: string }
  > = {
    minimalist: {
      titleKey: 'customization.styleMinimalistTitle',
      badgeKey: 'customization.styleMinimalistBadge',
      subtitleKey: 'customization.styleMinimalistDesc',
    },
    classic: {
      titleKey: 'customization.styleClassicTitle',
      badgeKey: 'customization.styleClassicBadge',
      subtitleKey: 'customization.styleClassicDesc',
    },
    monovoice: {
      titleKey: 'customization.styleContrastTitle',
      badgeKey: 'customization.styleContrastBadge',
      subtitleKey: 'customization.styleContrastDesc',
    },
  };

  const motionLabels: Record<
    MotionModeId,
    { labelKey: string; descKey: string }
  > = {
    smooth: {
      labelKey: 'customization.motionSmooth',
      descKey: 'customization.motionSmoothDesc',
    },
    balanced: {
      labelKey: 'customization.motionBalanced',
      descKey: 'customization.motionBalancedDesc',
    },
    reduced: {
      labelKey: 'customization.motionReduced',
      descKey: 'customization.motionReducedDesc',
    },
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <Palette
              className="h-5 w-5"
              style={{ color: 'var(--pt-accent)' }}
            />
            <h1
              className="text-xl font-bold"
              style={{ color: 'var(--pt-text)' }}
            >
              {t('customization.title')}
            </h1>
          </div>
          <p className="mt-1 text-xs" style={{ color: 'var(--pt-muted)' }}>
            {t('customization.subtitle')}
          </p>
        </div>

        <button
          type="button"
          onClick={() => void handleResetAllVisuals()}
          className="inline-flex items-center gap-1.5 rounded-[4px] border px-3 py-1.5 text-xs font-medium transition-colors hover:border-[var(--pt-accent)]"
          style={{
            backgroundColor: 'var(--pt-surface)',
            borderColor: 'var(--pt-border)',
            color: 'var(--pt-text)',
          }}
        >
          <RotateCcw className="h-3.5 w-3.5" />
          {t('customization.resetAllBtn')}
        </button>
      </div>

      {/* 1. Design Style */}
      <section
        className="space-y-3 rounded-[4px] border p-5"
        style={{
          backgroundColor: 'var(--pt-surface)',
          borderColor: 'var(--pt-border)',
        }}
      >
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4" style={{ color: 'var(--pt-accent)' }} />
          <h2 className="text-sm font-bold" style={{ color: 'var(--pt-text)' }}>
            {t('customization.designStyleTitle')}
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {APP_DESIGN_STYLES.map((style) => {
            const active = settings.appDesignStyle === style.id;
            const keys = styleLabels[style.id];
            return (
              <button
                key={style.id}
                type="button"
                onClick={() => void handleSelectDesignStyle(style.id)}
                className="flex flex-col justify-between rounded-[4px] border p-4 text-left transition-all"
                style={{
                  backgroundColor: active
                    ? 'var(--pt-accent-soft)'
                    : 'var(--pt-bg)',
                  borderColor: active ? 'var(--pt-accent)' : 'var(--pt-border)',
                }}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="font-mono-tech rounded-[3px] px-1.5 py-0.5 text-[10px] font-bold"
                      style={{
                        backgroundColor: active
                          ? 'var(--pt-accent)'
                          : 'var(--pt-surface-2)',
                        color: active
                          ? 'var(--pt-accent-text)'
                          : 'var(--pt-muted)',
                      }}
                    >
                      {t(keys.badgeKey)}
                    </span>
                    {active && (
                      <Check
                        className="h-4 w-4"
                        style={{ color: 'var(--pt-accent)' }}
                      />
                    )}
                  </div>
                  <div
                    className="mt-2.5 text-sm font-bold"
                    style={{ color: 'var(--pt-text)' }}
                  >
                    {t(keys.titleKey)}
                  </div>
                  <p
                    className="mt-1 text-xs leading-relaxed"
                    style={{ color: 'var(--pt-muted)' }}
                  >
                    {t(keys.subtitleKey)}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 2. Theme Mode */}
      <section
        className="space-y-3 rounded-[4px] border p-5"
        style={{
          backgroundColor: 'var(--pt-surface)',
          borderColor: 'var(--pt-border)',
        }}
      >
        <h2 className="text-sm font-bold" style={{ color: 'var(--pt-text)' }}>
          {t('customization.themeModeTitle')}
        </h2>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {(
            [
              { id: 'dark', icon: Moon, label: t('customization.modeDark') },
              { id: 'light', icon: Sun, label: t('customization.modeLight') },
              {
                id: 'system',
                icon: Monitor,
                label: t('customization.modeSystem'),
              },
            ] as const
          ).map((m) => {
            const Icon = m.icon;
            const disabled =
              m.id === 'system' && !activeStyleMeta.allowsSystemThemeMode;
            const active = settings.themeMode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                disabled={disabled}
                onClick={() => void handleSelectThemeMode(m.id)}
                className="flex items-center justify-between rounded-[4px] border px-4 py-3 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40"
                style={{
                  backgroundColor: active
                    ? 'var(--pt-accent-soft)'
                    : 'var(--pt-bg)',
                  borderColor: active ? 'var(--pt-accent)' : 'var(--pt-border)',
                  color: active ? 'var(--pt-accent)' : 'var(--pt-text)',
                }}
              >
                <span className="inline-flex items-center gap-2">
                  <Icon className="h-4 w-4" />
                  {m.label}
                </span>
                {active && <Check className="h-4 w-4" />}
              </button>
            );
          })}
        </div>

        {!activeStyleMeta.allowsSystemThemeMode && (
          <p className="text-[11px]" style={{ color: 'var(--pt-muted)' }}>
            {t('customization.contrastSystemDisabledNote')}
          </p>
        )}
      </section>

      {/* 3. Accent & Base Colors */}
      <section
        className="space-y-5 rounded-[4px] border p-5"
        style={{
          backgroundColor: 'var(--pt-surface)',
          borderColor: 'var(--pt-border)',
          opacity: isContrastStyle ? 0.65 : 1,
        }}
      >
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold" style={{ color: 'var(--pt-text)' }}>
            {t('customization.accentColorTitle')}
          </h2>
          {isContrastStyle && (
            <span
              className="inline-flex items-center gap-1 rounded-[3px] border px-2 py-0.5 text-[11px]"
              style={{
                backgroundColor: 'var(--pt-bg)',
                borderColor: 'var(--pt-border)',
                color: 'var(--pt-muted)',
              }}
            >
              <Lock className="h-3 w-3" />
              {t('customization.fixedPaletteBadge')}
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          {ACCENT_COLOR_PRESETS.map((preset) => {
            const active =
              !settings.customAccentHex &&
              settings.accentPresetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                disabled={isContrastStyle}
                onClick={() => void handleSelectAccentPreset(preset.id)}
                className="flex items-center gap-2 rounded-[4px] border px-2.5 py-2 text-left text-xs disabled:cursor-not-allowed"
                style={{
                  backgroundColor: active
                    ? 'var(--pt-accent-soft)'
                    : 'var(--pt-bg)',
                  borderColor: active ? 'var(--pt-accent)' : 'var(--pt-border)',
                  color: 'var(--pt-text)',
                }}
              >
                <span
                  className="h-4 w-4 shrink-0 rounded-[3px]"
                  style={{ backgroundColor: preset.hex }}
                />
                <span className="truncate font-medium">
                  {t(`customization.accent_${preset.id}`)}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            disabled={isContrastStyle}
            value={customAccentInput}
            onChange={(e) => setCustomAccentInput(e.target.value)}
            placeholder="#84CC16"
            className="font-mono-tech w-36 rounded-[4px] border px-3 py-1.5 text-xs outline-none disabled:opacity-50"
            style={{
              backgroundColor: 'var(--pt-bg)',
              borderColor: 'var(--pt-border)',
              color: 'var(--pt-text)',
            }}
          />
          <button
            type="button"
            disabled={isContrastStyle}
            onClick={() => void handleApplyCustomAccent()}
            className="rounded-[4px] px-3 py-1.5 text-xs font-semibold disabled:opacity-40"
            style={{
              backgroundColor: 'var(--pt-accent)',
              color: 'var(--pt-accent-text)',
            }}
          >
            {t('customization.applyHexBtn')}
          </button>
        </div>

        <div
          className="space-y-3 border-t pt-4"
          style={{ borderColor: 'var(--pt-border)' }}
        >
          <div className="flex items-center justify-between">
            <h3
              className="text-xs font-bold"
              style={{ color: 'var(--pt-text)' }}
            >
              {t('customization.baseColorTitle')}
            </h3>
            {settings.customBaseColorHex && !isContrastStyle && (
              <button
                type="button"
                onClick={() => void handleSelectBaseColor(null)}
                className="text-[11px] hover:underline"
                style={{ color: 'var(--pt-accent)' }}
              >
                {t('customization.resetBaseBtn')}
              </button>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            {BASE_COLOR_PRESETS.map((preset) => {
              const active =
                settings.customBaseColorHex?.toUpperCase() ===
                preset.hex.toUpperCase();
              return (
                <button
                  key={preset.hex}
                  type="button"
                  disabled={isContrastStyle}
                  onClick={() => void handleSelectBaseColor(preset.hex)}
                  title={preset.hex}
                  className="h-8 w-8 rounded-[4px] border-2 transition-transform disabled:cursor-not-allowed"
                  style={{
                    backgroundColor: preset.hex,
                    borderColor: active
                      ? 'var(--pt-accent)'
                      : 'var(--pt-border)',
                    transform: active ? 'scale(1.08)' : undefined,
                  }}
                />
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              disabled={isContrastStyle}
              value={customBaseInput}
              onChange={(e) => setCustomBaseInput(e.target.value)}
              placeholder="#0F172A"
              className="font-mono-tech w-36 rounded-[4px] border px-3 py-1.5 text-xs outline-none disabled:opacity-50"
              style={{
                backgroundColor: 'var(--pt-bg)',
                borderColor: 'var(--pt-border)',
                color: 'var(--pt-text)',
              }}
            />
            <button
              type="button"
              disabled={isContrastStyle}
              onClick={() => void handleApplyCustomBase()}
              className="rounded-[4px] border px-3 py-1.5 text-xs font-medium disabled:opacity-40"
              style={{
                backgroundColor: 'var(--pt-surface-2)',
                borderColor: 'var(--pt-border)',
                color: 'var(--pt-text)',
              }}
            >
              {t('customization.applyBaseHexBtn')}
            </button>
          </div>
        </div>
      </section>

      {/* 4. Global Background */}
      <section
        className="space-y-4 rounded-[4px] border p-5"
        style={{
          backgroundColor: 'var(--pt-surface)',
          borderColor: 'var(--pt-border)',
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Image className="h-4 w-4" style={{ color: 'var(--pt-accent)' }} />
            <div>
              <h2
                className="text-sm font-bold"
                style={{ color: 'var(--pt-text)' }}
              >
                {t('customization.globalBgTitle')}
              </h2>
              <p className="text-xs" style={{ color: 'var(--pt-muted)' }}>
                {t('customization.globalBgDesc')}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                void updateSettings({
                  isGlobalBgEnabled: !settings.isGlobalBgEnabled,
                })
              }
              className="rounded-[4px] border px-3 py-1.5 text-xs font-semibold"
              style={{
                backgroundColor: settings.isGlobalBgEnabled
                  ? 'var(--pt-accent-soft)'
                  : 'var(--pt-bg)',
                borderColor: settings.isGlobalBgEnabled
                  ? 'var(--pt-accent)'
                  : 'var(--pt-border)',
                color: settings.isGlobalBgEnabled
                  ? 'var(--pt-accent)'
                  : 'var(--pt-muted)',
              }}
            >
              {settings.isGlobalBgEnabled
                ? t('customization.enabledBadge')
                : t('customization.disabledBadge')}
            </button>
            <button
              type="button"
              onClick={() => setIsBgPickerOpen(true)}
              className="rounded-[4px] px-3.5 py-1.5 text-xs font-semibold"
              style={{
                backgroundColor: 'var(--pt-accent)',
                color: 'var(--pt-accent-text)',
              }}
            >
              {t('customization.chooseBgBtn')}
            </button>
          </div>
        </div>

        <label className="flex cursor-pointer items-center gap-2 text-xs">
          <input
            type="checkbox"
            checked={settings.applyGlobalBgToProjects}
            onChange={(e) =>
              void updateSettings({ applyGlobalBgToProjects: e.target.checked })
            }
            className="accent-[var(--pt-accent)]"
          />
          <span style={{ color: 'var(--pt-text)' }}>
            {t('customization.applyToCardsLabel')}
          </span>
        </label>
      </section>

      {/* 5. Motion Mode */}
      <section
        className="space-y-3 rounded-[4px] border p-5"
        style={{
          backgroundColor: 'var(--pt-surface)',
          borderColor: 'var(--pt-border)',
        }}
      >
        <div className="flex items-center gap-2">
          <Wind className="h-4 w-4" style={{ color: 'var(--pt-accent)' }} />
          <h2 className="text-sm font-bold" style={{ color: 'var(--pt-text)' }}>
            {t('customization.motionTitle')}
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {MOTION_MODE_OPTIONS.map((opt) => {
            const active = settings.motionMode === opt.id;
            const keys = motionLabels[opt.id];
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => void updateSettings({ motionMode: opt.id })}
                className="rounded-[4px] border p-3.5 text-left transition-colors"
                style={{
                  backgroundColor: active
                    ? 'var(--pt-accent-soft)'
                    : 'var(--pt-bg)',
                  borderColor: active ? 'var(--pt-accent)' : 'var(--pt-border)',
                }}
              >
                <div className="flex items-center justify-between">
                  <span
                    className="text-xs font-bold"
                    style={{
                      color: active ? 'var(--pt-accent)' : 'var(--pt-text)',
                    }}
                  >
                    {t(keys.labelKey)}
                  </span>
                  <span
                    className="font-mono-tech text-[10px]"
                    style={{ color: 'var(--pt-muted)' }}
                  >
                    {opt.durationMs}ms
                  </span>
                </div>
                <p
                  className="mt-1 text-[11px] leading-relaxed"
                  style={{ color: 'var(--pt-muted)' }}
                >
                  {t(keys.descKey)}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      <BackgroundPickerModal
        isOpen={isBgPickerOpen}
        title={t('customization.globalBgTitle')}
        subtitle={t('customization.globalBgDesc')}
        initialUriOrPreset={settings.globalBgUriOrPreset}
        initialDimming={settings.globalBgDimming}
        initialOpacity={settings.globalBgOpacity}
        onClose={() => setIsBgPickerOpen(false)}
        onApply={async (res) => {
          await updateSettings({
            globalBgUriOrPreset: res.uriOrPreset,
            globalBgDimming: res.dimming,
            globalBgOpacity: res.opacity,
            isGlobalBgEnabled: Boolean(res.uriOrPreset),
          });
          showToast('success', t('toasts.globalBgUpdated'));
        }}
      />
    </div>
  );
};
