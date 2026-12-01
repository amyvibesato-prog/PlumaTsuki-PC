import React, { useEffect, useState } from 'react';
import { ImagePlus, Layers, Trash2, X } from 'lucide-react';
import { useI18n } from '../../i18n';
import { BACKGROUND_PRESETS } from '../../types/theme';
import { pickImageFileAsDataUrl } from '../../utils/mediaHelpers';
import { CustomBackgroundLayer } from '../ui/CustomBackgroundLayer';

export interface BackgroundPickerResult {
  uriOrPreset: string | null;
  dimming: number;
  opacity: number;
}

interface BackgroundPickerModalProps {
  isOpen: boolean;
  title?: string;
  subtitle?: string;
  initialUriOrPreset: string | null;
  initialDimming: number;
  initialOpacity: number;
  onClose: () => void;
  onApply: (result: BackgroundPickerResult) => void | Promise<void>;
}

export const BackgroundPickerModal: React.FC<BackgroundPickerModalProps> = ({
  isOpen,
  title,
  subtitle,
  initialUriOrPreset,
  initialDimming,
  initialOpacity,
  onClose,
  onApply,
}) => {
  const { t } = useI18n();
  const [uriOrPreset, setUriOrPreset] = useState<string>(
    initialUriOrPreset || '',
  );
  const [dimming, setDimming] = useState<number>(initialDimming ?? 0.4);
  const [opacity, setOpacity] = useState<number>(initialOpacity ?? 1);
  const [isApplying, setIsApplying] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setUriOrPreset(initialUriOrPreset || '');
    setDimming(initialDimming ?? 0.4);
    setOpacity(initialOpacity ?? 1);
  }, [isOpen, initialUriOrPreset, initialDimming, initialOpacity]);

  if (!isOpen) return null;

  const handlePickFile = async () => {
    const dataUrl = await pickImageFileAsDataUrl();
    if (dataUrl) {
      setUriOrPreset(dataUrl);
    }
  };

  const handleConfirm = async () => {
    setIsApplying(true);
    try {
      await onApply({
        uriOrPreset: uriOrPreset.trim() || null,
        dimming,
        opacity,
      });
      onClose();
    } finally {
      setIsApplying(false);
    }
  };

  const handleReset = async () => {
    setIsApplying(true);
    try {
      await onApply({
        uriOrPreset: null,
        dimming: 0.4,
        opacity: 1,
      });
      onClose();
    } finally {
      setIsApplying(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{
        backgroundColor: 'var(--pt-overlay)',
        backdropFilter: 'blur(2px)',
      }}
      onClick={onClose}
    >
      <div
        className="flex max-h-[88vh] w-full max-w-xl flex-col overflow-hidden rounded-[6px] border shadow-2xl"
        style={{
          backgroundColor: 'var(--pt-surface)',
          borderColor: 'var(--pt-border)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="flex items-center justify-between border-b px-5 py-4"
          style={{ borderColor: 'var(--pt-border)' }}
        >
          <div className="flex items-center gap-2.5">
            <Layers
              className="h-5 w-5"
              style={{ color: 'var(--pt-accent)' }}
            />
            <div>
              <h2
                className="text-base font-bold"
                style={{ color: 'var(--pt-text)' }}
              >
                {title || t('customization.bgPicker.title')}
              </h2>
              {subtitle && (
                <p className="text-xs" style={{ color: 'var(--pt-muted)' }}>
                  {subtitle}
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-[4px] p-1.5 hover:bg-white/5"
            style={{ color: 'var(--pt-muted)' }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          <div
            className="relative h-36 overflow-hidden rounded-[4px] border"
            style={{
              backgroundColor: 'var(--pt-bg)',
              borderColor: 'var(--pt-border)',
            }}
          >
            {uriOrPreset ? (
              <CustomBackgroundLayer
                uriOrPreset={uriOrPreset}
                dimming={dimming}
                opacity={opacity}
              />
            ) : null}
            <div className="relative z-10 flex h-full items-center justify-center">
              <span
                className="rounded-[4px] border px-3 py-1.5 text-xs font-semibold backdrop-blur-sm"
                style={{
                  backgroundColor: 'rgba(9, 9, 11, 0.55)',
                  borderColor: 'var(--pt-border)',
                  color: '#F4F4F5',
                }}
              >
                {uriOrPreset
                  ? t('customization.bgPicker.previewActive')
                  : t('customization.bgPicker.previewNone')}
              </span>
            </div>
          </div>

          <div>
            <label
              className="mb-2 block text-xs font-semibold"
              style={{ color: 'var(--pt-text)' }}
            >
              {t('customization.bgPicker.presetsLabel')}
            </label>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {BACKGROUND_PRESETS.map((preset) => {
                const active = uriOrPreset === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setUriOrPreset(preset.id)}
                    className="group relative h-16 overflow-hidden rounded-[4px] border p-2 text-left transition-all"
                    style={{
                      background: `linear-gradient(135deg, ${preset.colors.join(', ')})`,
                      borderColor: active
                        ? 'var(--pt-accent)'
                        : 'var(--pt-border)',
                      boxShadow: active
                        ? '0 0 0 2px var(--pt-accent-soft)'
                        : undefined,
                    }}
                  >
                    <span className="inline-block rounded-[3px] bg-black/55 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                      {preset.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label
              className="mb-1.5 block text-xs font-semibold"
              style={{ color: 'var(--pt-text)' }}
            >
              {t('customization.bgPicker.customImageLabel')}
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={uriOrPreset}
                onChange={(e) => setUriOrPreset(e.target.value)}
                placeholder="https://... / preset_deep_space"
                className="flex-1 rounded-[4px] border px-3 py-2 text-xs outline-none"
                style={{
                  backgroundColor: 'var(--pt-bg)',
                  borderColor: 'var(--pt-border)',
                  color: 'var(--pt-text)',
                }}
              />
              <button
                type="button"
                onClick={handlePickFile}
                className="inline-flex items-center gap-1.5 rounded-[4px] border px-3 py-2 text-xs font-medium"
                style={{
                  backgroundColor: 'var(--pt-surface-2)',
                  borderColor: 'var(--pt-border)',
                  color: 'var(--pt-text)',
                }}
              >
                <ImagePlus className="h-3.5 w-3.5" />
                {t('customization.bgPicker.uploadFileBtn')}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <div className="mb-1 flex items-center justify-between text-xs">
                <span style={{ color: 'var(--pt-muted)' }}>
                  {t('customization.dimmingLabel')}
                </span>
                <span
                  className="font-mono-tech font-semibold"
                  style={{ color: 'var(--pt-text)' }}
                >
                  {Math.round(dimming * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={0.9}
                step={0.05}
                value={dimming}
                onChange={(e) => setDimming(Number(e.target.value))}
                className="w-full accent-[var(--pt-accent)]"
              />
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between text-xs">
                <span style={{ color: 'var(--pt-muted)' }}>
                  {t('customization.opacityLabel')}
                </span>
                <span
                  className="font-mono-tech font-semibold"
                  style={{ color: 'var(--pt-text)' }}
                >
                  {Math.round(opacity * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0.1}
                max={1}
                step={0.05}
                value={opacity}
                onChange={(e) => setOpacity(Number(e.target.value))}
                className="w-full accent-[var(--pt-accent)]"
              />
            </div>
          </div>
        </div>

        <div
          className="flex items-center justify-between border-t px-5 py-3.5"
          style={{ borderColor: 'var(--pt-border)' }}
        >
          <button
            type="button"
            onClick={() => void handleReset()}
            disabled={isApplying}
            className="inline-flex items-center gap-1 rounded-[4px] border border-red-500/30 bg-red-500/10 px-3 py-1.5 text-xs font-medium text-red-400"
          >
            <Trash2 className="h-3.5 w-3.5" />
            {t('customization.bgPicker.clearBtn')}
          </button>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-[4px] border px-4 py-1.5 text-xs font-medium"
              style={{
                borderColor: 'var(--pt-border)',
                color: 'var(--pt-muted)',
              }}
            >
              {t('common.cancel')}
            </button>
            <button
              type="button"
              onClick={() => void handleConfirm()}
              disabled={isApplying}
              className="rounded-[4px] px-4 py-1.5 text-xs font-semibold disabled:opacity-50"
              style={{
                backgroundColor: 'var(--pt-accent)',
                color: 'var(--pt-accent-text)',
              }}
            >
              {t('common.apply')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
