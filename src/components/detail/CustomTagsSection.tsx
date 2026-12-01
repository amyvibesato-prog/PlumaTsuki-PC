import { Plus, Tag as TagIcon, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { useI18n } from '../../i18n';
import type { MediaItem, Tag } from '../../types/schema';
import { buildActivityLogEntry, getNextId } from '../../utils/mediaHelpers';

const TAG_COLOR_PRESETS = [
  '#84CC16',
  '#38BDF8',
  '#34D399',
  '#FBBF24',
  '#FB923C',
  '#F87171',
  '#A855F7',
  '#94A3B8',
];

interface CustomTagsSectionProps {
  item: MediaItem;
}

export function CustomTagsSection({ item }: CustomTagsSectionProps) {
  const { db, updateDatabase, showToast } = useApp();
  const { lang, t } = useI18n();
  const [newTagName, setNewTagName] = useState('');
  const [newTagColor, setNewTagColor] = useState(TAG_COLOR_PRESETS[0]);
  const [isAdding, setIsAdding] = useState(false);

  const attachedTagIds = useMemo(() => {
    return new Set(
      db.itemTags
        .filter((link) => link.itemId === item.id)
        .map((link) => link.tagId),
    );
  }, [db.itemTags, item.id]);

  const projectTags = useMemo(() => {
    return db.tags
      .filter((t) => t.category === 'PROJECT')
      .sort((a, b) => a.name.localeCompare(b.name, lang));
  }, [db.tags, lang]);

  const attachedTags = useMemo(
    () => projectTags.filter((tag) => attachedTagIds.has(tag.id)),
    [projectTags, attachedTagIds],
  );

  const unattachedTags = useMemo(
    () => projectTags.filter((tag) => !attachedTagIds.has(tag.id)),
    [projectTags, attachedTagIds],
  );

  const handleAttachTag = async (tag: Tag) => {
    await updateDatabase((prev) => {
      const exists = prev.itemTags.some(
        (l) => l.itemId === item.id && l.tagId === tag.id,
      );
      if (exists) return prev;
      const now = Date.now();
      return {
        ...prev,
        itemTags: [...prev.itemTags, { itemId: item.id, tagId: tag.id }],
        items: prev.items.map((it) =>
          it.id === item.id ? { ...it, updatedAt: now } : it,
        ),
      };
    });
  };

  const handleDetachTag = async (tag: Tag) => {
    await updateDatabase((prev) => {
      const now = Date.now();
      return {
        ...prev,
        itemTags: prev.itemTags.filter(
          (l) => !(l.itemId === item.id && l.tagId === tag.id),
        ),
        items: prev.items.map((it) =>
          it.id === item.id ? { ...it, updatedAt: now } : it,
        ),
      };
    });
  };

  const handleCreateAndAttachTag = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newTagName.trim();
    if (!trimmed) return;

    const existing = db.tags.find(
      (t) =>
        t.category === 'PROJECT' &&
        t.name.toLowerCase() === trimmed.toLowerCase(),
    );

    if (existing) {
      await handleAttachTag(existing);
      setNewTagName('');
      setIsAdding(false);
      showToast(
        'info',
        t('detail.tags.attachedExistingTitle'),
        t('detail.tags.attachedExistingDesc', { name: existing.name }),
      );
      return;
    }

    await updateDatabase((prev) => {
      const now = Date.now();
      const newTag: Tag = {
        id: getNextId(prev.tags),
        name: trimmed,
        category: 'PROJECT',
        colorHex: newTagColor,
        createdAt: now,
        updatedAt: now,
      };
      const logEntry = buildActivityLogEntry(prev.activityLogs, {
        eventType: 'TAG_CREATED',
        targetId: item.id,
        targetTitle: item.title,
        newValue: trimmed,
        description: `Створено й прикріплено тег «${trimmed}» до «${item.title}».`,
      });
      return {
        ...prev,
        tags: [...prev.tags, newTag],
        itemTags: [...prev.itemTags, { itemId: item.id, tagId: newTag.id }],
        items: prev.items.map((it) =>
          it.id === item.id ? { ...it, updatedAt: now } : it,
        ),
        activityLogs: [...prev.activityLogs, logEntry],
      };
    });

    setNewTagName('');
    setIsAdding(false);
    showToast(
      'success',
      t('detail.tags.createdTitle'),
      t('detail.tags.createdDesc', { name: trimmed }),
    );
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold" style={{ color: 'var(--pt-text)' }}>
          <TagIcon size={13} style={{ color: 'var(--pt-accent)' }} />
          <span>{t('detail.tags.title')}</span>
        </div>

        <button
          type="button"
          onClick={() => setIsAdding((prev) => !prev)}
          className="inline-flex h-7 items-center gap-1 px-2 text-[11px] font-medium whitespace-nowrap transition-colors duration-150 hover:bg-[var(--pt-surface-3)]"
          style={{
            backgroundColor: 'var(--pt-surface-2)',
            border: '1px solid var(--pt-border)',
            borderRadius: 'var(--pt-radius-sm)',
            color: 'var(--pt-text)',
          }}
        >
          <Plus size={12} style={{ color: 'var(--pt-accent)' }} />
          {t('detail.tags.newTagBtn')}
        </button>
      </div>

      {/* Attached tags */}
      {attachedTags.length > 0 ? (
        <div className="flex flex-wrap gap-1.5">
          {attachedTags.map((tag) => (
            <span
              key={tag.id}
              className="inline-flex items-center gap-1.5 px-2 py-1 text-xs font-medium"
              style={{
                backgroundColor: 'var(--pt-surface-2)',
                border: `1px solid ${tag.colorHex || 'var(--pt-border)'}`,
                borderRadius: 'var(--pt-radius-sm)',
                color: 'var(--pt-text)',
              }}
            >
              <span
                className="h-2 w-2 shrink-0 rounded-full"
                style={{ backgroundColor: tag.colorHex || 'var(--pt-accent)' }}
              />
              <span>{tag.name}</span>
              <button
                type="button"
                onClick={() => void handleDetachTag(tag)}
                aria-label={t('detail.tags.detachAria', { name: tag.name })}
                className="ml-0.5 opacity-70 transition-opacity hover:opacity-100"
              >
                <X size={12} />
              </button>
            </span>
          ))}
        </div>
      ) : (
        <p className="text-xs" style={{ color: 'var(--pt-muted)' }}>
          {t('detail.tags.noneAttached')}
        </p>
      )}

      {/* Available existing tags to attach */}
      {unattachedTags.length > 0 ? (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px]" style={{ color: 'var(--pt-muted)' }}>
            {t('detail.tags.addExisting')}
          </span>
          {unattachedTags.map((tag) => (
            <button
              key={tag.id}
              type="button"
              onClick={() => void handleAttachTag(tag)}
              className="inline-flex items-center gap-1.5 px-2 py-0.5 text-[11px] transition-colors duration-150 hover:bg-[var(--pt-surface-3)]"
              style={{
                backgroundColor: 'var(--pt-surface-2)',
                border: '1px solid var(--pt-border)',
                borderRadius: 'var(--pt-radius-sm)',
                color: 'var(--pt-muted)',
              }}
            >
              <span
                className="h-1.5 w-1.5 rounded-full"
                style={{ backgroundColor: tag.colorHex || 'var(--pt-accent)' }}
              />
              + {tag.name}
            </button>
          ))}
        </div>
      ) : null}

      {/* Quick create form */}
      {isAdding ? (
        <form
          onSubmit={handleCreateAndAttachTag}
          className="space-y-2.5 p-3"
          style={{
            backgroundColor: 'var(--pt-bg-chrome)',
            border: '1px solid var(--pt-border)',
            borderRadius: 'var(--pt-radius-sm)',
          }}
        >
          <div className="flex gap-2">
            <input
              type="text"
              value={newTagName}
              onChange={(e) => setNewTagName(e.target.value)}
              placeholder={t('detail.tags.namePlaceholder')}
              className="h-8 flex-1 px-2.5 text-xs focus:border-[var(--pt-accent)] focus:outline-none"
              style={{
                backgroundColor: 'var(--pt-surface-2)',
                border: '1px solid var(--pt-border)',
                borderRadius: 'var(--pt-radius-sm)',
                color: 'var(--pt-text)',
              }}
            />
            <button
              type="submit"
              disabled={!newTagName.trim()}
              className="h-8 px-3 text-xs font-semibold whitespace-nowrap disabled:opacity-45"
              style={{
                backgroundColor: 'var(--pt-accent)',
                color: 'var(--pt-accent-text)',
                borderRadius: 'var(--pt-radius-sm)',
              }}
            >
              {t('detail.tags.createBtn')}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px]" style={{ color: 'var(--pt-muted)' }}>
              {t('detail.tags.colorLabel')}
            </span>
            {TAG_COLOR_PRESETS.map((hex) => {
              const selected = newTagColor === hex;
              return (
                <button
                  key={hex}
                  type="button"
                  onClick={() => setNewTagColor(hex)}
                  aria-label={t('detail.tags.pickColorAria', { hex })}
                  className="h-5 w-5 rounded-full transition-transform duration-100"
                  style={{
                    backgroundColor: hex,
                    border: selected
                      ? '2px solid var(--pt-text)'
                      : '1px solid var(--pt-border-strong)',
                    transform: selected ? 'scale(1.12)' : 'scale(1)',
                  }}
                />
              );
            })}
          </div>
        </form>
      ) : null}
    </div>
  );
}
