import React, { useMemo, useState } from 'react';
import { Check, Plus, Search, X } from 'lucide-react';
import { useI18n } from '../../i18n';
import { MediaItem, PlayOrderGroup, PlayOrderItem } from '../../types/schema';

interface AddPlayOrderItemModalProps {
  isOpen: boolean;
  onClose: () => void;
  group: PlayOrderGroup | null;
  allItems: MediaItem[];
  existingGroupItems: PlayOrderItem[];
  onAddItems: (mediaItemIds: number[]) => Promise<void>;
}

export const AddPlayOrderItemModal: React.FC<AddPlayOrderItemModalProps> = ({
  isOpen,
  onClose,
  group,
  allItems,
  existingGroupItems,
  onAddItems,
}) => {
  const { t, mediaTypeSingular, statusLabel } = useI18n();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [isSaving, setIsSaving] = useState(false);

  const alreadyInGroup = useMemo(() => {
    if (!group) return new Set<number>();
    return new Set(
      existingGroupItems
        .filter((pi) => pi.groupId === group.id)
        .map((pi) => pi.mediaItemId),
    );
  }, [group, existingGroupItems]);

  if (!isOpen || !group) return null;

  const q = searchQuery.trim().toLowerCase();
  const filteredItems = allItems.filter(
    (item) =>
      !q ||
      item.title.toLowerCase().includes(q) ||
      (item.creator || '').toLowerCase().includes(q),
  );

  const toggleId = (id: number) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const handleConfirm = async () => {
    if (selectedIds.length === 0) return;
    setIsSaving(true);
    try {
      await onAddItems(selectedIds);
      setSelectedIds([]);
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
        className="flex max-h-[85vh] w-full max-w-lg flex-col overflow-hidden rounded-[6px] border shadow-2xl"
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
              {t('playOrder.addItemModal.title', { name: group.title })}
            </h2>
            <p className="text-xs" style={{ color: 'var(--pt-muted)' }}>
              {t('playOrder.addItemModal.subtitle')}
            </p>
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

        <div className="border-b p-4" style={{ borderColor: 'var(--pt-border)' }}>
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2"
              style={{ color: 'var(--pt-muted)' }}
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('playOrder.addItemModal.searchPlaceholder')}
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
          {filteredItems.map((item) => {
            const inGroup = alreadyInGroup.has(item.id);
            const selected = selectedIds.includes(item.id);
            return (
              <button
                key={item.id}
                type="button"
                disabled={inGroup}
                onClick={() => toggleId(item.id)}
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
                {inGroup ? (
                  <span
                    className="text-[11px]"
                    style={{ color: 'var(--pt-muted)' }}
                  >
                    {t('playOrder.addItemModal.alreadyInList')}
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
            {t('playOrder.addItemModal.selectedCount', {
              count: selectedIds.length,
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
              type="button"
              onClick={handleConfirm}
              disabled={selectedIds.length === 0 || isSaving}
              className="rounded-[4px] px-4 py-1.5 text-xs font-semibold disabled:opacity-40"
              style={{
                backgroundColor: 'var(--pt-accent)',
                color: 'var(--pt-accent-text)',
              }}
            >
              {t('playOrder.addItemModal.submitAdd')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
