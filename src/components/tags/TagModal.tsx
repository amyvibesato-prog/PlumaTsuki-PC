import React, { useEffect, useState } from 'react';
import { Tag as TagIcon, X } from 'lucide-react';
import { useI18n } from '../../i18n';
import { Tag, TagCategory } from '../../types/schema';
import { getNextId } from '../../utils/mediaHelpers';
import { CustomSelect } from '../ui/CustomSelect';

const TAG_COLOR_SWATCHES = [
  '#84CC16',
  '#22D3EE',
  '#A855F7',
  '#F472B6',
  '#F59E0B',
  '#EF4444',
  '#10B981',
  '#6366F1',
];

interface TagModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTag: Tag | null;
  allTags: Tag[];
  onSave: (tag: Tag) => Promise<void>;
}

export const TagModal: React.FC<TagModalProps> = ({
  isOpen,
  onClose,
  initialTag,
  allTags,
  onSave,
}) => {
  const { t, tagCategoryLabel } = useI18n();
  const [name, setName] = useState('');
  const [category, setCategory] = useState<TagCategory>('PROJECT');
  const [colorHex, setColorHex] = useState('#84CC16');
  const [error, setError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    if (initialTag) {
      setName(initialTag.name);
      setCategory(initialTag.category);
      setColorHex(initialTag.colorHex || '#84CC16');
    } else {
      setName('');
      setCategory('PROJECT');
      setColorHex('#84CC16');
    }
  }, [isOpen, initialTag]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError(t('tags.modal.nameError'));
      return;
    }

    const duplicate = allTags.some(
      (tag) =>
        tag.id !== initialTag?.id &&
        tag.name.toLowerCase() === trimmed.toLowerCase(),
    );
    if (duplicate) {
      setError(t('tags.modal.duplicateError'));
      return;
    }

    setIsSaving(true);
    try {
      const now = Date.now();
      const tag: Tag = {
        id: initialTag ? initialTag.id : getNextId(allTags),
        name: trimmed,
        category,
        colorHex,
        createdAt: initialTag ? initialTag.createdAt : now,
        updatedAt: now,
      };
      await onSave(tag);
      onClose();
    } finally {
      setIsSaving(false);
    }
  };

  const categoryOptions = [
    { value: 'PROJECT', label: tagCategoryLabel('PROJECT') },
    { value: 'RELATION', label: tagCategoryLabel('RELATION') },
  ];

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
            <TagIcon
              className="h-5 w-5"
              style={{ color: 'var(--pt-accent)' }}
            />
            <h2
              className="text-base font-bold"
              style={{ color: 'var(--pt-text)' }}
            >
              {initialTag
                ? t('tags.modal.editTitle')
                : t('tags.modal.createTitle')}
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
              {t('tags.modal.nameLabel')}
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t('tags.modal.namePlaceholder')}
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
              {t('tags.modal.categoryLabel')}
            </label>
            <CustomSelect
              value={category}
              onChange={(v) => setCategory(v as TagCategory)}
              options={categoryOptions}
            />
          </div>

          <div>
            <label
              className="mb-1.5 block text-xs font-medium"
              style={{ color: 'var(--pt-muted)' }}
            >
              {t('tags.modal.colorLabel')}
            </label>
            <div className="flex flex-wrap gap-2">
              {TAG_COLOR_SWATCHES.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => setColorHex(hex)}
                  className="h-7 w-7 rounded-[4px] border-2 transition-transform"
                  style={{
                    backgroundColor: hex,
                    borderColor: colorHex === hex ? '#FFFFFF' : 'transparent',
                    transform: colorHex === hex ? 'scale(1.1)' : undefined,
                  }}
                />
              ))}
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
              {initialTag
                ? t('common.saveChanges')
                : t('tags.modal.submitCreate')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
