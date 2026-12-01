import { BookmarkPlus, Check, EyeOff, RotateCcw, Star, Trash2, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useI18n } from '../../i18n';
import { MEDIA_TYPE_META, type MediaType } from '../../types/media';
import type { SavedFilter } from '../../types/schema';
import { getStatusColorVar } from '../../utils/mediaHelpers';

export interface LibraryFilterState {
  statuses: string[];
  showHidden: boolean;
  minRating: number | null;
  genres: string[];
  onlyFavorites: boolean;
}

export const EMPTY_LIBRARY_FILTERS: LibraryFilterState = {
  statuses: [],
  showHidden: false,
  minRating: null,
  genres: [],
  onlyFavorites: false,
};

export function countActiveFilters(filters: LibraryFilterState): number {
  let count = 0;
  if (filters.statuses.length > 0) count += 1;
  if (filters.showHidden) count += 1;
  if (filters.minRating !== null) count += 1;
  if (filters.genres.length > 0) count += 1;
  if (filters.onlyFavorites) count += 1;
  return count;
}

const RATING_VALUES: Array<number | null> = [null, 6, 7, 8, 9, 10];

interface SmartFiltersModalProps {
  isOpen: boolean;
  mediaType: MediaType;
  availableGenres: string[];
  filters: LibraryFilterState;
  savedFilters: SavedFilter[];
  currentSortBy: string;
  onClose: () => void;
  onApply: (next: LibraryFilterState) => void;
  onSavePreset: (name: string, draft: LibraryFilterState, sortBy: string) => Promise<void>;
  onApplyPreset: (preset: SavedFilter) => void;
  onDeletePreset: (presetId: number) => Promise<void>;
}

