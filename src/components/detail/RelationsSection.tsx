import { ArrowRight, GitBranch, Plus, Trash2, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { useI18n } from '../../i18n';
import type { MediaItem, MediaRelation } from '../../types/schema';
import { buildActivityLogEntry, getNextId } from '../../utils/mediaHelpers';
import { MediaCover } from '../library/MediaItemCard';
import { CustomSelect, type CustomSelectOption } from '../ui/CustomSelect';

export const RELATION_TYPES = [
  'Сиквел',
  'Пріквел',
  'Адаптація',
  'Першоджерело',
  'Спін-оф',
  'Один всесвіт',
] as const;

interface RelationsSectionProps {
  item: MediaItem;
}

export function RelationsSection({ item }: RelationsSectionProps) {
  const { db, updateDatabase, openItemDetail, showToast, confirm } = useApp();
  const { lang, t, mediaTypeSingular, statusLabel, relationLabel } = useI18n();

  const [isAdding, setIsAdding] = useState(false);
  const [relationType, setRelationType] = useState<string>(RELATION_TYPES[0]);
  const [targetIdStr, setTargetIdStr] = useState<string>('');

  const itemsById = useMemo(
    () => new Map(db.items.map((entry) => [entry.id, entry])),
    [db.items],
  );

  const relationTypeOptions = useMemo<CustomSelectOption<string>[]>(
    () =>
      RELATION_TYPES.map((type) => ({
        value: type,
        label: relationLabel(type),
      })),
    [relationLabel],
  );

  const candidateItems = useMemo(() => {
    return db.items
      .filter((other) => other.id !== item.id)
      .sort((a, b) => a.title.localeCompare(b.title, lang));
  }, [db.items, item.id, lang]);

  const targetOptions = useMemo<CustomSelectOption<string>[]>(
    () =>
      candidateItems.map((other) => ({
        value: String(other.id),
        label: other.title,
        meta: mediaTypeSingular(other.mediaType),
      })),
    [candidateItems, mediaTypeSingular],
  );

  const linkedRelations = useMemo(() => {
    return db.mediaRelations
      .filter(
        (rel) => rel.sourceItemId === item.id || rel.targetItemId === item.id,
      )
      .map((rel) => {
        const isOutgoing = rel.sourceItemId === item.id;
        const otherId = isOutgoing ? rel.targetItemId : rel.sourceItemId;
        const otherItem = itemsById.get(otherId) ?? null;
        return { rel, isOutgoing, otherItem };
      })
      .filter(
        (entry): entry is { rel: MediaRelation; isOutgoing: boolean; otherItem: MediaItem } =>
          entry.otherItem !== null,
      )
      .sort((a, b) => b.rel.createdAt - a.rel.createdAt);
  }, [db.mediaRelations, item.id, itemsById]);

  const handleCreateRelation = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetId = Number(targetIdStr);
    if (!Number.isFinite(targetId) || targetId <= 0) {
      showToast(
        'warning',
        t('detail.relations.selectTitleWarn'),
        t('detail.relations.selectTitleWarnDesc'),
      );
      return;
    }

    const targetItem = itemsById.get(targetId);
    if (!targetItem) return;

    const duplicate = db.mediaRelations.some(
      (rel) =>
        rel.sourceItemId === item.id &&
        rel.targetItemId === targetId &&
        rel.relationType === relationType,
    );
    if (duplicate) {
      showToast(
        'warning',
        t('detail.relations.duplicateTitle'),
        t('detail.relations.duplicateDesc', {
          source: item.title,
          type: relationLabel(relationType),
          target: targetItem.title,
        }),
      );
      return;
    }

    const now = Date.now();
    await updateDatabase((prev) => {
      const newRel: MediaRelation = {
        id: getNextId(prev.mediaRelations),
        sourceItemId: item.id,
        targetItemId: targetId,
        relationType,
        createdAt: now,
      };
      const logEntry = buildActivityLogEntry(prev.activityLogs, {
        eventType: 'RELATION_ADDED',
        targetId: item.id,
        targetTitle: item.title,
        newValue: `${relationType}: ${targetItem.title}`,
        description: `Додано зв’язок «${relationType}» між «${item.title}» та «${targetItem.title}».`,
      });
      return {
        ...prev,
        mediaRelations: [...prev.mediaRelations, newRel],
        items: prev.items.map((it) =>
          it.id === item.id ? { ...it, updatedAt: now } : it,
        ),
        activityLogs: [...prev.activityLogs, logEntry],
      };
    });

    setTargetIdStr('');
    setIsAdding(false);
    showToast(
      'success',
      t('detail.relations.addedTitle'),
      `${relationLabel(relationType)} → «${targetItem.title}».`,
    );
  };

  const handleDeleteRelation = async (rel: MediaRelation, otherTitle: string) => {
    const ok = await confirm({
      title: t('detail.relations.deleteConfirmTitle'),
      message: t('detail.relations.deleteConfirmMsg', {
        type: relationLabel(rel.relationType),
        title: otherTitle,
      }),
      confirmLabel: t('common.delete'),
      cancelLabel: t('common.cancel'),
      tone: 'danger',
    });
    if (!ok) return;

    const now = Date.now();
    await updateDatabase((prev) => ({
      ...prev,
      mediaRelations: prev.mediaRelations.filter((r) => r.id !== rel.id),
      items: prev.items.map((it) =>
        it.id === item.id ? { ...it, updatedAt: now } : it,
      ),
    }));
    showToast(
      'info',
      t('detail.relations.deletedTitle'),
      t('detail.relations.deletedDesc', { title: otherTitle }),
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs" style={{ color: 'var(--pt-muted)' }}>
          {t('detail.relations.subtitle')}
        </p>

        <button
          type="button"
          onClick={() => {
            if (candidateItems.length === 0) {
              showToast(
                'info',
                t('detail.relations.noOtherItemsTitle'),
                t('detail.relations.noOtherItemsDesc'),
              );
              return;
            }
            setTargetIdStr(String(candidateItems[0].id));
            setIsAdding((prev) => !prev);
          }}
          className="flex h-9 shrink-0 items-center gap-1.5 px-3.5 text-xs font-bold whitespace-nowrap transition-colors duration-150 hover:bg-[var(--pt-accent-hover)]"
          style={{
            backgroundColor: 'var(--pt-accent)',
            color: 'var(--pt-accent-text)',
            borderRadius: 'var(--pt-radius-sm)',
          }}
        >
          <Plus size={14} strokeWidth={2.5} />
          {t('detail.relations.addBtn')}
        </button>
      </div>

      {isAdding ? (
        <form onSubmit={handleCreateRelation} className="pt-card-accent p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold" style={{ color: 'var(--pt-accent)' }}>
              {t('detail.relations.formTitle', { title: item.title })}
            </span>
            <button
              type="button"
              onClick={() => setIsAdding(false)}
              aria-label={t('common.closeForm')}
              className="p-1 hover:bg-[var(--pt-surface-3)]"
              style={{ borderRadius: '3px', color: 'var(--pt-muted)' }}
            >
              <X size={14} />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <CustomSelect
              label={t('detail.relations.typeLabel')}
              options={relationTypeOptions}
              value={relationType}
              onChange={setRelationType}
            />
            <CustomSelect
              label={t('detail.relations.targetLabel')}
              options={targetOptions}
              value={targetIdStr}
              onChange={setTargetIdStr}
              placeholder={t('detail.relations.targetPlaceholder')}
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setIsAdding(false)}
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
              {t('detail.relations.saveBtn')}
            </button>
          </div>
        </form>
      ) : null}

      {linkedRelations.length === 0 ? (
        <div className="pt-card flex flex-col items-center px-6 py-10 text-center">
          <GitBranch size={24} style={{ color: 'var(--pt-muted)', opacity: 0.7 }} />
          <p className="mt-3 text-sm font-medium" style={{ color: 'var(--pt-text)' }}>
            {t('detail.relations.emptyTitle')}
          </p>
          <p className="mt-1 text-xs" style={{ color: 'var(--pt-muted)' }}>
            {t('detail.relations.emptyDesc')}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {linkedRelations.map(({ rel, isOutgoing, otherItem }) => {
            return (
              <div
                key={rel.id}
                className="pt-card flex items-center gap-3 p-3 transition-colors duration-150 hover:border-[var(--pt-accent-border)]"
              >
                <button
                  type="button"
                  onClick={() => openItemDetail(otherItem.id)}
                  className="flex min-w-0 flex-1 items-center gap-3 text-left"
                >
                  <div
                    className="h-14 w-11 shrink-0 overflow-hidden"
                    style={{
                      borderRadius: '3px',
                      border: '1px solid var(--pt-border)',
                    }}
                  >
                    <MediaCover item={otherItem} iconSize={16} />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                      <span
                        className="font-mono-tech px-1.5 py-0.5 font-semibold"
                        style={{
                          backgroundColor: 'var(--pt-accent-soft)',
                          border: '1px solid var(--pt-accent-border)',
                          borderRadius: '3px',
                          color: 'var(--pt-accent)',
                        }}
                      >
                        {relationLabel(rel.relationType)}
                      </span>
                      <span style={{ color: 'var(--pt-muted)' }}>
                        {isOutgoing
                          ? t('detail.relations.outgoing')
                          : t('detail.relations.incoming')}{' '}
                        · {mediaTypeSingular(otherItem.mediaType)}
                      </span>
                    </div>

                    <div
                      className="mt-1 truncate text-sm font-semibold hover:text-[var(--pt-accent-ink)]"
                      style={{ color: 'var(--pt-text)' }}
                    >
                      {otherItem.title}
                    </div>
                    <div
                      className="truncate text-[11px]"
                      style={{ color: 'var(--pt-muted)' }}
                    >
                      {statusLabel(otherItem.status)}
                      {otherItem.releaseYear ? ` · ${otherItem.releaseYear}` : ''}
                    </div>
                  </div>

                  <ArrowRight
                    size={14}
                    className="shrink-0"
                    style={{ color: 'var(--pt-muted)' }}
                  />
                </button>

                <button
                  type="button"
                  onClick={() => void handleDeleteRelation(rel, otherItem.title)}
                  aria-label={t('detail.relations.deleteAria', {
                    title: otherItem.title,
                  })}
                  className="flex h-8 w-8 shrink-0 items-center justify-center transition-colors duration-150 hover:bg-[var(--pt-surface-3)]"
                  style={{
                    borderRadius: 'var(--pt-radius-sm)',
                    color: 'var(--pt-status-dropped)',
                  }}
                >
                  <Trash2 size={13} />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
