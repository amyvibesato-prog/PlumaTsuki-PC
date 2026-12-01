import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Edit2,
  Film,
  FolderHeart,
  MapPin,
  Plus,
  Search,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { AddCollectionItemsModal } from '../components/collections/AddCollectionItemsModal';
import { CollectionModal } from '../components/collections/CollectionModal';
import { useApp } from '../context/AppContext';
import { useI18n } from '../i18n';
import { Collection, CollectionItem } from '../types/schema';
import {
  buildActivityLogEntry,
  deleteCollectionCascade,
  isMediaCollectionItemType,
  resolveSafeCoverUrl,
} from '../utils/mediaHelpers';

export const CollectionsView: React.FC = () => {
  const { db, updateDatabase, openItemDetail, showToast, confirm } = useApp();
  const { t, mediaTypeSingular, statusLabel, locationTypeLabel } = useI18n();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCollectionId, setSelectedCollectionId] = useState<
    number | null
  >(null);

  const [isCollectionModalOpen, setIsCollectionModalOpen] = useState(false);
  const [editingCollection, setEditingCollection] = useState<Collection | null>(
    null,
  );
  const [isAddItemsModalOpen, setIsAddItemsModalOpen] = useState(false);

  const itemsById = useMemo(
    () => new Map(db.items.map((i) => [i.id, i])),
    [db.items],
  );
  const charsById = useMemo(
    () => new Map(db.characters.map((c) => [c.id, c])),
    [db.characters],
  );
  const locsById = useMemo(
    () => new Map(db.locations.map((l) => [l.id, l])),
    [db.locations],
  );

  const entriesByCollectionId = useMemo(() => {
    const map = new Map<number, CollectionItem[]>();
    db.collectionItems.forEach((ci) => {
      const list = map.get(ci.collectionId) || [];
      list.push(ci);
      map.set(ci.collectionId, list);
    });
    return map;
  }, [db.collectionItems]);

  const selectedCollection = useMemo(
    () => db.collections.find((c) => c.id === selectedCollectionId) || null,
    [db.collections, selectedCollectionId],
  );

  const filteredCollections = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return db.collections
      .filter(
        (c) =>
          !q ||
          c.name.toLowerCase().includes(q) ||
          (c.description || '').toLowerCase().includes(q),
      )
      .sort((a, b) => b.updatedAt - a.updatedAt);
  }, [db.collections, searchQuery]);

  const handleSaveCollection = async (collection: Collection) => {
    const isEditing = Boolean(editingCollection);
    await updateDatabase((prev) => {
      const exists = prev.collections.some((c) => c.id === collection.id);
      const nextCollections = exists
        ? prev.collections.map((c) => (c.id === collection.id ? collection : c))
        : [collection, ...prev.collections];

      const logEntry = buildActivityLogEntry(prev.activityLogs, {
        eventType: exists ? 'COLLECTION_UPDATED' : 'COLLECTION_CREATED',
        targetId: collection.id,
        targetTitle: collection.name,
        newValue: collection.name,
        description: exists
          ? `Оновлено колекцію «${collection.name}»`
          : `Створено колекцію «${collection.name}»`,
      });

      return {
        ...prev,
        collections: nextCollections,
        activityLogs: [...prev.activityLogs, logEntry],
      };
    });

    showToast(
      'success',
      isEditing
        ? t('toasts.collectionUpdated', { name: collection.name })
        : t('toasts.collectionCreated', { name: collection.name }),
    );
  };

  const handleConfirmDelete = async (target: Collection) => {
    const ok = await confirm({
      title: t('collections.deleteTitle'),
      message: t('collections.deleteMessage', { name: target.name }),
      confirmLabel: t('common.delete'),
      cancelLabel: t('common.cancel'),
      tone: 'danger',
    });
    if (!ok) return;

    await updateDatabase((prev) => deleteCollectionCascade(prev, target));
    if (selectedCollectionId === target.id) {
      setSelectedCollectionId(null);
    }
    showToast('info', t('toasts.collectionDeleted', { name: target.name }));
  };

  const handleAddCollectionItems = async (entries: CollectionItem[]) => {
    await updateDatabase((prev) => ({
      ...prev,
      collectionItems: [...prev.collectionItems, ...entries],
    }));
    showToast(
      'success',
      t('toasts.collectionItemsAdded', { count: entries.length }),
    );
  };

  const handleRemoveCollectionItem = async (entry: CollectionItem) => {
    await updateDatabase((prev) => ({
      ...prev,
      collectionItems: prev.collectionItems.filter(
        (ci) =>
          !(
            ci.collectionId === entry.collectionId &&
            ci.itemType === entry.itemType &&
            ci.itemId === entry.itemId
          ),
      ),
    }));
    showToast('info', t('toasts.collectionItemRemoved'));
  };

  if (selectedCollection) {
    const entries = entriesByCollectionId.get(selectedCollection.id) || [];
    const safeCover = resolveSafeCoverUrl(selectedCollection.imageUrl);

    return (
      <div className="space-y-5 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setSelectedCollectionId(null)}
            className="inline-flex items-center gap-1.5 rounded-[4px] border px-3 py-1.5 text-xs font-medium"
            style={{
              backgroundColor: 'var(--pt-surface)',
              borderColor: 'var(--pt-border)',
              color: 'var(--pt-text)',
            }}
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            {t('collections.backToAll')}
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsAddItemsModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-[4px] px-3.5 py-1.5 text-xs font-semibold"
              style={{
                backgroundColor: 'var(--pt-accent)',
                color: 'var(--pt-accent-text)',
              }}
            >
              <Plus className="h-3.5 w-3.5" />
              {t('collections.addElementsBtn')}
            </button>
            <button
              type="button"
              onClick={() => {
                setEditingCollection(selectedCollection);
                setIsCollectionModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-[4px] border px-3 py-1.5 text-xs font-medium"
              style={{
                backgroundColor: 'var(--pt-surface)',
                borderColor: 'var(--pt-border)',
                color: 'var(--pt-text)',
              }}
            >
              <Edit2 className="h-3.5 w-3.5" />
              {t('common.edit')}
            </button>
            <button
              type="button"
              onClick={() => void handleConfirmDelete(selectedCollection)}
              className="inline-flex items-center gap-1.5 rounded-[4px] border border-red-500/30 bg-red-500/10 px-3 py-1.5 text-xs font-medium text-red-400"
            >
              <Trash2 className="h-3.5 w-3.5" />
              {t('common.delete')}
            </button>
          </div>
        </div>

        <div
          className="flex flex-col gap-4 rounded-[4px] border p-5 sm:flex-row sm:items-center"
          style={{
            backgroundColor: 'var(--pt-surface)',
            borderColor: 'var(--pt-border)',
          }}
        >
          {safeCover ? (
            <img
              src={safeCover}
              alt={selectedCollection.name}
              className="h-20 w-32 shrink-0 rounded-[4px] object-cover"
              referrerPolicy="no-referrer"
            />
          ) : (
            <div
              className="flex h-20 w-20 shrink-0 items-center justify-center rounded-[4px] border"
              style={{
                backgroundColor: 'var(--pt-accent-soft)',
                borderColor: 'var(--pt-accent-border)',
              }}
            >
              <FolderHeart
                className="h-8 w-8"
                style={{ color: 'var(--pt-accent)' }}
              />
            </div>
          )}

          <div>
            <h1
              className="text-xl font-bold"
              style={{ color: 'var(--pt-text)' }}
            >
              {selectedCollection.name}
            </h1>
            {selectedCollection.description && (
              <p className="mt-1 text-xs" style={{ color: 'var(--pt-muted)' }}>
                {selectedCollection.description}
              </p>
            )}
            <div
              className="font-mono-tech mt-2 text-xs"
              style={{ color: 'var(--pt-accent)' }}
            >
              {t('collections.itemsCountLabel', { count: entries.length })}
            </div>
          </div>
        </div>

        {entries.length === 0 ? (
          <div
            className="flex flex-col items-center justify-center rounded-[4px] border py-14 text-center"
            style={{
              backgroundColor: 'var(--pt-surface)',
              borderColor: 'var(--pt-border)',
            }}
          >
            <FolderHeart
              className="mb-3 h-9 w-9 opacity-30"
              style={{ color: 'var(--pt-muted)' }}
            />
            <p
              className="text-sm font-semibold"
              style={{ color: 'var(--pt-text)' }}
            >
              {t('collections.emptyDetailTitle')}
            </p>
            <p className="mt-1 text-xs" style={{ color: 'var(--pt-muted)' }}>
              {t('collections.emptyDetailDesc')}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {entries.map((entry) => {
              const entryKey = `${entry.collectionId}-${entry.itemType}-${entry.itemId}`;
              if (isMediaCollectionItemType(entry.itemType)) {
                const item = itemsById.get(entry.itemId);
                if (!item) return null;
                const cover = resolveSafeCoverUrl(item.imageUrl);
                return (
                  <div
                    key={entryKey}
                    className="flex items-center justify-between gap-3 rounded-[4px] border p-3"
                    style={{
                      backgroundColor: 'var(--pt-surface)',
                      borderColor: 'var(--pt-border)',
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => openItemDetail(item.id)}
                      className="flex min-w-0 flex-1 items-center gap-3 text-left"
                    >
                      <div
                        className="flex h-12 w-9 shrink-0 items-center justify-center overflow-hidden rounded-[3px] border"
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
                      <div className="min-w-0">
                        <div
                          className="truncate text-xs font-bold"
                          style={{ color: 'var(--pt-text)' }}
                        >
                          {item.title}
                        </div>
                        <div
                          className="text-[11px]"
                          style={{ color: 'var(--pt-muted)' }}
                        >
                          {mediaTypeSingular(item.mediaType)} •{' '}
                          {statusLabel(item.status)}
                        </div>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleRemoveCollectionItem(entry)}
                      className="rounded-[4px] p-1.5 text-red-400 hover:bg-red-500/10"
                      title={t('collections.removeItemTooltip')}
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              }

              if (entry.itemType.toUpperCase() === 'CHARACTER') {
                const char = charsById.get(entry.itemId);
                if (!char) return null;
                return (
                  <div
                    key={entryKey}
                    className="flex items-center justify-between gap-3 rounded-[4px] border p-3"
                    style={{
                      backgroundColor: 'var(--pt-surface)',
                      borderColor: 'var(--pt-border)',
                    }}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[4px] border"
                        style={{
                          backgroundColor: 'var(--pt-bg)',
                          borderColor: 'var(--pt-border)',
                        }}
                      >
                        <Users
                          className="h-4 w-4"
                          style={{ color: '#F472B6' }}
                        />
                      </div>
                      <div className="min-w-0">
                        <div
                          className="truncate text-xs font-bold"
                          style={{ color: 'var(--pt-text)' }}
                        >
                          {char.name}
                        </div>
                        <div
                          className="text-[11px]"
                          style={{ color: 'var(--pt-muted)' }}
                        >
                          {t('collections.typeCharacter')}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleRemoveCollectionItem(entry)}
                      className="rounded-[4px] p-1.5 text-red-400 hover:bg-red-500/10"
                      title={t('collections.removeItemTooltip')}
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              }

              const loc = locsById.get(entry.itemId);
              if (!loc) return null;
              return (
                <div
                  key={entryKey}
                  className="flex items-center justify-between gap-3 rounded-[4px] border p-3"
                  style={{
                    backgroundColor: 'var(--pt-surface)',
                    borderColor: 'var(--pt-border)',
                  }}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[4px] border"
                      style={{
                        backgroundColor: 'var(--pt-bg)',
                        borderColor: 'var(--pt-border)',
                      }}
                    >
                      <MapPin
                        className="h-4 w-4"
                        style={{ color: '#F59E0B' }}
                      />
                    </div>
                    <div className="min-w-0">
                      <div
                        className="truncate text-xs font-bold"
                        style={{ color: 'var(--pt-text)' }}
                      >
                        {loc.name}
                      </div>
                      <div
                        className="text-[11px]"
                        style={{ color: 'var(--pt-muted)' }}
                      >
                        {locationTypeLabel(loc.type || 'Локація')}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleRemoveCollectionItem(entry)}
                    className="rounded-[4px] p-1.5 text-red-400 hover:bg-red-500/10"
                    title={t('collections.removeItemTooltip')}
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        )}

        <CollectionModal
          isOpen={isCollectionModalOpen}
          onClose={() => setIsCollectionModalOpen(false)}
          initialCollection={editingCollection}
          allCollections={db.collections}
          onSave={handleSaveCollection}
        />

        <AddCollectionItemsModal
          isOpen={isAddItemsModalOpen}
          onClose={() => setIsAddItemsModalOpen(false)}
          collection={selectedCollection}
          allItems={db.items}
          allCharacters={db.characters}
          allLocations={db.locations}
          existingCollectionItems={db.collectionItems}
          onAddItems={handleAddCollectionItems}
        />
      </div>
    );
  }

  return (
    <div className="space-y-5 p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <FolderHeart
              className="h-5 w-5"
              style={{ color: 'var(--pt-accent)' }}
            />
            <h1
              className="text-xl font-bold"
              style={{ color: 'var(--pt-text)' }}
            >
              {t('collections.title')}
            </h1>
            <span
              className="font-mono-tech rounded-[3px] border px-2 py-0.5 text-xs"
              style={{
                backgroundColor: 'var(--pt-surface)',
                borderColor: 'var(--pt-border)',
                color: 'var(--pt-muted)',
              }}
            >
              {db.collections.length}
            </span>
          </div>
          <p className="mt-1 text-xs" style={{ color: 'var(--pt-muted)' }}>
            {t('collections.subtitle')}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingCollection(null);
            setIsCollectionModalOpen(true);
          }}
          className="inline-flex items-center gap-2 rounded-[4px] px-3.5 py-2 text-xs font-semibold"
          style={{
            backgroundColor: 'var(--pt-accent)',
            color: 'var(--pt-accent-text)',
          }}
        >
          <Plus className="h-4 w-4" />
          {t('collections.addBtn')}
        </button>
      </div>

      <div className="relative max-w-sm">
        <Search
          className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2"
          style={{ color: 'var(--pt-muted)' }}
        />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder={t('collections.searchPlaceholder')}
          className="w-full rounded-[4px] border py-1.5 pr-3 pl-8 text-xs outline-none"
          style={{
            backgroundColor: 'var(--pt-surface)',
            borderColor: 'var(--pt-border)',
            color: 'var(--pt-text)',
          }}
        />
      </div>

      {filteredCollections.length === 0 ? (
        <div
          className="flex flex-col items-center justify-center rounded-[4px] border py-16 text-center"
          style={{
            backgroundColor: 'var(--pt-surface)',
            borderColor: 'var(--pt-border)',
          }}
        >
          <FolderHeart
            className="mb-3 h-10 w-10 opacity-30"
            style={{ color: 'var(--pt-muted)' }}
          />
          <h3
            className="text-sm font-semibold"
            style={{ color: 'var(--pt-text)' }}
          >
            {t('collections.emptyAllTitle')}
          </h3>
          <p
            className="mt-1 max-w-md text-xs"
            style={{ color: 'var(--pt-muted)' }}
          >
            {t('collections.emptyAllDesc')}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filteredCollections.map((col) => {
            const entries = entriesByCollectionId.get(col.id) || [];
            const cover = resolveSafeCoverUrl(col.imageUrl);

            return (
              <div
                key={col.id}
                onClick={() => setSelectedCollectionId(col.id)}
                className="group flex cursor-pointer flex-col justify-between overflow-hidden rounded-[4px] border transition-colors hover:border-[var(--pt-accent)]"
                style={{
                  backgroundColor: 'var(--pt-surface)',
                  borderColor: 'var(--pt-border)',
                }}
              >
                <div>
                  {cover ? (
                    <div
                      className="h-32 w-full overflow-hidden border-b"
                      style={{ borderColor: 'var(--pt-border)' }}
                    >
                      <img
                        src={cover}
                        alt={col.name}
                        className="h-full w-full object-cover"
                        referrerPolicy="no-referrer"
                      />
                    </div>
                  ) : (
                    <div
                      className="flex h-20 w-full items-center justify-center border-b"
                      style={{
                        backgroundColor: 'var(--pt-bg)',
                        borderColor: 'var(--pt-border)',
                      }}
                    >
                      <FolderHeart
                        className="h-7 w-7 opacity-40"
                        style={{ color: 'var(--pt-accent)' }}
                      />
                    </div>
                  )}

                  <div className="p-4">
                    <div className="flex items-start justify-between gap-2">
                      <h3
                        className="text-sm font-bold"
                        style={{ color: 'var(--pt-text)' }}
                      >
                        {col.name}
                      </h3>
                      <div
                        className="flex items-center gap-1"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setEditingCollection(col);
                            setIsCollectionModalOpen(true);
                          }}
                          className="rounded-[4px] p-1 hover:bg-white/5"
                          style={{ color: 'var(--pt-muted)' }}
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleConfirmDelete(col)}
                          className="rounded-[4px] p-1 text-red-400 hover:bg-red-500/10"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    {col.description && (
                      <p
                        className="mt-1 line-clamp-2 text-xs"
                        style={{ color: 'var(--pt-muted)' }}
                      >
                        {col.description}
                      </p>
                    )}
                  </div>
                </div>

                <div
                  className="flex items-center justify-between border-t px-4 py-2.5 text-xs"
                  style={{
                    borderColor: 'var(--pt-border)',
                    color: 'var(--pt-muted)',
                  }}
                >
                  <span
                    className="font-mono-tech font-medium"
                    style={{ color: 'var(--pt-accent)' }}
                  >
                    {t('collections.itemsCountLabel', {
                      count: entries.length,
                    })}
                  </span>
                  <span className="text-[11px] group-hover:underline">
                    {t('collections.openBtn')} →
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <CollectionModal
        isOpen={isCollectionModalOpen}
        onClose={() => setIsCollectionModalOpen(false)}
        initialCollection={editingCollection}
        allCollections={db.collections}
        onSave={handleSaveCollection}
      />
    </div>
  );
};
