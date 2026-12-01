import React, { useMemo, useState } from 'react';
import {
  Edit2,
  FileText,
  Film,
  Pin,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { PersonalNoteModal } from '../components/notes/PersonalNoteModal';
import { useApp } from '../context/AppContext';
import { useI18n } from '../i18n';
import { PersonalNote } from '../types/schema';
import { buildActivityLogEntry } from '../utils/mediaHelpers';

export const PersonalNotesView: React.FC = () => {
  const { db, updateDatabase, openItemDetail, showToast, confirm } = useApp();
  const { t, formatDate } = useI18n();

  const [searchQuery, setSearchQuery] = useState('');
  const [onlyPinned, setOnlyPinned] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingNote, setEditingNote] = useState<PersonalNote | null>(null);

  const itemsById = useMemo(
    () => new Map(db.items.map((i) => [i.id, i])),
    [db.items],
  );

  const filteredNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return db.personalNotes
      .filter((note) => {
        if (onlyPinned && !note.isPinned) return false;
        if (q) {
          const titleMatch = note.title.toLowerCase().includes(q);
          const contentMatch = (note.content || '').toLowerCase().includes(q);
          if (!titleMatch && !contentMatch) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
        return b.updatedAt - a.updatedAt;
      });
  }, [db.personalNotes, searchQuery, onlyPinned]);

  const handleSaveNote = async (note: PersonalNote) => {
    const isEditing = Boolean(editingNote);
    await updateDatabase((prev) => {
      const exists = prev.personalNotes.some((n) => n.id === note.id);
      const nextNotes = exists
        ? prev.personalNotes.map((n) => (n.id === note.id ? note : n))
        : [note, ...prev.personalNotes];
      const logEntry = buildActivityLogEntry(prev.activityLogs, {
        eventType: exists ? 'PERSONAL_NOTE_UPDATED' : 'PERSONAL_NOTE_CREATED',
        targetId: note.id,
        targetTitle: note.title,
        newValue: note.title,
        description: exists
          ? `Оновлено особисту нотатку «${note.title}»`
          : `Створено особисту нотатку «${note.title}»`,
      });
      return {
        ...prev,
        personalNotes: nextNotes,
        activityLogs: [...prev.activityLogs, logEntry],
      };
    });
    showToast(
      'success',
      isEditing ? t('toasts.noteUpdated') : t('toasts.noteCreated'),
    );
  };

  const handleTogglePin = async (note: PersonalNote) => {
    await updateDatabase((prev) => ({
      ...prev,
      personalNotes: prev.personalNotes.map((n) =>
        n.id === note.id
          ? { ...n, isPinned: !n.isPinned, updatedAt: Date.now() }
          : n,
      ),
    }));
  };

  const handleConfirmDelete = async (target: PersonalNote) => {
    const ok = await confirm({
      title: t('personalNotes.deleteTitle'),
      message: t('personalNotes.deleteMessage', { title: target.title }),
      confirmLabel: t('common.delete'),
      cancelLabel: t('common.cancel'),
      tone: 'danger',
    });
    if (!ok) return;

    await updateDatabase((prev) => ({
      ...prev,
      personalNotes: prev.personalNotes.filter((n) => n.id !== target.id),
    }));
    showToast('info', t('toasts.noteDeleted'));
  };

  return (
    <div className="space-y-5 p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <FileText
              className="h-5 w-5"
              style={{ color: 'var(--pt-accent)' }}
            />
            <h1
              className="text-xl font-bold"
              style={{ color: 'var(--pt-text)' }}
            >
              {t('personalNotes.title')}
            </h1>
            <span
              className="font-mono-tech rounded-[3px] border px-2 py-0.5 text-xs"
              style={{
                backgroundColor: 'var(--pt-surface)',
                borderColor: 'var(--pt-border)',
                color: 'var(--pt-muted)',
              }}
            >
              {filteredNotes.length} / {db.personalNotes.length}
            </span>
          </div>
          <p className="mt-1 text-xs" style={{ color: 'var(--pt-muted)' }}>
            {t('personalNotes.subtitle')}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingNote(null);
            setIsModalOpen(true);
          }}
          className="inline-flex items-center gap-2 rounded-[4px] px-3.5 py-2 text-xs font-semibold"
          style={{
            backgroundColor: 'var(--pt-accent)',
            color: 'var(--pt-accent-text)',
          }}
        >
          <Plus className="h-4 w-4" />
          {t('personalNotes.addBtn')}
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-[240px] flex-1 max-w-md">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2"
            style={{ color: 'var(--pt-muted)' }}
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t('personalNotes.searchPlaceholder')}
            className="w-full rounded-[4px] border py-1.5 pr-3 pl-8 text-xs outline-none"
            style={{
              backgroundColor: 'var(--pt-surface)',
              borderColor: 'var(--pt-border)',
              color: 'var(--pt-text)',
            }}
          />
        </div>

        <button
          type="button"
          onClick={() => setOnlyPinned((p) => !p)}
          className="inline-flex items-center gap-1.5 rounded-[4px] border px-3 py-1.5 text-xs font-medium"
          style={{
            backgroundColor: onlyPinned
              ? 'var(--pt-accent-soft)'
              : 'var(--pt-surface)',
            borderColor: onlyPinned ? 'var(--pt-accent)' : 'var(--pt-border)',
            color: onlyPinned ? 'var(--pt-accent)' : 'var(--pt-muted)',
          }}
        >
          <Pin className="h-3.5 w-3.5" />
          {t('personalNotes.onlyPinnedBtn')}
        </button>
      </div>

      {filteredNotes.length === 0 ? (
        <div
          className="flex flex-col items-center justify-center rounded-[4px] border py-16 text-center"
          style={{
            backgroundColor: 'var(--pt-surface)',
            borderColor: 'var(--pt-border)',
          }}
        >
          <FileText
            className="mb-3 h-10 w-10 opacity-30"
            style={{ color: 'var(--pt-muted)' }}
          />
          <h3
            className="text-sm font-semibold"
            style={{ color: 'var(--pt-text)' }}
          >
            {db.personalNotes.length === 0
              ? t('personalNotes.emptyAllTitle')
              : t('personalNotes.emptyFilteredTitle')}
          </h3>
          <p
            className="mt-1 max-w-md text-xs"
            style={{ color: 'var(--pt-muted)' }}
          >
            {db.personalNotes.length === 0
              ? t('personalNotes.emptyAllDesc')
              : t('personalNotes.emptyFilteredDesc')}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filteredNotes.map((note) => {
            const attachedItems = (note.attachedItemIds || [])
              .map((id) => itemsById.get(id))
              .filter((x): x is NonNullable<typeof x> => Boolean(x));

            return (
              <div
                key={note.id}
                className="flex flex-col justify-between rounded-[4px] border p-4"
                style={{
                  backgroundColor: 'var(--pt-surface)',
                  borderColor: note.isPinned
                    ? 'var(--pt-accent-border)'
                    : 'var(--pt-border)',
                }}
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <h3
                      className="text-sm font-bold"
                      style={{ color: 'var(--pt-text)' }}
                    >
                      {note.title}
                    </h3>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => void handleTogglePin(note)}
                        className="rounded-[4px] p-1 hover:bg-white/5"
                        style={{
                          color: note.isPinned
                            ? 'var(--pt-accent)'
                            : 'var(--pt-muted)',
                        }}
                        title={
                          note.isPinned
                            ? t('personalNotes.unpinTooltip')
                            : t('personalNotes.pinTooltip')
                        }
                      >
                        <Pin className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingNote(note);
                          setIsModalOpen(true);
                        }}
                        className="rounded-[4px] p-1 hover:bg-white/5"
                        style={{ color: 'var(--pt-muted)' }}
                      >
                        <Edit2 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleConfirmDelete(note)}
                        className="rounded-[4px] p-1 text-red-400 hover:bg-red-500/10"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {note.content && (
                    <p
                      className="line-clamp-5 whitespace-pre-wrap text-xs leading-relaxed"
                      style={{ color: 'var(--pt-text)' }}
                    >
                      {note.content}
                    </p>
                  )}

                  {attachedItems.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {attachedItems.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => openItemDetail(item.id)}
                          className="inline-flex items-center gap-1 rounded-[3px] border px-2 py-0.5 text-[11px] hover:border-[var(--pt-accent)]"
                          style={{
                            backgroundColor: 'var(--pt-bg)',
                            borderColor: 'var(--pt-border)',
                            color: 'var(--pt-accent)',
                          }}
                        >
                          <Film className="h-3 w-3" />
                          {item.title}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div
                  className="font-mono-tech mt-3 border-t pt-2 text-[10px]"
                  style={{
                    borderColor: 'var(--pt-border)',
                    color: 'var(--pt-muted)',
                  }}
                >
                  {formatDate(note.updatedAt)}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <PersonalNoteModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        initialNote={editingNote}
        allNotes={db.personalNotes}
        allItems={db.items}
        onSave={handleSaveNote}
      />
    </div>
  );
};
