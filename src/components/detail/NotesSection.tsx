import { FileText, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { useI18n } from '../../i18n';
import type { MediaItem, Note } from '../../types/schema';
import { buildActivityLogEntry, getNextId } from '../../utils/mediaHelpers';

interface NotesSectionProps {
  item: MediaItem;
}

export function NotesSection({ item }: NotesSectionProps) {
  const { db, updateDatabase, showToast, confirm } = useApp();
  const { lang, dateLocale, t } = useI18n();

  const [search, setSearch] = useState('');
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingNoteId, setEditingNoteId] = useState<number | null>(null);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [selectedTagIds, setSelectedTagIds] = useState<number[]>([]);

  const availableTags = useMemo(
    () =>
      db.tags
        .filter((t) => t.category === 'PROJECT')
        .sort((a, b) => a.name.localeCompare(b.name, lang)),
    [db.tags, lang],
  );

  const tagsById = useMemo(() => {
    const map = new Map(db.tags.map((t) => [t.id, t]));
    return map;
  }, [db.tags]);

  const noteTagsMap = useMemo(() => {
    const map = new Map<number, number[]>();
    for (const nt of db.noteTags) {
      const list = map.get(nt.noteId) ?? [];
      list.push(nt.tagId);
      map.set(nt.noteId, list);
    }
    return map;
  }, [db.noteTags]);

  const itemNotes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.notes
      .filter((n) => n.mediaItemId === item.id)
      .filter((n) => {
        if (!q) return true;
        return (
          n.title.toLowerCase().includes(q) ||
          n.content.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.updatedAt - a.updatedAt);
  }, [db.notes, item.id, search]);

  const resetForm = () => {
    setIsFormOpen(false);
    setEditingNoteId(null);
    setTitle('');
    setContent('');
    setSelectedTagIds([]);
  };

  const openCreateForm = () => {
    setEditingNoteId(null);
    setTitle('');
    setContent('');
    setSelectedTagIds([]);
    setIsFormOpen(true);
  };

  const openEditForm = (note: Note) => {
    setEditingNoteId(note.id);
    setTitle(note.title);
    setContent(note.content);
    setSelectedTagIds(noteTagsMap.get(note.id) ?? []);
    setIsFormOpen(true);
  };

  const toggleTagId = (tagId: number) => {
    setSelectedTagIds((prev) =>
      prev.includes(tagId) ? prev.filter((id) => id !== tagId) : [...prev, tagId],
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedTitle = title.trim();
    const trimmedContent = content.trim();
    if (!trimmedTitle && !trimmedContent) {
      showToast(
        'warning',
        t('detail.notes.emptyToastTitle'),
        t('detail.notes.emptyToastDesc'),
      );
      return;
    }

    const finalTitle = trimmedTitle || t('detail.notes.untitled');
    const now = Date.now();

    if (editingNoteId !== null) {
      await updateDatabase((prev) => {
        const nextNoteTags = [
          ...prev.noteTags.filter((nt) => nt.noteId !== editingNoteId),
          ...selectedTagIds.map((tagId) => ({ noteId: editingNoteId, tagId })),
        ];
        return {
          ...prev,
          notes: prev.notes.map((n) =>
            n.id === editingNoteId
              ? { ...n, title: finalTitle, content: trimmedContent, updatedAt: now }
              : n,
          ),
          noteTags: nextNoteTags,
          items: prev.items.map((it) =>
            it.id === item.id ? { ...it, updatedAt: now } : it,
          ),
        };
      });
      showToast(
        'success',
        t('detail.notes.updatedTitle'),
        t('detail.notes.updatedDesc', { title: finalTitle }),
      );
    } else {
      await updateDatabase((prev) => {
        const newId = getNextId(prev.notes);
        const newNote: Note = {
          id: newId,
          mediaItemId: item.id,
          title: finalTitle,
          content: trimmedContent,
          createdAt: now,
          updatedAt: now,
        };
        const logEntry = buildActivityLogEntry(prev.activityLogs, {
          eventType: 'NOTE_ADDED',
          targetId: item.id,
          targetTitle: item.title,
          newValue: finalTitle,
          description: `Додано нотатку «${finalTitle}» до «${item.title}».`,
        });
        return {
          ...prev,
          notes: [...prev.notes, newNote],
          noteTags: [
            ...prev.noteTags,
            ...selectedTagIds.map((tagId) => ({ noteId: newId, tagId })),
          ],
          items: prev.items.map((it) =>
            it.id === item.id ? { ...it, updatedAt: now } : it,
          ),
          activityLogs: [...prev.activityLogs, logEntry],
        };
      });
      showToast(
        'success',
        t('detail.notes.addedTitle'),
        t('detail.notes.addedDesc', { title: finalTitle }),
      );
    }

    resetForm();
  };

  const handleDelete = async (note: Note) => {
    const ok = await confirm({
      title: t('detail.notes.deleteConfirmTitle', { title: note.title }),
      message: t('detail.notes.deleteConfirmMsg'),
      confirmLabel: t('common.delete'),
      cancelLabel: t('common.cancel'),
      tone: 'danger',
    });
    if (!ok) return;

    const now = Date.now();
    await updateDatabase((prev) => ({
      ...prev,
      notes: prev.notes.filter((n) => n.id !== note.id),
      noteTags: prev.noteTags.filter((nt) => nt.noteId !== note.id),
      items: prev.items.map((it) =>
        it.id === item.id ? { ...it, updatedAt: now } : it,
      ),
    }));
    if (editingNoteId === note.id) {
      resetForm();
    }
    showToast(
      'info',
      t('detail.notes.deletedTitle'),
      t('detail.notes.deletedDesc', { title: note.title }),
    );
  };

  const totalForItem = db.notes.filter((n) => n.mediaItemId === item.id).length;

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="relative min-w-[200px] flex-1">
          <Search
            size={14}
            className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2"
            style={{ color: 'var(--pt-muted)' }}
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('detail.notes.searchPlaceholder')}
            className="h-9 w-full pr-8 pl-9 text-xs focus:border-[var(--pt-accent)] focus:outline-none"
            style={{
              backgroundColor: 'var(--pt-surface)',
              border: '1px solid var(--pt-border)',
              borderRadius: 'var(--pt-radius-sm)',
              color: 'var(--pt-text)',
            }}
          />
          {search ? (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label={t('common.clearSearch')}
              className="absolute top-1/2 right-2 -translate-y-1/2 p-1"
              style={{ color: 'var(--pt-muted)' }}
            >
              <X size={12} />
            </button>
          ) : null}
        </div>

        <button
          type="button"
          onClick={openCreateForm}
          className="flex h-9 shrink-0 items-center gap-1.5 px-3.5 text-xs font-bold whitespace-nowrap transition-colors duration-150 hover:bg-[var(--pt-accent-hover)]"
          style={{
            backgroundColor: 'var(--pt-accent)',
            color: 'var(--pt-accent-text)',
            borderRadius: 'var(--pt-radius-sm)',
          }}
        >
          <Plus size={14} strokeWidth={2.5} />
          {t('detail.notes.addBtn')}
        </button>
      </div>

      {/* Inline Create / Edit Form */}
      {isFormOpen ? (
        <form onSubmit={handleSubmit} className="pt-card-accent p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold" style={{ color: 'var(--pt-accent)' }}>
              {editingNoteId !== null
                ? t('detail.notes.editFormTitle')
                : t('detail.notes.newFormTitle')}
            </span>
            <button
              type="button"
              onClick={resetForm}
              aria-label={t('common.closeForm')}
              className="p-1 hover:bg-[var(--pt-surface-3)]"
              style={{ borderRadius: '3px', color: 'var(--pt-muted)' }}
            >
              <X size={14} />
            </button>
          </div>

          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={t('detail.notes.titlePlaceholder')}
            className="h-9 w-full px-3 text-sm focus:border-[var(--pt-accent)] focus:outline-none"
            style={{
              backgroundColor: 'var(--pt-surface-2)',
              border: '1px solid var(--pt-border)',
              borderRadius: 'var(--pt-radius-sm)',
              color: 'var(--pt-text)',
            }}
          />

          <textarea
            rows={4}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder={t('detail.notes.contentPlaceholder')}
            className="w-full resize-y px-3 py-2 text-sm leading-relaxed focus:border-[var(--pt-accent)] focus:outline-none"
            style={{
              backgroundColor: 'var(--pt-surface-2)',
              border: '1px solid var(--pt-border)',
              borderRadius: 'var(--pt-radius-sm)',
              color: 'var(--pt-text)',
            }}
          />

          {availableTags.length > 0 ? (
            <div className="space-y-1.5">
              <div className="text-[11px]" style={{ color: 'var(--pt-muted)' }}>
                {t('detail.notes.tagsOptional')}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {availableTags.map((tag) => {
                  const active = selectedTagIds.includes(tag.id);
                  return (
                    <button
                      key={tag.id}
                      type="button"
                      onClick={() => toggleTagId(tag.id)}
                      className="inline-flex items-center gap-1.5 px-2 py-1 text-[11px] font-medium transition-colors duration-150"
                      style={{
                        borderRadius: 'var(--pt-radius-sm)',
                        backgroundColor: active
                          ? 'var(--pt-accent-soft)'
                          : 'var(--pt-surface-2)',
                        border: `1px solid ${
                          active
                            ? 'var(--pt-accent-border)'
                            : 'var(--pt-border)'
                        }`,
                        color: active ? 'var(--pt-accent)' : 'var(--pt-muted)',
                      }}
                    >
                      <span
                        className="h-1.5 w-1.5 rounded-full"
                        style={{ backgroundColor: tag.colorHex || 'var(--pt-accent)' }}
                      />
                      {tag.name}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={resetForm}
              className="h-8 px-3 text-xs font-medium hover:bg-[var(--pt-surface-3)]"
              style={{
                backgroundColor: 'var(--pt-surface-2)',
                border: '1px solid var(--pt-border)',
                borderRadius: 'var(--pt-radius-sm)',
                color: 'var(--pt-text)',
              }}
            >
              {t('common.cancel')}
            </button>
            <button
              type="submit"
              className="h-8 px-3.5 text-xs font-bold"
              style={{
                backgroundColor: 'var(--pt-accent)',
                color: 'var(--pt-accent-text)',
                borderRadius: 'var(--pt-radius-sm)',
              }}
            >
              {editingNoteId !== null ? t('common.save') : t('common.add')}
            </button>
          </div>
        </form>
      ) : null}

      {/* Notes List / Empty State */}
      {itemNotes.length === 0 ? (
        <div className="pt-card flex flex-col items-center px-6 py-10 text-center">
          <FileText size={24} style={{ color: 'var(--pt-muted)', opacity: 0.7 }} />
          <p className="mt-3 text-sm font-medium" style={{ color: 'var(--pt-text)' }}>
            {totalForItem === 0
              ? t('detail.notes.emptyTitle')
              : t('detail.notes.emptySearchTitle')}
          </p>
          <p className="mt-1 text-xs" style={{ color: 'var(--pt-muted)' }}>
            {totalForItem === 0
              ? t('detail.notes.emptyDesc')
              : t('detail.notes.emptySearchDesc')}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {itemNotes.map((note) => {
            const tagIds = noteTagsMap.get(note.id) ?? [];
            const tags = tagIds
              .map((id) => tagsById.get(id))
              .filter((t): t is NonNullable<typeof t> => Boolean(t));

            return (
              <article key={note.id} className="pt-card p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h4
                      className="text-sm font-semibold"
                      style={{ color: 'var(--pt-text)' }}
                    >
                      {note.title}
                    </h4>
                    <span
                      className="font-mono-tech text-[11px]"
                      style={{ color: 'var(--pt-muted)' }}
                    >
                      {new Intl.DateTimeFormat(dateLocale, {
                        day: '2-digit',
                        month: '2-digit',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      }).format(new Date(note.updatedAt))}
                    </span>
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEditForm(note)}
                      aria-label={t('detail.notes.editAria', { title: note.title })}
                      className="flex h-7 w-7 items-center justify-center transition-colors duration-150 hover:bg-[var(--pt-surface-3)]"
                      style={{
                        borderRadius: 'var(--pt-radius-sm)',
                        color: 'var(--pt-muted)',
                      }}
                    >
                      <Pencil size={13} />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDelete(note)}
                      aria-label={t('detail.notes.deleteAria', { title: note.title })}
                      className="flex h-7 w-7 items-center justify-center transition-colors duration-150 hover:bg-[var(--pt-surface-3)]"
                      style={{
                        borderRadius: 'var(--pt-radius-sm)',
                        color: 'var(--pt-status-dropped)',
                      }}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>

                {note.content ? (
                  <p
                    className="mt-2.5 text-sm leading-relaxed whitespace-pre-wrap"
                    style={{ color: 'var(--pt-text)' }}
                  >
                    {note.content}
                  </p>
                ) : null}

                {tags.length > 0 ? (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {tags.map((tag) => (
                      <span
                        key={tag.id}
                        className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px]"
                        style={{
                          backgroundColor: 'var(--pt-surface-2)',
                          border: `1px solid ${tag.colorHex || 'var(--pt-border)'}`,
                          borderRadius: '3px',
                          color: 'var(--pt-text)',
                        }}
                      >
                        <span
                          className="h-1.5 w-1.5 rounded-full"
                          style={{ backgroundColor: tag.colorHex || 'var(--pt-accent)' }}
                        />
                        {tag.name}
                      </span>
                    ))}
                  </div>
                ) : null}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
