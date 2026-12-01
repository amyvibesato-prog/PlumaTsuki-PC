import {
  AlertCircle,
  Check,
  ChevronDown,
  ChevronUp,
  Globe,
  ImagePlus,
  Loader2,
  Plus,
  Search,
  Settings,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useApp } from '../../context/AppContext';
import { useI18n } from '../../i18n';
import {
  fetchMetadataDetails,
  getExternalPlatformName,
  getPrimarySourceForMediaType,
  getSourceDisplayName,
  MetadataSearchError,
  searchMetadataByType,
  type MetadataSearchResult,
  type MetadataSource,
} from '../../services/metadataSearch';
import {
  MEDIA_TYPE_META,
  MEDIA_TYPE_ORDER,
  type MediaType,
} from '../../types/media';
import type { ExternalId, MediaItem } from '../../types/schema';
import {
  GENRE_SUGGESTIONS,
  getDefaultStatus,
  resolveSafeCoverUrl,
} from '../../utils/mediaHelpers';
import { CustomSelect, type CustomSelectOption } from '../ui/CustomSelect';

const AGE_RATING_VALUES = ['0+', '6+', '12+', '16+', '18+'] as const;

export interface MediaFormPayload {
  mediaType: MediaType;
  title: string;
  creator: string;
  releaseYear: number | null;
  ageRating: string;
  status: string;
  currentProgress: number;
  totalProgress: number;
  hasNoTargetUnits: boolean;
  completionCount: number;
  imageUrl: string;
  externalUrl: string;
  steamAppId?: number | null;
  externalIds?: ExternalId[];
  partNumber: number | null;
  partType: string;
  genres: string[];
  description: string;
  isFavorite: boolean;
  isHidden: boolean;
  isProtected: boolean;
  isSyncProtected: boolean;
}

interface AddEditMediaModalProps {
  isOpen: boolean;
  initialMediaType: MediaType;
  editingItem: MediaItem | null;
  onClose: () => void;
  onSave: (payload: MediaFormPayload, editingItem: MediaItem | null) => Promise<void>;
  onDelete?: (item: MediaItem) => Promise<void>;
}

