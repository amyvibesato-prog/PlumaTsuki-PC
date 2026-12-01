import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Edit2,
  Film,
  GripVertical,
  ListOrdered,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { AddPlayOrderItemModal } from '../components/playorder/AddPlayOrderItemModal';
import { PlayOrderGroupModal } from '../components/playorder/PlayOrderGroupModal';
import { useApp } from '../context/AppContext';
import { useI18n } from '../i18n';
import { PlayOrderGroup, PlayOrderItem } from '../types/schema';
import {
  buildActivityLogEntry,
  deletePlayOrderGroupCascade,
  getNextId,
  isCompletedStatus,
  resolveSafeCoverUrl,
} from '../utils/mediaHelpers';

export const PlayOrderView: React.FC = () => {
  const { db, updateDatabase, openItemDetail, showToast, confirm } = useApp();
  const { t, mediaTypeSingular, statusLabel } = useI18n();

  const [selectedGroupId, setSelectedGroupId] = useState<number | null>(
    () => db.playOrderGroups[0]?.id ?? null,
  );
  const [isGroupModalOpen, setIsGroupModalOpen] = useState(false);
  const [editingGroup, setEditingGroup] = useState<PlayOrderGroup | null>(null);
  const [isAddItemModalOpen, setIsAddItemModalOpen] = useState(false);
  const [draggedItemId, setDraggedItemId] = useState<number | null>(null);
  const [editingNoteItemId, setEditingNoteItemId] = useState<number | null>(
    null,
  );
  const [noteDraft, setNoteDraft] = useState('');

  const itemsById = useMemo(
    () => new Map(db.items.map((i) => [i.id, i])),
    [db.items],
  );

  const activeGroup = useMemo(() => {
    if (selectedGroupId !== null) {
      const found = db.playOrderGroups.find((g) => g.id === selectedGroupId);
      if (found) return found;
    }
    return db.playOrderGroups[0] || null;
  }, [db.playOrderGroups, selectedGroupId]);

  const activeGroupItems = useMemo(() => {
    if (!activeGroup) return [];
    return db.playOrderItems
      .filter((pi) => pi.groupId === activeGroup.id)
      .sort((a, b) => a.position - b.position);
  }, [db.playOrderItems, activeGroup]);

  const groupProgressMap = useMemo(() => {
    const map = new Map<number, { total: number; completed: number }>();
    db.playOrderGroups.forEach((g) => {
      const entries = db.playOrderItems.filter((pi) => pi.groupId === g.id);
      let completed = 0;
      entries.forEach((e) => {
        const media = itemsById.get(e.mediaItemId);
        if (media && isCompletedStatus(media.status)) {
          completed++;
        }
      });
      map.set(g.id, { total: entries.length, completed });
    });
    return map;
  }, [db.playOrderGroups, db.playOrderItems, itemsById]);

  const handleSaveGroup = async (group: PlayOrderGroup) => {
    const isEditing = Boolean(editingGroup);
    await updateDatabase((prev) => {
      const exists = prev.playOrderGroups.some((g) => g.id === group.id);
      const nextGroups = exists
        ? prev.playOrderGroups.map((g) => (g.id === group.id ? group : g))
        : [...prev.playOrderGroups, group];

      const logEntry = buildActivityLogEntry(prev.activityLogs, {
        eventType: exists
          ? 'PLAY_ORDER_GROUP_UPDATED'
          : 'PLAY_ORDER_GROUP_CREATED',
        targetId: group.id,
        targetTitle: group.title,
        newValue: group.title,
        description: exists
          ? `Оновлено порядок проходження «${group.title}»`
          : `Створено порядок проходження «${group.title}»`,
      });

      return {
        ...prev,
        playOrderGroups: nextGroups,
        activityLogs: [...prev.activityLogs, logEntry],
      };
    });
    setSelectedGroupId(group.id);
    showToast(
      'success',
      isEditing
        ? t('toasts.playOrderGroupUpdated', { name: group.title })
        : t('toasts.playOrderGroupCreated', { name: group.title }),
    );
  };

  const handleConfirmDeleteGroup = async (target: PlayOrderGroup) => {
    const ok = await confirm({
      title: t('playOrder.deleteGroupTitle'),
      message: t('playOrder.deleteGroupMessage', { name: target.title }),
      confirmLabel: t('common.delete'),
      cancelLabel: t('common.cancel'),
      tone: 'danger',
    });
    if (!ok) return;

    await updateDatabase((prev) => deletePlayOrderGroupCascade(prev, target));
    if (selectedGroupId === target.id) {
      setSelectedGroupId(null);
    }
    showToast('info', t('toasts.playOrderGroupDeleted', { name: target.title }));
  };

  const handleAddItemsToGroup = async (mediaItemIds: number[]) => {
    if (!activeGroup) return;
    await updateDatabase((prev) => {
      const currentGroupItems = prev.playOrderItems.filter(
        (pi) => pi.groupId === activeGroup.id,
      );
      let nextPos =
        currentGroupItems.length > 0
          ? Math.max(...currentGroupItems.map((x) => x.position)) + 1
          : 0;
      let nextId = getNextId(prev.playOrderItems);

      const additions: PlayOrderItem[] = mediaItemIds.map((mediaItemId) => ({
        id: nextId++,
        groupId: activeGroup.id,
        mediaItemId,
        position: nextPos++,
        stepNote: '',
      }));

      return {
        ...prev,
        playOrderItems: [...prev.playOrderItems, ...additions],
      };
    });
    showToast(
      'success',
      t('toasts.playOrderItemsAdded', { count: mediaItemIds.length }),
    );
  };

  const handleRemoveItemFromGroup = async (entryId: number) => {
    if (!activeGroup) return;
    await updateDatabase((prev) => {
      const remaining = prev.playOrderItems
        .filter((pi) => pi.groupId === activeGroup.id && pi.id !== entryId)
        .sort((a, b) => a.position - b.position)
        .map((pi, idx) => ({ ...pi, position: idx }));
      const others = prev.playOrderItems.filter(
        (pi) => pi.groupId !== activeGroup.id,
      );
      return {
        ...prev,
        playOrderItems: [...others, ...remaining],
      };
    });
    showToast('info', t('toasts.playOrderItemRemoved'));
  };

  const reorderItems = async (fromIndex: number, toIndex: number) => {
    if (!activeGroup || fromIndex === toIndex) return;
    if (toIndex < 0 || toIndex >= activeGroupItems.length) return;

    const reordered = [...activeGroupItems];
    const [moved] = reordered.splice(fromIndex, 1);
    reordered.splice(toIndex, 0, moved);

    const updatedGroupItems = reordered.map((item, idx) => ({
      ...item,
      position: idx,
    }));

    await updateDatabase((prev) => {
      const others = prev.playOrderItems.filter(
        (pi) => pi.groupId !== activeGroup.id,
      );
      return {
        ...prev,
        playOrderItems: [...others, ...updatedGroupItems],
      };
    });
  };

  const handleSaveStepNote = async (entryId: number) => {
    await updateDatabase((prev) => ({
      ...prev,
      playOrderItems: prev.playOrderItems.map((pi) =>
        pi.id === entryId ? { ...pi, stepNote: noteDraft.trim() } : pi,
      ),
    }));
    setEditingNoteItemId(null);
    setNoteDraft('');
  };

  const activeStats = activeGroup
    ? groupProgressMap.get(activeGroup.id) || { total: 0, completed: 0 }
    : { total: 0, completed: 0 };
  const progressPct =
    activeStats.total > 0
      ? Math.round((activeStats.completed / activeStats.total) * 100)
      : 0;

  return (
    <div className="flex h-full flex-col overflow-hidden md:flex-row">
      <div
        className="flex w-full shrink-0 flex-col border-b md:w-72 md:border-r md:border-b-0"
        style={{
          backgroundColor: 'var(--pt-surface)',
          borderColor: 'var(--pt-border)',
        }}
      >
        <div
          className="flex items-center justify-between border-b p-4"
          style={{ borderColor: 'var(--pt-border)' }}
        >
          <div className="flex items-center gap-2">
            <ListOrdered
              className="h-4 w-4"
              style={{ color: 'var(--pt-accent)' }}
            />
            <h1
              className="text-sm font-bold"
              style={{ color: 'var(--pt-text)' }}
            >
              {t('playOrder.title')}
            </h1>
          </div>
          <button
            type="button"
            onClick={() => {
              setEditingGroup(null);
              setIsGroupModalOpen(true);
            }}
            className="inline-flex items-center gap-1 rounded-[4px] px-2.5 py-1 text-xs font-semibold"
            style={{
              backgroundColor: 'var(--pt-accent)',
              color: 'var(--pt-accent-text)',
            }}
          >
            <Plus className="h-3.5 w-3.5" />
            {t('playOrder.newGroupBtn')}
          </button>
        </div>

        <div className="flex-1 space-y-1.5 overflow-y-auto p-3">
          {db.playOrderGroups.length === 0 ? (
            <p
              className="p-3 text-center text-xs"
              style={{ color: 'var(--pt-muted)' }}
            >
              {t('playOrder.emptyGroupsSidebar')}
            </p>
          ) : (
            db.playOrderGroups.map((group) => {
              const isSelected = activeGroup?.id === group.id;
              const stats = groupProgressMap.get(group.id) || {
                total: 0,
                completed: 0,
              };
              const pct =
                stats.total > 0
                  ? Math.round((stats.completed / stats.total) * 100)
                  : 0;

              return (
                <button
                  key={group.id}
                  type="button"
                  onClick={() => setSelectedGroupId(group.id)}
                  className="w-full rounded-[4px] border p-3 text-left transition-colors"
                  style={{
                    backgroundColor: isSelected
                      ? 'var(--pt-accent-soft)'
                      : 'var(--pt-bg)',
                    borderColor: isSelected
                      ? 'var(--pt-accent)'
                      : 'var(--pt-border)',
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="truncate text-xs font-bold"
                      style={{
                        color: isSelected
                          ? 'var(--pt-accent)'
                          : 'var(--pt-text)',
                      }}
                    >
                      {group.title}
                    </span>
                    <span
                      className="font-mono-tech text-[11px]"
                      style={{ color: 'var(--pt-muted)' }}
                    >
                      {stats.completed}/{stats.total}
                    </span>
                  </div>
                  <div
                    className="mt-2 h-1 w-full overflow-hidden rounded-full"
                    style={{ backgroundColor: 'var(--pt-surface-2)' }}
                  >
                    <div
                      className="h-full transition-all"
                      style={{
                        width: `${pct}%`,
                        backgroundColor: 'var(--pt-accent)',
                      }}
                    />
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-6">
        {!activeGroup ? (
          <div
            className="flex flex-col items-center justify-center rounded-[4px] border py-20 text-center"
            style={{
              backgroundColor: 'var(--pt-surface)',
              borderColor: 'var(--pt-border)',
            }}
          >
            <ListOrdered
              className="mb-3 h-10 w-10 opacity-30"
              style={{ color: 'var(--pt-muted)' }}
            />
            <h2
              className="text-sm font-semibold"
              style={{ color: 'var(--pt-text)' }}
            >
              {t('playOrder.emptyMainTitle')}
            </h2>
            <p
              className="mt-1 max-w-md text-xs"
              style={{ color: 'var(--pt-muted)' }}
            >
              {t('playOrder.emptyMainDesc')}
            </p>
            <button
              type="button"
              onClick={() => {
                setEditingGroup(null);
                setIsGroupModalOpen(true);
              }}
              className="mt-4 inline-flex items-center gap-1.5 rounded-[4px] px-4 py-2 text-xs font-semibold"
              style={{
                backgroundColor: 'var(--pt-accent)',
                color: 'var(--pt-accent-text)',
              }}
            >
              <Plus className="h-4 w-4" />
              {t('playOrder.createFirstGroupBtn')}
            </button>
          </div>
        ) : (
          <div className="space-y-5">
            <div
              className="flex flex-wrap items-start justify-between gap-4 rounded-[4px] border p-5"
              style={{
                backgroundColor: 'var(--pt-surface)',
                borderColor: 'var(--pt-border)',
              }}
            >
              <div className="min-w-0 flex-1">
                <h2
                  className="text-lg font-bold"
                  style={{ color: 'var(--pt-text)' }}
                >
                  {activeGroup.title}
                </h2>
                {activeGroup.description && (
                  <p
                    className="mt-1 text-xs"
                    style={{ color: 'var(--pt-muted)' }}
                  >
                    {activeGroup.description}
                  </p>
                )}

                <div className="mt-3 flex items-center gap-3">
                  <div
                    className="h-2 w-48 overflow-hidden rounded-full"
                    style={{ backgroundColor: 'var(--pt-bg)' }}
                  >
                    <div
                      className="h-full transition-all"
                      style={{
                        width: `${progressPct}%`,
                        backgroundColor: 'var(--pt-accent)',
                      }}
                    />
                  </div>
                  <span
                    className="font-mono-tech text-xs font-semibold"
                    style={{ color: 'var(--pt-accent)' }}
                  >
                    {t('playOrder.progressSummary', {
                      completed: activeStats.completed,
                      total: activeStats.total,
                      pct: progressPct,
                    })}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsAddItemModalOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-[4px] px-3.5 py-2 text-xs font-semibold"
                  style={{
                    backgroundColor: 'var(--pt-accent)',
                    color: 'var(--pt-accent-text)',
                  }}
                >
                  <Plus className="h-3.5 w-3.5" />
                  {t('playOrder.addStepBtn')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditingGroup(activeGroup);
                    setIsGroupModalOpen(true);
                  }}
                  className="rounded-[4px] border p-2 hover:bg-white/5"
                  style={{
                    borderColor: 'var(--pt-border)',
                    color: 'var(--pt-muted)',
                  }}
                  title={t('common.edit')}
                >
                  <Edit2 className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => void handleConfirmDeleteGroup(activeGroup)}
                  className="rounded-[4px] border border-red-500/30 bg-red-500/10 p-2 text-red-400"
                  title={t('common.delete')}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {activeGroupItems.length === 0 ? (
              <div
                className="flex flex-col items-center justify-center rounded-[4px] border py-14 text-center"
                style={{
                  backgroundColor: 'var(--pt-surface)',
                  borderColor: 'var(--pt-border)',
                }}
              >
                <p
                  className="text-sm font-semibold"
                  style={{ color: 'var(--pt-text)' }}
                >
                  {t('playOrder.emptyStepsTitle')}
                </p>
                <p
                  className="mt-1 text-xs"
                  style={{ color: 'var(--pt-muted)' }}
                >
                  {t('playOrder.emptyStepsDesc')}
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {activeGroupItems.map((entry, idx) => {
                  const media = itemsById.get(entry.mediaItemId);
                  if (!media) return null;
                  const done = isCompletedStatus(media.status);
                  const cover = resolveSafeCoverUrl(media.imageUrl);

                  return (
                    <div
                      key={entry.id}
                      draggable
                      onDragStart={() => setDraggedItemId(entry.id)}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={() => {
                        if (
                          draggedItemId !== null &&
                          draggedItemId !== entry.id
                        ) {
                          const fromIdx = activeGroupItems.findIndex(
                            (x) => x.id === draggedItemId,
                          );
                          if (fromIdx >= 0) {
                            void reorderItems(fromIdx, idx);
                          }
                        }
                        setDraggedItemId(null);
                      }}
                      className="flex items-start gap-3 rounded-[4px] border p-3.5 transition-colors"
                      style={{
                        backgroundColor: 'var(--pt-surface)',
                        borderColor: done
                          ? 'var(--pt-accent-border)'
                          : 'var(--pt-border)',
                      }}
                    >
                      <div className="flex items-center gap-2 pt-1">
                        <GripVertical
                          className="h-4 w-4 cursor-grab opacity-50"
                          style={{ color: 'var(--pt-muted)' }}
                        />
                        <span
                          className="font-mono-tech flex h-6 w-6 items-center justify-center rounded-[4px] border text-xs font-bold"
                          style={{
                            backgroundColor: done
                              ? 'var(--pt-accent-soft)'
                              : 'var(--pt-bg)',
                            borderColor: done
                              ? 'var(--pt-accent)'
                              : 'var(--pt-border)',
                            color: done
                              ? 'var(--pt-accent)'
                              : 'var(--pt-muted)',
                          }}
                        >
                          {idx + 1}
                        </span>
                      </div>

                      <div
                        className="flex h-14 w-10 shrink-0 items-center justify-center overflow-hidden rounded-[3px] border"
                        style={{
                          backgroundColor: 'var(--pt-bg)',
                          borderColor: 'var(--pt-border)',
                        }}
                      >
                        {cover ? (
                          <img
                            src={cover}
                            alt=""
                            className="h-full w-full object-cover"
                            referrerPolicy="no-referrer"
                          />
                        ) : (
                          <Film
                            className="h-4 w-4"
                            style={{ color: 'var(--pt-accent)' }}
                          />
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openItemDetail(media.id)}
                            className="text-left text-sm font-bold hover:underline"
                            style={{ color: 'var(--pt-text)' }}
                          >
                            {media.title}
                          </button>
                          {done && (
                            <CheckCircle2
                              className="h-4 w-4"
                              style={{ color: 'var(--pt-accent)' }}
                            />
                          )}
                        </div>
                        <div
                          className="mt-0.5 text-xs"
                          style={{ color: 'var(--pt-muted)' }}
                        >
                          {mediaTypeSingular(media.mediaType)} •{' '}
                          {statusLabel(media.status)}
                        </div>

                        {editingNoteItemId === entry.id ? (
                          <div className="mt-2 flex gap-2">
                            <input
                              type="text"
                              value={noteDraft}
                              onChange={(e) => setNoteDraft(e.target.value)}
                              placeholder={t('playOrder.stepNotePlaceholder')}
                              className="flex-1 rounded-[4px] border px-2.5 py-1 text-xs outline-none"
                              style={{
                                backgroundColor: 'var(--pt-bg)',
                                borderColor: 'var(--pt-border)',
                                color: 'var(--pt-text)',
                              }}
                            />
                            <button
                              type="button"
                              onClick={() => void handleSaveStepNote(entry.id)}
                              className="rounded-[4px] px-2.5 py-1 text-xs font-semibold"
                              style={{
                                backgroundColor: 'var(--pt-accent)',
                                color: 'var(--pt-accent-text)',
                              }}
                            >
                              {t('common.save')}
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingNoteItemId(null)}
                              className="rounded-[4px] border px-2 py-1 text-xs"
                              style={{
                                borderColor: 'var(--pt-border)',
                                color: 'var(--pt-muted)',
                              }}
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ) : (
                          <div className="mt-1.5 flex items-center gap-2">
                            {entry.stepNote ? (
                              <span
                                className="rounded-[3px] border px-2 py-0.5 text-[11px]"
                                style={{
                                  backgroundColor: 'var(--pt-bg)',
                                  borderColor: 'var(--pt-border)',
                                  color: 'var(--pt-muted)',
                                }}
                              >
                                {entry.stepNote}
                              </span>
                            ) : null}
                            <button
                              type="button"
                              onClick={() => {
                                setEditingNoteItemId(entry.id);
                                setNoteDraft(entry.stepNote || '');
                              }}
                              className="text-[11px] hover:underline"
                              style={{ color: 'var(--pt-accent)' }}
                            >
                              {entry.stepNote
                                ? t('playOrder.editStepNote')
                                : t('playOrder.addStepNote')}
                            </button>
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => void reorderItems(idx, idx - 1)}
                          className="rounded-[4px] p-1 hover:bg-white/5 disabled:opacity-30"
                          style={{ color: 'var(--pt-muted)' }}
                          title={t('playOrder.moveUp')}
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === activeGroupItems.length - 1}
                          onClick={() => void reorderItems(idx, idx + 1)}
                          className="rounded-[4px] p-1 hover:bg-white/5 disabled:opacity-30"
                          style={{ color: 'var(--pt-muted)' }}
                          title={t('playOrder.moveDown')}
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleRemoveItemFromGroup(entry.id)}
                          className="rounded-[4px] p-1 text-red-400 hover:bg-red-500/10"
                          title={t('playOrder.removeStep')}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      <PlayOrderGroupModal
        isOpen={isGroupModalOpen}
        onClose={() => setIsGroupModalOpen(false)}
        initialGroup={editingGroup}
        allGroups={db.playOrderGroups}
        onSave={handleSaveGroup}
      />

      <AddPlayOrderItemModal
        isOpen={isAddItemModalOpen}
        onClose={() => setIsAddItemModalOpen(false)}
        group={activeGroup}
        allItems={db.items}
        existingGroupItems={db.playOrderItems}
        onAddItems={handleAddItemsToGroup}
      />
    </div>
  );
};
