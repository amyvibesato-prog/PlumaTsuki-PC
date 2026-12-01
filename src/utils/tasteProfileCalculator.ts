import {
  getStatusCategory,
  MEDIA_TYPE_META,
  MEDIA_TYPE_ORDER,
  type MediaType,
} from '../types/media';
import type {
  MediaItem,
  PlumaTsukiDatabase,
  Review,
  Tag,
} from '../types/schema';
import {
  buildActivityLogEntry,
  getItemRating,
  isActiveStatus,
  isCompletedStatus,
} from './mediaHelpers';

export interface LibraryStats {
  totalItems: number;
  inProgressCount: number;
  completedCount: number;
  plannedOrPausedCount: number;
  droppedCount: number;
  favoritesCount: number;
  overallAverageRating: number | null;
  ratedItemsCount: number;
  totalCompletions: number;
  reviewsCount: number;
  notesCount: number;
  tipsCount: number;
  tagsCount: number;
  charactersCount: number;
  locationsCount: number;
  collectionsCount: number;
}

export interface CategoryBreakdownEntry {
  type: MediaType;
  label: string;
  count: number;
  percentage: number;
  averageRating: number | null;
  ratedCount: number;
}

export interface GenreAnalyticsEntry {
  name: string;
  count: number;
  percentage: number;
  averageRating: number | null;
  ratedCount: number;
  mediaTypes: MediaType[];
}

export interface CreatorAnalyticsEntry {
  name: string;
  count: number;
  averageRating: number | null;
  ratedCount: number;
  mediaTypes: MediaType[];
}

export interface RatedHighlightEntry {
  item: MediaItem;
  rating: number | null;
}

export interface TasteProfileData {
  stats: LibraryStats;
  categoryBreakdown: CategoryBreakdownEntry[];
  topGenres: GenreAnalyticsEntry[];
  topCreators: CreatorAnalyticsEntry[];
  topFavoritesAndRated: RatedHighlightEntry[];
  ratingsMap: Map<number, number | null>;
}

export function buildRatingsMap(
  items: readonly MediaItem[],
  reviews: readonly Review[],
): Map<number, number | null> {
  const map = new Map<number, number | null>();
  for (const item of items) {
    map.set(item.id, getItemRating(item.id, reviews));
  }
  return map;
}

export function getTopCreators(
  items: readonly MediaItem[],
  ratingsMap: ReadonlyMap<number, number | null>,
  mediaTypeFilter: MediaType | 'ALL' = 'ALL',
  limit = 8,
): CreatorAnalyticsEntry[] {
  const buckets = new Map<
    string,
    {
      name: string;
      count: number;
      ratingSum: number;
      ratedCount: number;
      mediaTypes: Set<MediaType>;
    }
  >();

  for (const item of items) {
    if (item.isHidden) continue;
    if (mediaTypeFilter !== 'ALL' && item.mediaType !== mediaTypeFilter) {
      continue;
    }
    const rawCreator = item.creator.trim();
    if (!rawCreator) continue;

    const key = rawCreator.toLowerCase();
    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = {
        name: rawCreator,
        count: 0,
        ratingSum: 0,
        ratedCount: 0,
        mediaTypes: new Set<MediaType>(),
      };
      buckets.set(key, bucket);
    }

    bucket.count += 1;
    bucket.mediaTypes.add(item.mediaType);

    const rating = ratingsMap.get(item.id) ?? null;
    if (rating !== null) {
      bucket.ratingSum += rating;
      bucket.ratedCount += 1;
    }
  }

  return Array.from(buckets.values())
    .map((entry) => ({
      name: entry.name,
      count: entry.count,
      averageRating:
        entry.ratedCount > 0 ? entry.ratingSum / entry.ratedCount : null,
      ratedCount: entry.ratedCount,
      mediaTypes: MEDIA_TYPE_ORDER.filter((t) => entry.mediaTypes.has(t)),
    }))
    .sort((a, b) => {
      if (b.count !== a.count) return b.count - a.count;
      const rA = a.averageRating ?? -1;
      const rB = b.averageRating ?? -1;
      if (rB !== rA) return rB - rA;
      return a.name.localeCompare(b.name, 'uk');
    })
    .slice(0, limit);
}