export function SmartFiltersModal({
  isOpen,
  mediaType,
  availableGenres,
  filters,
  savedFilters,
  currentSortBy,
  onClose,
  onApply,
  onSavePreset,
  onApplyPreset,
  onDeletePreset,
}: SmartFiltersModalProps) {
  const { t, mediaTypeName, statusLabel } = useI18n();
  const [draft, setDraft] = useState<LibraryFilterState>(filters);
  const [presetName, setPresetName] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setDraft({
      statuses: [...filters.statuses],
      showHidden: filters.showHidden,
      minRating: filters.minRating,
      genres: [...filters.genres],
      onlyFavorites: filters.onlyFavorites,
    });
    setPresetName('');
  }, [isOpen, filters]);

  useEffect(() => {
    if (!isOpen) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.code === 'Escape') {
        e.preventDefault();
        onClose();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) {
    return null;
  }

  const meta = MEDIA_TYPE_META[mediaType];
  const relevantPresets = savedFilters.filter(
    (preset) => preset.mediaType === null || preset.mediaType === mediaType,
  );

  const toggleStatus = (status: string) => {
    setDraft((prev) => {
      const exists = prev.statuses.includes(status);
      return {
        ...prev,
        statuses: exists
          ? prev.statuses.filter((s) => s !== status)
          : [...prev.statuses, status],
      };
    });
  };

  const toggleGenre = (genre: string) => {
    setDraft((prev) => {
      const exists = prev.genres.includes(genre);
      return {
        ...prev,
        genres: exists
          ? prev.genres.filter((g) => g !== genre)
          : [...prev.genres, genre],
      };
    });
  };

  const handleSavePresetClick = async () => {
    const trimmed = presetName.trim();
    if (!trimmed) return;
    await onSavePreset(trimmed, draft, currentSortBy);
    setPresetName('');
  };

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(0, 0, 0, 0.74)' }}
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="pt-filters-modal-title"
        className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden"
        style={{
          backgroundColor: 'var(--pt-surface)',
          border: '1px solid var(--pt-border-strong)',
          borderRadius: 'var(--pt-radius-lg)',
          boxShadow: 'var(--pt-shadow-md)',
        }}
      >
        {/* Header */}
        <div
          className="flex h-14 shrink-0 items-center justify-between gap-3 px-5"
          style={{
            backgroundColor: 'var(--pt-bg-chrome)',
            borderBottom: '1px solid var(--pt-border)',
          }}
        >
          <div>
            <h2
              id="pt-filters-modal-title"
              className="text-base font-semibold tracking-tight"
              style={{ color: 'var(--pt-text)' }}
            >
              {t('library.filters.title', { category: mediaTypeName(mediaType) })}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('library.filters.closeAria')}
            className="flex h-8 w-8 items-center justify-center transition-colors duration-150 hover:bg-[var(--pt-surface-3)]"
            style={{
              borderRadius: 'var(--pt-radius-sm)',
              color: 'var(--pt-muted)',
            }}
          >
            <X size={16} />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5">
          {/* 1. Statuses + Hidden */}
          <section>
            <div
              className="mb-2 text-xs font-semibold"
              style={{ color: 'var(--pt-text)' }}
            >
              {t('library.filters.statusSection')}
            </div>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setDraft((prev) => ({ ...prev, statuses: [] }))}
                className="h-8 px-2.5 text-xs font-medium whitespace-nowrap transition-colors duration-150"
                style={{
                  borderRadius: 'var(--pt-radius-sm)',
                  backgroundColor:
                    draft.statuses.length === 0
                      ? 'var(--pt-accent-soft)'
                      : 'var(--pt-surface-2)',
                  border: `1px solid ${
                    draft.statuses.length === 0
                      ? 'var(--pt-accent-border)'
                      : 'var(--pt-border)'
                  }`,
                  color:
                    draft.statuses.length === 0
                      ? 'var(--pt-accent)'
                      : 'var(--pt-text)',
                }}
              >
                {t('library.filters.allStatuses')}
              </button>

              {meta.statuses.map((st) => {
                const active = draft.statuses.includes(st);
                const dotColor = getStatusColorVar(st);
                return (
                  <button
                    key={st}
                    type="button"
                    onClick={() => toggleStatus(st)}
                    className="inline-flex h-8 items-center gap-1.5 px-2.5 text-xs font-medium whitespace-nowrap transition-colors duration-150"
                    style={{
                      borderRadius: 'var(--pt-radius-sm)',
                      backgroundColor: active
                        ? 'var(--pt-accent-soft)'
                        : 'var(--pt-surface-2)',
                      border: `1px solid ${
                        active ? 'var(--pt-accent-border)' : 'var(--pt-border)'
                      }`,
                      color: active ? 'var(--pt-accent)' : 'var(--pt-text)',
                    }}
                  >
                    <span
                      className="h-1.5 w-1.5 rounded-full"
                      style={{ backgroundColor: dotColor }}
                    />
                    {statusLabel(st)}
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() =>
                  setDraft((prev) => ({ ...prev, showHidden: !prev.showHidden }))
                }
                className="inline-flex h-8 items-center gap-1.5 px-2.5 text-xs font-medium whitespace-nowrap transition-colors duration-150"
                style={{
                  borderRadius: 'var(--pt-radius-sm)',
                  backgroundColor: draft.showHidden
                    ? 'rgba(251, 146, 60, 0.14)'
                    : 'var(--pt-surface-2)',
                  border: `1px solid ${
                    draft.showHidden
                      ? 'rgba(251, 146, 60, 0.45)'
                      : 'var(--pt-border)'
                  }`,
                  color: draft.showHidden
                    ? 'var(--pt-status-paused)'
                    : 'var(--pt-muted)',
                }}
              >
                <EyeOff size={12} />
                {t('library.filters.hiddenBtn')}
              </button>
            </div>
          </section>

          {/* 2. Minimum Rating */}
          <section
            className="pt-4"
            style={{ borderTop: '1px solid var(--pt-border)' }}
          >
            <div
              className="mb-2 text-xs font-semibold"
              style={{ color: 'var(--pt-text)' }}
            >
              {t('library.filters.minRatingSection')}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {RATING_VALUES.map((val) => {
                const active = draft.minRating === val;
                const label =
                  val === null
                    ? t('library.filters.anyRating')
                    : val === 10
                      ? '★ 10'
                      : `★ ${val}+`;
                return (
                  <button
                    key={label}
                    type="button"
                    onClick={() =>
                      setDraft((prev) => ({ ...prev, minRating: val }))
                    }
                    className="font-mono-tech h-8 px-3 text-xs font-medium whitespace-nowrap transition-colors duration-150"
                    style={{
                      borderRadius: 'var(--pt-radius-sm)',
                      backgroundColor: active
                        ? 'var(--pt-accent-soft)'
                        : 'var(--pt-surface-2)',
                      border: `1px solid ${
                        active ? 'var(--pt-accent-border)' : 'var(--pt-border)'
                      }`,
                      color: active ? 'var(--pt-accent)' : 'var(--pt-text)',
                    }}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </section>

          {/* 3. Genres */}
          <section
            className="pt-4"
            style={{ borderTop: '1px solid var(--pt-border)' }}
          >
            <div
              className="mb-2 text-xs font-semibold"
              style={{ color: 'var(--pt-text)' }}
            >
              {t('library.filters.genresSection')}
            </div>
            {availableGenres.length === 0 ? (
              <p className="text-xs" style={{ color: 'var(--pt-muted)' }}>
                {t('library.filters.noGenresInCategory', {
                  category: mediaTypeName(mediaType),
                })}
              </p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {availableGenres.map((genre) => {
                  const active = draft.genres.includes(genre);
                  return (
                    <button
                      key={genre}
                      type="button"
                      onClick={() => toggleGenre(genre)}
                      className="h-7 px-2.5 text-xs font-medium whitespace-nowrap transition-colors duration-150"
                      style={{
                        borderRadius: 'var(--pt-radius-sm)',
                        backgroundColor: active
                          ? 'var(--pt-accent-soft)'
                          : 'var(--pt-surface-2)',
                        border: `1px solid ${
                          active ? 'var(--pt-accent-border)' : 'var(--pt-border)'
                        }`,
                        color: active ? 'var(--pt-accent)' : 'var(--pt-text)',
                      }}
                    >
                      {genre}
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* 4. Favorites Only */}
          <section
            className="pt-4"
            style={{ borderTop: '1px solid var(--pt-border)' }}
          >
            <button
              type="button"
              onClick={() =>
                setDraft((prev) => ({
                  ...prev,
                  onlyFavorites: !prev.onlyFavorites,
                }))
              }
              className="inline-flex h-9 items-center gap-2 px-3 text-xs font-medium whitespace-nowrap transition-colors duration-150"
              style={{
                borderRadius: 'var(--pt-radius-sm)',
                backgroundColor: draft.onlyFavorites
                  ? 'rgba(255, 202, 40, 0.14)'
                  : 'var(--pt-surface-2)',
                border: `1px solid ${
                  draft.onlyFavorites
                    ? 'rgba(255, 202, 40, 0.45)'
                    : 'var(--pt-border)'
                }`,
                color: draft.onlyFavorites
                  ? 'var(--pt-star-gold)'
                  : 'var(--pt-text)',
              }}
            >
              <Star
                size={13}
                fill={draft.onlyFavorites ? 'currentColor' : 'none'}
              />
              {t('library.filters.onlyFavorites')}
            </button>
          </section>

          {/* 5. Saved Filter Presets */}
          <section
            className="pt-4"
            style={{ borderTop: '1px solid var(--pt-border)' }}
          >
            <div
              className="mb-2 text-xs font-semibold"
              style={{ color: 'var(--pt-text)' }}
            >
              {t('library.filters.savedPresetsSection')}
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={presetName}
                onChange={(e) => setPresetName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.code === 'Enter') {
                    e.preventDefault();
                    void handleSavePresetClick();
                  }
                }}
                placeholder={t('library.filters.presetNamePlaceholder')}
                className="h-9 flex-1 px-3 text-xs focus:border-[var(--pt-accent)] focus:outline-none"
                style={{
                  backgroundColor: 'var(--pt-surface-2)',
                  border: '1px solid var(--pt-border)',
                  borderRadius: 'var(--pt-radius-sm)',
                  color: 'var(--pt-text)',
                }}
              />
              <button
                type="button"
                disabled={!presetName.trim()}
                onClick={() => void handleSavePresetClick()}
                className="flex h-9 shrink-0 items-center gap-1.5 px-3 text-xs font-medium whitespace-nowrap transition-colors duration-150 hover:bg-[var(--pt-surface-3)] disabled:opacity-45"
                style={{
                  backgroundColor: 'var(--pt-surface-2)',
                  border: '1px solid var(--pt-border)',
                  borderRadius: 'var(--pt-radius-sm)',
                  color: 'var(--pt-text)',
                }}
              >
                <BookmarkPlus size={13} style={{ color: 'var(--pt-accent)' }} />
                {t('library.filters.savePresetBtn')}
              </button>
            </div>

            {relevantPresets.length > 0 ? (
              <div className="mt-3 flex flex-col gap-1.5">
                {relevantPresets.map((preset) => (
                  <div
                    key={preset.id}
                    className="flex items-center justify-between gap-2 px-3 py-2"
                    style={{
                      backgroundColor: 'var(--pt-surface-2)',
                      border: '1px solid var(--pt-border)',
                      borderRadius: 'var(--pt-radius-sm)',
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onApplyPreset(preset);
                        onClose();
                      }}
                      className="min-w-0 flex-1 text-left"
                    >
                      <div
                        className="truncate text-xs font-semibold hover:text-[var(--pt-accent-ink)]"
                        style={{ color: 'var(--pt-text)' }}
                      >
                        {preset.name}
                      </div>
                      <div
                        className="font-mono-tech mt-0.5 truncate text-[10px]"
                        style={{ color: 'var(--pt-muted)' }}
                      >
                        {[
                          preset.statuses.length > 0
                            ? t('library.filters.presetStatusesPrefix', {
                                list: preset.statuses
                                  .map((st) => statusLabel(st))
                                  .join(', '),
                              })
                            : t('library.filters.allStatuses'),
                          preset.genres.length > 0
                            ? t('library.filters.presetGenresPrefix', {
                                list: preset.genres.join(', '),
                              })
                            : null,
                          preset.onlyFavorites
                            ? t('library.filters.presetFavorites')
                            : null,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => void onDeletePreset(preset.id)}
                      aria-label={t('library.filters.deletePresetAria', {
                        name: preset.name,
                      })}
                      className="flex h-7 w-7 shrink-0 items-center justify-center transition-colors duration-150 hover:bg-[var(--pt-surface-3)]"
                      style={{
                        borderRadius: 'var(--pt-radius-sm)',
                        color: 'var(--pt-muted)',
                      }}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-2.5 text-xs" style={{ color: 'var(--pt-muted)' }}>
                {t('library.filters.noSavedPresets')}
              </p>
            )}
          </section>
        </div>

        {/* Footer */}
        <div
          className="flex shrink-0 items-center justify-between gap-3 px-5 py-3.5"
          style={{
            backgroundColor: 'var(--pt-bg-chrome)',
            borderTop: '1px solid var(--pt-border)',
          }}
        >
          <button
            type="button"
            onClick={() => {
              setDraft({ ...EMPTY_LIBRARY_FILTERS });
              onApply({ ...EMPTY_LIBRARY_FILTERS });
              onClose();
            }}
            className="flex h-9 items-center gap-1.5 px-3.5 text-xs font-medium whitespace-nowrap transition-colors duration-150 hover:bg-[var(--pt-surface-3)]"
            style={{
              backgroundColor: 'var(--pt-surface-2)',
              border: '1px solid var(--pt-border)',
              borderRadius: 'var(--pt-radius-sm)',
              color: 'var(--pt-text)',
            }}
          >
            <RotateCcw size={13} />
            {t('library.filters.resetAll')}
          </button>

          <button
            type="button"
            onClick={() => {
              onApply(draft);
              onClose();
            }}
            className="flex h-9 items-center gap-1.5 px-4 text-xs font-semibold whitespace-nowrap transition-colors duration-150"
            style={{
              backgroundColor: 'var(--pt-accent)',
              color: 'var(--pt-accent-text)',
              borderRadius: 'var(--pt-radius-sm)',
            }}
          >
            <Check size={14} />
            {t('library.filters.apply')}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
