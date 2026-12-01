import React, { useMemo, useState } from 'react';
import { Check, Film, MapPin, Plus, Search, Users, X } from 'lucide-react';
import { useI18n } from '../../i18n';
import {
  Character,
  Collection,
  CollectionItem,
  Location,
  MediaItem,
} from '../../types/schema';

interface AddCollectionItemsModalProps {
  isOpen: boolean;
  onClose: () => void;
  collection: Collection | null;
  allItems: MediaItem[];
  allCharacters: Character[];
  allLocations: Location[];
  existingCollectionItems: CollectionItem[];
  onAddItems: (newEntries: CollectionItem[]) => Promise<void>;
}

type EntityTab = 'MEDIA_ITEM' | 'CHARACTER' | 'LOCATION';

export const AddCollectionItemsModal: React.FC<
  AddCollectionItemsModalProps
> = ({
  isOpen,
  onClose,
  collection,
  allItems,
  allCharacters,
  allLocations,
  existingCollectionItems,
  onAddItems,
}) => {
  const { t, mediaTypeSingular, statusLabel, locationTypeLabel } = useI18n();
  const [activeTab, setActiveTab] = useState<EntityTab>('MEDIA_ITEM');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedKeys, setSelectedKeys] = useState<string[]>([]);
  const [isSaving, setIsSaving] = useState(false);

  const existingKeySet = useMemo(() => {
    if (!collection) return new Set<string>();
    const set = new Set<string>();
    existingCollectionItems
      .filter((ci) => ci.collectionId === collection.id)
      .forEach((ci) => {
        const normalizedType =
          ci.itemType.toUpperCase() === 'MEDIA' ||
          ci.itemType.toUpperCase() === 'ITEM'
            ? 'MEDIA_ITEM'
            : ci.itemType.toUpperCase();
        set.add(`${normalizedType}:${ci.itemId}`);
      });
    return set;
  }, [collection, existingCollectionItems]);

  if (!isOpen || !collection) return null;

  const q = searchQuery.trim().toLowerCase();

  const toggleKey = (key: string) => {
    setSelectedKeys((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key],
    );
  };

  const handleConfirmAdd = async () => {
    if (selectedKeys.length === 0) return;
    setIsSaving(true);
    try {
      const now = Date.now();
      const entries: CollectionItem[] = selectedKeys.map((key, idx) => {
        const [itemType, idStr] = key.split(':');
        return {
          collectionId: collection.id,
          itemType,
          itemId: Number(idStr),
          createdAt: now + idx,
        };
      });
      await onAddItems(entries);
      setSelectedKeys([]);
      setSearchQuery('');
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
        className="flex max-h-[85vh] w-full max-w-xl flex-col overflow-hidden rounded-[6px] border shadow-2xl"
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
          <div>
            <h2
              className="text-base font-bold"
              style={{ color: 'var(--pt-text)' }}
            >
              {t('collections.addItemsModal.title', { name: collection.name })}
            </h2>
            <p className="text-xs" style={{ color: 'var(--pt-muted)' }}>
              {t('collections.addItemsModal.subtitle')}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-[4px] p-1.5 transition-colors hover:bg-white/5"
            style={{ color: 'var(--pt-muted)' }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div
          className="space-y-3 border-b p-4"
          style={{ borderColor: 'var(--pt-border)' }}
        >
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('MEDIA_ITEM')}
              className="inline-flex items-center gap-1.5 rounded-[4px] border px-3 py-1.5 text-xs font-medium"
              style={{
                backgroundColor:
                  activeTab === 'MEDIA_ITEM'
                    ? 'var(--pt-accent-soft)'
                    : 'var(--pt-bg)',
                borderColor:
                  activeTab === 'MEDIA_ITEM'
                    ? 'var(--pt-accent)'
                    : 'var(--pt-border)',
                color:
                  activeTab === 'MEDIA_ITEM'
                    ? 'var(--pt-accent)'
                    : 'var(--pt-muted)',
              }}
            >
              <Film className="h-3.5 w-3.5" />
              {t('collections.addItemsModal.tabProjects')} ({allItems.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('CHARACTER')}
              className="inline-flex items-center gap-1.5 rounded-[4px] border px-3 py-1.5 text-xs font-medium"
              style={{
                backgroundColor:
                  activeTab === 'CHARACTER'
                    ? 'var(--pt-accent-soft)'
                    : 'var(--pt-bg)',
                borderColor:
                  activeTab === 'CHARACTER'
                    ? 'var(--pt-accent)'
                    : 'var(--pt-border)',
                color:
                  activeTab === 'CHARACTER'
                    ? 'var(--pt-accent)'
                    : 'var(--pt-muted)',
              }}
            >
              <Users className="h-3.5 w-3.5" />
              {t('collections.addItemsModal.tabCharacters')} (
              {allCharacters.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('LOCATION')}
              className="inline-flex items-center gap-1.5 rounded-[4px] border px-3 py-1.5 text-xs font-medium"
              style={{
                backgroundColor:
                  activeTab === 'LOCATION'
                    ? 'var(--pt-accent-soft)'
                    : 'var(--pt-bg)',
                borderColor:
                  activeTab === 'LOCATION'
                    ? 'var(--pt-accent)'
                    : 'var(--pt-border)',
                color:
                  activeTab === 'LOCATION'
                    ? 'var(--pt-accent)'
                    : 'var(--pt-muted)',
              }}
            >
              <MapPin className="h-3.5 w-3.5" />
              {t('collections.addItemsModal.tabLocations')} (
              {allLocations.length})
            </button>
          </div>

          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2"
              style={{ color: 'var(--pt-muted)' }}
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('collections.addItemsModal.searchPlaceholder')}
              className="w-full rounded-[4px] border py-1.5 pr-3 pl-8 text-xs outline-none"
              style={{
                backgroundColor: 'var(--pt-bg)',
                borderColor: 'var(--pt-border)',
                color: 'var(--pt-text)',
              }}
            />
          </div>
        </div>

        <div className="flex-1 space-y-1.5 overflow-y-auto p-4">
          {activeTab === 'MEDIA_ITEM' &&
            allItems
              .filter((item) => !q || item.title.toLowerCase().includes(q))
              .map((item) => {
                const key = `MEDIA_ITEM:${item.id}`;
                const alreadyIn = existingKeySet.has(key);
                const selected = selectedKeys.includes(key);
                return (
                  <button
                    key={key}
                    type="button"
                    disabled={alreadyIn}
                    onClick={() => toggleKey(key)}
                    className="flex w-full items-center justify-between rounded-[4px] border px-3 py-2 text-left text-xs transition-colors disabled:opacity-40"
                    style={{
                      backgroundColor: selected
                        ? 'var(--pt-accent-soft)'
                        : 'var(--pt-bg)',
                      borderColor: selected
                        ? 'var(--pt-accent)'
                        : 'var(--pt-border)',
                    }}
                  >
                    <div>
                      <div
                        className="font-semibold"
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
                    {alreadyIn ? (
                      <span
                        className="text-[11px]"
                        style={{ color: 'var(--pt-muted)' }}
                      >
                        {t('collections.addItemsModal.alreadyInCollection')}
                      </span>
                    ) : selected ? (
                      <Check
                        className="h-4 w-4"
                        style={{ color: 'var(--pt-accent)' }}
                      />
                    ) : (
                      <Plus
                        className="h-4 w-4"
                        style={{ color: 'var(--pt-muted)' }}
                      />
                    )}
                  </button>
                );
              })}

          {activeTab === 'CHARACTER' &&
            allCharacters
              .filter((char) => !q || char.name.toLowerCase().includes(q))
              .map((char) => {
                const key = `CHARACTER:${char.id}`;
                const alreadyIn = existingKeySet.has(key);
                const selected = selectedKeys.includes(key);
                return (
                  <button
                    key={key}
                    type="button"
                    disabled={alreadyIn}
                    onClick={() => toggleKey(key)}
                    className="flex w-full items-center justify-between rounded-[4px] border px-3 py-2 text-left text-xs transition-colors disabled:opacity-40"
                    style={{
                      backgroundColor: selected
                        ? 'var(--pt-accent-soft)'
                        : 'var(--pt-bg)',
                      borderColor: selected
                        ? 'var(--pt-accent)'
                        : 'var(--pt-border)',
                    }}
                  >
                    <div>
                      <div
                        className="font-semibold"
                        style={{ color: 'var(--pt-text)' }}
                      >
                        {char.name}
                      </div>
                      {char.alternativeName && (
                        <div
                          className="text-[11px]"
                          style={{ color: 'var(--pt-muted)' }}
                        >
                          {char.alternativeName}
                        </div>
                      )}
                    </div>
                    {alreadyIn ? (
                      <span
                        className="text-[11px]"
                        style={{ color: 'var(--pt-muted)' }}
                      >
                        {t('collections.addItemsModal.alreadyInCollection')}
                      </span>
                    ) : selected ? (
                      <Check
                        className="h-4 w-4"
                        style={{ color: 'var(--pt-accent)' }}
                      />
                    ) : (
                      <Plus
                        className="h-4 w-4"
                        style={{ color: 'var(--pt-muted)' }}
                      />
                    )}
                  </button>
                );
              })}

          {activeTab === 'LOCATION' &&
            allLocations
              .filter((loc) => !q || loc.name.toLowerCase().includes(q))
              .map((loc) => {
                const key = `LOCATION:${loc.id}`;
                const alreadyIn = existingKeySet.has(key);
                const selected = selectedKeys.includes(key);
                return (
                  <button
                    key={key}
                    type="button"
                    disabled={alreadyIn}
                    onClick={() => toggleKey(key)}
                    className="flex w-full items-center justify-between rounded-[4px] border px-3 py-2 text-left text-xs transition-colors disabled:opacity-40"
                    style={{
                      backgroundColor: selected
                        ? 'var(--pt-accent-soft)'
                        : 'var(--pt-bg)',
                      borderColor: selected
                        ? 'var(--pt-accent)'
                        : 'var(--pt-border)',
                    }}
                  >
                    <div>
                      <div
                        className="font-semibold"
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
                    {alreadyIn ? (
                      <span
                        className="text-[11px]"
                        style={{ color: 'var(--pt-muted)' }}
                      >
                        {t('collections.addItemsModal.alreadyInCollection')}
                      </span>
                    ) : selected ? (
                      <Check
                        className="h-4 w-4"
                        style={{ color: 'var(--pt-accent)' }}
                      />
                    ) : (
                      <Plus
                        className="h-4 w-4"
                        style={{ color: 'var(--pt-muted)' }}
                      />
                    )}
                  </button>
                );
              })}
        </div>

        <div
          className="flex items-center justify-between border-t px-5 py-3.5"
          style={{ borderColor: 'var(--pt-border)' }}
        >
          <span className="text-xs" style={{ color: 'var(--pt-muted)' }}>
            {t('collections.addItemsModal.selectedCount', {
              count: selectedKeys.length,
            })}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-[4px] border px-4 py-1.5 text-xs font-medium"
              style={{
                borderColor: 'var(--pt-border)',
                color: 'var(--pt-muted)',
              }}
            >
              {t('common.cancel')}
            </button>
            <button
              type="submit"
              onClick={handleConfirmAdd}
              disabled={selectedKeys.length === 0 || isSaving}
              className="rounded-[4px] px-4 py-1.5 text-xs font-semibold disabled:opacity-40"
              style={{
                backgroundColor: 'var(--pt-accent)',
                color: 'var(--pt-accent-text)',
              }}
            >
              {t('collections.addItemsModal.submitAdd')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
