import {
  ArrowLeft,
  Calendar,
  ExternalLink,
  EyeOff,
  FileText,
  GitBranch,
  Image as ImageIcon,
  Lightbulb,
  MapPin,
  MessageSquareText,
  Minus,
  Pencil,
  Plus,
  Shield,
  Star,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { BackgroundPickerModal } from '../components/customization/BackgroundPickerModal';
import { LinkedCharactersSection } from '../components/detail/LinkedCharactersSection';
import { LinkedLocationsSection } from '../components/detail/LinkedLocationsSection';
import { NotesSection } from '../components/detail/NotesSection';
import { RelationsSection } from '../components/detail/RelationsSection';
import { ReviewSection } from '../components/detail/ReviewSection';
import { TipsSection } from '../components/detail/TipsSection';
import {
  AddEditMediaModal,
  type MediaFormPayload,
} from '../components/library/AddEditMediaModal';
import {
  MEDIA_TYPE_ICONS,
  MediaCover,
  ProgressBarWithDot,
} from '../components/library/MediaItemCard';
import {
  CustomSelect,
  type CustomSelectOption,
} from '../components/ui/CustomSelect';
import { CustomBackgroundLayer } from '../components/ui/CustomBackgroundLayer';
import { useApp } from '../context/AppContext';
import { useI18n } from '../i18n';
import { clampBgDimming, clampBgOpacity } from '../storage/StorageAdapter';
import { MEDIA_TYPE_META } from '../types/media';
import type { MediaItem } from '../types/schema';
import {
  buildActivityLogEntry,
  deleteMediaItemCascade,
  formatProgressReadout,
  getItemRating,
  getProgressUnitLower,
  getStatusBadgeStyle,
} from '../utils/mediaHelpers';
import { parseCustomBackground } from '../utils/themeEngine';

type DetailTabId =
  | 'review'
  | 'notes'
  | 'tips'
  | 'relations'
  | 'characters'
  | 'locations';

function timestampToDateInput(ts: number | null): string {
  if (ts === null || !Number.isFinite(ts)) return '';
  const date = new Date(ts);
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function dateInputToTimestamp(value: string): number | null {
  if (!value) return null;
  const parts = value.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return null;
  const [y, m, d] = parts;
  return new Date(y, m - 1, d, 12, 0, 0, 0).getTime();
}

interface ItemDetailViewProps {
  itemId: number;
}

export function ItemDetailView({ itemId }: ItemDetailViewProps) {
  const {
    db,
    updateDatabase,
    closeItemDetail,
    openRelationMap,
    showToast,
    confirm,
    confirmRequest,
  } = useApp();
  const {
    lang,
    t,
    mediaTypeSingular,
    creatorLabel,
    progressUnit,
    completionLabel,
    statusLabel,
  } = useI18n();

  const item = useMemo(
    () => db.items.find((entry) => entry.id === itemId) ?? null,
    [db.items, itemId],
  );

  const [activeTab, setActiveTab] = useState<DetailTabId>('review');
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isBgPickerOpen, setIsBgPickerOpen] = useState(false);

  const [currentDraft, setCurrentDraft] = useState('');
  const [totalDraft, setTotalDraft] = useState('');
  const [eventDateDraft, setEventDateDraft] = useState('');
  const [eventLabelDraft, setEventLabelDraft] = useState('');

  useEffect(() => {
    if (!item) return;
    setCurrentDraft(String(item.currentProgress));
    setTotalDraft(String(item.totalProgress));
    setEventDateDraft(timestampToDateInput(item.eventDate));
    setEventLabelDraft(item.eventLabel);
  }, [
    item?.id,
    item?.currentProgress,
    item?.totalProgress,
    item?.eventDate,
    item?.eventLabel,
  ]);

  // Escape closes detail view when no modal/dropdown/input is active
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.code !== 'Escape') return;
      if (isEditOpen || isBgPickerOpen || confirmRequest) return;
      if (document.querySelector('[role="listbox"]')) return;

      const activeTag = (document.activeElement?.tagName ?? '').toLowerCase();
      if (activeTag === 'input' || activeTag === 'textarea') {
        return;
      }
      e.preventDefault();
      closeItemDetail();
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isEditOpen, isBgPickerOpen, confirmRequest, closeItemDetail]);

  const rating = useMemo(
    () => (item ? getItemRating(item.id, db.reviews) : null),
    [db.reviews, item],
  );

  const counts = useMemo(() => {
    if (!item) {
      return { notes: 0, tips: 0, relations: 0, characters: 0, locations: 0 };
    }
    const itemsSet = new Set(db.items.map((i) => i.id));
    const charSet = new Set(db.characters.map((c) => c.id));
    return {
      notes: db.notes.filter((n) => n.mediaItemId === item.id).length,
      tips: db.tips.filter((t) => t.mediaItemId === item.id).length,
      relations: db.mediaRelations.filter(
        (r) =>
          (r.sourceItemId === item.id && itemsSet.has(r.targetItemId)) ||
          (r.targetItemId === item.id && itemsSet.has(r.sourceItemId)),
      ).length,
      characters: db.characterProjects.filter(
        (cp) => cp.mediaItemId === item.id && charSet.has(cp.characterId),
      ).length,
      locations: db.locations.filter((loc) => loc.mediaItemId === item.id).length,
    };
  }, [db, item]);

  const handleSaveEdit = useCallback(
    async (payload: MediaFormPayload, existing: MediaItem | null) => {
      if (!existing) return;
      const now = Date.now();
      await updateDatabase((prev) => {
        const updated: MediaItem = {
          ...existing,
          mediaType: payload.mediaType,
          title: payload.title,
          creator: payload.creator,
          releaseYear: payload.releaseYear,
          ageRating: payload.ageRating,
          status: payload.status,
          currentProgress: payload.currentProgress,
          totalProgress: payload.totalProgress,
          hasNoTargetUnits: payload.hasNoTargetUnits,
          completionCount: payload.completionCount,
          imageUrl: payload.imageUrl,
          externalUrl: payload.externalUrl,
          steamAppId:
            payload.steamAppId !== undefined
              ? payload.steamAppId
              : existing.steamAppId,
          externalIds:
            payload.externalIds !== undefined
              ? payload.externalIds
              : existing.externalIds,
          partNumber: payload.partNumber,
          partType: payload.partType,
          genres: payload.genres,
          description: payload.description,
          isFavorite: payload.isFavorite,
          isHidden: payload.isHidden,
          isProtected: payload.isProtected,
          isSyncProtected: payload.isSyncProtected,
          updatedAt: now,
        };
        const logEntry = buildActivityLogEntry(prev.activityLogs, {
          eventType:
            existing.status !== updated.status ? 'STATUS_CHANGED' : 'ITEM_UPDATED',
          targetId: updated.id,
          targetTitle: updated.title,
          oldValue: existing.status,
          newValue: updated.status,
          description: `Відредаговано запис «${updated.title}».`,
        });
        return {
          ...prev,
          items: prev.items.map((it) => (it.id === existing.id ? updated : it)),
          activityLogs: [...prev.activityLogs, logEntry],
        };
      });
      showToast(
        'success',
        t('library.toasts.savedTitle'),
        t('library.toasts.savedDesc', { title: payload.title }),
      );
    },
    [showToast, t, updateDatabase],
  );

  const handleDelete = useCallback(
    async (target: MediaItem) => {
      if (target.isProtected) {
        showToast(
          'warning',
          t('library.toasts.protectedTitle'),
          t('library.toasts.protectedDesc'),
        );
        return;
      }

      const ok = await confirm({
        title: t('library.toasts.deleteConfirmTitle', { title: target.title }),
        message: t('library.toasts.deleteConfirmMsg'),
        confirmLabel: t('common.delete'),
        cancelLabel: t('common.cancel'),
        tone: 'danger',
      });
      if (!ok) return;

      await updateDatabase((prev) => deleteMediaItemCascade(prev, target));
      setIsEditOpen(false);
      closeItemDetail();
      showToast(
        'info',
        t('library.toasts.deletedTitle'),
        t('library.toasts.deletedDesc', { title: target.title }),
      );
    },
    [closeItemDetail, confirm, showToast, t, updateDatabase],
  );

  if (!item) {
    return (
      <div className="mx-auto flex max-w-lg flex-col items-center py-16 text-center">
        <div className="pt-card w-full p-6">
          <p className="text-sm font-semibold" style={{ color: 'var(--pt-text)' }}>
            {t('detail.notFoundTitle')}
          </p>
          <p className="mt-1 text-xs" style={{ color: 'var(--pt-muted)' }}>
            {t('detail.notFoundDesc')}
          </p>
          <button
            type="button"
            onClick={closeItemDetail}
            className="mt-4 inline-flex h-9 items-center gap-1.5 px-4 text-xs font-bold"
            style={{
              backgroundColor: 'var(--pt-accent)',
              color: 'var(--pt-accent-text)',
              borderRadius: 'var(--pt-radius-sm)',
            }}
          >
            <ArrowLeft size={14} />
            {t('detail.backToPrevious')}
          </button>
        </div>
      </div>
    );
  }

  const meta = MEDIA_TYPE_META[item.mediaType];
  const TypeIcon = MEDIA_TYPE_ICONS[item.mediaType];
  const statusStyle = getStatusBadgeStyle(item.status);
  const progress = formatProgressReadout(item, lang);
  const unitLower = getProgressUnitLower(item.mediaType, lang);
  const ukUnitLower = getProgressUnitLower(item.mediaType, 'uk');

  const statusOptions: CustomSelectOption<string>[] = meta.statuses.map(
    (st) => ({ value: st, label: statusLabel(st) }),
  );

  const handleToggleFavorite = async () => {
    const nextFav = !item.isFavorite;
    const now = Date.now();
    await updateDatabase((prev) => ({
      ...prev,
      items: prev.items.map((it) =>
        it.id === item.id ? { ...it, isFavorite: nextFav, updatedAt: now } : it,
      ),
    }));
  };

  const handleStatusChange = async (nextStatus: string) => {
    if (item.status === nextStatus) return;
    const now = Date.now();
    await updateDatabase((prev) => {
      const logEntry = buildActivityLogEntry(prev.activityLogs, {
        eventType: 'STATUS_CHANGED',
        targetId: item.id,
        targetTitle: item.title,
        oldValue: item.status,
        newValue: nextStatus,
        description: `Статус «${item.title}» змінено: ${item.status} → ${nextStatus}.`,
      });
      return {
        ...prev,
        items: prev.items.map((it) =>
          it.id === item.id ? { ...it, status: nextStatus, updatedAt: now } : it,
        ),
        activityLogs: [...prev.activityLogs, logEntry],
      };
    });
    showToast(
      'success',
      t('library.toasts.statusUpdatedTitle'),
      `«${item.title}» → ${statusLabel(nextStatus)}`,
    );
  };

  const commitProgressUpdate = async (nextCurrent: number, nextTotal: number) => {
    const cleanTotal = Math.max(0, Math.round(nextTotal * 10) / 10);
    const cleanCurrentRaw = Math.max(0, Math.round(nextCurrent * 10) / 10);
    const cleanCurrent =
      !item.hasNoTargetUnits && cleanTotal > 0
        ? Math.min(cleanTotal, cleanCurrentRaw)
        : cleanCurrentRaw;

    if (cleanCurrent === item.currentProgress && cleanTotal === item.totalProgress) {
      setCurrentDraft(String(item.currentProgress));
      setTotalDraft(String(item.totalProgress));
      return;
    }

    const now = Date.now();
    await updateDatabase((prev) => {
      const logEntry = buildActivityLogEntry(prev.activityLogs, {
        eventType: 'PROGRESS_UPDATED',
        targetId: item.id,
        targetTitle: item.title,
        oldValue: `${item.currentProgress}/${item.totalProgress}`,
        newValue: `${cleanCurrent}/${cleanTotal}`,
        description: `Оновлено прогрес «${item.title}»: ${cleanCurrent}${
          !item.hasNoTargetUnits && cleanTotal > 0 ? `/${cleanTotal}` : ''
        } ${ukUnitLower}.`,
      });
      return {
        ...prev,
        items: prev.items.map((it) =>
          it.id === item.id
            ? {
                ...it,
                currentProgress: cleanCurrent,
                totalProgress: cleanTotal,
                updatedAt: now,
              }
            : it,
        ),
        activityLogs: [...prev.activityLogs, logEntry],
      };
    });
  };

  const handleStepProgress = (delta: number) => {
    void commitProgressUpdate(item.currentProgress + delta, item.totalProgress);
  };

  const handleCompletionChange = async (nextCount: number) => {
    const clamped = Math.max(0, nextCount);
    if (clamped === item.completionCount) return;
    const now = Date.now();
    await updateDatabase((prev) => {
      const logEntry = buildActivityLogEntry(prev.activityLogs, {
        eventType: 'COMPLETION_UPDATED',
        targetId: item.id,
        targetTitle: item.title,
        oldValue: `${item.completionCount}x`,
        newValue: `${clamped}x`,
        description: `Завершень «${item.title}»: ${item.completionCount}x → ${clamped}x.`,
      });
      return {
        ...prev,
        items: prev.items.map((it) =>
          it.id === item.id
            ? { ...it, completionCount: clamped, updatedAt: now }
            : it,
        ),
        activityLogs: [...prev.activityLogs, logEntry],
      };
    });
  };

  const commitCalendarDate = async (
    nextDateStr: string,
    nextLabel: string,
  ) => {
    const nextTimestamp = dateInputToTimestamp(nextDateStr);
    const trimmedLabel = nextLabel.trim();
    if (nextTimestamp === item.eventDate && trimmedLabel === item.eventLabel) {
      return;
    }
    const now = Date.now();
    await updateDatabase((prev) => ({
      ...prev,
      items: prev.items.map((it) =>
        it.id === item.id
          ? {
              ...it,
              eventDate: nextTimestamp,
              eventLabel: trimmedLabel,
              updatedAt: now,
            }
          : it,
      ),
    }));
  };

  const handleClearCalendarDate = async () => {
    setEventDateDraft('');
    setEventLabelDraft('');
    const now = Date.now();
    await updateDatabase((prev) => ({
      ...prev,
      items: prev.items.map((it) =>
        it.id === item.id
          ? { ...it, eventDate: null, eventLabel: '', updatedAt: now }
          : it,
      ),
    }));
    showToast(
      'info',
      t('detail.calendarClearedTitle'),
      t('detail.calendarClearedDesc'),
    );
  };

  const handleApplyItemBackground = async (result: {
    uriOrPreset: string | null;
    dimming: number;
    opacity: number;
  }) => {
    const now = Date.now();
    const nextUri = result.uriOrPreset ?? '';
    const nextDimming = clampBgDimming(result.dimming);
    const nextOpacity = clampBgOpacity(result.opacity);
    await updateDatabase((prev) => ({
      ...prev,
      items: prev.items.map((it) =>
        it.id === item.id
          ? {
              ...it,
              customBgUriOrPreset: nextUri,
              customBgDimming: nextDimming,
              customBgOpacity: nextOpacity,
              updatedAt: now,
            }
          : it,
      ),
    }));
    showToast(
      nextUri ? 'success' : 'info',
      nextUri ? t('detail.cardBgUpdatedTitle') : t('detail.cardBgResetTitle'),
      nextUri ? t('detail.cardBgUpdatedDesc') : t('detail.cardBgResetDesc'),
    );
  };

  const hasCustomItemBg = Boolean(
    parseCustomBackground(item.customBgUriOrPreset),
  );

  const tabs: Array<{
    id: DetailTabId;
    label: string;
    count?: number;
    Icon: typeof MessageSquareText;
  }> = [
    { id: 'review', label: t('detail.tabs.review'), Icon: MessageSquareText },
    { id: 'notes', label: t('detail.tabs.notes'), count: counts.notes, Icon: FileText },
    { id: 'tips', label: t('detail.tabs.tips'), count: counts.tips, Icon: Lightbulb },
    { id: 'relations', label: t('detail.tabs.relations'), count: counts.relations, Icon: GitBranch },
    { id: 'characters', label: t('detail.tabs.characters'), count: counts.characters, Icon: Users },
    { id: 'locations', label: t('detail.tabs.locations'), count: counts.locations, Icon: MapPin },
  ];

  return (
    <div className="relative flex h-full min-h-0 w-full flex-col overflow-hidden">
      <CustomBackgroundLayer
        uriOrPreset={item.customBgUriOrPreset}
        dimming={item.customBgDimming}
        opacity={item.customBgOpacity}
      />

      {/* Sticky Header Bar */}
      <div
        className="relative z-10 flex shrink-0 flex-wrap items-center justify-between gap-3 px-6 py-3"
        style={{
          backgroundColor:
            'color-mix(in srgb, var(--pt-bg-chrome) 90%, transparent)',
          backdropFilter: 'blur(8px)',
          borderBottom: '1px solid var(--pt-border)',
        }}
      >
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={closeItemDetail}
            title={t('detail.backTitle')}
            className="flex h-9 shrink-0 items-center gap-1.5 px-2.5 text-xs font-medium whitespace-nowrap transition-colors duration-150 hover:bg-[var(--pt-surface-3)]"
            style={{
              backgroundColor: 'var(--pt-surface)',
              border: '1px solid var(--pt-border)',
              borderRadius: 'var(--pt-radius-sm)',
              color: 'var(--pt-text)',
            }}
          >
            <ArrowLeft size={14} />
            {t('common.back')}
          </button>

          <div className="flex min-w-0 items-center gap-2">
            <span
              className="inline-flex h-6 shrink-0 items-center gap-1 px-2 text-[11px] font-semibold whitespace-nowrap"
              style={{
                backgroundColor: 'var(--pt-accent-soft)',
                border: '1px solid var(--pt-accent-border)',
                borderRadius: 'var(--pt-radius-sm)',
                color: 'var(--pt-accent-ink)',
              }}
            >
              <TypeIcon size={12} />
              {mediaTypeSingular(item.mediaType)}
            </span>
            <h2
              className="truncate text-base font-semibold tracking-tight"
              style={{ color: 'var(--pt-text)' }}
              title={item.title}
            >
              {item.title}
            </h2>
          </div>
        </div>

        {/* Header Quick Actions */}
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleToggleFavorite()}
            aria-label={
              item.isFavorite
                ? t('common.favoriteRemove')
                : t('common.favoriteAdd')
            }
            className="flex h-9 items-center gap-1.5 px-2.5 text-xs font-medium whitespace-nowrap transition-colors duration-150 hover:bg-[var(--pt-surface-3)]"
            style={{
              backgroundColor: item.isFavorite
                ? 'rgba(255, 202, 40, 0.12)'
                : 'var(--pt-surface)',
              border: `1px solid ${
                item.isFavorite ? 'rgba(255, 202, 40, 0.45)' : 'var(--pt-border)'
              }`,
              borderRadius: 'var(--pt-radius-sm)',
              color: item.isFavorite ? 'var(--pt-star-gold)' : 'var(--pt-text)',
            }}
          >
            <Star size={13} fill={item.isFavorite ? 'currentColor' : 'none'} />
            <span className="hidden sm:inline">
              {item.isFavorite
                ? t('common.inFavorites')
                : t('common.addToFavorites')}
            </span>
          </button>

          <button
            type="button"
            onClick={() => openRelationMap(item.id)}
            className="flex h-9 items-center gap-1.5 px-2.5 text-xs font-medium whitespace-nowrap transition-colors duration-150 hover:bg-[var(--pt-surface-3)]"
            style={{
              backgroundColor: 'var(--pt-surface)',
              border: '1px solid var(--pt-border)',
              borderRadius: 'var(--pt-radius-sm)',
              color: 'var(--pt-text)',
            }}
          >
            <GitBranch size={13} style={{ color: 'var(--pt-accent-ink)' }} />
            <span className="hidden md:inline">{t('detail.relationMapBtn')}</span>
          </button>

          <button
            type="button"
            onClick={() => setIsBgPickerOpen(true)}
            className="flex h-9 items-center gap-1.5 px-2.5 text-xs font-medium whitespace-nowrap transition-colors duration-150 hover:bg-[var(--pt-surface-3)]"
            style={{
              backgroundColor: hasCustomItemBg
                ? 'var(--pt-accent-soft)'
                : 'var(--pt-surface)',
              border: `1px solid ${
                hasCustomItemBg ? 'var(--pt-accent-border)' : 'var(--pt-border)'
              }`,
              borderRadius: 'var(--pt-radius-sm)',
              color: hasCustomItemBg ? 'var(--pt-accent-ink)' : 'var(--pt-text)',
            }}
          >
            <ImageIcon
              size={13}
              style={{
                color: hasCustomItemBg
                  ? 'var(--pt-accent-ink)'
                  : 'var(--pt-muted)',
              }}
            />
            <span>{t('detail.cardBgBtn')}</span>
          </button>

          <button
            type="button"
            onClick={() => setIsEditOpen(true)}
            className="flex h-9 items-center gap-1.5 px-3 text-xs font-medium whitespace-nowrap transition-colors duration-150 hover:bg-[var(--pt-surface-3)]"
            style={{
              backgroundColor: 'var(--pt-surface-2)',
              border: '1px solid var(--pt-border)',
              borderRadius: 'var(--pt-radius-sm)',
              color: 'var(--pt-text)',
            }}
          >
            <Pencil size={13} />
            {t('common.edit')}
          </button>

          <button
            type="button"
            onClick={() => void handleDelete(item)}
            className="flex h-9 items-center gap-1.5 px-3 text-xs font-medium whitespace-nowrap transition-colors duration-150 hover:bg-[var(--pt-surface-3)]"
            style={{
              backgroundColor: 'var(--pt-surface-2)',
              border: '1px solid rgba(248, 113, 113, 0.35)',
              borderRadius: 'var(--pt-radius-sm)',
              color: 'var(--pt-status-dropped)',
            }}
          >
            <Trash2 size={13} />
            {t('common.delete')}
          </button>
        </div>
      </div>

      {/* Scrollable 2-Column Content Viewport */}
      <div className="relative z-10 flex-1 overflow-y-auto px-6 py-6">
        <div className="mx-auto flex w-full max-w-[1280px] flex-col items-start gap-6 lg:flex-row">
          {/* LEFT STICKY METADATA COLUMN (350px on desktop) */}
          <aside className="flex w-full shrink-0 flex-col gap-4 lg:sticky lg:top-0 lg:w-[350px]">
            {/* Cover + Core Identity Card */}
            <div className="pt-card overflow-hidden">
              <div
                className="relative h-60 w-full overflow-hidden"
                style={{ borderBottom: '1px solid var(--pt-border)' }}
              >
                <MediaCover item={item} iconSize={38} />
                <div
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-16"
                  style={{
                    background:
                      'linear-gradient(to top, rgba(9,9,11,0.88) 0%, rgba(9,9,11,0.35) 60%, transparent 100%)',
                  }}
                />

                {/* Overlaid Status Pill */}
                <span
                  className="absolute top-3 left-3 inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium whitespace-nowrap"
                  style={{
                    backgroundColor: 'color-mix(in srgb, var(--pt-surface) 92%, transparent)',
                    backdropFilter: 'blur(6px)',
                    border: `1px solid ${statusStyle.border}`,
                    borderRadius: 'var(--pt-radius-sm)',
                    color: statusStyle.color,
                  }}
                >
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: statusStyle.color }}
                  />
                  {statusLabel(item.status)}
                </span>

                {/* Overlaid Gold Rating Badge */}
                {rating !== null ? (
                  <span
                    className="font-mono-tech absolute right-3 bottom-3 px-2 py-0.5 text-xs font-bold"
                    style={{
                      backgroundColor: 'rgba(9, 9, 11, 0.92)',
                      border: '1px solid rgba(255, 202, 40, 0.48)',
                      borderRadius: 'var(--pt-radius-sm)',
                      color: '#FFCA28',
                    }}
                  >
                    ★ {rating}/10
                  </span>
                ) : null}
              </div>

              <div className="space-y-3 p-4">
                {/* Metadata Chips */}
                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span
                    className="font-mono-tech px-2 py-0.5 font-semibold"
                    style={{
                      backgroundColor: 'var(--pt-surface-2)',
                      border: '1px solid var(--pt-border)',
                      borderRadius: '3px',
                      color: 'var(--pt-text)',
                    }}
                  >
                    {mediaTypeSingular(item.mediaType)}
                  </span>

                  {item.releaseYear !== null ? (
                    <span
                      className="font-mono-tech px-2 py-0.5"
                      style={{
                        backgroundColor: 'var(--pt-surface-2)',
                        border: '1px solid var(--pt-border)',
                        borderRadius: '3px',
                        color: 'var(--pt-muted)',
                      }}
                    >
                      {item.releaseYear}
                    </span>
                  ) : null}

                  {item.ageRating ? (
                    <span
                      className="font-mono-tech px-2 py-0.5 font-semibold"
                      style={{
                        backgroundColor:
                          item.ageRating === '18+'
                            ? 'rgba(248, 113, 113, 0.14)'
                            : 'var(--pt-surface-2)',
                        border: `1px solid ${
                          item.ageRating === '18+'
                            ? 'rgba(248, 113, 113, 0.45)'
                            : 'var(--pt-border)'
                        }`,
                        borderRadius: '3px',
                        color:
                          item.ageRating === '18+'
                            ? 'var(--pt-status-dropped)'
                            : 'var(--pt-text)',
                      }}
                    >
                      {item.ageRating}
                    </span>
                  ) : null}

                  {item.partType || item.partNumber !== null ? (
                    <span
                      className="font-mono-tech px-2 py-0.5"
                      style={{
                        backgroundColor: 'var(--pt-surface-2)',
                        border: '1px solid var(--pt-border)',
                        borderRadius: '3px',
                        color: 'var(--pt-muted)',
                      }}
                    >
                      {[item.partType, item.partNumber !== null ? `#${item.partNumber}` : '']
                        .filter(Boolean)
                        .join(' ')}
                    </span>
                  ) : null}

                  {item.isHidden ? (
                    <span
                      className="inline-flex items-center gap-1 px-2 py-0.5"
                      style={{
                        backgroundColor: 'var(--pt-surface-2)',
                        border: '1px solid var(--pt-border)',
                        borderRadius: '3px',
                        color: 'var(--pt-muted)',
                      }}
                    >
                      <EyeOff size={10} /> {t('common.hidden')}
                    </span>
                  ) : null}

                  {item.isProtected ? (
                    <span
                      className="inline-flex items-center gap-1 px-2 py-0.5"
                      style={{
                        backgroundColor: 'rgba(251, 146, 60, 0.12)',
                        border: '1px solid rgba(251, 146, 60, 0.35)',
                        borderRadius: '3px',
                        color: 'var(--pt-status-paused)',
                      }}
                    >
                      <Shield size={10} /> {t('common.protected')}
                    </span>
                  ) : null}

                  {item.isSyncProtected ? (
                    <span
                      className="inline-flex items-center gap-1 px-2 py-0.5"
                      style={{
                        backgroundColor: 'rgba(56, 189, 248, 0.12)',
                        border: '1px solid rgba(56, 189, 248, 0.35)',
                        borderRadius: '3px',
                        color: 'var(--pt-status-in-progress)',
                      }}
                    >
                      {t('common.syncProtectedShort')}
                    </span>
                  ) : null}
                </div>

                {/* Title & Creator */}
                <div>
                  <h1
                    className="text-lg font-semibold leading-snug tracking-tight"
                    style={{ color: 'var(--pt-text)' }}
                  >
                    {item.title}
                  </h1>
                  <div className="mt-1 text-xs" style={{ color: 'var(--pt-muted)' }}>
                    <span>{creatorLabel(item.mediaType)}: </span>
                    <span style={{ color: 'var(--pt-text)' }}>
                      {item.creator || t('common.notSpecified')}
                    </span>
                  </div>
                </div>

                {/* External URL + Steam / External IDs */}
                {item.externalUrl || item.steamAppId !== null || item.externalIds.length > 0 ? (
                  <div
                    className="flex flex-wrap items-center gap-2 pt-3"
                    style={{ borderTop: '1px solid var(--pt-border)' }}
                  >
                    {item.externalUrl ? (
                      <a
                        href={item.externalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs font-medium hover:underline"
                        style={{ color: 'var(--pt-accent-ink)' }}
                      >
                        <ExternalLink size={12} />
                        {t('common.externalLink')}
                      </a>
                    ) : null}

                    {item.steamAppId !== null ? (
                      <span
                        className="font-mono-tech px-2 py-0.5 text-[10px]"
                        style={{
                          backgroundColor: 'var(--pt-surface-2)',
                          border: '1px solid var(--pt-border)',
                          borderRadius: '3px',
                          color: 'var(--pt-muted)',
                        }}
                      >
                        Steam AppID: {item.steamAppId}
                      </span>
                    ) : null}

                    {item.externalIds.map((ext, index) => (
                      <span
                        key={`${ext.platform}-${ext.externalId}-${index}`}
                        className="font-mono-tech px-2 py-0.5 text-[10px]"
                        style={{
                          backgroundColor: 'var(--pt-surface-2)',
                          border: '1px solid var(--pt-border)',
                          borderRadius: '3px',
                          color: 'var(--pt-muted)',
                        }}
                      >
                        {ext.customPlatformName || ext.platform}: {ext.externalId}
                      </span>
                    ))}
                  </div>
                ) : null}
              </div>
            </div>

            {/* Progress Card */}
            <div className="pt-card p-4 space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold" style={{ color: 'var(--pt-text)' }}>
                  {t('library.inspector.progressLabel', {
                    unit: progressUnit(item.mediaType),
                  })}
                </span>
                {progress.percent !== null ? (
                  <span
                    className="font-mono-tech font-semibold"
                    style={{ color: 'var(--pt-accent-ink)' }}
                  >
                    {progress.percent}%
                  </span>
                ) : (
                  <span
                    className="font-mono-tech text-[11px]"
                    style={{ color: 'var(--pt-muted)' }}
                  >
                    {t('detail.noLimit')}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handleStepProgress(-1)}
                  disabled={item.currentProgress <= 0}
                  aria-label={t('library.inspector.decreaseProgress')}
                  className="flex h-9 w-9 shrink-0 items-center justify-center transition-colors duration-150 hover:bg-[var(--pt-surface-3)] disabled:opacity-40"
                  style={{
                    backgroundColor: 'var(--pt-surface-2)',
                    border: '1px solid var(--pt-border)',
                    borderRadius: 'var(--pt-radius-sm)',
                    color: 'var(--pt-text)',
                  }}
                >
                  <Minus size={14} />
                </button>

                <div
                  className="flex h-9 min-w-0 flex-1 items-center justify-center gap-1 px-2"
                  style={{
                    backgroundColor: 'var(--pt-surface-2)',
                    border: '1px solid var(--pt-border)',
                    borderRadius: 'var(--pt-radius-sm)',
                  }}
                >
                  <input
                    type="text"
                    inputMode="decimal"
                    aria-label={t('library.inspector.currentProgressAria')}
                    value={currentDraft}
                    onChange={(e) => setCurrentDraft(e.target.value)}
                    onBlur={() => {
                      const val = Number(currentDraft.replace(',', '.'));
                      if (Number.isFinite(val)) {
                        void commitProgressUpdate(val, item.totalProgress);
                      } else {
                        setCurrentDraft(String(item.currentProgress));
                      }
                    }}
                    onKeyDown={(e) => {
                      if (e.code === 'Enter') {
                        e.preventDefault();
                        (e.target as HTMLInputElement).blur();
                      }
                    }}
                    className="font-mono-tech w-14 bg-transparent text-right text-sm font-semibold focus:outline-none"
                    style={{ color: 'var(--pt-text)' }}
                  />
                  {!item.hasNoTargetUnits ? (
                    <>
                      <span
                        className="font-mono-tech text-xs"
                        style={{ color: 'var(--pt-muted)' }}
                      >
                        /
                      </span>
                      <input
                        type="text"
                        inputMode="decimal"
                        aria-label={t('detail.totalProgressAria')}
                        value={totalDraft}
                        onChange={(e) => setTotalDraft(e.target.value)}
                        onBlur={() => {
                          const val = Number(totalDraft.replace(',', '.'));
                          if (Number.isFinite(val)) {
                            void commitProgressUpdate(item.currentProgress, val);
                          } else {
                            setTotalDraft(String(item.totalProgress));
                          }
                        }}
                        onKeyDown={(e) => {
                          if (e.code === 'Enter') {
                            e.preventDefault();
                            (e.target as HTMLInputElement).blur();
                          }
                        }}
                        className="font-mono-tech w-14 bg-transparent text-left text-sm focus:outline-none"
                        style={{ color: 'var(--pt-muted)' }}
                      />
                    </>
                  ) : (
                    <span
                      className="font-mono-tech text-xs"
                      style={{ color: 'var(--pt-muted)' }}
                    >
                      {unitLower}
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => handleStepProgress(1)}
                  disabled={
                    !item.hasNoTargetUnits &&
                    item.totalProgress > 0 &&
                    item.currentProgress >= item.totalProgress
                  }
                  aria-label={t('library.inspector.increaseProgress')}
                  className="flex h-9 w-9 shrink-0 items-center justify-center transition-colors duration-150 hover:bg-[var(--pt-surface-3)] disabled:opacity-40"
                  style={{
                    backgroundColor: 'var(--pt-surface-2)',
                    border: '1px solid var(--pt-border)',
                    borderRadius: 'var(--pt-radius-sm)',
                    color: 'var(--pt-accent-ink)',
                  }}
                >
                  <Plus size={14} />
                </button>
              </div>

              <ProgressBarWithDot
                ratio={progress.barRatio}
                hasTarget={progress.hasTarget}
              />
            </div>

            {/* Status Card */}
            <div className="pt-card p-4">
              <CustomSelect
                label={t('library.inspector.statusLabel')}
                options={statusOptions}
                value={item.status}
                onChange={(nextStatus) => void handleStatusChange(nextStatus)}
              />
            </div>

            {/* Completion Count Card */}
            <div className="pt-card flex items-center justify-between gap-3 p-4">
              <div className="min-w-0">
                <div
                  className="text-xs font-semibold"
                  style={{ color: 'var(--pt-text)' }}
                >
                  {completionLabel(item.mediaType)}
                </div>
                <div className="text-[11px]" style={{ color: 'var(--pt-muted)' }}>
                  {t('detail.repeatCompletions')}
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => void handleCompletionChange(item.completionCount - 1)}
                  disabled={item.completionCount <= 0}
                  aria-label={t('library.inspector.decreaseCompletions')}
                  className="flex h-8 w-8 items-center justify-center transition-colors duration-150 hover:bg-[var(--pt-surface-3)] disabled:opacity-40"
                  style={{
                    backgroundColor: 'var(--pt-surface-2)',
                    border: '1px solid var(--pt-border)',
                    borderRadius: 'var(--pt-radius-sm)',
                    color: 'var(--pt-text)',
                  }}
                >
                  <Minus size={13} />
                </button>
                <span
                  className="font-mono-tech min-w-[2.5rem] text-center text-sm font-semibold"
                  style={{ color: 'var(--pt-text)' }}
                >
                  {item.completionCount}x
                </span>
                <button
                  type="button"
                  onClick={() => void handleCompletionChange(item.completionCount + 1)}
                  aria-label={t('library.inspector.increaseCompletions')}
                  className="flex h-8 w-8 items-center justify-center transition-colors duration-150 hover:bg-[var(--pt-surface-3)]"
                  style={{
                    backgroundColor: 'var(--pt-surface-2)',
                    border: '1px solid var(--pt-border)',
                    borderRadius: 'var(--pt-radius-sm)',
                    color: 'var(--pt-accent-ink)',
                  }}
                >
                  <Plus size={13} />
                </button>
              </div>
            </div>

            {/* Calendar Date Card */}
            <div className="pt-card p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold" style={{ color: 'var(--pt-text)' }}>
                  <Calendar size={13} style={{ color: 'var(--pt-accent-ink)' }} />
                  <span>{t('detail.calendarDateTitle')}</span>
                </div>
                {eventDateDraft || eventLabelDraft ? (
                  <button
                    type="button"
                    onClick={() => void handleClearCalendarDate()}
                    className="inline-flex items-center gap-1 text-[11px] hover:underline"
                    style={{ color: 'var(--pt-muted)' }}
                  >
                    <X size={11} />
                    {t('common.clear')}
                  </button>
                ) : null}
              </div>

              <input
                type="date"
                aria-label={t('detail.calendarDateAria')}
                value={eventDateDraft}
                onChange={(e) => {
                  const val = e.target.value;
                  setEventDateDraft(val);
                  void commitCalendarDate(val, eventLabelDraft);
                }}
                className="font-mono-tech h-9 w-full px-3 text-xs focus:border-[var(--pt-accent)] focus:outline-none"
                style={{
                  backgroundColor: 'var(--pt-surface-2)',
                  border: '1px solid var(--pt-border)',
                  borderRadius: 'var(--pt-radius-sm)',
                  color: 'var(--pt-text)',
                }}
              />

              <input
                type="text"
                aria-label={t('detail.calendarLabelAria')}
                value={eventLabelDraft}
                onChange={(e) => setEventLabelDraft(e.target.value)}
                onBlur={() =>
                  void commitCalendarDate(eventDateDraft, eventLabelDraft)
                }
                onKeyDown={(e) => {
                  if (e.code === 'Enter') {
                    e.preventDefault();
                    (e.target as HTMLInputElement).blur();
                  }
                }}
                placeholder={t('detail.calendarLabelPlaceholder')}
                className="h-9 w-full px-3 text-xs focus:border-[var(--pt-accent)] focus:outline-none"
                style={{
                  backgroundColor: 'var(--pt-surface-2)',
                  border: '1px solid var(--pt-border)',
                  borderRadius: 'var(--pt-radius-sm)',
                  color: 'var(--pt-text)',
                }}
              />
            </div>
          </aside>

          {/* RIGHT 6-TAB WORKSPACE COLUMN */}
          <section className="flex min-w-0 flex-1 flex-col gap-5 w-full">
            {/* Tab Bar */}
            <div
              role="tablist"
              aria-label={t('detail.tablistAria')}
              className="flex items-center gap-1 overflow-x-auto p-1"
              style={{
                backgroundColor: 'var(--pt-surface)',
                border: '1px solid var(--pt-border)',
                borderRadius: 'var(--pt-radius-md)',
              }}
            >
              {tabs.map(({ id, label, count, Icon }) => {
                const isActive = activeTab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setActiveTab(id)}
                    className="flex h-9 shrink-0 items-center gap-1.5 px-3 text-xs whitespace-nowrap transition-colors duration-150"
                    style={{
                      borderRadius: 'var(--pt-radius-sm)',
                      backgroundColor: isActive
                        ? 'var(--pt-accent)'
                        : 'transparent',
                      color: isActive
                        ? 'var(--pt-accent-text)'
                        : 'var(--pt-text)',
                      fontWeight: isActive ? 700 : 500,
                    }}
                  >
                    <Icon
                      size={13}
                      style={{
                        color: isActive
                          ? 'var(--pt-accent-text)'
                          : 'var(--pt-muted)',
                      }}
                    />
                    <span>{label}</span>
                    {count !== undefined ? (
                      <span
                        className="font-mono-tech text-[11px]"
                        style={{
                          color: isActive
                            ? 'var(--pt-accent-text)'
                            : 'var(--pt-muted)',
                          opacity: isActive ? 0.85 : 1,
                        }}
                      >
                        ({count})
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>

            {/* Active Tab Panel */}
            <div>
              {activeTab === 'review' ? <ReviewSection item={item} /> : null}
              {activeTab === 'notes' ? <NotesSection item={item} /> : null}
              {activeTab === 'tips' ? <TipsSection item={item} /> : null}
              {activeTab === 'relations' ? <RelationsSection item={item} /> : null}
              {activeTab === 'characters' ? (
                <LinkedCharactersSection item={item} />
              ) : null}
              {activeTab === 'locations' ? (
                <LinkedLocationsSection item={item} />
              ) : null}
            </div>
          </section>
        </div>
      </div>

      {/* Edit Modal */}
      <AddEditMediaModal
        isOpen={isEditOpen}
        initialMediaType={item.mediaType}
        editingItem={item}
        onClose={() => setIsEditOpen(false)}
        onSave={handleSaveEdit}
        onDelete={handleDelete}
      />

      {/* Per-Project Background Picker Modal */}
      <BackgroundPickerModal
        isOpen={isBgPickerOpen}
        title={t('detail.cardBgModalTitle', { title: item.title })}
        subtitle={t('detail.cardBgModalSubtitle')}
        initialUriOrPreset={item.customBgUriOrPreset || null}
        initialDimming={item.customBgDimming}
        initialOpacity={item.customBgOpacity}
        onClose={() => setIsBgPickerOpen(false)}
        onApply={(result) => void handleApplyItemBackground(result)}
      />
    </div>
  );
}
