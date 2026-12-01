import type { AppLanguage } from '../i18n/types';
import {
  getStatusCategory,
  getStatusColorVar,
  MEDIA_TYPE_META,
  type MediaType,
  type StatusCategory,
} from '../types/media';
import type {
  ActivityLog,
  Character,
  Collection,
  Location,
  MediaItem,
  PlayOrderGroup,
  PlumaTsukiDatabase,
  Review,
} from '../types/schema';

export { getStatusCategory, getStatusColorVar };

export const ACTIVE_STATUS_SET = new Set<string>([
  'В процесі',
  'Читаю',
  'Дивлюсь',
  'Перечитую',
]);

export function isActiveStatus(status: string): boolean {
  return ACTIVE_STATUS_SET.has(status);
}

const COMPLETED_STATUS_BY_TYPE: Record<MediaType, string> = {
  GAME: 'Пройдено',
  BOOK: 'Прочитано',
  MOVIE: 'Переглянуто',
  SERIES: 'Переглянуто',
  ANIME: 'Переглянуто',
  MANGA: 'Прочитано',
};

export const COMPLETED_STATUS_SET = new Set<string>([
  'Пройдено',
  'Прочитано',
  'Переглянуто',
  'Пройдено повторно',
  'Переглянуто повторно',
  'Завершено',
]);

export function isCompletedStatus(status: string): boolean {
  return COMPLETED_STATUS_SET.has(status.trim());
}

export function getCompletedStatus(mediaType: MediaType): string {
  return COMPLETED_STATUS_BY_TYPE[mediaType];
}

export function getDefaultStatus(mediaType: MediaType): string {
  return MEDIA_TYPE_META[mediaType].statuses[0];
}

const STATUS_SURFACE_STYLES: Record<
  StatusCategory,
  { color: string; bg: string; border: string }
> = {
  NOT_STARTED: {
    color: 'var(--pt-status-not-started)',
    bg: 'rgba(148, 163, 184, 0.12)',
    border: 'rgba(148, 163, 184, 0.3)',
  },
  IN_PROGRESS: {
    color: 'var(--pt-status-in-progress)',
    bg: 'rgba(56, 189, 248, 0.13)',
    border: 'rgba(56, 189, 248, 0.34)',
  },
  COMPLETED: {
    color: 'var(--pt-status-completed)',
    bg: 'rgba(52, 211, 153, 0.13)',
    border: 'rgba(52, 211, 153, 0.34)',
  },
  REPLAYED: {
    color: 'var(--pt-status-replayed)',
    bg: 'rgba(251, 191, 36, 0.13)',
    border: 'rgba(251, 191, 36, 0.34)',
  },
  PAUSED: {
    color: 'var(--pt-status-paused)',
    bg: 'rgba(251, 146, 60, 0.13)',
    border: 'rgba(251, 146, 60, 0.34)',
  },
  DROPPED: {
    color: 'var(--pt-status-dropped)',
    bg: 'rgba(248, 113, 113, 0.13)',
    border: 'rgba(248, 113, 113, 0.34)',
  },
};

export function getStatusBadgeStyle(status: string) {
  return STATUS_SURFACE_STYLES[getStatusCategory(status)];
}

/**
 * Safely resolves cover image URLs for desktop web.
 * Filters out empty strings and Android-only local filesystem/content URIs
 * so UI always renders a clean fallback instead of a broken image icon.
 */
export function resolveSafeCoverUrl(imageUrl: string | null | undefined): string | null {
  if (!imageUrl) return null;
  const trimmed = imageUrl.trim();
  if (!trimmed) return null;

  const lower = trimmed.toLowerCase();
  if (
    lower.startsWith('file:///data/') ||
    lower.startsWith('file:///storage/') ||
    lower.startsWith('content://') ||
    lower.startsWith('/data/') ||
    lower.startsWith('/storage/')
  ) {
    return null;
  }

  if (
    lower.startsWith('http://') ||
    lower.startsWith('https://') ||
    lower.startsWith('data:image/') ||
    lower.startsWith('blob:')
  ) {
    return trimmed;
  }

  return null;
}

const PROGRESS_UNIT_LOWER: Record<AppLanguage, Record<MediaType, string>> = {
  uk: {
    GAME: 'год.',
    BOOK: 'сторінок',
    MOVIE: 'хвилин',
    SERIES: 'серій',
    ANIME: 'серій',
    MANGA: 'розділів',
  },
  en: {
    GAME: 'hrs',
    BOOK: 'pages',
    MOVIE: 'min',
    SERIES: 'episodes',
    ANIME: 'episodes',
    MANGA: 'chapters',
  },
};

export function getProgressUnitLower(
  mediaType: MediaType,
  lang: AppLanguage = 'uk',
): string {
  return PROGRESS_UNIT_LOWER[lang]?.[mediaType] ?? PROGRESS_UNIT_LOWER.uk[mediaType];
}

