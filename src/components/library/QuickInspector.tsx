import {
  ExternalLink,
  EyeOff,
  FileText,
  Layers,
  Lightbulb,
  Minus,
  Pencil,
  Plus,
  Shield,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useI18n } from '../../i18n';
import { MEDIA_TYPE_META } from '../../types/media';
import type { MediaItem } from '../../types/schema';
import {
  formatProgressReadout,
  getProgressUnitLower,
} from '../../utils/mediaHelpers';
import { CustomSelect, type CustomSelectOption } from '../ui/CustomSelect';
import { MediaCover, ProgressBarWithDot } from './MediaItemCard';

interface QuickInspectorProps {
  item: MediaItem;
  rating: number | null;
  notesCount: number;
  tipsCount: number;
  disableEscapeClose?: boolean;
  onClose: () => void;
  onStatusChange: (item: MediaItem, nextStatus: string) => void;
  onProgressChange: (item: MediaItem, nextProgress: number) => void;
  onCompletionChange: (item: MediaItem, nextCount: number) => void;
  onToggleFavorite: (item: MediaItem) => void;
  onEdit: (item: MediaItem) => void;
  onDelete: (item: MediaItem) => void;
  onOpenDetail: (item: MediaItem) => void;
}

export function QuickInspector({
  item,
  rating,
  notesCount,
  tipsCount,
  disableEscapeClose = false,
  onClose,
  onStatusChange,
  onProgressChange,
  onCompletionChange,
  onToggleFavorite,
  onEdit,
  onDelete,
  onOpenDetail,
}: QuickInspectorProps) {
  const {
    lang,
    t,
    mediaTypeSingular,
    creatorLabel,
    progressUnit,
    statusLabel,
  } = useI18n();
  const [progressDraft, setProgressDraft] = useState(String(item.currentProgress));

  useEffect(() => {
    setProgressDraft(String(item.currentProgress));
  }, [item.id, item.currentProgress]);

  useEffect(() => {
    if (disableEscapeClose) return;

    function handleKeyDown(e: KeyboardEvent) {
      if (e.code === 'Escape') {
        const activeTag = (document.activeElement?.tagName ?? '').toLowerCase();
        if (activeTag === 'input' || activeTag === 'textarea') {
          return;
        }
        e.preventDefault();
        onClose();
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [disableEscapeClose, onClose]);

  const meta = MEDIA_TYPE_META[item.mediaType];
  const progress = formatProgressReadout(item, lang);
  const unitLower = getProgressUnitLower(item.mediaType, lang);

  const statusOptions = useMemo<CustomSelectOption<string>[]>(
    () => meta.statuses.map((st) => ({ value: st, label: statusLabel(st) })),
    [meta.statuses, statusLabel],
  );

  const commitProgressDraft = () => {
    const parsed = Number(progressDraft.replace(',', '.'));
    if (!Number.isFinite(parsed)) {
      setProgressDraft(String(item.currentProgress));
      return;
    }
    const nonNegative = Math.max(0, Math.round(parsed * 10) / 10);
    const clamped =
      !item.hasNoTargetUnits && item.totalProgress > 0
        ? Math.min(item.totalProgress, nonNegative)
        : nonNegative;

    if (clamped !== item.currentProgress) {
      onProgressChange(item, clamped);
    } else {
      setProgressDraft(String(item.currentProgress));
    }
  };

  const adjustProgress = (delta: number) => {
    const raw = Math.max(0, Math.round((item.currentProgress + delta) * 10) / 10);
    const clamped =
      !item.hasNoTargetUnits && item.totalProgress > 0
        ? Math.min(item.totalProgress, raw)
        : raw;
    if (clamped !== item.currentProgress) {
      onProgressChange(item, clamped);
    }
  };

  return (
    <aside
      aria-label={t('library.inspector.aria')}
      className="flex h-full w-[320px] shrink-0 flex-col overflow-hidden"
      style={{
        backgroundColor: 'var(--pt-bg-chrome)',
        borderLeft: '1px solid var(--pt-border)',
      }}
    >
      {/* Inspector Header */}
      <div
        className="flex h-12 shrink-0 items-center justify-between gap-2 px-4"
        style={{ borderBottom: '1px solid var(--pt-border)' }}
      >
        <span
          className="font-mono-tech text-xs font-semibold tracking-wide"
          style={{ color: 'var(--pt-muted)' }}
        >
          {t('library.inspector.title')}
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onToggleFavorite(item)}
            aria-label={
              item.isFavorite
                ? t('common.favoriteRemove')
                : t('common.favoriteAdd')
            }
            className="flex h-7 w-7 items-center justify-center transition-colors duration-150 hover:bg-[var(--pt-surface-2)]"
            style={{
              borderRadius: 'var(--pt-radius-sm)',
              color: item.isFavorite ? 'var(--pt-star-gold)' : 'var(--pt-muted)',
            }}
          >
            <Star size={14} fill={item.isFavorite ? 'currentColor' : 'none'} />
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('library.inspector.closeAria')}
            title={t('library.inspector.closeTitle')}
            className="flex h-7 w-7 items-center justify-center transition-colors duration-150 hover:bg-[var(--pt-surface-2)]"
            style={{
              borderRadius: 'var(--pt-radius-sm)',
              color: 'var(--pt-muted)',
            }}
          >
            <X size={15} />
          </button>
        </div>
      </div>

      {/* Scrollable Inspector Body */}
      <div className="flex-1 overflow-y-auto p-4">
        {/* Cover */}
        <div
          className="relative h-44 w-full overflow-hidden"
          style={{
            borderRadius: 'var(--pt-radius-md)',
            border: '1px solid var(--pt-border)',
          }}
        >
          <MediaCover item={item} iconSize={32} />
          {rating !== null ? (
            <span
              className="font-mono-tech absolute right-2 bottom-2 px-2 py-0.5 text-xs font-semibold"
              style={{
                backgroundColor: 'rgba(9, 9, 11, 0.9)',
                border: '1px solid rgba(255, 202, 40, 0.45)',
                borderRadius: 'var(--pt-radius-sm)',
                color: '#FFCA28',
              }}
            >
              ★ {rating}/10
            </span>
          ) : null}
        </div>

        {/* Title & Metadata */}
        <div className="mt-3.5">
          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            <span
              className="font-mono-tech font-semibold"
              style={{ color: 'var(--pt-accent-ink)' }}
            >
              {mediaTypeSingular(item.mediaType)}
            </span>
            {item.releaseYear ? (
              <>
                <span style={{ color: 'var(--pt-muted)' }}>·</span>
                <span
                  className="font-mono-tech"
                  style={{ color: 'var(--pt-muted)' }}
                >
                  {item.releaseYear}
                </span>
              </>
            ) : null}
            {item.ageRating ? (
              <>
                <span style={{ color: 'var(--pt-muted)' }}>·</span>
                <span
                  className="font-mono-tech"
                  style={{ color: 'var(--pt-muted)' }}
                >
                  {item.ageRating}
                </span>
              </>
            ) : null}
          </div>

          <h2
            className="mt-1 text-base font-semibold leading-snug tracking-tight"
            style={{ color: 'var(--pt-text)' }}
          >
            {item.title}
          </h2>
          <p className="mt-0.5 text-xs" style={{ color: 'var(--pt-muted)' }}>
            {creatorLabel(item.mediaType)}: {item.creator || t('common.notSpecified')}
          </p>

          {item.isHidden || item.isProtected || item.isSyncProtected ? (
            <div className="mt-2 flex flex-wrap gap-1.5 text-[10px]">
              {item.isHidden ? (
                <span
                  className="inline-flex items-center gap-1 px-1.5 py-0.5"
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
                  className="inline-flex items-center gap-1 px-1.5 py-0.5"
                  style={{
                    backgroundColor: 'rgba(251, 146, 60, 0.12)',
                    border: '1px solid rgba(251, 146, 60, 0.35)',
                    borderRadius: '3px',
                    color: 'var(--pt-status-paused)',
                  }}
                >
                  <Shield size={10} /> {t('common.protectedShort')}
                </span>
              ) : null}
              {item.isSyncProtected ? (
                <span
                  className="inline-flex items-center gap-1 px-1.5 py-0.5"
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
          ) : null}
        </div>

        {/* Status Quick-Changer */}
        <div
          className="mt-4 pt-4"
          style={{ borderTop: '1px solid var(--pt-border)' }}
        >
          <CustomSelect
            label={t('library.inspector.statusLabel')}
            options={statusOptions}
            value={item.status}
            onChange={(nextStatus) => onStatusChange(item, nextStatus)}
          />
        </div>

        {/* Interactive Progress Controls */}
        <div
          className="mt-4 pt-4"
          style={{ borderTop: '1px solid var(--pt-border)' }}
        >
          <div className="mb-2 flex items-center justify-between text-xs">
            <span style={{ color: 'var(--pt-muted)' }}>
              {t('library.inspector.progressLabel', {
                unit: progressUnit(item.mediaType),
              })}
            </span>
            {progress.percent !== null ? (
              <span
                className="font-mono-tech font-semibold"
                style={{ color: 'var(--pt-accent)' }}
              >
                {progress.percent}%
              </span>
            ) : null}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => adjustProgress(-1)}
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
                value={progressDraft}
                onChange={(e) => setProgressDraft(e.target.value)}
                onBlur={commitProgressDraft}
                onKeyDown={(e) => {
                  if (e.code === 'Enter') {
                    e.preventDefault();
                    commitProgressDraft();
                    (e.target as HTMLInputElement).blur();
                  } else if (e.code === 'Escape') {
                    e.stopPropagation();
                    setProgressDraft(String(item.currentProgress));
                    (e.target as HTMLInputElement).blur();
                  }
                }}
                className="font-mono-tech w-14 bg-transparent text-right text-sm font-semibold focus:outline-none"
                style={{ color: 'var(--pt-text)' }}
              />
              <span
                className="font-mono-tech truncate text-xs"
                style={{ color: 'var(--pt-muted)' }}
              >
                {!item.hasNoTargetUnits && item.totalProgress > 0
                  ? `/ ${item.totalProgress}`
                  : unitLower}
              </span>
            </div>

            <button
              type="button"
              onClick={() => adjustProgress(1)}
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
                color: 'var(--pt-accent)',
              }}
            >
              <Plus size={14} />
            </button>
          </div>

          <div className="mt-2.5">
            <ProgressBarWithDot
              ratio={progress.barRatio}
              hasTarget={progress.hasTarget}
            />
          </div>
        </div>

        {/* Completion Count Controls */}
        <div
          className="mt-4 flex items-center justify-between gap-2 pt-4"
          style={{ borderTop: '1px solid var(--pt-border)' }}
        >
          <span className="text-xs" style={{ color: 'var(--pt-muted)' }}>
            {t('library.inspector.completionsLabel')}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() =>
                onCompletionChange(item, Math.max(0, item.completionCount - 1))
              }
              disabled={item.completionCount <= 0}
              aria-label={t('library.inspector.decreaseCompletions')}
              className="flex h-7 w-7 items-center justify-center transition-colors duration-150 hover:bg-[var(--pt-surface-3)] disabled:opacity-40"
              style={{
                backgroundColor: 'var(--pt-surface-2)',
                border: '1px solid var(--pt-border)',
                borderRadius: 'var(--pt-radius-sm)',
                color: 'var(--pt-text)',
              }}
            >
              <Minus size={12} />
            </button>
            <span
              className="font-mono-tech min-w-[2.5rem] text-center text-xs font-semibold"
              style={{ color: 'var(--pt-text)' }}
            >
              {item.completionCount}x
            </span>
            <button
              type="button"
              onClick={() => onCompletionChange(item, item.completionCount + 1)}
              aria-label={t('library.inspector.increaseCompletions')}
              className="flex h-7 w-7 items-center justify-center transition-colors duration-150 hover:bg-[var(--pt-surface-3)]"
              style={{
                backgroundColor: 'var(--pt-surface-2)',
                border: '1px solid var(--pt-border)',
                borderRadius: 'var(--pt-radius-sm)',
                color: 'var(--pt-accent)',
              }}
            >
              <Plus size={12} />
            </button>
          </div>
        </div>

        {/* Counts summary */}
        <div
          className="mt-3 flex items-center gap-4 text-xs"
          style={{ color: 'var(--pt-muted)' }}
        >
          <span className="font-mono-tech inline-flex items-center gap-1">
            <FileText size={12} /> {t('library.inspector.notesCount', { count: notesCount })}
          </span>
          <span className="font-mono-tech inline-flex items-center gap-1">
            <Lightbulb size={12} /> {t('library.inspector.tipsCount', { count: tipsCount })}
          </span>
        </div>

        {/* Genres */}
        {item.genres.length > 0 ? (
          <div
            className="mt-4 pt-4"
            style={{ borderTop: '1px solid var(--pt-border)' }}
          >
            <div className="mb-2 text-xs" style={{ color: 'var(--pt-muted)' }}>
              {t('library.inspector.genresLabel')}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {item.genres.map((genre) => (
                <span
                  key={genre}
                  className="px-2 py-0.5 text-[11px]"
                  style={{
                    backgroundColor: 'var(--pt-surface-2)',
                    border: '1px solid var(--pt-border)',
                    borderRadius: 'var(--pt-radius-sm)',
                    color: 'var(--pt-text)',
                  }}
                >
                  {genre}
                </span>
              ))}
            </div>
          </div>
        ) : null}

        {/* Description preview */}
        <div
          className="mt-4 pt-4"
          style={{ borderTop: '1px solid var(--pt-border)' }}
        >
          <div className="mb-1.5 text-xs" style={{ color: 'var(--pt-muted)' }}>
            {t('library.inspector.descriptionLabel')}
          </div>
          <p
            className="line-clamp-5 text-xs leading-relaxed whitespace-pre-wrap"
            style={{ color: item.description ? 'var(--pt-text)' : 'var(--pt-muted)' }}
          >
            {item.description || t('library.inspector.noDescription')}
          </p>
        </div>

        {item.externalUrl ? (
          <div className="mt-3">
            <a
              href={item.externalUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-medium hover:underline"
              style={{ color: 'var(--pt-accent)' }}
            >
              <ExternalLink size={12} />
              {t('common.externalLink')}
            </a>
          </div>
        ) : null}
      </div>

      {/* Inspector Footer Actions */}
      <div
        className="flex shrink-0 flex-col gap-2 p-3.5"
        style={{
          borderTop: '1px solid var(--pt-border)',
          backgroundColor: 'var(--pt-bg)',
        }}
      >
        <button
          type="button"
          onClick={() => onOpenDetail(item)}
          className="flex h-9 w-full items-center justify-center gap-2 px-3 text-xs font-bold whitespace-nowrap transition-colors duration-150 hover:bg-[var(--pt-accent-hover)]"
          style={{
            backgroundColor: 'var(--pt-accent)',
            borderRadius: 'var(--pt-radius-sm)',
            color: 'var(--pt-accent-text)',
          }}
        >
          <Layers size={13} />
          {t('library.inspector.openFullDetail')}
        </button>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => onEdit(item)}
            className="flex h-9 items-center justify-center gap-1.5 px-3 text-xs font-medium whitespace-nowrap transition-colors duration-150 hover:bg-[var(--pt-surface-3)]"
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
            onClick={() => onDelete(item)}
            className="flex h-9 items-center justify-center gap-1.5 px-3 text-xs font-medium whitespace-nowrap transition-colors duration-150 hover:bg-[var(--pt-surface-3)]"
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
    </aside>
  );
}