export function deriveGenreAnalytics(
  items: readonly MediaItem[],
  ratingsMap: ReadonlyMap<number, number | null>,
  options: {
    mediaTypeFilter?: MediaType | 'ALL';
    includeHidden?: boolean;
  } = {},
): GenreAnalyticsEntry[] {
  const mediaTypeFilter = options.mediaTypeFilter ?? 'ALL';
  const includeHidden = options.includeHidden ?? false;

  const filteredItems = items.filter((item) => {
    if (!includeHidden && item.isHidden) return false;
    if (mediaTypeFilter !== 'ALL' && item.mediaType !== mediaTypeFilter) {
      return false;
    }
    return true;
  });

  const denominator = Math.max(1, filteredItems.length);
  const buckets = new Map<
    string,
    {
      name: string;
      count: number;
      ratingSum: number;
      ratedCount: number;
      mediaTypes: Set<MediaType>;
    }
  >();

  for (const item of filteredItems) {
    const rating = ratingsMap.get(item.id) ?? null;
    const seenInItem = new Set<string>();

    for (const rawGenre of item.genres) {
      const trimmed = rawGenre.trim();
      if (!trimmed || seenInItem.has(trimmed)) continue;
      seenInItem.add(trimmed);

      let bucket = buckets.get(trimmed);
      if (!bucket) {
        bucket = {
          name: trimmed,
          count: 0,
          ratingSum: 0,
          ratedCount: 0,
          mediaTypes: new Set<MediaType>(),
        };
        buckets.set(trimmed, bucket);
      }

      bucket.count += 1;
      bucket.mediaTypes.add(item.mediaType);
      if (rating !== null) {
        bucket.ratingSum += rating;
        bucket.ratedCount += 1;
      }
    }
  }

  return Array.from(buckets.values())
    .map((entry) => ({
      name: entry.name,
      count: entry.count,
      percentage: (entry.count / denominator) * 100,
      averageRating:
        entry.ratedCount > 0 ? entry.ratingSum / entry.ratedCount : null,
      ratedCount: entry.ratedCount,
      mediaTypes: MEDIA_TYPE_ORDER.filter((t) => entry.mediaTypes.has(t)),
    }))
    .sort((a, b) => {
      if (b.count !== a.count) return b.count - a.count;
      const rA = a.averageRating ?? -1;
      const rB = b.averageRating ?? -1;
      if (rB !== rA) return rB - rA;
      return a.name.localeCompare(b.name, 'uk');
    });
}

export function calculateTasteProfile(
  db: PlumaTsukiDatabase,
): TasteProfileData {
  const visibleItems = db.items.filter((item) => !item.isHidden);
  const ratingsMap = buildRatingsMap(db.items, db.reviews);

  let inProgressCount = 0;
  let completedCount = 0;
  let plannedOrPausedCount = 0;
  let droppedCount = 0;
  let favoritesCount = 0;
  let ratingSum = 0;
  let ratedItemsCount = 0;
  let totalCompletions = 0;

  const categoryAccumulator: Record<
    MediaType,
    { count: number; ratingSum: number; ratedCount: number }
  > = {
    GAME: { count: 0, ratingSum: 0, ratedCount: 0 },
    BOOK: { count: 0, ratingSum: 0, ratedCount: 0 },
    MOVIE: { count: 0, ratingSum: 0, ratedCount: 0 },
    SERIES: { count: 0, ratingSum: 0, ratedCount: 0 },
    ANIME: { count: 0, ratingSum: 0, ratedCount: 0 },
    MANGA: { count: 0, ratingSum: 0, ratedCount: 0 },
  };

  for (const item of visibleItems) {
    const statusCategory = getStatusCategory(item.status);
    if (isActiveStatus(item.status) || statusCategory === 'IN_PROGRESS') {
      inProgressCount += 1;
    } else if (
      isCompletedStatus(item.status) ||
      statusCategory === 'COMPLETED' ||
      statusCategory === 'REPLAYED'
    ) {
      completedCount += 1;
    } else if (statusCategory === 'DROPPED') {
      droppedCount += 1;
    } else {
      plannedOrPausedCount += 1;
    }

    if (item.isFavorite) {
      favoritesCount += 1;
    }

    totalCompletions += Math.max(0, item.completionCount || 0);

    const catAcc = categoryAccumulator[item.mediaType];
    catAcc.count += 1;

    const rating = ratingsMap.get(item.id) ?? null;
    if (rating !== null) {
      ratingSum += rating;
      ratedItemsCount += 1;
      catAcc.ratingSum += rating;
      catAcc.ratedCount += 1;
    }
  }

  const totalItems = visibleItems.length;
  const categoryBreakdown: CategoryBreakdownEntry[] = MEDIA_TYPE_ORDER.map(
    (type) => {
      const acc = categoryAccumulator[type];
      return {
        type,
        label: MEDIA_TYPE_META[type].label,
        count: acc.count,
        percentage: totalItems > 0 ? (acc.count / totalItems) * 100 : 0,
        averageRating:
          acc.ratedCount > 0 ? acc.ratingSum / acc.ratedCount : null,
        ratedCount: acc.ratedCount,
      };
    },
  );

  const topGenres = deriveGenreAnalytics(visibleItems, ratingsMap).slice(0, 10);
  const topCreators = getTopCreators(visibleItems, ratingsMap, 'ALL', 8);

  const topFavoritesAndRated = visibleItems
    .map((item) => ({
      item,
      rating: ratingsMap.get(item.id) ?? null,
    }))
    .filter((entry) => entry.item.isFavorite || entry.rating !== null)
    .sort((a, b) => {
      if (a.item.isFavorite !== b.item.isFavorite) {
        return a.item.isFavorite ? -1 : 1;
      }
      const rA = a.rating ?? -1;
      const rB = b.rating ?? -1;
      if (rB !== rA) return rB - rA;
      return b.item.updatedAt - a.item.updatedAt;
    })
    .slice(0, 10);

  return {
    stats: {
      totalItems,
      inProgressCount,
      completedCount,
      plannedOrPausedCount,
      droppedCount,
      favoritesCount,
      overallAverageRating:
        ratedItemsCount > 0 ? ratingSum / ratedItemsCount : null,
      ratedItemsCount,
      totalCompletions,
      reviewsCount: db.reviews.length,
      notesCount: db.notes.length,
      tipsCount: db.tips.length,
      tagsCount: db.tags.length,
      charactersCount: db.characters.length,
      locationsCount: db.locations.length,
      collectionsCount: db.collections.length,
    },
    categoryBreakdown,
    topGenres,
    topCreators,
    topFavoritesAndRated,
    ratingsMap,
  };
}

