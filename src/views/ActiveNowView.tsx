import {
  ArrowRight,
  BookOpen,
  Check,
  Gamepad2,
  Minus,
  Play,
  Plus,
  Tv,
} from 'lucide-react';
import { useCallback, useMemo, useState } from 'react';
import {
  MEDIA_TYPE_ICONS,
  MediaCover,
  ProgressBarWithDot,
} from '../components/library/MediaItemCard';
import { useApp } from '../context/AppContext';
import { useI18n } from '../i18n';
import {
  MEDIA_TYPE_ORDER,
  type MediaType,
} from '../types/media';
import type { MediaItem } from '../types/schema';
import {
  buildActivityLogEntry,
  formatProgressReadout,
  getCompletedStatus,
  getStatusBadgeStyle,
  isActiveStatus,
} from '../utils/mediaHelpers';

export function ActiveNowView() {
  const { db, updateDatabase, setActiveRoute, openItemDetail, showToast } = useApp();
  const {
    lang,
    t,
    mediaTypeName,
    mediaTypeSingular,
    creatorLabel,
    statusLabel,
  } = useI18n();
  const [selectedCategory, setSelectedCategory] = useState<'ALL' | MediaType>('ALL');

  const activeItems = useMemo(() => {
    return db.items
      .filter((item) => !item.isHidden && isActiveStatus(item.status))
      .sort((a, b) => b.updatedAt - a.updatedAt);
  }, [db.items]);

  const kpi = useMemo(() => {
    let playing = 0;
    let reading = 0;
    let watching = 0;

    for (const item of activeItems) {
      if (item.mediaType === 'GAME') {
        playing += 1;
      } else if (item.mediaType === 'BOOK' || item.mediaType === 'MANGA') {
        reading += 1;
      } else {
        watching += 1;
      }
    }

    return {
      total: activeItems.length,
      playing,
      reading,
      watching,
    };
  }, [activeItems]);

  const countsByType = useMemo(() => {
    const map = new Map<MediaType, number>();
    for (const item of activeItems) {
      map.set(item.mediaType, (map.get(item.mediaType) ?? 0) + 1);
    }
    return map;
  }, [activeItems]);

  const availableCategories = useMemo(
    () => MEDIA_TYPE_ORDER.filter((type) => (countsByType.get(type) ?? 0) > 0),
    [countsByType],
  );

  // If the currently selected category becomes empty after completing its last item, fall back to ALL
  const effectiveCategory: 'ALL' | MediaType =
    selectedCategory !== 'ALL' && !countsByType.has(selectedCategory)
      ? 'ALL'
      : selectedCategory;

  const visibleItems = useMemo(() => {
    if (effectiveCategory === 'ALL') return activeItems;
    return activeItems.filter((item) => item.mediaType === effectiveCategory);
  }, [activeItems, effectiveCategory]);

  const handleAdjustProgress = useCallback(
    async (item: MediaItem, delta: number) => {
      const raw = Math.max(0, Math.round((item.currentProgress + delta) * 10) / 10);
      const nextProgress =
        !item.hasNoTargetUnits && item.totalProgress > 0
          ? Math.min(item.totalProgress, raw)
          : raw;

      if (nextProgress === item.currentProgress) return;

      await updateDatabase((prev) => {
        const logEntry = buildActivityLogEntry(prev.activityLogs, {
          eventType: 'PROGRESS_UPDATED',
          targetId: item.id,
          targetTitle: item.title,
          oldValue: String(item.currentProgress),
          newValue: String(nextProgress),
          description: `Прогрес «${item.title}»: ${item.currentProgress} → ${nextProgress}.`,
        });

        return {
          ...prev,
          items: prev.items.map((it) =>
            it.id === item.id
              ? { ...it, currentProgress: nextProgress, updatedAt: Date.now() }
              : it,
          ),
          activityLogs: [...prev.activityLogs, logEntry],
        };
      });
    },
    [updateDatabase],
  );

  const handleCompleteItem = useCallback(
    async (item: MediaItem) => {
      const completedStatus = getCompletedStatus(item.mediaType);
      const nextProgress =
        item.totalProgress > 0 ? item.totalProgress : item.currentProgress;
      const nextCompletions = item.completionCount + 1;

      await updateDatabase((prev) => {
        const logEntry = buildActivityLogEntry(prev.activityLogs, {
          eventType: 'ITEM_COMPLETED',
          targetId: item.id,
          targetTitle: item.title,
          oldValue: item.status,
          newValue: completedStatus,
          description: `Завершено «${item.title}» (${completedStatus}, завершень: ${nextCompletions}x).`,
        });

        return {
          ...prev,
          items: prev.items.map((it) =>
            it.id === item.id
              ? {
                  ...it,
                  status: completedStatus,
                  currentProgress: nextProgress,
                  completionCount: nextCompletions,
                  updatedAt: Date.now(),
                }
              : it,
          ),
          activityLogs: [...prev.activityLogs, logEntry],
        };
      });

      showToast(
        'success',
        t('activeNow.completedToastTitle'),
        `«${item.title}» → ${statusLabel(completedStatus)} (${nextCompletions}x).`,
      );
    },
    [showToast, statusLabel, t, updateDatabase],
  );

  const kpiCards = [
    {
      label: t('activeNow.kpiTotal'),
      value: kpi.total,
      color: 'var(--pt-accent-ink)',
      borderColor: 'var(--pt-accent-border)',
      bgTint: 'var(--pt-accent-soft)',
      Icon: Play,
    },
    {
      label: t('activeNow.kpiPlaying'),
      value: kpi.playing,
      color: '#38BDF8',
      borderColor: 'rgba(56, 189, 248, 0.35)',
      bgTint: 'rgba(56, 189, 248, 0.12)',
      Icon: Gamepad2,
    },
    {
      label: t('activeNow.kpiReading'),
      value: kpi.reading,
      color: '#A855F7',
      borderColor: 'rgba(168, 85, 247, 0.35)',
      bgTint: 'rgba(168, 85, 247, 0.12)',
      Icon: BookOpen,
    },
    {
      label: t('activeNow.kpiWatching'),
      value: kpi.watching,
      color: '#34D399',
      borderColor: 'rgba(52, 211, 153, 0.35)',
      bgTint: 'rgba(52, 211, 153, 0.12)',
      Icon: Tv,
    },
  ];

  return (
    <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-6">
      {/* Header */}
      <header className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
        <div>
          <h2
            className="text-xl font-semibold tracking-tight"
            style={{ color: 'var(--pt-bg-text)' }}
          >
            {t('activeNow.title')}
          </h2>
          <p className="mt-0.5 text-sm" style={{ color: 'var(--pt-bg-muted)' }}>
            {t('activeNow.subtitle')}
          </p>
        </div>
      </header>

      {/* Top 4 KPI Summary Cards */}
      <section
        aria-label={t('activeNow.kpiAria')}
        className="grid grid-cols-2 gap-4 lg:grid-cols-4"
      >
        {kpiCards.map(({ label, value, color, borderColor, bgTint, Icon }) => (
          <div
            key={label}
            className="pt-card flex items-center justify-between gap-3 p-4"
          >
            <div className="min-w-0">
              <div
                className="truncate text-xs font-medium"
                style={{ color: 'var(--pt-muted)' }}
              >
                {label}
              </div>
              <div
                className="font-mono-tech mt-1 text-2xl font-bold tracking-tight"
                style={{ color }}
              >
                {value}
              </div>
            </div>
            <div
              className="flex h-10 w-10 shrink-0 items-center justify-center"
              style={{
                backgroundColor: bgTint,
                border: `1px solid ${borderColor}`,
                borderRadius: 'var(--pt-radius-sm)',
                color,
              }}
            >
              <Icon size={18} />
            </div>
          </div>
        ))}
      </section>

      {/* Category Filter Buttons */}
      {activeItems.length > 0 ? (
        <div
          role="group"
          aria-label={t('activeNow.filterAria')}
          className="flex flex-wrap items-center gap-1.5"
        >
          <button
            type="button"
            onClick={() => setSelectedCategory('ALL')}
            className="h-8 px-3 text-xs whitespace-nowrap transition-colors duration-150"
            style={{
              borderRadius: 'var(--pt-radius-sm)',
              backgroundColor:
                effectiveCategory === 'ALL'
                  ? 'var(--pt-accent)'
                  : 'var(--pt-surface)',
              border: `1px solid ${
                effectiveCategory === 'ALL'
                  ? 'var(--pt-accent)'
                  : 'var(--pt-border)'
              }`,
              color:
                effectiveCategory === 'ALL'
                  ? 'var(--pt-accent-text)'
                  : 'var(--pt-text)',
              fontWeight: effectiveCategory === 'ALL' ? 700 : 500,
            }}
          >
            {t('activeNow.allCount', { count: activeItems.length })}
          </button>

          {availableCategories.map((type) => {
            const count = countsByType.get(type) ?? 0;
            const active = effectiveCategory === type;

            return (
              <button
                key={type}
                type="button"
                onClick={() => setSelectedCategory(type)}
                className="h-8 px-3 text-xs whitespace-nowrap transition-colors duration-150"
                style={{
                  borderRadius: 'var(--pt-radius-sm)',
                  backgroundColor: active
                    ? 'var(--pt-accent)'
                    : 'var(--pt-surface)',
                  border: `1px solid ${
                    active ? 'var(--pt-accent)' : 'var(--pt-border)'
                  }`,
                  color: active ? 'var(--pt-accent-text)' : 'var(--pt-text)',
                  fontWeight: active ? 700 : 500,
                }}
              >
                {mediaTypeName(type)} ({count})
              </button>
            );
          })}
        </div>
      ) : null}

      {/* 2-Column Desktop Grid or Empty State */}
      {visibleItems.length === 0 ? (
        <div className="mx-auto flex w-full max-w-lg flex-col items-center py-8 text-center">
          <div className="pt-card w-full p-7">
            <div
              className="mx-auto flex h-12 w-12 items-center justify-center"
              style={{
                backgroundColor: 'var(--pt-accent-soft)',
                border: '1px solid var(--pt-accent-border)',
                borderRadius: 'var(--pt-radius-md)',
                color: 'var(--pt-accent-ink)',
              }}
            >
              <Play size={20} />
            </div>
            <h3
              className="mt-4 text-base font-semibold tracking-tight"
              style={{ color: 'var(--pt-text)' }}
            >
              {t('activeNow.emptyTitle')}
            </h3>
            <p
              className="mt-1.5 text-xs leading-relaxed"
              style={{ color: 'var(--pt-muted)' }}
            >
              {t('activeNow.emptyDesc')}
            </p>
            <button
              type="button"
              onClick={() => setActiveRoute('library')}
              className="mt-5 inline-flex h-9 items-center gap-2 px-4 text-xs font-bold whitespace-nowrap transition-colors duration-150 hover:bg-[var(--pt-accent-hover)]"
              style={{
                backgroundColor: 'var(--pt-accent)',
                color: 'var(--pt-accent-text)',
                borderRadius: 'var(--pt-radius-sm)',
              }}
            >
              {t('activeNow.goToLibrary')}
              <ArrowRight size={14} />
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {visibleItems.map((item) => {
            const TypeIcon = MEDIA_TYPE_ICONS[item.mediaType];
            const statusStyle = getStatusBadgeStyle(item.status);
            const progress = formatProgressReadout(item, lang);

            return (
              <article
                key={item.id}
                className="pt-card flex gap-4 p-4 transition-colors duration-150 hover:border-[var(--pt-border-strong)]"
              >
                {/* Cover */}
                <button
                  type="button"
                  onClick={() => openItemDetail(item.id)}
                  aria-label={t('activeNow.openCardAria', { title: item.title })}
                  className="h-32 w-24 shrink-0 overflow-hidden transition-opacity duration-150 hover:opacity-90"
                  style={{
                    borderRadius: 'var(--pt-radius-sm)',
                    border: '1px solid var(--pt-border)',
                  }}
                >
                  <MediaCover item={item} iconSize={24} />
                </button>

                {/* Details + Interactive Controls */}
                <div className="flex min-w-0 flex-1 flex-col justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-semibold whitespace-nowrap"
                        style={{
                          backgroundColor: 'var(--pt-surface-2)',
                          border: '1px solid var(--pt-border)',
                          borderRadius: '3px',
                          color: 'var(--pt-muted)',
                        }}
                      >
                        <TypeIcon size={10} />
                        {mediaTypeSingular(item.mediaType)}
                      </span>

                      <span
                        className="inline-flex items-center gap-1.5 px-2 py-0.5 text-[10px] font-medium whitespace-nowrap"
                        style={{
                          backgroundColor: statusStyle.bg,
                          border: `1px solid ${statusStyle.border}`,
                          borderRadius: '3px',
                          color: statusStyle.color,
                        }}
                      >
                        <span
                          className="h-1.5 w-1.5 rounded-full"
                          style={{ backgroundColor: statusStyle.color }}
                        />
                        {statusLabel(item.status)}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => openItemDetail(item.id)}
                      className="mt-1.5 block max-w-full truncate text-left text-sm font-semibold transition-colors duration-150 hover:text-[var(--pt-accent-ink)]"
                      style={{ color: 'var(--pt-text)' }}
                      title={item.title}
                    >
                      {item.title}
                    </button>
                    <p
                      className="truncate text-xs"
                      style={{ color: 'var(--pt-muted)' }}
                    >
                      {item.creator ||
                        t('activeNow.creatorNotSpecified', {
                          creator: creatorLabel(item.mediaType),
                        })}
                    </p>
                  </div>

                  {/* Progress Track + Stepper + Complete Action */}
                  <div className="space-y-2.5">
                    <ProgressBarWithDot
                      ratio={progress.barRatio}
                      hasTarget={progress.hasTarget}
                    />

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => void handleAdjustProgress(item, -1)}
                          disabled={item.currentProgress <= 0}
                          aria-label={t('activeNow.decreaseProgressAria', {
                            title: item.title,
                          })}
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
                          className="font-mono-tech px-2 text-xs font-medium whitespace-nowrap"
                          style={{ color: 'var(--pt-text)' }}
                        >
                          {progress.text}
                        </span>

                        <button
                          type="button"
                          onClick={() => void handleAdjustProgress(item, 1)}
                          disabled={
                            !item.hasNoTargetUnits &&
                            item.totalProgress > 0 &&
                            item.currentProgress >= item.totalProgress
                          }
                          aria-label={t('activeNow.increaseProgressAria', {
                            title: item.title,
                          })}
                          className="flex h-8 w-8 items-center justify-center transition-colors duration-150 hover:bg-[var(--pt-surface-3)] disabled:opacity-40"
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

                      <button
                        type="button"
                        onClick={() => void handleCompleteItem(item)}
                        className="flex h-8 items-center gap-1.5 px-3 text-xs font-bold whitespace-nowrap transition-colors duration-150 hover:bg-[var(--pt-accent-hover)]"
                        style={{
                          backgroundColor: 'var(--pt-accent)',
                          color: 'var(--pt-accent-text)',
                          borderRadius: 'var(--pt-radius-sm)',
                        }}
                      >
                        <Check size={13} strokeWidth={2.5} />
                        {t('activeNow.completeButton')}
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
