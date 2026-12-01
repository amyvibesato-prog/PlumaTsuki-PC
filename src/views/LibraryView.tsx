import {
  AlignJustify,
  Database,
  Download,
  Filter,
  LayoutGrid,
  List,
  Plus,
  Search,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AddEditMediaModal,
  type MediaFormPayload,
} from '../components/library/AddEditMediaModal';
import {
  MEDIA_TYPE_ICONS,
  MediaItemCard,
} from '../components/library/MediaItemCard';
import { QuickInspector } from '../components/library/QuickInspector';
import {
  countActiveFilters,
  EMPTY_LIBRARY_FILTERS,
  SmartFiltersModal,
  type LibraryFilterState,
} from '../components/library/SmartFiltersModal';
import {
  CustomSelect,
  type CustomSelectOption,
} from '../components/ui/CustomSelect';
import { useApp } from '../context/AppContext';
import { useI18n } from '../i18n';
import type { LibraryViewMode } from '../storage/StorageAdapter';
import {
  MEDIA_TYPE_META,
  MEDIA_TYPE_ORDER,
  type MediaType,
} from '../types/media';
import type { MediaItem, SavedFilter } from '../types/schema';
import {
  buildActivityLogEntry,
  deleteMediaItemCascade,
  formatProgressReadout,
  getItemRating,
  getNextId,
} from '../utils/mediaHelpers';
import { buildDemoSeedDatabase } from '../utils/seedDemoData';

type SortOptionValue =
  | 'updated_desc'
  | 'title_asc'
  | 'rating_desc'
  | 'progress_desc'
  | 'year_desc'
  | 'created_desc';

const VALID_SORT_VALUES: readonly SortOptionValue[] = [
  'updated_desc',
  'title_asc',
  'rating_desc',
  'progress_desc',
  'year_desc',
  'created_desc',
];

const VIEW_MODES: Array<{
  id: LibraryViewMode;
  label: string;
  Icon: typeof LayoutGrid;
}> = [
  { id: 'grid', label: 'Плитка', Icon: LayoutGrid },
  { id: 'list', label: 'Список', Icon: List },
  { id: 'compact', label: 'Компактний', Icon: AlignJustify },
];