function deduplicateGenreList(genres: readonly string[]): string[] {
  const result: string[] = [];
  const seen = new Set<string>();
  for (const g of genres) {
    const trimmed = g.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(trimmed);
  }
  return result;
}

export function renameGenreInDatabase(
  db: PlumaTsukiDatabase,
  sourceGenre: string,
  targetGenre: string,
): { db: PlumaTsukiDatabase; affectedCount: number } {
  const cleanTarget = targetGenre.trim();
  if (!sourceGenre.trim() || !cleanTarget || sourceGenre === cleanTarget) {
    return { db, affectedCount: 0 };
  }

  const now = Date.now();
  let affectedCount = 0;

  const nextItems = db.items.map((item) => {
    if (!item.genres.some((g) => g.trim() === sourceGenre)) {
      return item;
    }
    affectedCount += 1;
    const replaced = item.genres.map((g) =>
      g.trim() === sourceGenre ? cleanTarget : g,
    );
    return {
      ...item,
      genres: deduplicateGenreList(replaced),
      updatedAt: now,
    };
  });

  if (affectedCount === 0) {
    return { db, affectedCount: 0 };
  }

  const logEntry = buildActivityLogEntry(db.activityLogs, {
    eventType: 'GENRE_RENAMED',
    targetId: null,
    targetTitle: cleanTarget,
    oldValue: sourceGenre,
    newValue: cleanTarget,
    description: `Жанр «${sourceGenre}» перейменовано на «${cleanTarget}» (${affectedCount} зап.).`,
  });

  return {
    db: {
      ...db,
      items: nextItems,
      activityLogs: [...db.activityLogs, logEntry],
    },
    affectedCount,
  };
}

export function mergeGenreInDatabase(
  db: PlumaTsukiDatabase,
  sourceGenre: string,
  targetGenre: string,
): { db: PlumaTsukiDatabase; affectedCount: number } {
  const cleanTarget = targetGenre.trim();
  if (!sourceGenre.trim() || !cleanTarget || sourceGenre === cleanTarget) {
    return { db, affectedCount: 0 };
  }

  const now = Date.now();
  let affectedCount = 0;

  const nextItems = db.items.map((item) => {
    if (!item.genres.some((g) => g.trim() === sourceGenre)) {
      return item;
    }
    affectedCount += 1;
    const replaced = item.genres.map((g) =>
      g.trim() === sourceGenre ? cleanTarget : g,
    );
    return {
      ...item,
      genres: deduplicateGenreList(replaced),
      updatedAt: now,
    };
  });

  if (affectedCount === 0) {
    return { db, affectedCount: 0 };
  }

  const logEntry = buildActivityLogEntry(db.activityLogs, {
    eventType: 'GENRE_MERGED',
    targetId: null,
    targetTitle: cleanTarget,
    oldValue: sourceGenre,
    newValue: cleanTarget,
    description: `Жанр «${sourceGenre}» об'єднано з «${cleanTarget}» (${affectedCount} зап.).`,
  });

  return {
    db: {
      ...db,
      items: nextItems,
      activityLogs: [...db.activityLogs, logEntry],
    },
    affectedCount,
  };
}

