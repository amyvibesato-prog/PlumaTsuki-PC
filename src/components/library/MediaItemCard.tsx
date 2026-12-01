import {
  BookOpen,
  Clapperboard,
  EyeOff,
  FileText,
  Gamepad2,
  Lightbulb,
  Pencil,
  Repeat,
  Shield,
  Sparkles,
  Star,
  Tv,
  BookMarked,
  type LucideIcon,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useI18n } from '../../i18n';
import type { LibraryViewMode } from '../../storage/StorageAdapter';
import type { MediaType } from '../../types/media';
import type { MediaItem } from '../../types/schema';
import {
  formatProgressReadout,
  getStatusBadgeStyle,
  resolveSafeCoverUrl,
} from '../../utils/mediaHelpers';

export const MEDIA_TYPE_ICONS: Record<MediaType, LucideIcon> = {
  GAME: Gamepad2,
  BOOK: BookOpen,
  MOVIE: Clapperboard,
  SERIES: Tv,
  ANIME: Sparkles,
  MANGA: BookMarked,
};

interface MediaCoverProps {
  item: MediaItem;
  className?: string;
  iconSize?: number;
}

export function MediaCover({
  item,
  className = '',
  iconSize = 24,
}: MediaCoverProps) {
  const safeUrl = resolveSafeCoverUrl(item.imageUrl);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [safeUrl]);

  const Icon = MEDIA_TYPE_ICONS[item.mediaType];

  if (safeUrl && !failed) {
    return (
      <img
        src={safeUrl}
        alt={item.title}
        referrerPolicy="no-referrer"
        loading="lazy"
        onError={() => setFailed(true)}
        className={`block h-full w-full object-cover ${className}`}
      />
    );
  }

  return (
    <div
      className={`flex h-full w-full flex-col items-center justify-center gap-1.5 select-none ${className}`}
      style={{
        background:
          'linear-gradient(145deg, var(--pt-surface-2) 0%, var(--pt-bg-chrome) 100%)',
      }}
      aria-hidden="true"
    >
      <Icon
        size={iconSize}
        style={{ color: 'var(--pt-muted)', opacity: 0.72 }}
      />
    </div>
  );
}

interface ProgressBarWithDotProps {
  ratio: number;
  hasTarget: boolean;
}

export function ProgressBarWithDot({
  ratio,
  hasTarget,
}: ProgressBarWithDotProps) {
  const clamped = Math.min(1, Math.max(0, ratio));
  const percent = clamped * 100;

  return (
    <div className="progress-track relative overflow-visible">
      <div
        className="h-full transition-all duration-150"
        style={{
          width: `${percent}%`,
          borderRadius: 'var(--pt-radius-sm)',
          backgroundColor: hasTarget
            ? 'var(--pt-accent)'
            : 'var(--pt-status-in-progress)',
        }}
      />
      {percent > 2 ? (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 h-2 w-2 -translate-y-1/2 rounded-full"
          style={{
            left: `calc(${percent}% - 4px)`,
            backgroundColor: hasTarget
              ? 'var(--pt-accent)'
              : 'var(--pt-status-in-progress)',
            boxShadow: '0 0 0 2px var(--pt-surface)',
          }}
        />
      ) : null}
    </div>
  );
}

interface MediaItemCardProps {
  item: MediaItem;
  mode: LibraryViewMode;
  isSelected: boolean;
  rating: number | null;
  notesCount: number;
  tipsCount: number;
  onSelect: (item: MediaItem) => void;
  onDoubleClick?: (item: MediaItem) => void;
  onToggleFavorite: (item: MediaItem) => void;
  onEdit: (item: MediaItem) => void;
}

function formatPartLabel(item: MediaItem): string | null {
  const partType = item.partType.trim();
  const hasPartNumber =
    item.partNumber !== null &&
    item.partNumber !== undefined &&
    String(item.partNumber).trim() !== '';

  if (!partType && !hasPartNumber) {
    return null;
  }
  if (partType && hasPartNumber) {
    return `${partType} ${item.partNumber}`;
  }
  if (partType) {
    return partType;
  }
  return `#${item.partNumber}`;
}

