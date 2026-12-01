import React, { useEffect, useState } from 'react';
import { FileText, Pin, Plus, Trash2, X } from 'lucide-react';
import { useI18n } from '../../i18n';
import { MediaItem, PersonalNote } from '../../types/schema';
import { getNextId } from '../../utils/mediaHelpers';
import { CustomSelect } from '../ui/CustomSelect';

interface PersonalNoteModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialNote: PersonalNote | null;
  allNotes: PersonalNote[];
  allItems: MediaItem[];
  onSave: (note: PersonalNote) => Promise<void>;
}

export const PersonalNoteModal: React.FC<PersonalNoteModalProps> = ({
  isOpen,
  onClose,
  initialNote,
  allNotes,
  allItems,
  onSave,
}) => {
  const { t, mediaTypeSingular } = useI18n();
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [attachedItemIds, setAttachedItemIds] = useState<number[]>([]);
  const [selectedItemIdToAdd, setSelectedItemIdToAdd] = useState<string>('');
  const [isPinned, setIsPinned] = useState(false);
  const [error, setError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    setSelectedItemIdToAdd('');
    if (initialNote) {
      setTitle(initialNote.title);
      setContent(initialNote.content || '');
      setAttachedItemIds(initialNote.attachedItemIds || []);
      setIsPinned(Boolean(initialNote.isPinned));
    } else {
      setTitle('');
      setContent('');
      setAttachedItemIds([]);
      setIsPinned(false);
    }
  }, [isOpen, initialNote]);

  if (!isOpen) return null;

  const handleAddAttachedItem = () => {
    const id = Number(selectedItemIdToAdd);
    if (!id || attachedItemIds.includes(id)) return;
    setAttachedItemIds((prev) => [...prev, id]);
    setSelectedItemIdToAdd('');
  };

  const handleRemoveAttachedItem = (id: number) => {
    setAttachedItemIds((prev) => prev.filter((x) => x !== id));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setError(t('personalNotes.modal.titleError'));
      return;
    }

    setIsSaving(true);
    try {
      const now = Date.now();
      const note: PersonalNote = {
        id: initialNote ? initialNote.id : getNextId(allNotes),
        title: trimmedTitle,
        content: content.trim(),
        attachedItemIds,
        isPinned,
        createdAt: initialNote ? initialNote.createdAt : now,
        updatedAt: now,
      };
      await onSave(note);
      onClose();
    } finally {
      setIsSaving(false);
    }
  };

  const projectOptions = [
    { value: '', label: t('personalNotes.modal.noProjectOption') },
    ...allItems
      .filter((item) => !attachedItemIds.includes(item.id))
      .map((item) => ({
        value: String(item.id),
        label: `${item.title} (${mediaTypeSingular(item.mediaType)})`,
      })),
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
        className="w-full max-w-lg overflow-hidden rounded-[6px] border shadow-2xl"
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
            <FileText
              className="h-5 w-5"
              style={{ color: 'var(--pt-accent)' }}
            />
            <h2
              className="text-base font-bold"
              style={{ color: 'var(--pt-text)' }}
            >
              {initialNote
                ? t('personalNotes.modal.editTitle')
                : t('personalNotes.modal.createTitle')}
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
              {t('personalNotes.modal.titleLabel')}
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t('personalNotes.modal.titlePlaceholder')}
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
              {t('personalNotes.modal.contentLabel')}
            </label>
            <textarea
              rows={5}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder={t('personalNotes.modal.contentPlaceholder')}
              className="w-full rounded-[4px] border px-3 py-2 text-xs leading-relaxed outline-none"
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
              {t('personalNotes.modal.projectLabel')}
            </label>
            <div className="flex gap-2">
              <div className="flex-1">
                <CustomSelect
                  value={selectedItemIdToAdd}
                  onChange={setSelectedItemIdToAdd}
                  options={projectOptions}
                />
              </div>
              <button
                type="button"
                disabled={!selectedItemIdToAdd}
                onClick={handleAddAttachedItem}
                className="inline-flex items-center gap-1 rounded-[4px] px-3 py-1.5 text-xs font-semibold disabled:opacity-40"
                style={{
                  backgroundColor: 'var(--pt-accent)',
                  color: 'var(--pt-accent-text)',
                }}
              >
                <Plus className="h-3.5 w-3.5" />
                {t('common.add')}
              </button>
            </div>
            {attachedItemIds.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {attachedItemIds.map((pid) => {
                  const item = allItems.find((i) => i.id === pid);
                  return (
                    <span
                      key={pid}
                      className="inline-flex items-center gap-1.5 rounded-[3px] border px-2 py-0.5 text-xs"
                      style={{
                        backgroundColor: 'var(--pt-bg)',
                        borderColor: 'var(--pt-border)',
                        color: 'var(--pt-text)',
                      }}
                    >
                      {item ? item.title : `#${pid}`}
                      <button
                        type="button"
                        onClick={() => handleRemoveAttachedItem(pid)}
                        className="text-red-400"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </span>
                  );
                })}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => setIsPinned((p) => !p)}
            className="inline-flex items-center gap-2 rounded-[4px] border px-3 py-1.5 text-xs font-medium"
            style={{
              backgroundColor: isPinned
                ? 'var(--pt-accent-soft)'
                : 'var(--pt-bg)',
              borderColor: isPinned ? 'var(--pt-accent)' : 'var(--pt-border)',
              color: isPinned ? 'var(--pt-accent)' : 'var(--pt-muted)',
            }}
          >
            <Pin className="h-3.5 w-3.5" />
            {t('personalNotes.modal.pinLabel')}
          </button>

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
              {initialNote
                ? t('common.saveChanges')
                : t('personalNotes.modal.submitCreate')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