export function LibraryView() {
  const {
    db,
    libraryViewMode,
    libraryCategoryRequest,
    setLibraryViewMode,
    updateDatabase,
    openItemDetail,
    openImportModal,
    showToast,
    confirm,
  } = useApp();
  const { lang, t, mediaTypeName, statusLabel } = useI18n();

  const sortOptions = useMemo<CustomSelectOption<SortOptionValue>[]>(
    () => [
      { value: 'updated_desc', label: t('library.sort.updated_desc') },
      { value: 'title_asc', label: t('library.sort.title_asc') },
      { value: 'rating_desc', label: t('library.sort.rating_desc') },
      { value: 'progress_desc', label: t('library.sort.progress_desc') },
      { value: 'year_desc', label: t('library.sort.year_desc') },
      { value: 'created_desc', label: t('library.sort.created_desc') },
    ],
    [t],
  );

  const viewModes = useMemo(
    () =>
      VIEW_MODES.map((m) => ({
        ...m,
        label:
          m.id === 'grid'
            ? t('library.viewModes.grid')
            : m.id === 'list'
              ? t('library.viewModes.list')
              : t('library.viewModes.compact'),
      })),
    [t],
  );

  const [activeMediaType, setActiveMediaType] = useState<MediaType>(
    () => libraryCategoryRequest?.mediaType ?? 'GAME',
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortOptionValue>('updated_desc');
  const [filters, setFilters] = useState<LibraryFilterState>(EMPTY_LIBRARY_FILTERS);

  const [selectedItemId, setSelectedItemId] = useState<number | null>(null);
  const [isAddEditOpen, setIsAddEditOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<MediaItem | null>(null);
  const [isFiltersOpen, setIsFiltersOpen] = useState(false);

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const lastCategorySeqRef = useRef<number>(libraryCategoryRequest?.seq ?? 0);

  useEffect(() => {
    if (!libraryCategoryRequest) return;
    if (libraryCategoryRequest.seq === lastCategorySeqRef.current) return;
    lastCategorySeqRef.current = libraryCategoryRequest.seq;
    setActiveMediaType(libraryCategoryRequest.mediaType);
    setSelectedItemId(null);
    setFilters((prev) => ({
      ...prev,
      statuses: [],
      genres: [],
    }));
  }, [libraryCategoryRequest]);

  // Ctrl+K shortcut to focus library search on any keyboard layout
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.code === 'KeyK') {
        e.preventDefault();
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Precompute rating, notes count, and tips count maps for O(1) lookup
  const ratingsMap = useMemo(() => {
    const map = new Map<number, number | null>();
    for (const item of db.items) {
      map.set(item.id, getItemRating(item.id, db.reviews));
    }
    return map;
  }, [db.items, db.reviews]);

  const notesCountMap = useMemo(() => {
    const map = new Map<number, number>();
    for (const note of db.notes) {
      map.set(note.mediaItemId, (map.get(note.mediaItemId) ?? 0) + 1);
    }
    return map;
  }, [db.notes]);

  const tipsCountMap = useMemo(() => {
    const map = new Map<number, number>();
    for (const tip of db.tips) {
      map.set(tip.mediaItemId, (map.get(tip.mediaItemId) ?? 0) + 1);
    }
    return map;
  }, [db.tips]);

  // Tab counts (exclude hidden unless showHidden filter is active)
  const categoryCounts = useMemo<Record<MediaType, number>>(() => {
    const counts: Record<MediaType, number> = {
      GAME: 0,
      BOOK: 0,
      MOVIE: 0,
      SERIES: 0,
      ANIME: 0,
      MANGA: 0,
    };
    for (const item of db.items) {
      if (!filters.showHidden && item.isHidden) continue;
      counts[item.mediaType] += 1;
    }
    return counts;
  }, [db.items, filters.showHidden]);

  // Items in the active category before search/filter narrowing
  const categoryItems = useMemo(() => {
    return db.items.filter((item) => item.mediaType === activeMediaType);
  }, [db.items, activeMediaType]);

  // Distinct genres available in active category
  const availableGenres = useMemo(() => {
    const set = new Set<string>();
    for (const item of categoryItems) {
      if (!filters.showHidden && item.isHidden) continue;
      for (const g of item.genres) {
        const trimmed = g.trim();
        if (trimmed) set.add(trimmed);
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, lang));
  }, [categoryItems, filters.showHidden, lang]);

  const activeFilterCount = useMemo(() => countActiveFilters(filters), [filters]);

  // Filtered and sorted items for display
  const filteredItems = useMemo(() => {
    const normalizedSearch = searchQuery.trim().toLowerCase();

    const list = categoryItems.filter((item) => {
      if (!filters.showHidden && item.isHidden) {
        return false;
      }
      if (filters.statuses.length > 0 && !filters.statuses.includes(item.status)) {
        return false;
      }
      if (filters.onlyFavorites && !item.isFavorite) {
        return false;
      }
      if (filters.minRating !== null) {
        const rating = ratingsMap.get(item.id) ?? null;
        if (rating === null || rating < filters.minRating) {
          return false;
        }
      }
      if (filters.genres.length > 0) {
        const hasMatch = filters.genres.every((selectedGenre) =>
          item.genres.includes(selectedGenre),
        );
        if (!hasMatch) return false;
      }
      if (normalizedSearch) {
        const haystack = [
          item.title,
          item.creator,
          item.description,
          ...item.genres,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(normalizedSearch)) {
          return false;
        }
      }
      return true;
    });

    const sorted = [...list];
    sorted.sort((a, b) => {
      switch (sortBy) {
        case 'title_asc':
          return a.title.localeCompare(b.title, lang);
        case 'rating_desc': {
          const rA = ratingsMap.get(a.id) ?? -1;
          const rB = ratingsMap.get(b.id) ?? -1;
          if (rB !== rA) return rB - rA;
          return b.updatedAt - a.updatedAt;
        }
        case 'progress_desc': {
          const pA = formatProgressReadout(a, lang).percent ?? (a.currentProgress > 0 ? 1 : 0);
          const pB = formatProgressReadout(b, lang).percent ?? (b.currentProgress > 0 ? 1 : 0);
          if (pB !== pA) return pB - pA;
          return b.currentProgress - a.currentProgress;
        }
        case 'year_desc': {
          const yA = a.releaseYear ?? -1;
          const yB = b.releaseYear ?? -1;
          if (yB !== yA) return yB - yA;
          return a.title.localeCompare(b.title, lang);
        }
        case 'created_desc':
          return b.createdAt - a.createdAt;
        case 'updated_desc':
        default:
          return b.updatedAt - a.updatedAt;
      }
    });

    return sorted;
  }, [categoryItems, filters, searchQuery, sortBy, ratingsMap, lang]);

  const selectedItem = useMemo(() => {
    if (selectedItemId === null) return null;
    const found = db.items.find((i) => i.id === selectedItemId) ?? null;
    if (!found || found.mediaType !== activeMediaType) return null;
    return found;
  }, [db.items, selectedItemId, activeMediaType]);

  const handleTabChange = (nextType: MediaType) => {
    if (nextType === activeMediaType) return;
    setActiveMediaType(nextType);
    setSelectedItemId(null);
    setFilters((prev) => ({
      ...prev,
      statuses: [],
      genres: [],
    }));
  };

  const handleOpenCreate = () => {
    setEditingItem(null);
    setIsAddEditOpen(true);
  };

  const handleOpenEdit = (item: MediaItem) => {
    setEditingItem(item);
    setIsAddEditOpen(true);
  };

  const handleSaveMedia = useCallback(
    async (payload: MediaFormPayload, existing: MediaItem | null) => {
      const now = Date.now();

      if (existing) {
        await updateDatabase((prev) => {
          const updatedItem: MediaItem = {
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

          const changes: string[] = [];
          if (existing.status !== updatedItem.status) {
            changes.push(`статус: ${existing.status} → ${updatedItem.status}`);
          }
          if (existing.currentProgress !== updatedItem.currentProgress) {
            changes.push(
              `прогрес: ${existing.currentProgress} → ${updatedItem.currentProgress}`,
            );
          }

          const logEntry = buildActivityLogEntry(prev.activityLogs, {
            eventType:
              existing.status !== updatedItem.status
                ? 'STATUS_CHANGED'
                : 'ITEM_UPDATED',
            targetId: updatedItem.id,
            targetTitle: updatedItem.title,
            oldValue: existing.status,
            newValue: updatedItem.status,
            description:
              changes.length > 0
                ? `Оновлено «${updatedItem.title}» (${changes.join('; ')}).`
                : `Відредаговано запис «${updatedItem.title}».`,
          });

          return {
            ...prev,
            items: prev.items.map((it) =>
              it.id === existing.id ? updatedItem : it,
            ),
            activityLogs: [...prev.activityLogs, logEntry],
          };
        });

        setActiveMediaType(payload.mediaType);
        showToast(
          'success',
          t('library.toasts.savedTitle'),
          t('library.toasts.savedDesc', { title: payload.title }),
        );
      } else {
        let createdId = 0;
        await updateDatabase((prev) => {
          createdId = getNextId(prev.items);
          const newItem: MediaItem = {
            id: createdId,
            mediaType: payload.mediaType,
            title: payload.title,
            creator: payload.creator,
            description: payload.description,
            imageUrl: payload.imageUrl,
            externalUrl: payload.externalUrl,
            steamAppId: payload.steamAppId ?? null,
            externalIds: payload.externalIds ?? [],
            genres: payload.genres,
            steamTags: [],
            status: payload.status,
            isFavorite: payload.isFavorite,
            isHidden: payload.isHidden,
            isProtected: payload.isProtected,
            isSyncProtected: payload.isSyncProtected,
            currentProgress: payload.currentProgress,
            totalProgress: payload.totalProgress,
            hasNoTargetUnits: payload.hasNoTargetUnits,
            completionCount: payload.completionCount,
            releaseYear: payload.releaseYear,
            ageRating: payload.ageRating,
            partNumber: payload.partNumber,
            partType: payload.partType,
            eventDate: null,
            eventLabel: '',
            customBgUriOrPreset: '',
            customBgDimming: 0,
            customBgOpacity: 1,
            createdAt: now,
            updatedAt: now,
            steamUpdatedAt: null,
          };

          const logEntry = buildActivityLogEntry(prev.activityLogs, {
            eventType: 'ITEM_CREATED',
            targetId: newItem.id,
            targetTitle: newItem.title,
            oldValue: '',
            newValue: newItem.status,
            description: `Додано «${newItem.title}» у категорію «${MEDIA_TYPE_META[newItem.mediaType].label}».`,
          });

          return {
            ...prev,
            items: [...prev.items, newItem],
            activityLogs: [...prev.activityLogs, logEntry],
          };
        });

        setActiveMediaType(payload.mediaType);
        if (!payload.isHidden || filters.showHidden) {
          setSelectedItemId(createdId);
        }
        showToast(
          'success',
          t('library.toasts.createdTitle'),
          t('library.toasts.createdDesc', { title: payload.title }),
        );
      }
    },
    [updateDatabase, showToast, filters.showHidden, t],
  );

  const handleDeleteMedia = useCallback(
    async (item: MediaItem) => {
      if (item.isProtected) {
        showToast(
          'warning',
          t('library.toasts.protectedTitle'),
          t('library.toasts.protectedDesc'),
        );
        return;
      }

      const confirmed = await confirm({
        title: t('library.toasts.deleteConfirmTitle', { title: item.title }),
        message: t('library.toasts.deleteConfirmMsg'),
        confirmLabel: t('common.delete'),
        cancelLabel: t('common.cancel'),
        tone: 'danger',
      });

      if (!confirmed) return;

      await updateDatabase((prev) => deleteMediaItemCascade(prev, item));
      if (selectedItemId === item.id) {
        setSelectedItemId(null);
      }
      if (editingItem?.id === item.id) {
        setIsAddEditOpen(false);
        setEditingItem(null);
      }
      showToast(
        'info',
        t('library.toasts.deletedTitle'),
        t('library.toasts.deletedDesc', { title: item.title }),
      );
    },
    [confirm, editingItem?.id, selectedItemId, showToast, t, updateDatabase],
  );

  const handleToggleFavorite = useCallback(
    async (item: MediaItem) => {
      const nextFav = !item.isFavorite;
      await updateDatabase((prev) => {
        const logEntry = buildActivityLogEntry(prev.activityLogs, {
          eventType: 'FAVORITE_TOGGLED',
          targetId: item.id,
          targetTitle: item.title,
          oldValue: String(item.isFavorite),
          newValue: String(nextFav),
          description: nextFav
            ? `Додано «${item.title}» в обране.`
            : `Прибрано «${item.title}» з обраного.`,
        });
        return {
          ...prev,
          items: prev.items.map((it) =>
            it.id === item.id
              ? { ...it, isFavorite: nextFav, updatedAt: Date.now() }
              : it,
          ),
          activityLogs: [...prev.activityLogs, logEntry],
        };
      });
    },
    [updateDatabase],
  );

  const handleStatusChange = useCallback(
    async (item: MediaItem, nextStatus: string) => {
      if (item.status === nextStatus) return;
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
            it.id === item.id
              ? { ...it, status: nextStatus, updatedAt: Date.now() }
              : it,
          ),
          activityLogs: [...prev.activityLogs, logEntry],
        };
      });
      showToast(
        'success',
        t('library.toasts.statusUpdatedTitle'),
        `«${item.title}» → ${statusLabel(nextStatus)}`,
      );
    },
    [showToast, statusLabel, t, updateDatabase],
  );

  const handleProgressChange = useCallback(
    async (item: MediaItem, nextProgress: number) => {
      if (item.currentProgress === nextProgress) return;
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

  const handleCompletionChange = useCallback(
    async (item: MediaItem, nextCount: number) => {
      if (item.completionCount === nextCount) return;
      await updateDatabase((prev) => {
        const logEntry = buildActivityLogEntry(prev.activityLogs, {
          eventType: 'COMPLETION_UPDATED',
          targetId: item.id,
          targetTitle: item.title,
          oldValue: `${item.completionCount}x`,
          newValue: `${nextCount}x`,
          description: `Кількість завершень «${item.title}»: ${item.completionCount}x → ${nextCount}x.`,
        });
        return {
          ...prev,
          items: prev.items.map((it) =>
            it.id === item.id
              ? { ...it, completionCount: nextCount, updatedAt: Date.now() }
              : it,
          ),
          activityLogs: [...prev.activityLogs, logEntry],
        };
      });
    },
    [updateDatabase],
  );

  const handleLoadDemoSeed = async () => {
    await updateDatabase((prev) => buildDemoSeedDatabase(prev));
    showToast(
      'success',
      t('library.toasts.demoLoadedTitle'),
      t('library.toasts.demoLoadedDesc'),
    );
  };

  const handleSaveFilterPreset = useCallback(
    async (name: string, draft: LibraryFilterState, currentSort: string) => {
      await updateDatabase((prev) => {
        const newPreset: SavedFilter = {
          id: getNextId(prev.savedFilters),
          name,
          mediaType: activeMediaType,
          statuses: [...draft.statuses],
          genres: [...draft.genres],
          tags: [],
          onlyFavorites: draft.onlyFavorites,
          sortBy: currentSort,
          createdAt: Date.now(),
        };
        return {
          ...prev,
          savedFilters: [...prev.savedFilters, newPreset],
        };
      });
      showToast(
        'success',
        t('library.toasts.presetSavedTitle'),
        t('library.toasts.presetSavedDesc', { name }),
      );
    },
    [activeMediaType, showToast, t, updateDatabase],
  );

  const handleApplyFilterPreset = useCallback(
    (preset: SavedFilter) => {
      if (preset.mediaType) {
        setActiveMediaType(preset.mediaType);
      }
      setFilters((prev) => ({
        ...prev,
        statuses: [...preset.statuses],
        genres: [...preset.genres],
        onlyFavorites: preset.onlyFavorites,
      }));
      if (VALID_SORT_VALUES.includes(preset.sortBy as SortOptionValue)) {
        setSortBy(preset.sortBy as SortOptionValue);
      }
      showToast(
        'info',
        t('library.toasts.presetAppliedTitle'),
        t('library.toasts.presetAppliedDesc', { name: preset.name }),
      );
    },
    [showToast, t],
  );

  const handleDeleteFilterPreset = useCallback(
    async (presetId: number) => {
      await updateDatabase((prev) => ({
        ...prev,
        savedFilters: prev.savedFilters.filter((f) => f.id !== presetId),
      }));
      showToast(
        'info',
        t('library.toasts.presetDeletedTitle'),
        t('library.toasts.presetDeletedDesc'),
      );
    },
    [showToast, t, updateDatabase],
  );

  const activeCategoryLabel = mediaTypeName(activeMediaType);
  const ActiveCategoryIcon = MEDIA_TYPE_ICONS[activeMediaType];
  const hasVisibleCategoryItems = categoryCounts[activeMediaType] > 0;
  const hasAnySearchOrFilter = Boolean(searchQuery.trim()) || activeFilterCount > 0;

  return (
    <div className="flex h-full min-h-0 w-full overflow-hidden">
      {/* Main Library Column */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {/* Top Media Category Tabs + Toolbar */}
        <div
          className="shrink-0 space-y-3 px-6 py-4"
          style={{
            backgroundColor:
              'color-mix(in srgb, var(--pt-bg) 88%, transparent)',
            backdropFilter: 'blur(8px)',
            borderBottom: '1px solid var(--pt-border)',
          }}
        >
          {/* 6 Media Category Tabs */}
          <div
            role="tablist"
            aria-label={t('library.tablistAria')}
            className="flex items-center gap-1.5 overflow-x-auto pb-0.5"
          >
            {MEDIA_TYPE_ORDER.map((type) => {
              const Icon = MEDIA_TYPE_ICONS[type];
              const isActive = activeMediaType === type;
              const count = categoryCounts[type];

              return (
                <button
                  key={type}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => handleTabChange(type)}
                  className="flex h-9 shrink-0 items-center gap-2 px-3.5 text-xs whitespace-nowrap transition-colors duration-150"
                  style={{
                    borderRadius: 'var(--pt-radius-sm)',
                    backgroundColor: isActive
                      ? 'var(--pt-accent)'
                      : 'var(--pt-surface)',
                    border: `1px solid ${
                      isActive ? 'var(--pt-accent)' : 'var(--pt-border)'
                    }`,
                    color: isActive ? 'var(--pt-accent-text)' : 'var(--pt-text)',
                    fontWeight: isActive ? 700 : 500,
                  }}
                >
                  <Icon
                    size={14}
                    style={{
                      color: isActive ? 'var(--pt-accent-text)' : 'var(--pt-muted)',
                    }}
                  />
                  <span>{mediaTypeName(type)}</span>
                  <span
                    className="font-mono-tech text-[11px]"
                    style={{
                      color: isActive ? 'var(--pt-accent-text)' : 'var(--pt-muted)',
                      opacity: isActive ? 0.88 : 1,
                    }}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Toolbar */}
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Search Input (Ctrl+K) */}
            <div className="relative min-w-[220px] flex-1">
              <Search
                size={14}
                className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2"
                style={{ color: 'var(--pt-muted)' }}
              />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.code === 'Escape' && searchQuery) {
                    e.stopPropagation();
                    setSearchQuery('');
                  }
                }}
                placeholder={t('library.searchPlaceholder', {
                  category: activeCategoryLabel,
                })}
                aria-label={t('library.searchAria')}
                className="h-9 w-full pr-16 pl-9 text-sm transition-colors duration-150 focus:border-[var(--pt-accent)] focus:outline-none"
                style={{
                  backgroundColor: 'var(--pt-surface)',
                  border: '1px solid var(--pt-border)',
                  borderRadius: 'var(--pt-radius-sm)',
                  color: 'var(--pt-text)',
                }}
              />
              {searchQuery ? (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label={t('common.clearSearch')}
                  className="absolute top-1/2 right-2 flex h-6 w-6 -translate-y-1/2 items-center justify-center hover:bg-[var(--pt-surface-3)]"
                  style={{
                    borderRadius: 'var(--pt-radius-sm)',
                    color: 'var(--pt-muted)',
                  }}
                >
                  <X size={13} />
                </button>
              ) : (
                <span
                  className="font-mono-tech pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 px-1.5 py-0.5 text-[10px]"
                  style={{
                    backgroundColor: 'var(--pt-surface-2)',
                    border: '1px solid var(--pt-border)',
                    borderRadius: '3px',
                    color: 'var(--pt-muted)',
                  }}
                >
                  Ctrl+K
                </span>
              )}
            </div>

            {/* Smart Filters Button */}
            <button
              type="button"
              onClick={() => setIsFiltersOpen(true)}
              className="flex h-9 shrink-0 items-center gap-2 px-3 text-xs font-medium whitespace-nowrap transition-colors duration-150 hover:bg-[var(--pt-surface-2)]"
              style={{
                backgroundColor:
                  activeFilterCount > 0
                    ? 'var(--pt-accent-soft)'
                    : 'var(--pt-surface)',
                border: `1px solid ${
                  activeFilterCount > 0
                    ? 'var(--pt-accent-border)'
                    : 'var(--pt-border)'
                }`,
                borderRadius: 'var(--pt-radius-sm)',
                color:
                  activeFilterCount > 0 ? 'var(--pt-accent)' : 'var(--pt-text)',
              }}
            >
              <Filter size={13} />
              <span>{t('library.filtersButton')}</span>
              {activeFilterCount > 0 ? (
                <span
                  className="font-mono-tech px-1.5 py-0.5 text-[10px] font-bold"
                  style={{
                    backgroundColor: 'var(--pt-accent)',
                    color: 'var(--pt-accent-text)',
                    borderRadius: '3px',
                  }}
                >
                  {activeFilterCount}
                </span>
              ) : null}
            </button>

            {/* Sort CustomSelect */}
            <div className="w-[185px] shrink-0">
              <CustomSelect
                options={sortOptions}
                value={sortBy}
                onChange={setSortBy}
                size="sm"
              />
            </div>

            {/* View Mode Switcher */}
            <div
              role="group"
              aria-label={t('library.viewModeAria')}
              className="flex h-9 shrink-0 items-center p-0.5"
              style={{
                backgroundColor: 'var(--pt-surface)',
                border: '1px solid var(--pt-border)',
                borderRadius: 'var(--pt-radius-sm)',
              }}
            >
              {viewModes.map(({ id, label, Icon }) => {
                const active = libraryViewMode === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setLibraryViewMode(id)}
                    title={label}
                    aria-label={label}
                    aria-pressed={active}
                    className="flex h-7 items-center gap-1.5 px-2 text-xs whitespace-nowrap transition-colors duration-150"
                    style={{
                      borderRadius: '3px',
                      backgroundColor: active
                        ? 'var(--pt-surface-3)'
                        : 'transparent',
                      color: active ? 'var(--pt-accent)' : 'var(--pt-muted)',
                    }}
                  >
                    <Icon size={14} />
                    <span className="hidden xl:inline">{label}</span>
                  </button>
                );
              })}
            </div>

            {/* Bulk Import Libraries Button */}
            <button
              type="button"
              onClick={() =>
                openImportModal(
                  activeMediaType === 'ANIME'
                    ? 'animelib'
                    : activeMediaType === 'MANGA'
                      ? 'mangalib'
                      : 'steam',
                )
              }
              title={t('library.importLibrariesButton')}
              className="flex h-9 shrink-0 items-center gap-1.5 px-3 text-xs font-medium whitespace-nowrap transition-colors duration-150 hover:bg-[var(--pt-surface-2)]"
              style={{
                backgroundColor: 'var(--pt-surface)',
                border: '1px solid var(--pt-border)',
                borderRadius: 'var(--pt-radius-sm)',
                color: 'var(--pt-text)',
              }}
            >
              <Download size={14} style={{ color: 'var(--pt-accent)' }} />
              <span className="hidden lg:inline">
                {t('library.importLibrariesButton')}
              </span>
            </button>

            {/* Primary Add Button */}
            <button
              type="button"
              onClick={handleOpenCreate}
              className="flex h-9 shrink-0 items-center gap-1.5 px-3.5 text-xs font-bold whitespace-nowrap transition-colors duration-150 hover:bg-[var(--pt-accent-hover)]"
              style={{
                backgroundColor: 'var(--pt-accent)',
                color: 'var(--pt-accent-text)',
                borderRadius: 'var(--pt-radius-sm)',
              }}
            >
              <Plus size={15} strokeWidth={2.5} />
              <span>{t('library.addButton')}</span>
            </button>
          </div>

          {/* Active Filters Summary Strip */}
          {activeFilterCount > 0 ? (
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div
                className="flex flex-wrap items-center gap-2"
                style={{ color: 'var(--pt-muted)' }}
              >
                <span>{t('library.activeFiltersLabel')}</span>
                {filters.statuses.length > 0 ? (
                  <span style={{ color: 'var(--pt-text)' }}>
                    {t('library.filterStatusPrefix', {
                      list: filters.statuses.map(statusLabel).join(', '),
                    })}
                  </span>
                ) : null}
                {filters.showHidden ? (
                  <span style={{ color: 'var(--pt-status-paused)' }}>
                    {t('library.filterHidden')}
                  </span>
                ) : null}
                {filters.minRating !== null ? (
                  <span
                    className="font-mono-tech"
                    style={{ color: 'var(--pt-star-gold)' }}
                  >
                    {t('library.filterRating', { rating: filters.minRating })}
                  </span>
                ) : null}
                {filters.genres.length > 0 ? (
                  <span style={{ color: 'var(--pt-text)' }}>
                    {t('library.filterGenres', {
                      list: filters.genres.join(', '),
                    })}
                  </span>
                ) : null}
                {filters.onlyFavorites ? (
                  <span style={{ color: 'var(--pt-star-gold)' }}>
                    {t('library.filterFavorites')}
                  </span>
                ) : null}
              </div>

              <button
                type="button"
                onClick={() => setFilters({ ...EMPTY_LIBRARY_FILTERS })}
                className="text-xs font-medium hover:underline"
                style={{ color: 'var(--pt-accent-ink)' }}
              >
                {t('library.resetFilters')}
              </button>
            </div>
          ) : null}
        </div>

        {/* Scrollable Catalog Area */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          {filteredItems.length === 0 ? (
            <div className="mx-auto flex max-w-lg flex-col items-center py-12 text-center">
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
                  <ActiveCategoryIcon size={22} />
                </div>

                <h2
                  className="mt-4 text-base font-semibold tracking-tight"
                  style={{ color: 'var(--pt-text)' }}
                >
                  {hasVisibleCategoryItems && hasAnySearchOrFilter
                    ? t('library.emptyFilteredTitle')
                    : t('library.emptyCategoryTitle', {
                        category: activeCategoryLabel,
                      })}
                </h2>

                <p
                  className="mt-1.5 text-xs leading-relaxed"
                  style={{ color: 'var(--pt-muted)' }}
                >
                  {hasVisibleCategoryItems && hasAnySearchOrFilter
                    ? t('library.emptyFilteredDesc')
                    : t('library.emptyCategoryDesc', {
                        category: activeCategoryLabel,
                      })}
                </p>

                <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                  {hasVisibleCategoryItems && hasAnySearchOrFilter ? (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        setFilters({ ...EMPTY_LIBRARY_FILTERS });
                      }}
                      className="h-9 px-4 text-xs font-semibold whitespace-nowrap transition-colors duration-150"
                      style={{
                        backgroundColor: 'var(--pt-accent)',
                        color: 'var(--pt-accent-text)',
                        borderRadius: 'var(--pt-radius-sm)',
                      }}
                    >
                      {t('library.resetFiltersAndSearch')}
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={handleOpenCreate}
                        className="flex h-9 items-center gap-1.5 px-4 text-xs font-bold whitespace-nowrap transition-colors duration-150 hover:bg-[var(--pt-accent-hover)]"
                        style={{
                          backgroundColor: 'var(--pt-accent)',
                          color: 'var(--pt-accent-text)',
                          borderRadius: 'var(--pt-radius-sm)',
                        }}
                      >
                        <Plus size={14} strokeWidth={2.5} />
                        {t('library.addProject')}
                      </button>

                      {db.items.length === 0 ? (
                        <button
                          type="button"
                          onClick={() => void handleLoadDemoSeed()}
                          className="flex h-9 items-center gap-1.5 px-4 text-xs font-medium whitespace-nowrap transition-colors duration-150 hover:bg-[var(--pt-surface-3)]"
                          style={{
                            backgroundColor: 'var(--pt-surface-2)',
                            border: '1px solid var(--pt-border)',
                            borderRadius: 'var(--pt-radius-sm)',
                            color: 'var(--pt-text)',
                          }}
                        >
                          <Database
                            size={13}
                            style={{ color: 'var(--pt-accent-ink)' }}
                          />
                          {t('library.loadDemoSeed')}
                        </button>
                      ) : null}
                    </>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div
              className={
                libraryViewMode === 'grid'
                  ? selectedItem
                    ? 'grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3'
                    : 'grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4'
                  : libraryViewMode === 'list'
                    ? 'flex flex-col gap-3'
                    : 'flex flex-col gap-1.5'
              }
            >
              {filteredItems.map((item) => (
                <MediaItemCard
                  key={item.id}
                  item={item}
                  mode={libraryViewMode}
                  isSelected={selectedItem?.id === item.id}
                  rating={ratingsMap.get(item.id) ?? null}
                  notesCount={notesCountMap.get(item.id) ?? 0}
                  tipsCount={tipsCountMap.get(item.id) ?? 0}
                  onSelect={(clicked) => setSelectedItemId(clicked.id)}
                  onDoubleClick={(clicked) => openItemDetail(clicked.id)}
                  onToggleFavorite={(target) => void handleToggleFavorite(target)}
                  onEdit={handleOpenEdit}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Right Quick Inspector Drawer (320px) */}
      {selectedItem ? (
        <QuickInspector
          item={selectedItem}
          rating={ratingsMap.get(selectedItem.id) ?? null}
          notesCount={notesCountMap.get(selectedItem.id) ?? 0}
          tipsCount={tipsCountMap.get(selectedItem.id) ?? 0}
          disableEscapeClose={isAddEditOpen || isFiltersOpen}
          onClose={() => setSelectedItemId(null)}
          onStatusChange={(item, status) => void handleStatusChange(item, status)}
          onProgressChange={(item, prog) => void handleProgressChange(item, prog)}
          onCompletionChange={(item, cnt) => void handleCompletionChange(item, cnt)}
          onToggleFavorite={(item) => void handleToggleFavorite(item)}
          onEdit={handleOpenEdit}
          onDelete={(item) => void handleDeleteMedia(item)}
          onOpenDetail={(item) => openItemDetail(item.id)}
        />
      ) : null}

      {/* Create / Edit Media Modal */}
      <AddEditMediaModal
        isOpen={isAddEditOpen}
        initialMediaType={activeMediaType}
        editingItem={editingItem}
        onClose={() => {
          setIsAddEditOpen(false);
          setEditingItem(null);
        }}
        onSave={handleSaveMedia}
        onDelete={handleDeleteMedia}
      />

      {/* Smart Filters Modal */}
      <SmartFiltersModal
        isOpen={isFiltersOpen}
        mediaType={activeMediaType}
        availableGenres={availableGenres}
        filters={filters}
        savedFilters={db.savedFilters}
        currentSortBy={sortBy}
        onClose={() => setIsFiltersOpen(false)}
        onApply={setFilters}
        onSavePreset={handleSaveFilterPreset}
        onApplyPreset={handleApplyFilterPreset}
        onDeletePreset={handleDeleteFilterPreset}
      />
    </div>
  );
}