export function MediaItemCard({
  item,
  mode,
  isSelected,
  rating,
  notesCount,
  tipsCount,
  onSelect,
  onDoubleClick,
  onToggleFavorite,
  onEdit,
}: MediaItemCardProps) {
  const { lang, t, statusLabel } = useI18n();
  const statusStyle = getStatusBadgeStyle(item.status);
  const displayStatus = statusLabel(item.status);
  const progress = formatProgressReadout(item, lang);
  const partLabel = formatPartLabel(item);

  const borderColor = isSelected ? 'var(--pt-accent)' : 'var(--pt-border)';
  const cardBg = isSelected ? 'var(--pt-surface-2)' : 'var(--pt-surface)';

  // COMPACT MODE
  if (mode === 'compact') {
    return (
      <div
        role="button"
        tabIndex={0}
        onClick={() => onSelect(item)}
        onDoubleClick={() => onDoubleClick?.(item)}
        onKeyDown={(e) => {
          if (e.code === 'Enter' || e.code === 'Space') {
            e.preventDefault();
            onSelect(item);
          }
        }}
        className="group flex items-center gap-3 px-3 py-2 transition-colors duration-150 hover:bg-[var(--pt-surface-2)]"
        style={{
          backgroundColor: cardBg,
          border: `1px solid ${borderColor}`,
          borderRadius: 'var(--pt-radius-sm)',
        }}
      >
        <div
          className="h-9 w-7 shrink-0 overflow-hidden"
          style={{
            borderRadius: '3px',
            border: '1px solid var(--pt-border)',
          }}
        >
          <MediaCover item={item} iconSize={14} />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <span
              className="truncate text-[13px] font-semibold"
              style={{ color: 'var(--pt-text)' }}
            >
              {item.title}
            </span>
            {partLabel ? (
              <span
                className="font-mono-tech shrink-0 px-1.5 py-0.5 text-[10px] font-semibold whitespace-nowrap"
                style={{
                  backgroundColor: 'var(--pt-accent-soft)',
                  border: '1px solid var(--pt-accent-border)',
                  borderRadius: '3px',
                  color: 'var(--pt-accent)',
                }}
              >
                {partLabel}
              </span>
            ) : null}
            {item.isHidden ? (
              <EyeOff
                size={12}
                className="shrink-0"
                style={{ color: 'var(--pt-muted)' }}
                aria-label={t('common.hidden')}
              />
            ) : null}
            {item.isProtected ? (
              <Shield
                size={12}
                className="shrink-0"
                style={{ color: 'var(--pt-status-paused)' }}
                aria-label={t('common.protected')}
              />
            ) : null}
          </div>
          {item.creator ? (
            <div
              className="truncate text-[11px]"
              style={{ color: 'var(--pt-muted)' }}
            >
              {item.creator}
              {item.releaseYear ? ` · ${item.releaseYear}` : ''}
            </div>
          ) : null}
        </div>

        <span
          className="hidden shrink-0 items-center gap-1.5 px-2 py-0.5 text-[11px] font-medium whitespace-nowrap md:inline-flex"
          style={{
            backgroundColor: statusStyle.bg,
            border: `1px solid ${statusStyle.border}`,
            borderRadius: 'var(--pt-radius-sm)',
            color: statusStyle.color,
          }}
        >
          <span
            className="h-1.5 w-1.5 rounded-full"
            style={{ backgroundColor: statusStyle.color }}
          />
          {displayStatus}
        </span>

        <span
          className="font-mono-tech hidden w-28 shrink-0 text-right text-[11px] sm:inline"
          style={{ color: 'var(--pt-muted)' }}
        >
          {progress.compactText}
        </span>

        {rating !== null ? (
          <span
            className="font-mono-tech shrink-0 text-[11px] font-semibold whitespace-nowrap"
            style={{ color: 'var(--pt-star-gold)' }}
          >
            ★ {rating}/10
          </span>
        ) : (
          <span
            className="font-mono-tech hidden w-12 shrink-0 text-right text-[11px] sm:inline"
            style={{ color: 'var(--pt-border-strong)' }}
          >
            —
          </span>
        )}

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleFavorite(item);
            }}
            aria-label={
              item.isFavorite
                ? t('common.favoriteRemove')
                : t('common.favoriteAdd')
            }
            className="flex h-7 w-7 items-center justify-center transition-colors duration-150 hover:bg-[var(--pt-surface-3)]"
            style={{
              borderRadius: 'var(--pt-radius-sm)',
              color: item.isFavorite ? 'var(--pt-star-gold)' : 'var(--pt-muted)',
            }}
          >
            <Star
              size={14}
              fill={item.isFavorite ? 'currentColor' : 'none'}
            />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onEdit(item);
            }}
            aria-label={t('library.card.editAria', { title: item.title })}
            className="flex h-7 w-7 items-center justify-center transition-colors duration-150 hover:bg-[var(--pt-surface-3)]"
            style={{
              borderRadius: 'var(--pt-radius-sm)',
              color: 'var(--pt-muted)',
            }}
          >
            <Pencil size={13} />
          </button>
        </div>
      </div>
    );
  }

  // LIST MODE
  if (mode === 'list') {
    return (
      <div
        role="button"
        tabIndex={0}
        onClick={() => onSelect(item)}
        onDoubleClick={() => onDoubleClick?.(item)}
        onKeyDown={(e) => {
          if (e.code === 'Enter' || e.code === 'Space') {
            e.preventDefault();
            onSelect(item);
          }
        }}
        className="group flex gap-3.5 p-3 transition-colors duration-150 hover:bg-[var(--pt-surface-2)]"
        style={{
          backgroundColor: cardBg,
          border: `1px solid ${borderColor}`,
          borderRadius: 'var(--pt-radius-md)',
          boxShadow: 'var(--pt-card-shadow)',
        }}
      >
        <div
          className="relative h-24 w-[70px] shrink-0 overflow-hidden"
          style={{
            borderRadius: 'var(--pt-radius-sm)',
            border: '1px solid var(--pt-border)',
          }}
        >
          <MediaCover item={item} iconSize={20} />
          {rating !== null ? (
            <div
              className="font-mono-tech absolute right-1 bottom-1 px-1 py-0.5 text-[10px] font-semibold"
              style={{
                backgroundColor: 'rgba(9, 9, 11, 0.88)',
                border: '1px solid rgba(255, 202, 40, 0.45)',
                borderRadius: '3px',
                color: '#FFCA28',
              }}
            >
              ★ {rating}
            </div>
          ) : null}
        </div>

        <div className="flex min-w-0 flex-1 flex-col justify-between gap-2">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3
                  className="truncate text-sm font-semibold"
                  style={{ color: 'var(--pt-text)' }}
                >
                  {item.title}
                </h3>
                {partLabel ? (
                  <span
                    className="font-mono-tech shrink-0 px-1.5 py-0.5 text-[10px] font-semibold whitespace-nowrap"
                    style={{
                      backgroundColor: 'var(--pt-accent-soft)',
                      border: '1px solid var(--pt-accent-border)',
                      borderRadius: '3px',
                      color: 'var(--pt-accent-ink)',
                    }}
                  >
                    {partLabel}
                  </span>
                ) : null}
                <span
                  className="inline-flex shrink-0 items-center gap-1.5 px-2 py-0.5 text-[11px] font-medium whitespace-nowrap"
                  style={{
                    backgroundColor: statusStyle.bg,
                    border: `1px solid ${statusStyle.border}`,
                    borderRadius: 'var(--pt-radius-sm)',
                    color: statusStyle.color,
                  }}
                >
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: statusStyle.color }}
                  />
                  {displayStatus}
                </span>
                {item.isHidden ? (
                  <span
                    className="font-mono-tech inline-flex items-center gap-1 text-[10px]"
                    style={{ color: 'var(--pt-muted)' }}
                  >
                    <EyeOff size={11} /> {t('common.hidden')}
                  </span>
                ) : null}
              </div>

              <div
                className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs"
                style={{ color: 'var(--pt-muted)' }}
              >
                {item.creator ? <span>{item.creator}</span> : null}
                {item.releaseYear ? (
                  <span className="font-mono-tech">· {item.releaseYear}</span>
                ) : null}
                {item.ageRating ? (
                  <span className="font-mono-tech">· {item.ageRating}</span>
                ) : null}
                {item.genres.slice(0, 3).map((genre) => (
                  <span key={genre} className="text-[11px]">
                    · {genre}
                  </span>
                ))}
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleFavorite(item);
                }}
                aria-label={
                  item.isFavorite
                    ? t('common.favoriteRemove')
                    : t('common.favoriteAdd')
                }
                className="flex h-7 w-7 items-center justify-center transition-colors duration-150 hover:bg-[var(--pt-surface-3)]"
                style={{
                  borderRadius: 'var(--pt-radius-sm)',
                  color: item.isFavorite
                    ? 'var(--pt-star-gold)'
                    : 'var(--pt-muted)',
                }}
              >
                <Star
                  size={14}
                  fill={item.isFavorite ? 'currentColor' : 'none'}
                />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onEdit(item);
                }}
                aria-label={t('library.card.editAria', { title: item.title })}
                className="flex h-7 w-7 items-center justify-center transition-colors duration-150 hover:bg-[var(--pt-surface-3)]"
                style={{
                  borderRadius: 'var(--pt-radius-sm)',
                  color: 'var(--pt-muted)',
                }}
              >
                <Pencil size={13} />
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span
                  className="font-mono-tech truncate"
                  style={{ color: 'var(--pt-text)' }}
                >
                  {progress.text}
                </span>
              </div>
              <ProgressBarWithDot
                ratio={progress.barRatio}
                hasTarget={progress.hasTarget}
              />
            </div>

            <div
              className="font-mono-tech flex shrink-0 items-center gap-3 text-[11px]"
              style={{ color: 'var(--pt-muted)' }}
            >
              <span
                className="inline-flex items-center gap-1"
                title={t('library.card.completionsShort')}
              >
                <Repeat size={11} />
                {item.completionCount}x
              </span>
              <span
                className="inline-flex items-center gap-1"
                title={t('library.card.notesTitle')}
              >
                <FileText size={11} />
                {notesCount}
              </span>
              <span
                className="inline-flex items-center gap-1"
                title={t('library.card.tipsTitle')}
              >
                <Lightbulb size={11} />
                {tipsCount}
              </span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // GRID MODE (Плитка)
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onSelect(item)}
      onDoubleClick={() => onDoubleClick?.(item)}
      onKeyDown={(e) => {
        if (e.code === 'Enter' || e.code === 'Space') {
          e.preventDefault();
          onSelect(item);
        }
      }}
      className="group flex flex-col overflow-hidden transition-colors duration-150 hover:border-[var(--pt-border-strong)]"
      style={{
        backgroundColor: cardBg,
        border: `1px solid ${borderColor}`,
        borderRadius: 'var(--pt-radius-md)',
        boxShadow: 'var(--pt-card-shadow)',
      }}
    >
      {/* Cover Header */}
      <div
        className="relative h-40 w-full overflow-hidden"
        style={{ borderBottom: '1px solid var(--pt-border)' }}
      >
        <MediaCover item={item} iconSize={28} />

        {/* Subtle bottom scrim for legibility */}
        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 h-14"
          style={{
            background:
              'linear-gradient(to top, rgba(9,9,11,0.86) 0%, rgba(9,9,11,0.35) 60%, transparent 100%)',
          }}
        />

        {/* Top-left Status Pill */}
        <div className="absolute top-2 left-2 flex max-w-[70%] items-center gap-1">
          <span
            className="inline-flex items-center gap-1.5 truncate px-2 py-0.5 text-[11px] font-medium whitespace-nowrap"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--pt-surface) 92%, transparent)',
              backdropFilter: 'blur(6px)',
              border: `1px solid ${statusStyle.border}`,
              borderRadius: 'var(--pt-radius-sm)',
              color: statusStyle.color,
            }}
          >
            <span
              className="h-1.5 w-1.5 shrink-0 rounded-full"
              style={{ backgroundColor: statusStyle.color }}
            />
            <span className="truncate">{displayStatus}</span>
          </span>
        </div>

        {/* Top-right Actions (Favorite + Edit) */}
        <div className="absolute top-2 right-2 flex items-center gap-1">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleFavorite(item);
            }}
            aria-label={
              item.isFavorite
                ? t('common.favoriteRemove')
                : t('common.favoriteAdd')
            }
            className="flex h-7 w-7 items-center justify-center transition-colors duration-150 hover:brightness-125"
            style={{
              backgroundColor: 'rgba(9, 9, 11, 0.82)',
              border: '1px solid rgba(255, 255, 255, 0.22)',
              borderRadius: 'var(--pt-radius-sm)',
              color: item.isFavorite ? '#FFCA28' : '#D4D4D8',
            }}
          >
            <Star
              size={13}
              fill={item.isFavorite ? 'currentColor' : 'none'}
            />
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onEdit(item);
            }}
            aria-label={t('library.card.editAria', { title: item.title })}
            className="flex h-7 w-7 items-center justify-center transition-colors duration-150 hover:brightness-125"
            style={{
              backgroundColor: 'rgba(9, 9, 11, 0.82)',
              border: '1px solid rgba(255, 255, 255, 0.22)',
              borderRadius: 'var(--pt-radius-sm)',
              color: '#F4F4F5',
            }}
          >
            <Pencil size={12} />
          </button>
        </div>

        {/* Bottom-left flags & Bottom-right Rating badge */}
        <div className="absolute right-2 bottom-2 left-2 flex items-end justify-between gap-2">
          <div className="flex items-center gap-1.5">
            {item.isHidden ? (
              <span
                className="inline-flex h-5 items-center gap-1 px-1.5 text-[10px]"
                style={{
                  backgroundColor: 'rgba(9, 9, 11, 0.88)',
                  border: '1px solid rgba(255, 255, 255, 0.2)',
                  borderRadius: '3px',
                  color: '#D4D4D8',
                }}
              >
                <EyeOff size={10} />
                {t('common.hidden')}
              </span>
            ) : null}
            {item.isProtected ? (
              <span
                className="inline-flex h-5 items-center gap-1 px-1.5 text-[10px]"
                style={{
                  backgroundColor: 'rgba(9, 9, 11, 0.88)',
                  border: '1px solid rgba(251, 146, 60, 0.45)',
                  borderRadius: '3px',
                  color: '#FB923C',
                }}
                title={t('library.card.protectedTitle')}
              >
                <Shield size={10} />
              </span>
            ) : null}
          </div>

          {rating !== null ? (
            <span
              className="font-mono-tech inline-flex items-center gap-1 px-1.5 py-0.5 text-[11px] font-semibold whitespace-nowrap"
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
      </div>

      {/* Card Body */}
      <div className="flex flex-1 flex-col gap-2.5 p-3.5">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <h3
              className="min-w-0 flex-1 truncate text-sm font-semibold leading-snug"
              style={{ color: 'var(--pt-text)' }}
              title={item.title}
            >
              {item.title}
            </h3>
            {partLabel ? (
              <span
                className="font-mono-tech shrink-0 px-1.5 py-0.5 text-[10px] font-semibold whitespace-nowrap"
                style={{
                  backgroundColor: 'var(--pt-accent-soft)',
                  border: '1px solid var(--pt-accent-border)',
                  borderRadius: '3px',
                  color: 'var(--pt-accent-ink)',
                }}
              >
                {partLabel}
              </span>
            ) : null}
          </div>
          <p
            className="mt-0.5 truncate text-xs"
            style={{ color: 'var(--pt-muted)' }}
          >
            {item.creator || t('library.card.creatorFallback')}
            {item.releaseYear ? ` · ${item.releaseYear}` : ''}
          </p>
        </div>

        {/* Genre & Age-rating inline chips */}
        {item.genres.length > 0 || item.ageRating ? (
          <div className="flex flex-wrap items-center gap-1">
            {item.ageRating ? (
              <span
                className="font-mono-tech px-1.5 py-0.5 text-[10px] font-semibold"
                style={{
                  backgroundColor: 'var(--pt-surface-3)',
                  border: '1px solid var(--pt-border)',
                  borderRadius: '3px',
                  color: 'var(--pt-text)',
                }}
              >
                {item.ageRating}
              </span>
            ) : null}
            {item.genres.slice(0, 2).map((genre) => (
              <span
                key={genre}
                className="max-w-[120px] truncate px-1.5 py-0.5 text-[10px]"
                style={{
                  backgroundColor: 'var(--pt-surface-2)',
                  border: '1px solid var(--pt-border)',
                  borderRadius: '3px',
                  color: 'var(--pt-muted)',
                }}
              >
                {genre}
              </span>
            ))}
            {item.genres.length > 2 ? (
              <span
                className="font-mono-tech text-[10px]"
                style={{ color: 'var(--pt-muted)' }}
              >
                +{item.genres.length - 2}
              </span>
            ) : null}
          </div>
        ) : null}

        {/* Progress readout + track */}
        <div className="mt-auto flex flex-col gap-1.5 pt-1">
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <span
              className="font-mono-tech truncate"
              style={{ color: 'var(--pt-text)' }}
            >
              {progress.text}
            </span>
          </div>
          <ProgressBarWithDot
            ratio={progress.barRatio}
            hasTarget={progress.hasTarget}
          />
        </div>

        {/* Footer meta */}
        <div
          className="font-mono-tech flex items-center justify-between gap-2 pt-2 text-[11px]"
          style={{
            borderTop: '1px solid var(--pt-border)',
            color: 'var(--pt-muted)',
          }}
        >
          <span
            className="inline-flex items-center gap-1"
            title={t('library.card.completionsTitle')}
          >
            <Repeat size={11} />
            {item.completionCount}x
          </span>
          <div className="flex items-center gap-3">
            <span
              className="inline-flex items-center gap-1"
              title={t('library.card.notesTitle')}
            >
              <FileText size={11} />
              {notesCount}
            </span>
            <span
              className="inline-flex items-center gap-1"
              title={t('library.card.tipsTitle')}
            >
              <Lightbulb size={11} />
              {tipsCount}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