export function AddEditMediaModal({
  isOpen,
  initialMediaType,
  editingItem,
  onClose,
  onSave,
  onDelete,
}: AddEditMediaModalProps) {
  const { settings, setActiveRoute, showToast } = useApp();
  const {
    t,
    mediaTypeName,
    creatorLabel,
    progressUnit,
    statusLabel,
  } = useI18n();
  const [mediaType, setMediaType] = useState<MediaType>(initialMediaType);
  const [title, setTitle] = useState('');
  const [creator, setCreator] = useState('');
  const [releaseYear, setReleaseYear] = useState('');
  const [ageRating, setAgeRating] = useState('');
  const [status, setStatus] = useState(getDefaultStatus(initialMediaType));
  const [currentProgress, setCurrentProgress] = useState('0');
  const [totalProgress, setTotalProgress] = useState('0');
  const [hasNoTargetUnits, setHasNoTargetUnits] = useState(false);
  const [completionCount, setCompletionCount] = useState('0');
  const [imageUrl, setImageUrl] = useState('');
  const [externalUrl, setExternalUrl] = useState('');
  const [steamAppId, setSteamAppId] = useState<number | null>(null);
  const [externalIds, setExternalIds] = useState<ExternalId[]>([]);
  const [partNumber, setPartNumber] = useState('');
  const [partType, setPartType] = useState('');
  const [genres, setGenres] = useState<string[]>([]);
  const [genreInput, setGenreInput] = useState('');
  const [description, setDescription] = useState('');
  const [isFavorite, setIsFavorite] = useState(false);
  const [isHidden, setIsHidden] = useState(false);
  const [isProtected, setIsProtected] = useState(false);
  const [isSyncProtected, setIsSyncProtected] = useState(false);
  const [titleError, setTitleError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Stage 17: Online Metadata Search state
  const [isSearchOpen, setIsSearchOpen] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<MetadataSearchResult[]>([]);
  const [searchSourceUsed, setSearchSourceUsed] =
    useState<MetadataSource | null>(null);
  const [searchError, setSearchError] = useState<{
    code: string;
    source: MetadataSource;
    message: string;
  } | null>(null);
  const [searchCorsWarning, setSearchCorsWarning] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [applyingResultId, setApplyingResultId] = useState<string | null>(null);
  const [appliedResultId, setAppliedResultId] = useState<string | null>(null);
  const [overwriteExistingMeta, setOverwriteExistingMeta] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const titleInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    if (editingItem) {
      setMediaType(editingItem.mediaType);
      setTitle(editingItem.title);
      setCreator(editingItem.creator);
      setReleaseYear(editingItem.releaseYear !== null ? String(editingItem.releaseYear) : '');
      setAgeRating(editingItem.ageRating);
      setStatus(editingItem.status);
      setCurrentProgress(String(editingItem.currentProgress));
      setTotalProgress(String(editingItem.totalProgress));
      setHasNoTargetUnits(editingItem.hasNoTargetUnits);
      setCompletionCount(String(editingItem.completionCount));
      setImageUrl(editingItem.imageUrl);
      setExternalUrl(editingItem.externalUrl);
      setSteamAppId(editingItem.steamAppId ?? null);
      setExternalIds(
        Array.isArray(editingItem.externalIds)
          ? [...editingItem.externalIds]
          : [],
      );
      setPartNumber(editingItem.partNumber !== null ? String(editingItem.partNumber) : '');
      setPartType(editingItem.partType);
      setGenres([...editingItem.genres]);
      setGenreInput('');
      setDescription(editingItem.description);
      setIsFavorite(editingItem.isFavorite);
      setIsHidden(editingItem.isHidden);
      setIsProtected(editingItem.isProtected);
      setIsSyncProtected(editingItem.isSyncProtected);
      setIsSearchOpen(false);
      setSearchQuery(editingItem.title);
    } else {
      setMediaType(initialMediaType);
      setTitle('');
      setCreator('');
      setReleaseYear('');
      setAgeRating('');
      setStatus(getDefaultStatus(initialMediaType));
      setCurrentProgress('0');
      setTotalProgress('0');
      setHasNoTargetUnits(false);
      setCompletionCount('0');
      setImageUrl('');
      setExternalUrl('');
      setSteamAppId(null);
      setExternalIds([]);
      setPartNumber('');
      setPartType('');
      setGenres([]);
      setGenreInput('');
      setDescription('');
      setIsFavorite(false);
      setIsHidden(false);
      setIsProtected(false);
      setIsSyncProtected(false);
      setIsSearchOpen(true);
      setSearchQuery('');
    }
    setSearchResults([]);
    setSearchSourceUsed(null);
    setSearchError(null);
    setSearchCorsWarning(false);
    setHasSearched(false);
    setApplyingResultId(null);
    setAppliedResultId(null);
    setOverwriteExistingMeta(false);
    setTitleError(null);
    setIsSubmitting(false);

    window.setTimeout(() => {
      titleInputRef.current?.focus();
    }, 20);
  }, [isOpen, editingItem, initialMediaType]);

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

  const mediaTypeOptions = useMemo<CustomSelectOption<MediaType>[]>(
    () =>
      MEDIA_TYPE_ORDER.map((type) => ({
        value: type,
        label: mediaTypeName(type),
        meta: progressUnit(type),
      })),
    [mediaTypeName, progressUnit],
  );

  const ageRatingOptions = useMemo<CustomSelectOption<string>[]>(
    () => [
      { value: '', label: t('common.ageRatingNone') },
      ...AGE_RATING_VALUES.map((val) => ({ value: val, label: val })),
    ],
    [t],
  );

  const activeMeta = MEDIA_TYPE_META[mediaType];
  const localizedCreator = creatorLabel(mediaType);
  const localizedUnit = progressUnit(mediaType);

  const statusOptions = useMemo<CustomSelectOption<string>[]>(
    () => activeMeta.statuses.map((st) => ({ value: st, label: statusLabel(st) })),
    [activeMeta.statuses, statusLabel],
  );

  const previewUrl = resolveSafeCoverUrl(imageUrl);
  const suggestions = GENRE_SUGGESTIONS[mediaType].filter(
    (g) => !genres.some((existing) => existing.toLowerCase() === g.toLowerCase()),
  );

  if (!isOpen) {
    return null;
  }

  const primarySource = getPrimarySourceForMediaType(mediaType);
  const primaryProviderLabel = getSourceDisplayName(primarySource);
  const isTmdbMissingKey =
    (mediaType === 'MOVIE' || mediaType === 'SERIES') && !settings.tmdbApiKey;
  const hasExistingCoreMeta = Boolean(
    editingItem || title.trim() || description.trim(),
  );

  const handleMediaTypeChange = (nextType: MediaType) => {
    setMediaType(nextType);
    const allowedStatuses = MEDIA_TYPE_META[nextType].statuses;
    if (!allowedStatuses.includes(status)) {
      setStatus(allowedStatuses[0]);
    }
    // Reset online search state when switching category to prevent cross-provider mixing
    setSearchResults([]);
    setSearchSourceUsed(null);
    setSearchError(null);
    setSearchCorsWarning(false);
    setHasSearched(false);
    setAppliedResultId(null);
  };

  const handleRunOnlineSearch = async () => {
    const query = searchQuery.trim();
    if (!query) return;
    setIsSearching(true);
    setSearchError(null);
    setSearchCorsWarning(false);
    setHasSearched(true);
    setAppliedResultId(null);

    try {
      const response = await searchMetadataByType(mediaType, query, {
        tmdbApiKey: settings.tmdbApiKey,
        steamApiKey: settings.steamApiKey,
        cdnlibsToken: settings.cdnlibsToken,
        animelibToken: settings.animelibToken,
        mangalibToken: settings.mangalibToken,
      });
      setSearchResults(response.results);
      setSearchSourceUsed(response.source);
      setSearchCorsWarning(Boolean(response.corsWarning));
    } catch (err) {
      setSearchResults([]);
      if (err instanceof MetadataSearchError) {
        setSearchError({
          code: err.code,
          source: err.source,
          message: err.message,
        });
      } else {
        setSearchError({
          code: 'NETWORK_ERROR',
          source: primarySource,
          message: err instanceof Error ? err.message : 'Search failed',
        });
      }
    } finally {
      setIsSearching(false);
    }
  };

  const handleApplyMetadataResult = async (result: MetadataSearchResult) => {
    const resultKey = `${result.source}:${result.externalId}`;
    setApplyingResultId(resultKey);

    try {
      const enriched = await fetchMetadataDetails(result, {
        tmdbApiKey: settings.tmdbApiKey,
        steamApiKey: settings.steamApiKey,
        cdnlibsToken: settings.cdnlibsToken,
        animelibToken: settings.animelibToken,
        mangalibToken: settings.mangalibToken,
      });

      const overwrite = overwriteExistingMeta;

      const isPlaceholderSteamTitle = /^Steam App #\d+$/.test(enriched.title);
      if (
        enriched.title &&
        (!title.trim() || (overwrite && !isPlaceholderSteamTitle))
      ) {
        setTitle(enriched.title);
        if (titleError) setTitleError(null);
      }

      if (enriched.creator && (!creator.trim() || overwrite)) {
        setCreator(enriched.creator);
      }

      if (enriched.description && (!description.trim() || overwrite)) {
        setDescription(enriched.description);
      }

      if (enriched.imageUrl && (!imageUrl.trim() || overwrite)) {
        setImageUrl(enriched.imageUrl);
      }

      if (enriched.releaseYear && (!releaseYear.trim() || overwrite)) {
        setReleaseYear(String(enriched.releaseYear));
      }

      if (
        typeof enriched.totalProgress === 'number' &&
        enriched.totalProgress > 0 &&
        ((Number.parseFloat(totalProgress) || 0) <= 0 || overwrite)
      ) {
        setTotalProgress(String(enriched.totalProgress));
        setHasNoTargetUnits(false);
      }

      if (
        enriched.ageRating &&
        (AGE_RATING_VALUES as readonly string[]).includes(enriched.ageRating) &&
        (!ageRating.trim() || overwrite)
      ) {
        setAgeRating(enriched.ageRating);
      }

      if (enriched.externalUrl && (!externalUrl.trim() || overwrite)) {
        setExternalUrl(enriched.externalUrl);
      }

      if (enriched.genres && enriched.genres.length > 0) {
        if (overwrite) {
          setGenres([...enriched.genres]);
        } else {
          setGenres((prev) => {
            const seen = new Set(prev.map((g) => g.toLowerCase()));
            const merged = [...prev];
            for (const g of enriched.genres ?? []) {
              const cleaned = g.trim();
              if (!cleaned) continue;
              if (!seen.has(cleaned.toLowerCase())) {
                seen.add(cleaned.toLowerCase());
                merged.push(cleaned);
              }
            }
            return merged;
          });
        }
      }

      if (enriched.steamAppId) {
        const parsedAppId = Number.parseInt(enriched.steamAppId, 10);
        if (
          Number.isFinite(parsedAppId) &&
          (steamAppId === null || overwrite)
        ) {
          setSteamAppId(parsedAppId);
        }
      }

      // Record external ID cleanly for Android JSON v3 parity
      const platform = getExternalPlatformName(enriched.source);
      setExternalIds((prev) => {
        const exists = prev.some(
          (entry) =>
            entry.platform === platform &&
            entry.externalId === enriched.externalId,
        );
        if (exists) return prev;
        return [
          ...prev,
          {
            platform,
            customPlatformName: '',
            externalId: enriched.externalId,
            url: enriched.externalUrl ?? '',
            addedAt: Date.now(),
          },
        ];
      });

      setAppliedResultId(resultKey);
      showToast(
        'success',
        t('toasts.metadataApplied', {
          provider: getSourceDisplayName(enriched.source),
        }),
      );
    } finally {
      setApplyingResultId(null);
    }
  };

  const addGenre = (rawValue: string) => {
    const cleaned = rawValue.trim();
    if (!cleaned) return;
    if (genres.some((g) => g.toLowerCase() === cleaned.toLowerCase())) {
      setGenreInput('');
      return;
    }
    setGenres((prev) => [...prev, cleaned]);
    setGenreInput('');
  };

  const removeGenre = (target: string) => {
    setGenres((prev) => prev.filter((g) => g !== target));
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImageUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setTitleError(t('library.modal.titleRequiredError'));
      titleInputRef.current?.focus();
      return;
    }

    const parsedYear = releaseYear.trim() ? Number.parseInt(releaseYear.trim(), 10) : null;
    const parsedPart = partNumber.trim() ? Number.parseFloat(partNumber.trim().replace(',', '.')) : null;
    const parsedCurrent = Math.max(0, Number.parseFloat(currentProgress.replace(',', '.')) || 0);
    const parsedTotal = Math.max(0, Number.parseFloat(totalProgress.replace(',', '.')) || 0);
    const parsedCompletions = Math.max(0, Number.parseInt(completionCount, 10) || 0);

    setIsSubmitting(true);
    try {
      await onSave(
        {
          mediaType,
          title: trimmedTitle,
          creator: creator.trim(),
          releaseYear: Number.isFinite(parsedYear) ? parsedYear : null,
          ageRating,
          status,
          currentProgress: parsedCurrent,
          totalProgress: hasNoTargetUnits ? 0 : parsedTotal,
          hasNoTargetUnits,
          completionCount: parsedCompletions,
          imageUrl: imageUrl.trim(),
          externalUrl: externalUrl.trim(),
          steamAppId,
          externalIds,
          partNumber: Number.isFinite(parsedPart) ? parsedPart : null,
          partType: partType.trim(),
          genres,
          description: description.trim(),
          isFavorite,
          isHidden,
          isProtected,
          isSyncProtected,
        },
        editingItem,
      );
      onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  const inputClass =
    'h-10 w-full px-3 text-sm transition-colors duration-150 focus:border-[var(--pt-accent)] focus:outline-none';
  const inputStyle = {
    backgroundColor: 'var(--pt-surface-2)',
    border: '1px solid var(--pt-border)',
    borderRadius: 'var(--pt-radius-sm)',
    color: 'var(--pt-text)',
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
        aria-labelledby="pt-media-modal-title"
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden"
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
            borderBottom: '1px solid var(--pt-border)',
            backgroundColor: 'var(--pt-bg-chrome)',
          }}
        >
          <div className="min-w-0">
            <h2
              id="pt-media-modal-title"
              className="truncate text-base font-semibold tracking-tight"
              style={{ color: 'var(--pt-text)' }}
            >
              {editingItem
                ? t('library.modal.editTitle', { title: editingItem.title })
                : t('library.modal.createTitle')}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={t('common.closeWindow')}
            className="flex h-8 w-8 shrink-0 items-center justify-center transition-colors duration-150 hover:bg-[var(--pt-surface-3)]"
            style={{
              borderRadius: 'var(--pt-radius-sm)',
              color: 'var(--pt-muted)',
            }}
          >
            <X size={16} />
          </button>
        </div>

        {/* Form Body */}
        <form
          onSubmit={handleSubmit}
          className="flex min-h-0 flex-1 flex-col overflow-hidden"
        >
          <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5">
            {/* Row 1: MediaType + Status */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <CustomSelect
                label={t('library.modal.mediaTypeLabel')}
                options={mediaTypeOptions}
                value={mediaType}
                onChange={handleMediaTypeChange}
              />
              <CustomSelect
                label={t('library.modal.statusLabel')}
                options={statusOptions}
                value={status}
                onChange={setStatus}
              />
            </div>

            {/* Stage 17: Search Online Metadata Panel */}
            <div
              style={{
                backgroundColor: 'var(--pt-bg-chrome)',
                border: '1px solid var(--pt-border)',
                borderRadius: 'var(--pt-radius-sm)',
              }}
            >
              <button
                type="button"
                onClick={() => setIsSearchOpen((prev) => !prev)}
                className="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left transition-colors hover:bg-[var(--pt-surface-2)]"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <Globe
                    size={14}
                    className="shrink-0"
                    style={{ color: 'var(--pt-accent-ink)' }}
                  />
                  <span
                    className="text-xs font-semibold"
                    style={{ color: 'var(--pt-text)' }}
                  >
                    {t('metadataSearch.panelTitle')}
                  </span>
                  <span
                    className="font-mono-tech rounded-[3px] px-1.5 py-0.5 text-[10px] font-semibold"
                    style={{
                      backgroundColor: 'var(--pt-accent-soft)',
                      color: 'var(--pt-accent-ink)',
                    }}
                  >
                    {primaryProviderLabel}
                  </span>
                </div>
                {isSearchOpen ? (
                  <ChevronUp size={14} style={{ color: 'var(--pt-muted)' }} />
                ) : (
                  <ChevronDown size={14} style={{ color: 'var(--pt-muted)' }} />
                )}
              </button>

              {isSearchOpen ? (
                <div
                  className="space-y-3 border-t px-3.5 py-3"
                  style={{ borderColor: 'var(--pt-border)' }}
                >
                  {isTmdbMissingKey ? (
                    <div
                      className="flex flex-wrap items-center justify-between gap-2.5 rounded-[4px] border px-3 py-2.5 text-xs"
                      style={{
                        backgroundColor: 'var(--pt-surface-2)',
                        borderColor: 'var(--pt-accent-border)',
                        color: 'var(--pt-text)',
                      }}
                    >
                      <div className="flex items-start gap-2">
                        <AlertCircle
                          size={15}
                          className="mt-0.5 shrink-0"
                          style={{ color: 'var(--pt-accent-ink)' }}
                        />
                        <span>{t('metadataSearch.missingTmdbKey')}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          setActiveRoute('settings');
                        }}
                        className="inline-flex shrink-0 items-center gap-1.5 rounded-[4px] px-2.5 py-1.5 text-[11px] font-semibold"
                        style={{
                          backgroundColor: 'var(--pt-accent)',
                          color: 'var(--pt-accent-text)',
                        }}
                      >
                        <Settings size={12} />
                        {t('metadataSearch.openSettingsBtn')}
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="flex gap-2">
                        <div className="relative flex-1">
                          <Search
                            size={14}
                            className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2"
                            style={{ color: 'var(--pt-muted)' }}
                          />
                          <input
                            type="text"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.code === 'Enter') {
                                e.preventDefault();
                                void handleRunOnlineSearch();
                              }
                            }}
                            placeholder={
                              mediaType === 'GAME'
                                ? t('metadataSearch.steamPlaceholder')
                                : t('metadataSearch.queryPlaceholder', {
                                    provider: primaryProviderLabel,
                                  })
                            }
                            aria-label={t('metadataSearch.panelTitle')}
                            className="h-9 w-full pr-3 pl-8 text-xs transition-colors focus:border-[var(--pt-accent)] focus:outline-none"
                            style={inputStyle}
                          />
                        </div>
                        <button
                          type="button"
                          disabled={isSearching || !searchQuery.trim()}
                          onClick={() => void handleRunOnlineSearch()}
                          className="inline-flex h-9 shrink-0 items-center gap-1.5 px-3.5 text-xs font-semibold whitespace-nowrap transition-opacity disabled:opacity-50"
                          style={{
                            backgroundColor: 'var(--pt-accent)',
                            color: 'var(--pt-accent-text)',
                            borderRadius: 'var(--pt-radius-sm)',
                          }}
                        >
                          {isSearching ? (
                            <Loader2 size={13} className="animate-spin" />
                          ) : (
                            <Search size={13} />
                          )}
                          {t('metadataSearch.searchBtn')}
                        </button>
                      </div>

                      {hasExistingCoreMeta ? (
                        <label className="flex cursor-pointer items-center gap-2 text-[11px] select-none">
                          <input
                            type="checkbox"
                            checked={overwriteExistingMeta}
                            onChange={(e) =>
                              setOverwriteExistingMeta(e.target.checked)
                            }
                            className="h-3.5 w-3.5 accent-[var(--pt-accent)]"
                          />
                          <span style={{ color: 'var(--pt-muted)' }}>
                            {overwriteExistingMeta
                              ? t('metadataSearch.overwriteAllLabel')
                              : t('metadataSearch.safeFillLabel')}
                          </span>
                        </label>
                      ) : null}

                      {searchCorsWarning ? (
                        <div
                          className="flex items-start gap-2 rounded-[4px] border px-3 py-2 text-[11px]"
                          style={{
                            backgroundColor: 'var(--pt-surface-2)',
                            borderColor: 'var(--pt-border)',
                            color: 'var(--pt-muted)',
                          }}
                        >
                          <AlertCircle
                            size={14}
                            className="mt-0.5 shrink-0"
                            style={{ color: 'var(--pt-accent-ink)' }}
                          />
                          <span>{t('metadataSearch.steamCorsFallbackNotice')}</span>
                        </div>
                      ) : null}

                      {searchError ? (
                        <div
                          className="flex items-start gap-2 rounded-[4px] border px-3 py-2 text-xs"
                          style={{
                            backgroundColor: 'var(--pt-surface-2)',
                            borderColor: 'rgba(248, 113, 113, 0.35)',
                            color: 'var(--pt-text)',
                          }}
                        >
                          <AlertCircle
                            size={14}
                            className="mt-0.5 shrink-0"
                            style={{ color: 'var(--pt-status-dropped)' }}
                          />
                          <span>
                            {searchError.code === 'CORS_BLOCKED'
                              ? searchError.source === 'steam'
                                ? t('metadataSearch.steamCorsError')
                                : t('metadataSearch.corsBlockedError', {
                                    provider: getSourceDisplayName(
                                      searchError.source,
                                    ),
                                  })
                              : searchError.code === 'MISSING_API_KEY'
                                ? t('metadataSearch.missingTmdbKey')
                                : t('metadataSearch.networkError', {
                                    provider: getSourceDisplayName(
                                      searchError.source,
                                    ),
                                  })}
                          </span>
                        </div>
                      ) : null}

                      {hasSearched &&
                      !isSearching &&
                      !searchError &&
                      searchResults.length === 0 ? (
                        <p
                          className="py-2 text-center text-xs"
                          style={{ color: 'var(--pt-muted)' }}
                        >
                          {t('metadataSearch.noResults')}
                        </p>
                      ) : null}

                      {searchResults.length > 0 ? (
                        <div className="space-y-1.5">
                          {searchSourceUsed === 'open_library' ? (
                            <p
                              className="text-[11px]"
                              style={{ color: 'var(--pt-muted)' }}
                            >
                              {t('metadataSearch.openLibraryFallbackUsed')}
                            </p>
                          ) : null}
                          <div className="max-h-56 space-y-1.5 overflow-y-auto pr-1">
                            {searchResults.map((res) => {
                              const key = `${res.source}:${res.externalId}`;
                              const isApplying = applyingResultId === key;
                              const isApplied = appliedResultId === key;
                              const safeThumb = resolveSafeCoverUrl(res.imageUrl);

                              return (
                                <div
                                  key={key}
                                  className="flex items-center gap-3 p-2 transition-colors hover:bg-[var(--pt-surface-3)]"
                                  style={{
                                    backgroundColor: 'var(--pt-surface-2)',
                                    border: `1px solid ${
                                      isApplied
                                        ? 'var(--pt-accent)'
                                        : 'var(--pt-border)'
                                    }`,
                                    borderRadius: 'var(--pt-radius-sm)',
                                  }}
                                >
                                  <div
                                    className="flex h-12 w-9 shrink-0 items-center justify-center overflow-hidden"
                                    style={{
                                      backgroundColor: 'var(--pt-surface)',
                                      border: '1px solid var(--pt-border)',
                                      borderRadius: '3px',
                                    }}
                                  >
                                    {safeThumb ? (
                                      <img
                                        src={safeThumb}
                                        alt={res.title}
                                        referrerPolicy="no-referrer"
                                        className="h-full w-full object-cover"
                                      />
                                    ) : (
                                      <ImagePlus
                                        size={14}
                                        style={{
                                          color: 'var(--pt-muted)',
                                          opacity: 0.6,
                                        }}
                                      />
                                    )}
                                  </div>

                                  <div className="min-w-0 flex-1">
                                    <div
                                      className="truncate text-xs font-semibold"
                                      style={{ color: 'var(--pt-text)' }}
                                    >
                                      {res.title}
                                    </div>
                                    <div
                                      className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px]"
                                      style={{ color: 'var(--pt-muted)' }}
                                    >
                                      {res.releaseYear ? (
                                        <span className="font-mono-tech">
                                          {res.releaseYear}
                                        </span>
                                      ) : null}
                                      {res.creator ? (
                                        <span className="truncate">
                                          {res.creator}
                                        </span>
                                      ) : null}
                                      {!res.creator && res.originalTitle ? (
                                        <span className="truncate">
                                          {res.originalTitle}
                                        </span>
                                      ) : null}
                                      {res.totalProgress ? (
                                        <span className="font-mono-tech">
                                          {res.totalProgress}
                                        </span>
                                      ) : null}
                                    </div>
                                  </div>

                                  <button
                                    type="button"
                                    disabled={applyingResultId !== null}
                                    onClick={() =>
                                      void handleApplyMetadataResult(res)
                                    }
                                    className="inline-flex h-8 shrink-0 items-center gap-1 px-2.5 text-[11px] font-semibold whitespace-nowrap transition-opacity disabled:opacity-55"
                                    style={{
                                      backgroundColor: isApplied
                                        ? 'var(--pt-accent-soft)'
                                        : 'var(--pt-accent)',
                                      color: isApplied
                                        ? 'var(--pt-accent-ink)'
                                        : 'var(--pt-accent-text)',
                                      border: isApplied
                                        ? '1px solid var(--pt-accent-border)'
                                        : 'none',
                                      borderRadius: 'var(--pt-radius-sm)',
                                    }}
                                  >
                                    {isApplying ? (
                                      <Loader2
                                        size={12}
                                        className="animate-spin"
                                      />
                                    ) : isApplied ? (
                                      <Check size={12} />
                                    ) : null}
                                    {isApplied
                                      ? t('metadataSearch.appliedBtn')
                                      : t('metadataSearch.applyBtn')}
                                  </button>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      ) : null}
                    </>
                  )}
                </div>
              ) : null}
            </div>

            {/* Row 2: Title */}
            <div>
              <label
                htmlFor="pt-field-title"
                className="mb-1.5 block text-xs font-medium"
                style={{ color: 'var(--pt-muted)' }}
              >
                {t('library.modal.titleLabel')}{' '}
                <span style={{ color: 'var(--pt-accent)' }}>*</span>
              </label>
              <input
                ref={titleInputRef}
                id="pt-field-title"
                type="text"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  if (titleError) setTitleError(null);
                }}
                placeholder={t('library.modal.titlePlaceholder')}
                className={inputClass}
                style={{
                  ...inputStyle,
                  borderColor: titleError
                    ? 'var(--pt-status-dropped)'
                    : 'var(--pt-border)',
                }}
              />
              {titleError ? (
                <p
                  className="mt-1 text-xs"
                  style={{ color: 'var(--pt-status-dropped)' }}
                >
                  {titleError}
                </p>
              ) : null}
            </div>

            {/* Row 3: Creator + Release Year + Age Rating */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
              <div className="sm:col-span-6">
                <label
                  htmlFor="pt-field-creator"
                  className="mb-1.5 block text-xs font-medium"
                  style={{ color: 'var(--pt-muted)' }}
                >
                  {localizedCreator}
                </label>
                <input
                  id="pt-field-creator"
                  type="text"
                  value={creator}
                  onChange={(e) => setCreator(e.target.value)}
                  placeholder={t('library.modal.creatorPlaceholder', {
                    label: localizedCreator.toLowerCase(),
                  })}
                  className={inputClass}
                  style={inputStyle}
                />
              </div>

              <div className="sm:col-span-3">
                <label
                  htmlFor="pt-field-year"
                  className="mb-1.5 block text-xs font-medium"
                  style={{ color: 'var(--pt-muted)' }}
                >
                  {t('library.modal.yearLabel')}
                </label>
                <input
                  id="pt-field-year"
                  type="number"
                  min={1800}
                  max={2100}
                  value={releaseYear}
                  onChange={(e) => setReleaseYear(e.target.value)}
                  placeholder="2024"
                  className={`${inputClass} font-mono-tech`}
                  style={inputStyle}
                />
              </div>

              <div className="sm:col-span-3">
                <CustomSelect
                  label={t('library.modal.ageRatingLabel')}
                  options={ageRatingOptions}
                  value={ageRating}
                  onChange={setAgeRating}
                />
              </div>
            </div>

            {/* Row 4: Progress & Completion */}
            <div
              className="space-y-3 p-3.5"
              style={{
                backgroundColor: 'var(--pt-bg-chrome)',
                border: '1px solid var(--pt-border)',
                borderRadius: 'var(--pt-radius-sm)',
              }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span
                  className="text-xs font-semibold"
                  style={{ color: 'var(--pt-text)' }}
                >
                  {t('library.modal.progressSection', { unit: localizedUnit })}
                </span>
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs select-none">
                  <input
                    type="checkbox"
                    checked={hasNoTargetUnits}
                    onChange={(e) => setHasNoTargetUnits(e.target.checked)}
                    className="h-4 w-4 accent-[var(--pt-accent)]"
                  />
                  <span style={{ color: 'var(--pt-muted)' }}>
                    {t('library.modal.noTargetUnits')}
                  </span>
                </label>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label
                    htmlFor="pt-field-cur-progress"
                    className="mb-1 block text-[11px]"
                    style={{ color: 'var(--pt-muted)' }}
                  >
                    {t('library.modal.currentField', { unit: localizedUnit })}
                  </label>
                  <input
                    id="pt-field-cur-progress"
                    type="number"
                    min={0}
                    step="any"
                    value={currentProgress}
                    onChange={(e) => setCurrentProgress(e.target.value)}
                    className={`${inputClass} font-mono-tech`}
                    style={inputStyle}
                  />
                </div>

                <div>
                  <label
                    htmlFor="pt-field-total-progress"
                    className="mb-1 block text-[11px]"
                    style={{ color: 'var(--pt-muted)' }}
                  >
                    {t('library.modal.totalField', { unit: localizedUnit })}
                  </label>
                  <input
                    id="pt-field-total-progress"
                    type="number"
                    min={0}
                    step="any"
                    disabled={hasNoTargetUnits}
                    value={hasNoTargetUnits ? '0' : totalProgress}
                    onChange={(e) => setTotalProgress(e.target.value)}
                    className={`${inputClass} font-mono-tech disabled:opacity-45`}
                    style={inputStyle}
                  />
                </div>

                <div>
                  <label
                    htmlFor="pt-field-completions"
                    className="mb-1 block text-[11px]"
                    style={{ color: 'var(--pt-muted)' }}
                  >
                    {t('library.modal.completionsField')}
                  </label>
                  <input
                    id="pt-field-completions"
                    type="number"
                    min={0}
                    step={1}
                    value={completionCount}
                    onChange={(e) => setCompletionCount(e.target.value)}
                    className={`${inputClass} font-mono-tech`}
                    style={inputStyle}
                  />
                </div>
              </div>
            </div>

            {/* Row 5: Cover Image URL + File Picker + Live Preview */}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
              <div
                className="flex h-24 w-[76px] shrink-0 items-center justify-center overflow-hidden"
                style={{
                  backgroundColor: 'var(--pt-surface-2)',
                  border: '1px solid var(--pt-border)',
                  borderRadius: 'var(--pt-radius-sm)',
                }}
              >
                {previewUrl ? (
                  <img
                    src={previewUrl}
                    alt={t('library.modal.coverPreviewAlt')}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <ImagePlus
                    size={20}
                    style={{ color: 'var(--pt-muted)', opacity: 0.65 }}
                  />
                )}
              </div>

              <div className="min-w-0 flex-1 space-y-2">
                <label
                  htmlFor="pt-field-image-url"
                  className="block text-xs font-medium"
                  style={{ color: 'var(--pt-muted)' }}
                >
                  {t('library.modal.coverLabel')}
                </label>
                <div className="flex gap-2">
                  <input
                    id="pt-field-image-url"
                    type="text"
                    value={imageUrl}
                    onChange={(e) => setImageUrl(e.target.value)}
                    placeholder={t('library.modal.coverPlaceholder')}
                    className={inputClass}
                    style={inputStyle}
                  />
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="flex h-10 shrink-0 items-center gap-1.5 px-3 text-xs font-medium whitespace-nowrap transition-colors duration-150 hover:bg-[var(--pt-surface-3)]"
                    style={{
                      backgroundColor: 'var(--pt-surface-2)',
                      border: '1px solid var(--pt-border)',
                      borderRadius: 'var(--pt-radius-sm)',
                      color: 'var(--pt-text)',
                    }}
                  >
                    <ImagePlus size={14} style={{ color: 'var(--pt-accent-ink)' }} />
                    {t('library.modal.fileButton')}
                  </button>
                  {imageUrl ? (
                    <button
                      type="button"
                      onClick={() => setImageUrl('')}
                      aria-label={t('library.modal.clearCoverAria')}
                      className="flex h-10 w-10 shrink-0 items-center justify-center transition-colors duration-150 hover:bg-[var(--pt-surface-3)]"
                      style={{
                        backgroundColor: 'var(--pt-surface-2)',
                        border: '1px solid var(--pt-border)',
                        borderRadius: 'var(--pt-radius-sm)',
                        color: 'var(--pt-muted)',
                      }}
                    >
                      <X size={14} />
                    </button>
                  ) : null}
                </div>
              </div>
            </div>

            {/* Row 6: External URL, Part Number, Part Type */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
              <div className="sm:col-span-6">
                <label
                  htmlFor="pt-field-ext-url"
                  className="mb-1.5 block text-xs font-medium"
                  style={{ color: 'var(--pt-muted)' }}
                >
                  {t('library.modal.externalUrlLabel')}
                </label>
                <input
                  id="pt-field-ext-url"
                  type="url"
                  value={externalUrl}
                  onChange={(e) => setExternalUrl(e.target.value)}
                  placeholder="https://store.steampowered.com/..."
                  className={inputClass}
                  style={inputStyle}
                />
              </div>

              <div className="sm:col-span-3">
                <label
                  htmlFor="pt-field-part-num"
                  className="mb-1.5 block text-xs font-medium"
                  style={{ color: 'var(--pt-muted)' }}
                >
                  {t('library.modal.partNumberLabel')}
                </label>
                <input
                  id="pt-field-part-num"
                  type="number"
                  step="any"
                  value={partNumber}
                  onChange={(e) => setPartNumber(e.target.value)}
                  placeholder="1"
                  className={`${inputClass} font-mono-tech`}
                  style={inputStyle}
                />
              </div>

              <div className="sm:col-span-3">
                <label
                  htmlFor="pt-field-part-type"
                  className="mb-1.5 block text-xs font-medium"
                  style={{ color: 'var(--pt-muted)' }}
                >
                  {t('library.modal.partTypeLabel')}
                </label>
                <input
                  id="pt-field-part-type"
                  type="text"
                  value={partType}
                  onChange={(e) => setPartType(e.target.value)}
                  placeholder={t('library.modal.partTypePlaceholder')}
                  className={inputClass}
                  style={inputStyle}
                />
              </div>
            </div>

            {/* Row 7: Genres */}
            <div>
              <label
                htmlFor="pt-field-genre"
                className="mb-1.5 block text-xs font-medium"
                style={{ color: 'var(--pt-muted)' }}
              >
                {t('library.modal.genresLabel')}
              </label>

              <div className="flex gap-2">
                <input
                  id="pt-field-genre"
                  type="text"
                  value={genreInput}
                  onChange={(e) => setGenreInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.code === 'Enter') {
                      e.preventDefault();
                      addGenre(genreInput);
                    }
                  }}
                  placeholder={t('library.modal.genreInputPlaceholder')}
                  className={inputClass}
                  style={inputStyle}
                />
                <button
                  type="button"
                  onClick={() => addGenre(genreInput)}
                  className="flex h-10 shrink-0 items-center gap-1 px-3 text-xs font-medium whitespace-nowrap transition-colors duration-150 hover:bg-[var(--pt-surface-3)]"
                  style={{
                    backgroundColor: 'var(--pt-surface-2)',
                    border: '1px solid var(--pt-border)',
                    borderRadius: 'var(--pt-radius-sm)',
                    color: 'var(--pt-text)',
                  }}
                >
                  <Plus size={14} />
                  {t('common.add')}
                </button>
              </div>

              {genres.length > 0 ? (
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {genres.map((genre) => (
                    <span
                      key={genre}
                      className="inline-flex items-center gap-1.5 px-2 py-1 text-xs"
                      style={{
                        backgroundColor: 'var(--pt-accent-soft)',
                        border: '1px solid var(--pt-accent-border)',
                        borderRadius: 'var(--pt-radius-sm)',
                        color: 'var(--pt-accent-ink)',
                      }}
                    >
                      {genre}
                      <button
                        type="button"
                        onClick={() => removeGenre(genre)}
                        aria-label={t('library.modal.removeGenreAria', { genre })}
                        className="hover:opacity-75"
                      >
                        <X size={12} />
                      </button>
                    </span>
                  ))}
                </div>
              ) : null}

              {suggestions.length > 0 ? (
                <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                  <span
                    className="text-[11px]"
                    style={{ color: 'var(--pt-muted)' }}
                  >
                    {t('library.modal.quickPickLabel')}
                  </span>
                  {suggestions.slice(0, 6).map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => addGenre(preset)}
                      className="px-2 py-0.5 text-[11px] transition-colors duration-150 hover:border-[var(--pt-accent-border)] hover:text-[var(--pt-text)]"
                      style={{
                        backgroundColor: 'var(--pt-surface-2)',
                        border: '1px solid var(--pt-border)',
                        borderRadius: 'var(--pt-radius-sm)',
                        color: 'var(--pt-muted)',
                      }}
                    >
                      + {preset}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>

            {/* Row 8: Description */}
            <div>
              <label
                htmlFor="pt-field-desc"
                className="mb-1.5 block text-xs font-medium"
                style={{ color: 'var(--pt-muted)' }}
              >
                {t('library.modal.descriptionLabel')}
              </label>
              <textarea
                id="pt-field-desc"
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={t('library.modal.descriptionPlaceholder')}
                className="w-full resize-y px-3 py-2 text-sm leading-relaxed transition-colors duration-150 focus:border-[var(--pt-accent)] focus:outline-none"
                style={inputStyle}
              />
            </div>

            {/* Row 9: Flags */}
            <div
              className="grid grid-cols-1 gap-2.5 p-3.5 sm:grid-cols-2"
              style={{
                backgroundColor: 'var(--pt-bg-chrome)',
                border: '1px solid var(--pt-border)',
                borderRadius: 'var(--pt-radius-sm)',
              }}
            >
              <label className="flex cursor-pointer items-center gap-2.5 text-xs select-none">
                <input
                  type="checkbox"
                  checked={isFavorite}
                  onChange={(e) => setIsFavorite(e.target.checked)}
                  className="h-4 w-4 accent-[var(--pt-accent)]"
                />
                <span style={{ color: 'var(--pt-text)' }}>
                  {t('library.modal.flagFavorite')}
                </span>
              </label>

              <label className="flex cursor-pointer items-center gap-2.5 text-xs select-none">
                <input
                  type="checkbox"
                  checked={isHidden}
                  onChange={(e) => setIsHidden(e.target.checked)}
                  className="h-4 w-4 accent-[var(--pt-accent)]"
                />
                <span style={{ color: 'var(--pt-text)' }}>
                  {t('library.modal.flagHidden')}
                </span>
              </label>

              <label className="flex cursor-pointer items-center gap-2.5 text-xs select-none">
                <input
                  type="checkbox"
                  checked={isProtected}
                  onChange={(e) => setIsProtected(e.target.checked)}
                  className="h-4 w-4 accent-[var(--pt-accent)]"
                />
                <span style={{ color: 'var(--pt-text)' }}>
                  {t('library.modal.flagProtected')}
                </span>
              </label>

              <label className="flex cursor-pointer items-center gap-2.5 text-xs select-none">
                <input
                  type="checkbox"
                  checked={isSyncProtected}
                  onChange={(e) => setIsSyncProtected(e.target.checked)}
                  className="h-4 w-4 accent-[var(--pt-accent)]"
                />
                <span style={{ color: 'var(--pt-text)' }}>
                  {t('library.modal.flagSyncProtected')}
                </span>
              </label>
            </div>
          </div>

          {/* Modal Footer */}
          <div
            className="flex shrink-0 items-center justify-between gap-3 px-5 py-3.5"
            style={{
              backgroundColor: 'var(--pt-bg-chrome)',
              borderTop: '1px solid var(--pt-border)',
            }}
          >
            <div>
              {editingItem && onDelete ? (
                <button
                  type="button"
                  onClick={async () => {
                    await onDelete(editingItem);
                  }}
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
              ) : null}
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="h-9 px-4 text-sm font-medium whitespace-nowrap transition-colors duration-150 hover:bg-[var(--pt-surface-3)]"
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
                disabled={isSubmitting}
                className="h-9 px-4 text-sm font-semibold whitespace-nowrap transition-colors duration-150 disabled:opacity-60"
                style={{
                  backgroundColor: 'var(--pt-accent)',
                  color: 'var(--pt-accent-text)',
                  borderRadius: 'var(--pt-radius-sm)',
                }}
              >
                {editingItem
                  ? t('library.modal.saveChanges')
                  : t('library.modal.createEntry')}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>,
    document.body,
  );
}
