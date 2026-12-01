import React, { useEffect, useState } from 'react';
import { ImagePlus, Palette, Trash2, X } from 'lucide-react';
import { useI18n } from '../../i18n';
import { CalendarDateStyle } from '../../types/schema';
import {
  pickImageFileAsDataUrl,
  resolveSafeCoverUrl,
} from '../../utils/mediaHelpers';

interface DateStyleModalProps {
  isOpen: boolean;
  onClose: () => void;
  dateString: string;
  initialStyle: CalendarDateStyle | null;
  onSave: (style: CalendarDateStyle) => Promise<void>;
  onReset: (dateString: string) => Promise<void>;
}

export const DateStyleModal: React.FC<DateStyleModalProps> = ({
  isOpen,
  onClose,
  dateString,
  initialStyle,
  onSave,
  onReset,
}) => {
  const { t } = useI18n();
  const [imageUrl, setImageUrl] = useState('');
  const [imageAlpha, setImageAlpha] = useState(0.55);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (initialStyle) {
      setImageUrl(initialStyle.imageUrl || '');
      setImageAlpha(initialStyle.imageAlpha ?? 0.55);
    } else {
      setImageUrl('');
      setImageAlpha(0.55);
    }
  }, [isOpen, initialStyle]);

  if (!isOpen) return null;

  const handlePickLocal = async () => {
    const dataUrl = await pickImageFileAsDataUrl();
    if (dataUrl) {
      setImageUrl(dataUrl);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      await onSave({
        dateString,
        imageUrl: imageUrl.trim(),
        imageAlpha,
        updatedAt: Date.now(),
      });
      onClose();
    } finally {
      setIsSaving(false);
    }
  };

  const handleReset = async () => {
    await onReset(dateString);
    onClose();
  };

  const safeImg = resolveSafeCoverUrl(imageUrl);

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
        className="w-full max-w-md overflow-hidden rounded-[6px] border shadow-2xl"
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
            <Palette
              className="h-5 w-5"
              style={{ color: 'var(--pt-accent)' }}
            />
            <h2
              className="text-base font-bold"
              style={{ color: 'var(--pt-text)' }}
            >
              {t('calendar.dateStyleModal.title', { date: dateString })}
            </h2>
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

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          <div>
            <label
              className="mb-1.5 block text-xs font-medium"
              style={{ color: 'var(--pt-muted)' }}
            >
              {t('calendar.dateStyleModal.bgImageLabel')}
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="https://..."
                className="flex-1 rounded-[4px] border px-3 py-2 text-xs outline-none"
                style={{
                  backgroundColor: 'var(--pt-bg)',
                  borderColor: 'var(--pt-border)',
                  color: 'var(--pt-text)',
                }}
              />
              <button
                type="button"
                onClick={handlePickLocal}
                className="inline-flex items-center gap-1 rounded-[4px] border px-2.5 py-2 text-xs"
                style={{
                  backgroundColor: 'var(--pt-surface-2)',
                  borderColor: 'var(--pt-border)',
                  color: 'var(--pt-text)',
                }}
              >
                <ImagePlus className="h-3.5 w-3.5" />
                {t('calendar.dateStyleModal.fileBtn')}
              </button>
            </div>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between text-xs">
              <span style={{ color: 'var(--pt-muted)' }}>
                {t('customization.opacityLabel')}
              </span>
              <span
                className="font-mono-tech font-semibold"
                style={{ color: 'var(--pt-text)' }}
              >
                {Math.round(imageAlpha * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0.1}
              max={1}
              step={0.05}
              value={imageAlpha}
              onChange={(e) => setImageAlpha(Number(e.target.value))}
              className="w-full accent-[var(--pt-accent)]"
            />
          </div>

          {safeImg && (
            <div
              className="relative h-24 overflow-hidden rounded-[4px] border"
              style={{ borderColor: 'var(--pt-border)' }}
            >
              <img
                src={safeImg}
                alt=""
                className="h-full w-full object-cover"
                style={{ opacity: imageAlpha }}
                referrerPolicy="no-referrer"
              />
            </div>
          )}

          <div
            className="flex items-center justify-between border-t pt-4"
            style={{ borderColor: 'var(--pt-border)' }}
          >
            {initialStyle ? (
              <button
                type="button"
                onClick={() => void handleReset()}
                className="inline-flex items-center gap-1 rounded-[4px] border border-red-500/30 bg-red-500/10 px-3 py-1.5 text-xs font-medium text-red-400"
              >
                <Trash2 className="h-3.5 w-3.5" />
                {t('calendar.dateStyleModal.resetBtn')}
              </button>
            ) : (
              <div />
            )}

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
                type="submit"
                disabled={isSaving}
                className="rounded-[4px] px-4 py-1.5 text-xs font-semibold disabled:opacity-50"
                style={{
                  backgroundColor: 'var(--pt-accent)',
                  color: 'var(--pt-accent-text)',
                }}
              >
                {t('common.save')}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