export function deleteGenreFromDatabase(
  db: PlumaTsukiDatabase,
  genreName: string,
): { db: PlumaTsukiDatabase; affectedCount: number } {
  if (!genreName.trim()) {
    return { db, affectedCount: 0 };
  }

  const now = Date.now();
  let affectedCount = 0;

  const nextItems = db.items.map((item) => {
    if (!item.genres.some((g) => g.trim() === genreName)) {
      return item;
    }
    affectedCount += 1;
    return {
      ...item,
      genres: item.genres.filter((g) => g.trim() !== genreName),
      updatedAt: now,
    };
  });

  if (affectedCount === 0) {
    return { db, affectedCount: 0 };
  }

  const logEntry = buildActivityLogEntry(db.activityLogs, {
    eventType: 'GENRE_DELETED',
    targetId: null,
    targetTitle: genreName,
    oldValue: genreName,
    newValue: '',
    description: `Видалено жанр «${genreName}» із ${affectedCount} записів.`,
  });

  return {
    db: {
      ...db,
      items: nextItems,
      activityLogs: [...db.activityLogs, logEntry],
    },
    affectedCount,
  };
}

export function mergeTagsInDatabase(
  db: PlumaTsukiDatabase,
  sourceTag: Tag,
  targetTag: Tag,
): PlumaTsukiDatabase {
  if (sourceTag.id === targetTag.id) return db;

  const sourceId = sourceTag.id;
  const targetId = targetTag.id;

  const itemSeen = new Set<string>();
  const nextItemTags = [];
  for (const link of db.itemTags) {
    const resolvedTagId = link.tagId === sourceId ? targetId : link.tagId;
    const key = `${link.itemId}:${resolvedTagId}`;
    if (itemSeen.has(key)) continue;
    itemSeen.add(key);
    nextItemTags.push({ itemId: link.itemId, tagId: resolvedTagId });
  }

  const noteSeen = new Set<string>();
  const nextNoteTags = [];
  for (const link of db.noteTags) {
    const resolvedTagId = link.tagId === sourceId ? targetId : link.tagId;
    const key = `${link.noteId}:${resolvedTagId}`;
    if (noteSeen.has(key)) continue;
    noteSeen.add(key);
    nextNoteTags.push({ noteId: link.noteId, tagId: resolvedTagId });
  }

  const tipSeen = new Set<string>();
  const nextTipTags = [];
  for (const link of db.tipTags) {
    const resolvedTagId = link.tagId === sourceId ? targetId : link.tagId;
    const key = `${link.tipId}:${resolvedTagId}`;
    if (tipSeen.has(key)) continue;
    tipSeen.add(key);
    nextTipTags.push({ tipId: link.tipId, tagId: resolvedTagId });
  }

  const charSeen = new Set<string>();
  const nextCharacterTags = [];
  for (const link of db.characterTags) {
    const resolvedTagId = link.tagId === sourceId ? targetId : link.tagId;
    const key = `${link.characterId}:${resolvedTagId}`;
    if (charSeen.has(key)) continue;
    charSeen.add(key);
    nextCharacterTags.push({
      characterId: link.characterId,
      tagId: resolvedTagId,
    });
  }

  const logEntry = buildActivityLogEntry(db.activityLogs, {
    eventType: 'TAG_MERGED',
    targetId: targetTag.id,
    targetTitle: targetTag.name,
    oldValue: sourceTag.name,
    newValue: targetTag.name,
    description: `Тег «#${sourceTag.name}» об'єднано з «#${targetTag.name}».`,
  });

  return {
    ...db,
    tags: db.tags.filter((t) => t.id !== sourceId),
    itemTags: nextItemTags,
    noteTags: nextNoteTags,
    tipTags: nextTipTags,
    characterTags: nextCharacterTags,
    activityLogs: [...db.activityLogs, logEntry],
  };
}

export function deleteTagCascadeInDatabase(
  db: PlumaTsukiDatabase,
  tag: Tag,
): PlumaTsukiDatabase {
  const logEntry = buildActivityLogEntry(db.activityLogs, {
    eventType: 'TAG_DELETED',
    targetId: tag.id,
    targetTitle: tag.name,
    oldValue: tag.name,
    newValue: '',
    description: `Видалено тег «#${tag.name}» та його зв'язки.`,
  });

  return {
    ...db,
    tags: db.tags.filter((t) => t.id !== tag.id),
    itemTags: db.itemTags.filter((l) => l.tagId !== tag.id),
    noteTags: db.noteTags.filter((l) => l.tagId !== tag.id),
    tipTags: db.tipTags.filter((l) => l.tagId !== tag.id),
    characterTags: db.characterTags.filter((l) => l.tagId !== tag.id),
    activityLogs: [...db.activityLogs, logEntry],
  };
}
