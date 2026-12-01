import React, { useMemo, useState } from 'react';
import {
  Edit2,
  GitMerge,
  Plus,
  Search,
  Tag as TagIcon,
  Trash2,
} from 'lucide-react';
import { TagModal } from '../components/tags/TagModal';
import { CustomSelect } from '../components/ui/CustomSelect';
import { useApp } from '../context/AppContext';
import { useI18n } from '../i18n';
import { Tag, TagCategory } from '../types/schema';
import { buildActivityLogEntry } from '../utils/mediaHelpers';
import {
  deleteTagCascadeInDatabase,
  mergeTagsInDatabase,
} from '../utils/tasteProfileCalculator';

export const TagManagerView: React.FC = () => {
  const { db, updateDatabase, showToast, confirm } = useApp();
  const { t, lang, tagCategoryLabel } = useI18n();

  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | TagCategory>(
    'ALL',
  );

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTag, setEditingTag] = useState<Tag | null>(null);

  const [mergingSourceTagId, setMergingSourceTagId] = useState<number | null>(
    null,
  );
  const [mergeTargetTagIdStr, setMergeTargetTagIdStr] = useState<string>('');

  const usageMap = useMemo(() => {
    const map = new Map<number, number>();
    const bump = (id: number) => map.set(id, (map.get(id) || 0) + 1);
    db.itemTags.forEach((l) => bump(l.tagId));
    db.noteTags.forEach((l) => bump(l.tagId));
    db.tipTags.forEach((l) => bump(l.tagId));
    db.characterTags.forEach((l) => bump(l.tagId));
    return map;
  }, [db.itemTags, db.noteTags, db.tipTags, db.characterTags]);

  const filteredTags = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return db.tags
      .filter((tag) => {
        if (categoryFilter !== 'ALL' && tag.category !== categoryFilter) {
          return false;
        }
        if (q && !tag.name.toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) => {
        const diff = (usageMap.get(b.id) || 0) - (usageMap.get(a.id) || 0);
        if (diff !== 0) return diff;
        return a.name.localeCompare(b.name, lang);
      });
  }, [db.tags, searchQuery, categoryFilter, usageMap, lang]);

  const handleSaveTag = async (tag: Tag) => {
    const isEditing = Boolean(editingTag);
    await updateDatabase((prev) => {
      const exists = prev.tags.some((existing) => existing.id === tag.id);
      const nextTags = exists
        ? prev.tags.map((existing) => (existing.id === tag.id ? tag : existing))
        : [...prev.tags, tag];
      const logEntry = buildActivityLogEntry(prev.activityLogs, {
        eventType: exists ? 'TAG_UPDATED' : 'TAG_CREATED',
        targetId: tag.id,
        targetTitle: tag.name,
        newValue: tag.name,
        description: exists
          ? `Оновлено тег «#${tag.name}»`
          : `Створено тег «#${tag.name}»`,
      });
      return {
        ...prev,
        tags: nextTags,
        activityLogs: [...prev.activityLogs, logEntry],
      };
    });
    showToast(
      'success',
      isEditing
        ? t('toasts.tagUpdated', { name: tag.name })
        : t('toasts.tagCreated', { name: tag.name }),
    );
  };

  const handleMergeTag = async (sourceTag: Tag) => {
    const targetId = Number(mergeTargetTagIdStr);
    const targetTag = db.tags.find((x) => x.id === targetId);
    if (!targetTag || targetTag.id === sourceTag.id) return;

    await updateDatabase((prev) =>
      mergeTagsInDatabase(prev, sourceTag, targetTag),
    );
    setMergingSourceTagId(null);
    setMergeTargetTagIdStr('');
    showToast(
      'success',
      t('toasts.tagMerged', {
        source: sourceTag.name,
        target: targetTag.name,
      }),
    );
  };

  const handleConfirmDelete = async (target: Tag) => {
    const ok = await confirm({
      title: t('tags.deleteTitle'),
      message: t('tags.deleteMessage', { name: target.name }),
      confirmLabel: t('common.delete'),
      cancelLabel: t('common.cancel'),
      tone: 'danger',
    });
    if (!ok) return;

    await updateDatabase((prev) => deleteTagCascadeInDatabase(prev, target));
    showToast('info', t('toasts.tagDeleted', { name: target.name }));
  };

  const categoryOptions = [
    { value: 'ALL', label: t('tags.allCategories') },
    { value: 'PROJECT', label: tagCategoryLabel('PROJECT') },
    { value: 'RELATION', label: tagCategoryLabel('RELATION') },
  ];

  return (
    <div className="space-y-5 p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <TagIcon
              className="h-5 w-5"
              style={{ color: 'var(--pt-accent)' }}
            />
            <h1
              className="text-xl font-bold"
              style={{ color: 'var(--pt-text)' }}
            >
              {t('tags.title')}
            </h1>
            <span
              className="font-mono-tech rounded-[3px] border px-2 py-0.5 text-xs"
              style={{
                backgroundColor: 'var(--pt-surface)',
                borderColor: 'var(--pt-border)',
                color: 'var(--pt-muted)',
              }}
            >
              {filteredTags.length} / {db.tags.length}
            </span>
          </div>
          <p className="mt-1 text-xs" style={{ color: 'var(--pt-muted)' }}>
            {t('tags.subtitle')}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingTag(null);
            setIsModalOpen(true);
          }}
          className="inline-flex items-center gap-2 rounded-[4px] px-3.5 py-2 text-xs font-semibold"
          style={{
            backgroundColor: 'var(--pt-accent)',
            color: 'var(--pt-accent-text)',
          }}
        >
          <Plus className="h-4 w-4" />
          {t('tags.addBtn')}
        </button>
      </div>

      <div
        className="grid grid-cols-1 gap-3 rounded-[4px] border p-3 md:grid-cols-2"
        style={{
          backgroundColor: 'var(--pt-surface)',
          borderColor: 'var(--pt-border)',
        }}
      >
        <div className="relative">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2"
            style={{ color: 'var(--pt-muted)' }}
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t('tags.searchPlaceholder')}
            className="w-full rounded-[4px] border py-1.5 pr-3 pl-8 text-xs outline-none"
            style={{
              backgroundColor: 'var(--pt-bg)',
              borderColor: 'var(--pt-border)',
              color: 'var(--pt-text)',
            }}
          />
        </div>

        <CustomSelect
          value={categoryFilter}
          onChange={(v) => setCategoryFilter(v as 'ALL' | TagCategory)}
          options={categoryOptions}
        />
      </div>

      {filteredTags.length === 0 ? (
        <div
          className="flex flex-col items-center justify-center rounded-[4px] border py-16 text-center"
          style={{
            backgroundColor: 'var(--pt-surface)',
            borderColor: 'var(--pt-border)',
          }}
        >
          <TagIcon
            className="mb-3 h-10 w-10 opacity-30"
            style={{ color: 'var(--pt-muted)' }}
          />
          <h3
            className="text-sm font-semibold"
            style={{ color: 'var(--pt-text)' }}
          >
            {db.tags.length === 0
              ? t('tags.emptyAllTitle')
              : t('tags.emptyFilteredTitle')}
          </h3>
          <p
            className="mt-1 max-w-md text-xs"
            style={{ color: 'var(--pt-muted)' }}
          >
            {db.tags.length === 0
              ? t('tags.emptyAllDesc')
              : t('tags.emptyFilteredDesc')}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {filteredTags.map((tag) => {
            const count = usageMap.get(tag.id) || 0;
            const isMerging = mergingSourceTagId === tag.id;
            const mergeOptions = db.tags
              .filter((x) => x.id !== tag.id)
              .map((x) => ({
                value: String(x.id),
                label: `#${x.name} (${usageMap.get(x.id) || 0})`,
              }));

            return (
              <div
                key={tag.id}
                className="space-y-3 rounded-[4px] border p-4"
                style={{
                  backgroundColor: 'var(--pt-surface)',
                  borderColor: 'var(--pt-border)',
                }}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span
                      className="h-3.5 w-3.5 shrink-0 rounded-[3px]"
                      style={{
                        backgroundColor: tag.colorHex || 'var(--pt-accent)',
                      }}
                    />
                    <div>
                      <h3
                        className="text-sm font-bold"
                        style={{ color: 'var(--pt-text)' }}
                      >
                        #{tag.name}
                      </h3>
                      <div className="mt-0.5 flex items-center gap-2 text-[11px]">
                        <span style={{ color: 'var(--pt-muted)' }}>
                          {tagCategoryLabel(tag.category)}
                        </span>
                        <span
                          className="font-mono-tech"
                          style={{ color: 'var(--pt-accent)' }}
                        >
                          {t('tags.usageCount', { count })}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingTag(tag);
                        setIsModalOpen(true);
                      }}
                      className="rounded-[4px] p-1.5 hover:bg-white/5"
                      style={{ color: 'var(--pt-muted)' }}
                      title={t('common.edit')}
                    >
                      <Edit2 className="h-3.5 w-3.5" />
                    </button>
                    {mergeOptions.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setMergingSourceTagId(isMerging ? null : tag.id);
                          setMergeTargetTagIdStr(mergeOptions[0]?.value || '');
                        }}
                        className="rounded-[4px] p-1.5 hover:bg-white/5"
                        style={{ color: 'var(--pt-muted)' }}
                        title={t('tags.mergeTooltip')}
                      >
                        <GitMerge className="h-3.5 w-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleConfirmDelete(tag)}
                      className="rounded-[4px] p-1.5 text-red-400 hover:bg-red-500/10"
                      title={t('common.delete')}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {isMerging && (
                  <div
                    className="space-y-2 rounded-[4px] border p-2.5"
                    style={{
                      backgroundColor: 'var(--pt-bg)',
                      borderColor: 'var(--pt-accent-border)',
                    }}
                  >
                    <div
                      className="text-[11px] font-medium"
                      style={{ color: 'var(--pt-muted)' }}
                    >
                      {t('tags.mergeIntoLabel')}
                    </div>
                    <div className="flex gap-2">
                      <div className="flex-1">
                        <CustomSelect
                          value={mergeTargetTagIdStr}
                          onChange={setMergeTargetTagIdStr}
                          options={mergeOptions}
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleMergeTag(tag)}
                        className="rounded-[4px] px-3 py-1.5 text-xs font-semibold"
                        style={{
                          backgroundColor: 'var(--pt-accent)',
                          color: 'var(--pt-accent-text)',
                        }}
                      >
                        {t('tags.mergeConfirmBtn')}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <TagModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        initialTag={editingTag}
        allTags={db.tags}
        onSave={handleSaveTag}
      />
    </div>
  );
};