export interface ProgressReadout {
  text: string;
  compactText: string;
  percent: number | null;
  barRatio: number;
  hasTarget: boolean;
}

export function formatProgressReadout(
  item: MediaItem,
  lang: AppLanguage = 'uk',
): ProgressReadout {
  const unit = getProgressUnitLower(item.mediaType, lang);
  const current = Math.max(0, Number.isFinite(item.currentProgress) ? item.currentProgress : 0);
  const total = Math.max(0, Number.isFinite(item.totalProgress) ? item.totalProgress : 0);
  const hasTarget = !item.hasNoTargetUnits && total > 0;

  if (hasTarget) {
    const rawPercent = Math.round((current / total) * 100);
    const clampedPercent = Math.min(100, Math.max(0, rawPercent));
    return {
      text: `${current}/${total} ${unit} · ${clampedPercent}%`,
      compactText: `${current}/${total} (${clampedPercent}%)`,
      percent: clampedPercent,
      barRatio: clampedPercent / 100,
      hasTarget: true,
    };
  }

  return {
    text: `${current} ${unit}`,
    compactText: `${current} ${unit}`,
    percent: null,
    barRatio: current > 0 ? 1 : 0,
    hasTarget: false,
  };
}

export function getItemRating(itemId: number, reviews: readonly Review[]): number | null {
  let latest: Review | null = null;
  for (const review of reviews) {
    if (review.mediaItemId === itemId && review.rating !== null) {
      if (!latest || review.updatedAt >= latest.updatedAt) {
        latest = review;
      }
    }
  }
  return latest?.rating ?? null;
}

export function getNextId(records: readonly { id: number }[]): number {
  let maxId = 0;
  for (const rec of records) {
    if (rec.id > maxId) {
      maxId = rec.id;
    }
  }
  return maxId + 1;
}

export interface ActivityLogInput {
  eventType: string;
  targetId: number | null;
  targetTitle: string;
  oldValue?: string;
  newValue?: string;
  description: string;
}

export function buildActivityLogEntry(
  logs: readonly ActivityLog[],
  input: ActivityLogInput,
): ActivityLog {
  return {
    id: getNextId(logs),
    eventType: input.eventType,
    timestamp: Date.now(),
    targetId: input.targetId,
    targetTitle: input.targetTitle,
    oldValue: input.oldValue ?? '',
    newValue: input.newValue ?? '',
    description: input.description,
  };
}

export function isMediaCollectionItemType(itemType: string): boolean {
  const upper = itemType.trim().toUpperCase();
  return (
    upper === 'MEDIA' ||
    upper === 'MEDIA_ITEM' ||
    upper === 'ITEM' ||
    upper === 'GAME'
  );
}

export function deleteMediaItemCascade(
  db: PlumaTsukiDatabase,
  item: MediaItem,
): PlumaTsukiDatabase {
  const removedNoteIds = new Set(
    db.notes.filter((n) => n.mediaItemId === item.id).map((n) => n.id),
  );
  const removedTipIds = new Set(
    db.tips.filter((t) => t.mediaItemId === item.id).map((t) => t.id),
  );

  const logEntry = buildActivityLogEntry(db.activityLogs, {
    eventType: 'ITEM_DELETED',
    targetId: item.id,
    targetTitle: item.title,
    oldValue: item.status,
    newValue: '',
    description: `Видалено запис «${item.title}» (${MEDIA_TYPE_META[item.mediaType].singularLabel}).`,
  });

  return {
    ...db,
    items: db.items.filter((entry) => entry.id !== item.id),
    reviews: db.reviews.filter((r) => r.mediaItemId !== item.id),
    notes: db.notes.filter((n) => n.mediaItemId !== item.id),
    tips: db.tips.filter((t) => t.mediaItemId !== item.id),
    itemTags: db.itemTags.filter((it) => it.itemId !== item.id),
    noteTags: db.noteTags.filter((nt) => !removedNoteIds.has(nt.noteId)),
    tipTags: db.tipTags.filter((tt) => !removedTipIds.has(tt.tipId)),
    playOrderItems: db.playOrderItems.filter((p) => p.mediaItemId !== item.id),
    mediaRelations: db.mediaRelations.filter(
      (rel) => rel.sourceItemId !== item.id && rel.targetItemId !== item.id,
    ),
    calendarEvents: db.calendarEvents.map((ev) =>
      ev.mediaItemId === item.id ? { ...ev, mediaItemId: null } : ev,
    ),
    personalNotes: db.personalNotes.map((pn) => ({
      ...pn,
      attachedItemIds: pn.attachedItemIds.filter((id) => id !== item.id),
    })),
    characterProjects: db.characterProjects.filter(
      (cp) => cp.mediaItemId !== item.id,
    ),
    locations: db.locations.map((loc) =>
      loc.mediaItemId === item.id ? { ...loc, mediaItemId: null } : loc,
    ),
    collectionItems: db.collectionItems.filter(
      (ci) => !(ci.itemId === item.id && isMediaCollectionItemType(ci.itemType)),
    ),
    activityLogs: [...db.activityLogs, logEntry],
  };
}

