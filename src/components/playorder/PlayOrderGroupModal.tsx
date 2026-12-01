import React, { useEffect, useState } from 'react';
import { ListOrdered, X } from 'lucide-react';
import { useI18n } from '../../i18n';
import { PlayOrderGroup } from '../../types/schema';
import { getNextId } from '../../utils/mediaHelpers';

interface PlayOrderGroupModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialGroup: PlayOrderGroup | null;
  allGroups: PlayOrderGroup[];
  onSave: (group: PlayOrderGroup) => Promise<void>;
}

export const PlayOrderGroupModal: React.FC<PlayOrderGroupModalProps> = ({
  isOpen,
  onClose,
  initialGroup,
  allGroups,
  onSave,
}) => {
  const { t } = useI18n();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    if (initialGroup) {
      setTitle(initialGroup.title);
      setDescription(initialGroup.description || '');
    } else {
      setTitle('');
      setDescription('');
    }
  }, [isOpen, initialGroup]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) {
      setError(t('playOrder.groupModal.nameError'));
      return;
    }

    setIsSaving(true);
    try {
      const now = Date.now();
      const group: PlayOrderGroup = {
        id: initialGroup ? initialGroup.id : getNextId(allGroups),
        title: trimmed,
        description: description.trim(),
        createdAt: initialGroup ? initialGroup.createdAt : now,
      };
      await onSave(group);
      onClose();
    } finally {
      setIsSaving(false);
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
            <ListOrdered
              className="h-5 w-5"
              style={{ color: 'var(--pt-accent)' }}
            />
            <h2
              className="text-base font-bold"
              style={{ color: 'var(--pt-text)' }}
            >
              {initialGroup
                ? t('playOrder.groupModal.editTitle')
                : t('playOrder.groupModal.createTitle')}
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
              {t('playOrder.groupModal.nameLabel')}
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t('playOrder.groupModal.namePlaceholder')}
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
              {t('playOrder.groupModal.descLabel')}
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={t('playOrder.groupModal.descPlaceholder')}
              className="w-full rounded-[4px] border px-3 py-2 text-xs outline-none"
              style={{
                backgroundColor: 'var(--pt-bg)',
                borderColor: 'var(--pt-border)',
                color: 'var(--pt-text)',
              }}
            />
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
              {initialGroup
                ? t('common.saveChanges')
                : t('playOrder.groupModal.submitCreate')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
