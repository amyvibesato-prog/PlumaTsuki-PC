import React, { useEffect, useState } from 'react';
import { FolderHeart, ImagePlus, Trash2, X } from 'lucide-react';
import { useI18n } from '../../i18n';
import { Collection } from '../../types/schema';
import {
  getNextId,
  pickImageFileAsDataUrl,
  resolveSafeCoverUrl,
} from '../../utils/mediaHelpers';

const COLLECTION_ICON_PRESETS = [
  'FolderHeart',
  'Sparkles',
  'Trophy',
  'Flame',
  'Bookmark',
  'Compass',
  'Crown',
  'Gamepad2',
];

interface CollectionModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialCollection: Collection | null;
  allCollections: Collection[];
  onSave: (collection: Collection) => Promise<void>;
}

export const CollectionModal: React.FC<CollectionModalProps> = ({
  isOpen,
  onClose,
  initialCollection,
  allCollections,
  onSave,
}) => {
  const { t } = useI18n();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [icon, setIcon] = useState('FolderHeart');
  const [error, setError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    if (initialCollection) {
      setName(initialCollection.name);
      setDescription(initialCollection.description || '');
      setImageUrl(initialCollection.imageUrl || '');
      setIcon(initialCollection.icon || 'FolderHeart');
    } else {
      setName('');
      setDescription('');
      setImageUrl('');
      setIcon('FolderHeart');
    }
  }, [isOpen, initialCollection]);

  if (!isOpen) return null;

  const handlePickLocalCover = async () => {
    const dataUrl = await pickImageFileAsDataUrl();
    if (dataUrl) {
      setImageUrl(dataUrl);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError(t('collections.modal.nameError'));
      return;
    }

    setIsSaving(true);
    try {
      const now = Date.now();
      const colId = initialCollection
        ? initialCollection.id
        : getNextId(allCollections);
      const col: Collection = {
        id: colId,
        name: trimmedName,
        description: description.trim(),
        imageUrl: imageUrl.trim(),
        icon,
        createdAt: initialCollection ? initialCollection.createdAt : now,
        updatedAt: now,
      };
      await onSave(col);
      onClose();
    } finally {
      setIsSaving(false);
    }
  };

  const safeCover = resolveSafeCoverUrl(imageUrl);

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
            <FolderHeart
              className="h-5 w-5"
              style={{ color: 'var(--pt-accent)' }}
            />
            <h2
              className="text-base font-bold"
              style={{ color: 'var(--pt-text)' }}
            >
              {initialCollection
                ? t('collections.modal.editTitle')
                : t('collections.modal.createTitle')}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-[4px] p-1.5 transition-colors hover:bg-white/5"
            style={{ color: 'var(--pt-muted)' }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          {error && (
            <div className="rounded-[4px] border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-300">
              {error}
            </div>
          )}

          <div>
            <label
              className="mb-1.5 block text-xs font-medium"
              style={{ color: 'var(--pt-muted)' }}
            >
              {t('collections.modal.nameLabel')}
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t('collections.modal.namePlaceholder')}
              className="w-full rounded-[4px] border px-3 py-2 text-sm outline-none"
              style={{
                backgroundColor: 'var(--pt-bg)',
                borderColor: 'var(--pt-border)',
                color: 'var(--pt-text)',
              }}
            />
          </div>

          <div>
            <label
              className="mb-1.5 block text-xs font-medium"
              style={{ color: 'var(--pt-muted)' }}
            >
              {t('collections.modal.descLabel')}
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={t('collections.modal.descPlaceholder')}
              className="w-full rounded-[4px] border px-3 py-2 text-xs outline-none"
              style={{
                backgroundColor: 'var(--pt-bg)',
                borderColor: 'var(--pt-border)',
                color: 'var(--pt-text)',
              }}
            />
          </div>

          <div>
            <label
              className="mb-1.5 block text-xs font-medium"
              style={{ color: 'var(--pt-muted)' }}
            >
              {t('collections.modal.coverLabel')}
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
                onClick={handlePickLocalCover}
                className="inline-flex items-center gap-1 rounded-[4px] border px-2.5 py-2 text-xs"
                style={{
                  backgroundColor: 'var(--pt-surface-2)',
                  borderColor: 'var(--pt-border)',
                  color: 'var(--pt-text)',
                }}
              >
                <ImagePlus className="h-3.5 w-3.5" />
                {t('collections.modal.fileBtn')}
              </button>
            </div>
            {safeCover && (
              <div className="mt-2 flex items-center gap-2">
                <img
                  src={safeCover}
                  alt=""
                  className="h-12 w-20 rounded-[4px] object-cover"
                  referrerPolicy="no-referrer"
                />
                <button
                  type="button"
                  onClick={() => setImageUrl('')}
                  className="inline-flex items-center gap-1 text-xs text-red-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />{' '}
                  {t('collections.modal.removeCoverBtn')}
                </button>
              </div>
            )}
          </div>

          <div>
            <label
              className="mb-1.5 block text-xs font-medium"
              style={{ color: 'var(--pt-muted)' }}
            >
              {t('collections.modal.iconLabel')}
            </label>
            <div className="flex flex-wrap gap-1.5">
              {COLLECTION_ICON_PRESETS.map((ic) => {
                const active = icon === ic;
                return (
                  <button
                    key={ic}
                    type="button"
                    onClick={() => setIcon(ic)}
                    className="rounded-[4px] border px-2.5 py-1 text-xs font-medium"
                    style={{
                      backgroundColor: active
                        ? 'var(--pt-accent-soft)'
                        : 'var(--pt-bg)',
                      borderColor: active
                        ? 'var(--pt-accent)'
                        : 'var(--pt-border)',
                      color: active ? 'var(--pt-accent)' : 'var(--pt-muted)',
                    }}
                  >
                    {ic}
                  </button>
                );
              })}
            </div>
          </div>

          <div
            className="flex items-center justify-end gap-2 border-t pt-4"
            style={{ borderColor: 'var(--pt-border)' }}
          >
            <button
              type="button"
              onClick={onClose}
              className="rounded-[4px] border px-4 py-2 text-xs font-medium"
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
              className="rounded-[4px] px-4 py-2 text-xs font-semibold disabled:opacity-50"
              style={{
                backgroundColor: 'var(--pt-accent)',
                color: 'var(--pt-accent-text)',
              }}
            >
              {initialCollection
                ? t('common.saveChanges')
                : t('collections.modal.submitCreate')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