export function deleteCharacterCascade(
  db: PlumaTsukiDatabase,
  character: Character,
): PlumaTsukiDatabase {
  const logEntry = buildActivityLogEntry(db.activityLogs, {
    eventType: 'CHARACTER_DELETED',
    targetId: character.id,
    targetTitle: character.name,
    oldValue: character.name,
    newValue: '',
    description: `Видалено персонажа «${character.name}».`,
  });

  return {
    ...db,
    characters: db.characters.filter((c) => c.id !== character.id),
    characterProjects: db.characterProjects.filter(
      (cp) => cp.characterId !== character.id,
    ),
    characterTags: db.characterTags.filter(
      (ct) => ct.characterId !== character.id,
    ),
    characterLocations: db.characterLocations.filter(
      (cl) => cl.characterId !== character.id,
    ),
    collectionItems: db.collectionItems.filter(
      (ci) =>
        !(
          ci.itemId === character.id &&
          ci.itemType.trim().toUpperCase() === 'CHARACTER'
        ),
    ),
    activityLogs: [...db.activityLogs, logEntry],
  };
}

export function deleteLocationCascade(
  db: PlumaTsukiDatabase,
  location: Location,
): PlumaTsukiDatabase {
  const logEntry = buildActivityLogEntry(db.activityLogs, {
    eventType: 'LOCATION_DELETED',
    targetId: location.id,
    targetTitle: location.name,
    oldValue: location.type || 'Локація',
    newValue: '',
    description: `Видалено локацію «${location.name}».`,
  });

  return {
    ...db,
    locations: db.locations.filter((l) => l.id !== location.id),
    characterLocations: db.characterLocations.filter(
      (cl) => cl.locationId !== location.id,
    ),
    collectionItems: db.collectionItems.filter(
      (ci) =>
        !(
          ci.itemId === location.id &&
          ci.itemType.trim().toUpperCase() === 'LOCATION'
        ),
    ),
    activityLogs: [...db.activityLogs, logEntry],
  };
}

export function deleteCollectionCascade(
  db: PlumaTsukiDatabase,
  collection: Collection,
): PlumaTsukiDatabase {
  const logEntry = buildActivityLogEntry(db.activityLogs, {
    eventType: 'COLLECTION_DELETED',
    targetId: collection.id,
    targetTitle: collection.name,
    oldValue: collection.name,
    newValue: '',
    description: `Видалено колекцію «${collection.name}».`,
  });

  return {
    ...db,
    collections: db.collections.filter((c) => c.id !== collection.id),
    collectionItems: db.collectionItems.filter(
      (ci) => ci.collectionId !== collection.id,
    ),
    activityLogs: [...db.activityLogs, logEntry],
  };
}

export function deletePlayOrderGroupCascade(
  db: PlumaTsukiDatabase,
  group: PlayOrderGroup,
): PlumaTsukiDatabase {
  const logEntry = buildActivityLogEntry(db.activityLogs, {
    eventType: 'PLAY_ORDER_GROUP_DELETED',
    targetId: group.id,
    targetTitle: group.title,
    oldValue: group.title,
    newValue: '',
    description: `Видалено групу порядку проходження «${group.title}».`,
  });

  return {
    ...db,
    playOrderGroups: db.playOrderGroups.filter((g) => g.id !== group.id),
    playOrderItems: db.playOrderItems.filter((pi) => pi.groupId !== group.id),
    activityLogs: [...db.activityLogs, logEntry],
  };
}

export const GENRE_SUGGESTIONS: Record<MediaType, readonly string[]> = {
  GAME: ['RPG', 'Екшн', 'Пригоди', 'Інді', 'Стратегія', 'Горор', 'Метроїдванія', 'Візуальна новела'],
  BOOK: ['Фентезі', 'Наукова фантастика', 'Детектив', 'Трилер', 'Класика', 'Історичний роман', 'Нон-фікшн'],
  MOVIE: ['Драма', 'Наукова фантастика', 'Трилер', 'Пригоди', 'Детектив', 'Комедія', 'Анімація'],
  SERIES: ['Драма', 'Фантастика', 'Детектив', 'Трилер', 'Кримінал', 'Фентезі', 'Комедія'],
  ANIME: ['Сьонен', 'Сейнен', 'Фентезі', 'Наукова фантастика', 'Драма', 'Повсякденність', 'Психологічний'],
  MANGA: ['Сейнен', 'Сьонен', 'Фентезі', 'Пригоди', 'Драма', 'Містика', 'Психологічний'],
};

export function pickImageFileAsDataUrl(): Promise<string | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = () => {
      const file = input.files?.[0];
      if (!file) {
        resolve(null);
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        resolve(typeof reader.result === 'string' ? reader.result : null);
      };
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(file);
    };
    input.click();
  });
}

