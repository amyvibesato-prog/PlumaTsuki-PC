import { MEDIA_TYPE_META, MEDIA_TYPE_ORDER, type MediaType } from '../types/media';
import {
  createEmptyDatabase,
  type ActivityLog,
  type CalendarDateStyle,
  type CalendarEvent,
  type Character,
  type CharacterLocation,
  type CharacterProject,
  type CharacterTag,
  type Collection,
  type CollectionItem,
  type ExternalId,
  type ItemTag,
  type Location,
  type MediaItem,
  type MediaRelation,
  type Note,
  type NoteTag,
  type PersonalNote,
  type PlayOrderGroup,
  type PlayOrderItem,
  type PlumaTsukiDatabase,
  type Review,
  type SavedFilter,
  type Tag,
  type Tip,
  type TipTag,
} from '../types/schema';
import { buildActivityLogEntry, getDefaultStatus, getNextId } from './mediaHelpers';

export type BackupType = 'manual' | 'auto' | 'emergency';

export interface ParsedBackupMeta {
  schemaVersion: number;
  appName: string;
  exportedAt: number;
  backupType: BackupType;
}

export interface ParsedBackupV3 {
  meta: ParsedBackupMeta;
  data: PlumaTsukiDatabase;
  deduplicatedGamesCount: number;
}

export interface BackupDiffSummary {
  meta: ParsedBackupMeta;
  backupCounts: {
    items: number;
    tags: number;
    reviews: number;
    notes: number;
    tips: number;
    characters: number;
    locations: number;
    collections: number;
    relations: number;
    playOrderGroups: number;
    calendarEvents: number;
    personalNotes: number;
    activityLogs: number;
    totalRecords: number;
  };
  currentCounts: {
    items: number;
    totalRecords: number;
  };
  mergePreview: {
    addedItems: MediaItem[];
    existingMatchedItems: MediaItem[];
    syncProtectedItems: MediaItem[];
    newTagsCount: number;
    newCharactersCount: number;
    newLocationsCount: number;
    newCollectionsCount: number;
  };
  replacePreview: {
    toBeDeletedItems: MediaItem[];
    addedItems: MediaItem[];
    retainedItems: MediaItem[];
  };
}

export interface ImportReport {
  replaceAll: boolean;
  importedItems: number;
  skippedItems: number;
  protectedSkipped: number;
  importedTags: number;
  importedReviews: number;
  importedNotes: number;
  importedTips: number;
  importedCharacters: number;
  importedLocations: number;
  importedCollections: number;
  importedRelations: number;
  totalImported: number;
  totalSkipped: number;
}

const VALID_MEDIA_TYPES = new Set<string>(MEDIA_TYPE_ORDER);

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function asString(value: unknown, fallback = ''): string {
  if (typeof value === 'string') return value;
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  return fallback;
}

function asBoolean(value: unknown, fallback = false): boolean {
  if (typeof value === 'boolean') return value;
  if (value === 1 || value === 'true') return true;
  if (value === 0 || value === 'false') return false;
  return fallback;
}

function asNumber(value: unknown, fallback = 0): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
}

function asNullableNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const parsed = asNumber(value, Number.NaN);
  return Number.isFinite(parsed) ? parsed : null;
}

function normalizeTimestamp(value: unknown, fallback: number): number {
  const raw = asNullableNumber(value);
  if (raw === null || raw <= 0) return fallback;
  return raw < 1e12 ? Math.round(raw * 1000) : Math.round(raw);
}

function normalizeNullableTimestamp(value: unknown): number | null {
  const raw = asNullableNumber(value);
  if (raw === null || raw <= 0) return null;
  return raw < 1e12 ? Math.round(raw * 1000) : Math.round(raw);
}

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((entry) => asString(entry).trim())
    .filter((entry) => entry.length > 0);
}

function asNumberArray(value: unknown): number[] {
  if (!Array.isArray(value)) return [];
  const result: number[] = [];
  for (const entry of value) {
    const num = asNullableNumber(entry);
    if (num !== null) result.push(Math.round(num));
  }
  return result;
}

function normalizeMediaType(value: unknown): MediaType {
  const upper = asString(value, 'GAME').trim().toUpperCase();
  if (VALID_MEDIA_TYPES.has(upper)) {
    return upper as MediaType;
  }
  return 'GAME';
}

function normalizeBackupType(value: unknown): BackupType {
  const v = asString(value, 'manual').toLowerCase();
  if (v === 'auto' || v === 'emergency' || v === 'manual') {
    return v;
  }
  return 'manual';
}

export function getItemMatchKey(
  mediaType: string,
  title: string,
  partType?: string | null,
  partNumber?: string | number | null,
): string {
  const normalizedType = mediaType.trim().toUpperCase();
  const normalizedTitle = title.trim().toLowerCase();
  const normalizedPartType = (partType ?? '').trim().toLowerCase();
  const normalizedPartNumber =
    partNumber === null || partNumber === undefined
      ? ''
      : String(partNumber).trim().toLowerCase();
  return `${normalizedType}::${normalizedTitle}::${normalizedPartType}::${normalizedPartNumber}`;
}

export function countDatabaseRecords(db: PlumaTsukiDatabase): number {
  return (
    db.tags.length +
    db.items.length +
    db.reviews.length +
    db.notes.length +
    db.tips.length +
    db.itemTags.length +
    db.noteTags.length +
    db.tipTags.length +
    db.playOrderGroups.length +
    db.playOrderItems.length +
    db.mediaRelations.length +
    db.calendarEvents.length +
    db.activityLogs.length +
    db.personalNotes.length +
    db.calendarDateStyles.length +
    db.characters.length +
    db.characterProjects.length +
    db.characterTags.length +
    db.characterLocations.length +
    db.locations.length +
    db.collections.length +
    db.collectionItems.length +
    db.savedFilters.length
  );
}

export function buildBackupFilename(date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  const y = date.getFullYear();
  const m = pad(date.getMonth() + 1);
  const d = pad(date.getDate());
  const hh = pad(date.getHours());
  const mm = pad(date.getMinutes());
  const ss = pad(date.getSeconds());
  return `PlumaTsuki_backup_${y}-${m}-${d}_${hh}-${mm}-${ss}.json`;
}

/**
 * Exports PlumaTsukiDatabase in exact Android PlumaTsuki JSON v3 snake_case format.
 */
export function exportDatabaseToJsonV3(
  db: PlumaTsukiDatabase,
  backupType: BackupType = 'manual',
): string {
  const serializedItems = db.items.map((item) => {
    const steamUrl =
      item.steamAppId !== null
        ? `https://store.steampowered.com/app/${item.steamAppId}`
        : item.externalUrl.includes('steampowered.com')
          ? item.externalUrl
          : '';

    const obj: Record<string, unknown> = {
      id: item.id,
      media_type: item.mediaType,
      title: item.title,
      creator: item.creator,
      description: item.description,
      image_url: item.imageUrl,
      external_url: item.externalUrl,
      steam_url: steamUrl,
    };

    if (item.steamAppId !== null) {
      obj.steam_app_id = item.steamAppId;
    }

    obj.external_ids = item.externalIds.map((ext) => ({
      platform: ext.platform,
      custom_platform_name: ext.customPlatformName,
      external_id: ext.externalId,
      url: ext.url,
      added_at: ext.addedAt,
    }));
    obj.genres = [...item.genres];
    obj.steam_tags = [...item.steamTags];
    obj.status = item.status;
    obj.is_favorite = item.isFavorite;
    obj.is_hidden = item.isHidden;
    obj.is_protected = item.isProtected;
    obj.is_sync_protected = item.isSyncProtected;
    obj.current_progress = item.currentProgress;
    obj.total_progress = item.totalProgress;
    obj.has_no_target_units = item.hasNoTargetUnits;
    obj.completion_count = item.completionCount;
    obj.release_year = item.releaseYear;
    obj.age_rating = item.ageRating;
    obj.part_number = item.partNumber;
    obj.part_type = item.partType;

    if (item.eventDate !== null) {
      obj.event_date = item.eventDate;
    }

    obj.event_label = item.eventLabel;
    obj.custom_bg_uri_or_preset = item.customBgUriOrPreset;
    obj.custom_bg_dimming = item.customBgDimming;
    obj.custom_bg_opacity = item.customBgOpacity;
    obj.created_at = item.createdAt;
    obj.updated_at = item.updatedAt;
    obj.steam_updated_at = item.steamUpdatedAt ?? 0;

    return obj;
  });

  const serializedItemTags = db.itemTags.map((it) => ({
    item_id: it.itemId,
    game_id: it.itemId,
    tag_id: it.tagId,
  }));

  const root: Record<string, unknown> = {
    schema_version: 3,
    app_name: 'PlumaTsuki',
    exported_at: Date.now(),
    backup_type: backupType,
    tags: db.tags.map((t) => ({
      id: t.id,
      name: t.name,
      category: t.category,
      color_hex: t.colorHex,
      created_at: t.createdAt,
      updated_at: t.updatedAt,
    })),
    items: serializedItems,
    games: serializedItems,
    reviews: db.reviews.map((r) => {
      const obj: Record<string, unknown> = {
        id: r.id,
        item_id: r.mediaItemId,
        game_id: r.mediaItemId,
      };
      if (r.rating !== null) {
        obj.rating = r.rating;
      }
      obj.content = r.content;
      obj.created_at = r.createdAt;
      obj.updated_at = r.updatedAt;
      return obj;
    }),
    notes: db.notes.map((n) => ({
      id: n.id,
      item_id: n.mediaItemId,
      game_id: n.mediaItemId,
      title: n.title,
      content: n.content,
      created_at: n.createdAt,
      updated_at: n.updatedAt,
    })),
    tips: db.tips.map((t) => ({
      id: t.id,
      item_id: t.mediaItemId,
      game_id: t.mediaItemId,
      title: t.title,
      content: t.content,
      created_at: t.createdAt,
      updated_at: t.updatedAt,
    })),
    item_tags: serializedItemTags,
    game_tags: serializedItemTags,
    note_tags: db.noteTags.map((nt) => ({
      note_id: nt.noteId,
      tag_id: nt.tagId,
    })),
    tip_tags: db.tipTags.map((tt) => ({
      tip_id: tt.tipId,
      tag_id: tt.tagId,
    })),
    play_order_groups: db.playOrderGroups.map((g) => ({
      id: g.id,
      title: g.title,
      description: g.description,
      created_at: g.createdAt,
    })),
    play_order_items: db.playOrderItems.map((pi) => ({
      id: pi.id,
      group_id: pi.groupId,
      media_item_id: pi.mediaItemId,
      position: pi.position,
      step_note: pi.stepNote,
    })),
    media_relations: db.mediaRelations.map((rel) => ({
      id: rel.id,
      source_item_id: rel.sourceItemId,
      target_item_id: rel.targetItemId,
      relation_type: rel.relationType,
      created_at: rel.createdAt,
    })),
    calendar_events: db.calendarEvents.map((ev) => {
      const obj: Record<string, unknown> = { id: ev.id };
      if (ev.mediaItemId !== null) {
        obj.media_item_id = ev.mediaItemId;
      }
      obj.date_string = ev.dateString;
      obj.title = ev.title;
      obj.event_type = ev.eventType;
      obj.created_at = ev.createdAt;
      return obj;
    }),
    activity_logs: db.activityLogs.map((log) => {
      const obj: Record<string, unknown> = {
        id: log.id,
        event_type: log.eventType,
        timestamp: log.timestamp,
      };
      if (log.targetId !== null) {
        obj.target_id = log.targetId;
      }
      obj.target_title = log.targetTitle;
      obj.old_value = log.oldValue;
      obj.new_value = log.newValue;
      obj.description = log.description;
      return obj;
    }),
    personal_notes: db.personalNotes.map((pn) => ({
      id: pn.id,
      title: pn.title,
      content: pn.content,
      attached_item_ids: [...pn.attachedItemIds],
      is_pinned: pn.isPinned,
      created_at: pn.createdAt,
      updated_at: pn.updatedAt,
    })),
    calendar_date_styles: db.calendarDateStyles.map((ds) => ({
      date_string: ds.dateString,
      image_url: ds.imageUrl,
      image_alpha: ds.imageAlpha,
      updated_at: ds.updatedAt,
    })),
    characters: db.characters.map((c) => {
      const obj: Record<string, unknown> = {
        id: c.id,
        name: c.name,
        alternative_name: c.alternativeName,
        image_url: c.imageUrl,
        description: c.description,
      };
      if (c.rating !== null) {
        obj.rating = c.rating;
      }
      obj.review = c.review;
      obj.notes = c.notes;
      obj.secrets = c.secrets;
      obj.created_at = c.createdAt;
      obj.updated_at = c.updatedAt;
      return obj;
    }),
    character_projects: db.characterProjects.map((cp) => ({
      character_id: cp.characterId,
      media_item_id: cp.mediaItemId,
      created_at: cp.createdAt,
    })),
    character_tags: db.characterTags.map((ct) => ({
      character_id: ct.characterId,
      tag_id: ct.tagId,
    })),
    character_locations: db.characterLocations.map((cl) => ({
      character_id: cl.characterId,
      location_id: cl.locationId,
      relation_type: cl.relationType,
      created_at: cl.createdAt,
    })),
    locations: db.locations.map((loc) => {
      const obj: Record<string, unknown> = {
        id: loc.id,
        name: loc.name,
        type: loc.type,
        description: loc.description,
        notes: loc.notes,
      };
      if (loc.rating !== null) {
        obj.rating = loc.rating;
      }
      obj.image_urls = [...loc.imageUrls];
      if (loc.mediaItemId !== null) {
        obj.media_item_id = loc.mediaItemId;
      }
      obj.created_at = loc.createdAt;
      obj.updated_at = loc.updatedAt;
      return obj;
    }),
    collections: db.collections.map((col) => ({
      id: col.id,
      name: col.name,
      description: col.description,
      image_url: col.imageUrl,
      icon: col.icon,
      created_at: col.createdAt,
      updated_at: col.updatedAt,
    })),
    collection_items: db.collectionItems.map((ci) => ({
      collection_id: ci.collectionId,
      item_type: ci.itemType,
      item_id: ci.itemId,
      created_at: ci.createdAt,
    })),
    saved_filters: db.savedFilters.map((sf) => ({
      id: sf.id,
      name: sf.name,
      media_type: sf.mediaType,
      statuses: [...sf.statuses],
      genres: [...sf.genres],
      tags: [...sf.tags],
      only_favorites: sf.onlyFavorites,
      sort_by: sf.sortBy,
      created_at: sf.createdAt,
    })),
  };

  return JSON.stringify(root, null, 2);
}

/**
 * Validates and parses Android PlumaTsuki JSON backup (schema_version 1..3).
 */
export function parseBackupJsonV3(rawText: string): ParsedBackupV3 {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch (error) {
    throw new Error(
      `Файл не є коректним JSON: ${
        error instanceof Error ? error.message : 'синтаксична помилка'
      }.`,
    );
  }

  if (!isRecord(parsed)) {
    throw new Error('Коренева структура JSON-бекапу має бути об’єктом.');
  }

  const rawSchemaVersion = asNullableNumber(
    parsed.schema_version ?? parsed.schemaVersion,
  );
  if (
    rawSchemaVersion === null ||
    !Number.isInteger(rawSchemaVersion) ||
    rawSchemaVersion < 1 ||
    rawSchemaVersion > 3
  ) {
    throw new Error(
      rawSchemaVersion === null
        ? 'У файлі відсутнє поле schema_version (підтримуються версії 1–3).'
        : `Непідтримувана версія схеми: ${rawSchemaVersion} (підтримуються версії 1–3).`,
    );
  }

  const rawItemsArr = Array.isArray(parsed.items) ? parsed.items : null;
  const rawGamesArr = Array.isArray(parsed.games) ? parsed.games : null;

  if (!rawItemsArr && !rawGamesArr) {
    throw new Error(
      'У файлі відсутні масиви items та games. Перевірте, що це резервна копія PlumaTsuki.',
    );
  }

  const now = Date.now();
  const db = createEmptyDatabase();

  // 1. Tags
  const rawTags = Array.isArray(parsed.tags) ? parsed.tags : [];
  db.tags = rawTags.filter(isRecord).map((row, idx): Tag => {
    const rawCat = asString(row.category, 'PROJECT').toUpperCase();
    return {
      id: Math.round(asNumber(row.id, idx + 1)),
      name: asString(row.name).trim() || `Тег #${idx + 1}`,
      category: rawCat === 'RELATION' ? 'RELATION' : 'PROJECT',
      colorHex: asString(row.color_hex ?? row.colorHex, '#84CC16'),
      createdAt: normalizeTimestamp(row.created_at ?? row.createdAt, now),
      updatedAt: normalizeTimestamp(row.updated_at ?? row.updatedAt, now),
    };
  });

  // 2. Items (+ deduplicated legacy games)
  const seenItemIds = new Set<number>();
  const seenItemKeys = new Set<string>();
  let deduplicatedGamesCount = 0;

  const parseMediaItem = (row: Record<string, unknown>, fallbackId: number): MediaItem => {
    const mediaType = normalizeMediaType(row.media_type ?? row.mediaType);
    const title = asString(row.title).trim() || `Без назви #${fallbackId}`;
    const rawStatus = asString(row.status).trim();
    const validStatuses = MEDIA_TYPE_META[mediaType].statuses;
    const status = rawStatus || (validStatuses[0] ?? getDefaultStatus(mediaType));

    const rawExternalIds = Array.isArray(row.external_ids ?? row.externalIds)
      ? ((row.external_ids ?? row.externalIds) as unknown[])
      : [];

    const externalIds: ExternalId[] = rawExternalIds
      .filter(isRecord)
      .map((ext) => ({
        platform: asString(ext.platform),
        customPlatformName: asString(
          ext.custom_platform_name ?? ext.customPlatformName,
        ),
        externalId: asString(ext.external_id ?? ext.externalId),
        url: asString(ext.url),
        addedAt: normalizeTimestamp(ext.added_at ?? ext.addedAt, now),
      }));

    const steamAppId = asNullableNumber(row.steam_app_id ?? row.steamAppId);
    const externalUrl =
      asString(row.external_url ?? row.externalUrl) ||
      asString(row.steam_url ?? row.steamUrl);

    const releaseYearRaw = asNullableNumber(row.release_year ?? row.releaseYear);
    const releaseYear =
      releaseYearRaw !== null && releaseYearRaw > 0
        ? Math.round(releaseYearRaw)
        : null;

    return {
      id: Math.round(asNumber(row.id, fallbackId)),
      mediaType,
      title,
      creator: asString(row.creator),
      description: asString(row.description),
      // Preserve Android paths verbatim for lossless round-trip export
      imageUrl: asString(row.image_url ?? row.imageUrl),
      externalUrl,
      steamAppId: steamAppId !== null ? Math.round(steamAppId) : null,
      externalIds,
      genres: asStringArray(row.genres),
      steamTags: asStringArray(row.steam_tags ?? row.steamTags),
      status,
      isFavorite: asBoolean(row.is_favorite ?? row.isFavorite, false),
      isHidden: asBoolean(row.is_hidden ?? row.isHidden, false),
      isProtected: asBoolean(row.is_protected ?? row.isProtected, false),
      isSyncProtected: asBoolean(
        row.is_sync_protected ?? row.isSyncProtected,
        false,
      ),
      currentProgress: Math.max(
        0,
        asNumber(row.current_progress ?? row.currentProgress, 0),
      ),
      totalProgress: Math.max(
        0,
        asNumber(row.total_progress ?? row.totalProgress, 0),
      ),
      hasNoTargetUnits: asBoolean(
        row.has_no_target_units ?? row.hasNoTargetUnits,
        false,
      ),
      completionCount: Math.max(
        0,
        Math.round(asNumber(row.completion_count ?? row.completionCount, 0)),
      ),
      releaseYear,
      ageRating: asString(row.age_rating ?? row.ageRating),
      partNumber: asNullableNumber(row.part_number ?? row.partNumber),
      partType: asString(row.part_type ?? row.partType),
      eventDate: normalizeNullableTimestamp(row.event_date ?? row.eventDate),
      eventLabel: asString(row.event_label ?? row.eventLabel),
      customBgUriOrPreset: asString(
        row.custom_bg_uri_or_preset ?? row.customBgUriOrPreset,
      ),
      customBgDimming: asNumber(
        row.custom_bg_dimming ?? row.customBgDimming,
        0,
      ),
      customBgOpacity: asNumber(
        row.custom_bg_opacity ?? row.customBgOpacity,
        1,
      ),
      createdAt: normalizeTimestamp(row.created_at ?? row.createdAt, now),
      updatedAt: normalizeTimestamp(row.updated_at ?? row.updatedAt, now),
      steamUpdatedAt: normalizeNullableTimestamp(
        row.steam_updated_at ?? row.steamUpdatedAt,
      ),
    };
  };

  let fallbackSeq = 1;
  if (rawItemsArr) {
    for (const raw of rawItemsArr) {
      if (!isRecord(raw)) continue;
      const item = parseMediaItem(raw, fallbackSeq++);
      const key = getItemMatchKey(
        item.mediaType,
        item.title,
        item.partType,
        item.partNumber,
      );
      if (item.id > 0) {
        seenItemIds.add(item.id);
      }
      seenItemKeys.add(key);
      db.items.push(item);
    }
  }

  if (rawGamesArr) {
    for (const raw of rawGamesArr) {
      if (!isRecord(raw)) continue;
      const item = parseMediaItem(raw, fallbackSeq++);
      const key = getItemMatchKey(
        item.mediaType,
        item.title,
        item.partType,
        item.partNumber,
      );
      if ((item.id > 0 && seenItemIds.has(item.id)) || seenItemKeys.has(key)) {
        deduplicatedGamesCount += 1;
        continue;
      }
      if (item.id > 0) {
        seenItemIds.add(item.id);
      }
      seenItemKeys.add(key);
      db.items.push(item);
    }
  }

  // 3. Reviews
  const rawReviews = Array.isArray(parsed.reviews) ? parsed.reviews : [];
  db.reviews = rawReviews
    .filter(isRecord)
    .map((row, idx): Review => ({
      id: Math.round(asNumber(row.id, idx + 1)),
      mediaItemId: Math.round(
        asNumber(row.item_id ?? row.game_id ?? row.media_item_id ?? row.mediaItemId, 0),
      ),
      rating: asNullableNumber(row.rating),
      content: asString(row.content),
      createdAt: normalizeTimestamp(row.created_at ?? row.createdAt, now),
      updatedAt: normalizeTimestamp(row.updated_at ?? row.updatedAt, now),
    }))
    .filter((r) => r.mediaItemId > 0);

  // 4. Notes
  const rawNotes = Array.isArray(parsed.notes) ? parsed.notes : [];
  db.notes = rawNotes
    .filter(isRecord)
    .map((row, idx): Note => ({
      id: Math.round(asNumber(row.id, idx + 1)),
      mediaItemId: Math.round(
        asNumber(row.item_id ?? row.game_id ?? row.media_item_id ?? row.mediaItemId, 0),
      ),
      title: asString(row.title),
      content: asString(row.content),
      createdAt: normalizeTimestamp(row.created_at ?? row.createdAt, now),
      updatedAt: normalizeTimestamp(row.updated_at ?? row.updatedAt, now),
    }))
    .filter((n) => n.mediaItemId > 0);

  // 5. Tips
  const rawTips = Array.isArray(parsed.tips) ? parsed.tips : [];
  db.tips = rawTips
    .filter(isRecord)
    .map((row, idx): Tip => ({
      id: Math.round(asNumber(row.id, idx + 1)),
      mediaItemId: Math.round(
        asNumber(row.item_id ?? row.game_id ?? row.media_item_id ?? row.mediaItemId, 0),
      ),
      title: asString(row.title),
      content: asString(row.content),
      createdAt: normalizeTimestamp(row.created_at ?? row.createdAt, now),
      updatedAt: normalizeTimestamp(row.updated_at ?? row.updatedAt, now),
    }))
    .filter((t) => t.mediaItemId > 0);

  // 6. Item/Note/Tip tags (deduplicate item_tags + game_tags)
  const itemTagPairSet = new Set<string>();
  const combinedItemTags = [
    ...(Array.isArray(parsed.item_tags) ? parsed.item_tags : []),
    ...(Array.isArray(parsed.game_tags) ? parsed.game_tags : []),
  ];
  for (const row of combinedItemTags) {
    if (!isRecord(row)) continue;
    const itemId = Math.round(
      asNumber(row.item_id ?? row.game_id ?? row.itemId, 0),
    );
    const tagId = Math.round(asNumber(row.tag_id ?? row.tagId, 0));
    if (itemId <= 0 || tagId <= 0) continue;
    const key = `${itemId}:${tagId}`;
    if (itemTagPairSet.has(key)) continue;
    itemTagPairSet.add(key);
    db.itemTags.push({ itemId, tagId });
  }

  const rawNoteTags = Array.isArray(parsed.note_tags) ? parsed.note_tags : [];
  db.noteTags = rawNoteTags
    .filter(isRecord)
    .map((row): NoteTag => ({
      noteId: Math.round(asNumber(row.note_id ?? row.noteId, 0)),
      tagId: Math.round(asNumber(row.tag_id ?? row.tagId, 0)),
    }))
    .filter((nt) => nt.noteId > 0 && nt.tagId > 0);

  const rawTipTags = Array.isArray(parsed.tip_tags) ? parsed.tip_tags : [];
  db.tipTags = rawTipTags
    .filter(isRecord)
    .map((row): TipTag => ({
      tipId: Math.round(asNumber(row.tip_id ?? row.tipId, 0)),
      tagId: Math.round(asNumber(row.tag_id ?? row.tagId, 0)),
    }))
    .filter((tt) => tt.tipId > 0 && tt.tagId > 0);

  // 7. Play Order
  const rawPlayGroups = Array.isArray(parsed.play_order_groups)
    ? parsed.play_order_groups
    : [];
  db.playOrderGroups = rawPlayGroups.filter(isRecord).map((row, idx): PlayOrderGroup => ({
    id: Math.round(asNumber(row.id, idx + 1)),
    title: asString(row.title).trim() || `Список #${idx + 1}`,
    description: asString(row.description),
    createdAt: normalizeTimestamp(row.created_at ?? row.createdAt, now),
  }));

  const rawPlayItems = Array.isArray(parsed.play_order_items)
    ? parsed.play_order_items
    : [];
  db.playOrderItems = rawPlayItems
    .filter(isRecord)
    .map((row, idx): PlayOrderItem => ({
      id: Math.round(asNumber(row.id, idx + 1)),
      groupId: Math.round(asNumber(row.group_id ?? row.groupId, 0)),
      mediaItemId: Math.round(
        asNumber(row.media_item_id ?? row.item_id ?? row.mediaItemId, 0),
      ),
      position: Math.round(asNumber(row.position, idx)),
      stepNote: asString(row.step_note ?? row.stepNote),
    }))
    .filter((pi) => pi.groupId > 0 && pi.mediaItemId > 0);

  // 8. Media Relations
  const rawRelations = Array.isArray(parsed.media_relations)
    ? parsed.media_relations
    : [];
  db.mediaRelations = rawRelations
    .filter(isRecord)
    .map((row, idx): MediaRelation => ({
      id: Math.round(asNumber(row.id, idx + 1)),
      sourceItemId: Math.round(
        asNumber(row.source_item_id ?? row.sourceItemId, 0),
      ),
      targetItemId: Math.round(
        asNumber(row.target_item_id ?? row.targetItemId, 0),
      ),
      relationType: asString(row.relation_type ?? row.relationType, 'Один всесвіт'),
      createdAt: normalizeTimestamp(row.created_at ?? row.createdAt, now),
    }))
    .filter((r) => r.sourceItemId > 0 && r.targetItemId > 0);

  // 9. Calendar Events
  const rawCalEvents = Array.isArray(parsed.calendar_events)
    ? parsed.calendar_events
    : [];
  db.calendarEvents = rawCalEvents.filter(isRecord).map((row, idx): CalendarEvent => {
    const mid = asNullableNumber(row.media_item_id ?? row.mediaItemId);
    return {
      id: Math.round(asNumber(row.id, idx + 1)),
      mediaItemId: mid !== null && mid > 0 ? Math.round(mid) : null,
      dateString: asString(row.date_string ?? row.dateString),
      title: asString(row.title),
      eventType: asString(row.event_type ?? row.eventType),
      createdAt: normalizeTimestamp(row.created_at ?? row.createdAt, now),
    };
  });

  // 10. Activity Logs
  const rawLogs = Array.isArray(parsed.activity_logs) ? parsed.activity_logs : [];
  db.activityLogs = rawLogs.filter(isRecord).map((row, idx): ActivityLog => {
    const tid = asNullableNumber(row.target_id ?? row.targetId);
    return {
      id: Math.round(asNumber(row.id, idx + 1)),
      eventType: asString(row.event_type ?? row.eventType, 'EVENT'),
      timestamp: normalizeTimestamp(row.timestamp, now),
      targetId: tid !== null ? Math.round(tid) : null,
      targetTitle: asString(row.target_title ?? row.targetTitle),
      oldValue: asString(row.old_value ?? row.oldValue),
      newValue: asString(row.new_value ?? row.newValue),
      description: asString(row.description),
    };
  });

  // 11. Personal Notes
  const rawPersonalNotes = Array.isArray(parsed.personal_notes)
    ? parsed.personal_notes
    : [];
  db.personalNotes = rawPersonalNotes.filter(isRecord).map((row, idx): PersonalNote => ({
    id: Math.round(asNumber(row.id, idx + 1)),
    title: asString(row.title),
    content: asString(row.content),
    attachedItemIds: asNumberArray(row.attached_item_ids ?? row.attachedItemIds),
    isPinned: asBoolean(row.is_pinned ?? row.isPinned, false),
    createdAt: normalizeTimestamp(row.created_at ?? row.createdAt, now),
    updatedAt: normalizeTimestamp(row.updated_at ?? row.updatedAt, now),
  }));

  // 12. Calendar Date Styles
  const rawDateStyles = Array.isArray(parsed.calendar_date_styles)
    ? parsed.calendar_date_styles
    : [];
  db.calendarDateStyles = rawDateStyles
    .filter(isRecord)
    .map((row): CalendarDateStyle => ({
      dateString: asString(row.date_string ?? row.dateString),
      imageUrl: asString(row.image_url ?? row.imageUrl),
      imageAlpha: asNumber(row.image_alpha ?? row.imageAlpha, 0.5),
      updatedAt: normalizeTimestamp(row.updated_at ?? row.updatedAt, now),
    }))
    .filter((ds) => ds.dateString.length > 0);

  // 13. Characters & Links
  const rawChars = Array.isArray(parsed.characters) ? parsed.characters : [];
  db.characters = rawChars.filter(isRecord).map((row, idx): Character => ({
    id: Math.round(asNumber(row.id, idx + 1)),
    name: asString(row.name).trim() || `Персонаж #${idx + 1}`,
    alternativeName: asString(row.alternative_name ?? row.alternativeName),
    imageUrl: asString(row.image_url ?? row.imageUrl),
    description: asString(row.description),
    rating: asNullableNumber(row.rating),
    review: asString(row.review),
    notes: asString(row.notes),
    secrets: asString(row.secrets),
    createdAt: normalizeTimestamp(row.created_at ?? row.createdAt, now),
    updatedAt: normalizeTimestamp(row.updated_at ?? row.updatedAt, now),
  }));

  const rawCharProjects = Array.isArray(parsed.character_projects)
    ? parsed.character_projects
    : [];
  db.characterProjects = rawCharProjects
    .filter(isRecord)
    .map((row): CharacterProject => ({
      characterId: Math.round(asNumber(row.character_id ?? row.characterId, 0)),
      mediaItemId: Math.round(asNumber(row.media_item_id ?? row.mediaItemId, 0)),
      createdAt: normalizeTimestamp(row.created_at ?? row.createdAt, now),
    }))
    .filter((cp) => cp.characterId > 0 && cp.mediaItemId > 0);

  const rawCharTags = Array.isArray(parsed.character_tags)
    ? parsed.character_tags
    : [];
  db.characterTags = rawCharTags
    .filter(isRecord)
    .map((row): CharacterTag => ({
      characterId: Math.round(asNumber(row.character_id ?? row.characterId, 0)),
      tagId: Math.round(asNumber(row.tag_id ?? row.tagId, 0)),
    }))
    .filter((ct) => ct.characterId > 0 && ct.tagId > 0);

  const rawCharLocations = Array.isArray(parsed.character_locations)
    ? parsed.character_locations
    : [];
  db.characterLocations = rawCharLocations
    .filter(isRecord)
    .map((row): CharacterLocation => ({
      characterId: Math.round(asNumber(row.character_id ?? row.characterId, 0)),
      locationId: Math.round(asNumber(row.location_id ?? row.locationId, 0)),
      relationType: asString(row.relation_type ?? row.relationType),
      createdAt: normalizeTimestamp(row.created_at ?? row.createdAt, now),
    }))
    .filter((cl) => cl.characterId > 0 && cl.locationId > 0);

  // 14. Locations
  const rawLocations = Array.isArray(parsed.locations) ? parsed.locations : [];
  db.locations = rawLocations.filter(isRecord).map((row, idx): Location => {
    const mid = asNullableNumber(row.media_item_id ?? row.mediaItemId);
    return {
      id: Math.round(asNumber(row.id, idx + 1)),
      name: asString(row.name).trim() || `Локація #${idx + 1}`,
      type: asString(row.type),
      description: asString(row.description),
      notes: asString(row.notes),
      rating: asNullableNumber(row.rating),
      imageUrls: asStringArray(row.image_urls ?? row.imageUrls),
      mediaItemId: mid !== null && mid > 0 ? Math.round(mid) : null,
      createdAt: normalizeTimestamp(row.created_at ?? row.createdAt, now),
      updatedAt: normalizeTimestamp(row.updated_at ?? row.updatedAt, now),
    };
  });

  // 15. Collections & Items
  const rawCollections = Array.isArray(parsed.collections)
    ? parsed.collections
    : [];
  db.collections = rawCollections.filter(isRecord).map((row, idx): Collection => ({
    id: Math.round(asNumber(row.id, idx + 1)),
    name: asString(row.name).trim() || `Колекція #${idx + 1}`,
    description: asString(row.description),
    imageUrl: asString(row.image_url ?? row.imageUrl),
    icon: asString(row.icon),
    createdAt: normalizeTimestamp(row.created_at ?? row.createdAt, now),
    updatedAt: normalizeTimestamp(row.updated_at ?? row.updatedAt, now),
  }));

  const rawColItems = Array.isArray(parsed.collection_items)
    ? parsed.collection_items
    : [];
  db.collectionItems = rawColItems
    .filter(isRecord)
    .map((row): CollectionItem => ({
      collectionId: Math.round(asNumber(row.collection_id ?? row.collectionId, 0)),
      itemType: asString(row.item_type ?? row.itemType, 'MEDIA_ITEM'),
      itemId: Math.round(asNumber(row.item_id ?? row.itemId, 0)),
      createdAt: normalizeTimestamp(row.created_at ?? row.createdAt, now),
    }))
    .filter((ci) => ci.collectionId > 0 && ci.itemId > 0);

  // 16. Saved Filters (optional in Android backups)
  const rawSavedFilters = Array.isArray(parsed.saved_filters)
    ? parsed.saved_filters
    : [];
  db.savedFilters = rawSavedFilters.filter(isRecord).map((row, idx): SavedFilter => {
    const rawMt = row.media_type ?? row.mediaType;
    const mediaType =
      rawMt === null || rawMt === undefined || rawMt === ''
        ? null
        : normalizeMediaType(rawMt);
    return {
      id: Math.round(asNumber(row.id, idx + 1)),
      name: asString(row.name).trim() || `Фільтр #${idx + 1}`,
      mediaType,
      statuses: asStringArray(row.statuses),
      genres: asStringArray(row.genres),
      tags: asNumberArray(row.tags),
      onlyFavorites: asBoolean(row.only_favorites ?? row.onlyFavorites, false),
      sortBy: asString(row.sort_by ?? row.sortBy, 'updated_desc'),
      createdAt: normalizeTimestamp(row.created_at ?? row.createdAt, now),
    };
  });

  return {
    meta: {
      schemaVersion: rawSchemaVersion,
      appName: asString(parsed.app_name ?? parsed.appName, 'PlumaTsuki'),
      exportedAt: normalizeTimestamp(parsed.exported_at ?? parsed.exportedAt, now),
      backupType: normalizeBackupType(parsed.backup_type ?? parsed.backupType),
    },
    data: db,
    deduplicatedGamesCount,
  };
}

function findMatchingExistingItem(
  incoming: MediaItem,
  bySteamAppId: Map<number, MediaItem>,
  byKey: Map<string, MediaItem>,
): MediaItem | undefined {
  if (incoming.steamAppId !== null) {
    const bySteam = bySteamAppId.get(incoming.steamAppId);
    if (bySteam) return bySteam;
  }
  return byKey.get(
    getItemMatchKey(
      incoming.mediaType,
      incoming.title,
      incoming.partType,
      incoming.partNumber,
    ),
  );
}

export function analyzeBackupDiff(
  currentDb: PlumaTsukiDatabase,
  parsed: ParsedBackupV3,
): BackupDiffSummary {
  const incoming = parsed.data;

  const existingBySteam = new Map<number, MediaItem>();
  const existingByKey = new Map<string, MediaItem>();
  for (const item of currentDb.items) {
    if (item.steamAppId !== null) existingBySteam.set(item.steamAppId, item);
    existingByKey.set(
      getItemMatchKey(item.mediaType, item.title, item.partType, item.partNumber),
      item,
    );
  }

  const incomingBySteam = new Map<number, MediaItem>();
  const incomingByKey = new Map<string, MediaItem>();
  for (const item of incoming.items) {
    if (item.steamAppId !== null) incomingBySteam.set(item.steamAppId, item);
    incomingByKey.set(
      getItemMatchKey(item.mediaType, item.title, item.partType, item.partNumber),
      item,
    );
  }

  const addedItems: MediaItem[] = [];
  const existingMatchedItems: MediaItem[] = [];
  const syncProtectedItems: MediaItem[] = [];
  const batchBySteam = new Map<number, MediaItem>(existingBySteam);
  const batchByKey = new Map<string, MediaItem>(existingByKey);

  for (const inc of incoming.items) {
    const match = findMatchingExistingItem(inc, batchBySteam, batchByKey);
    if (!match) {
      addedItems.push(inc);
      if (inc.steamAppId !== null) {
        batchBySteam.set(inc.steamAppId, inc);
      }
      batchByKey.set(
        getItemMatchKey(inc.mediaType, inc.title, inc.partType, inc.partNumber),
        inc,
      );
    } else if (match.isSyncProtected) {
      syncProtectedItems.push(match);
    } else {
      existingMatchedItems.push(match);
    }
  }

  const toBeDeletedItems: MediaItem[] = [];
  const retainedItems: MediaItem[] = [];
  for (const cur of currentDb.items) {
    const match = findMatchingExistingItem(cur, incomingBySteam, incomingByKey);
    if (!match) {
      toBeDeletedItems.push(cur);
    } else {
      retainedItems.push(cur);
    }
  }

  const existingTagNames = new Set(
    currentDb.tags.map((t) => t.name.trim().toLowerCase()),
  );
  const existingCharNames = new Set(
    currentDb.characters.map((c) => c.name.trim().toLowerCase()),
  );
  const existingLocNames = new Set(
    currentDb.locations.map((l) => l.name.trim().toLowerCase()),
  );
  const existingColNames = new Set(
    currentDb.collections.map((c) => c.name.trim().toLowerCase()),
  );

  return {
    meta: parsed.meta,
    backupCounts: {
      items: incoming.items.length,
      tags: incoming.tags.length,
      reviews: incoming.reviews.length,
      notes: incoming.notes.length,
      tips: incoming.tips.length,
      characters: incoming.characters.length,
      locations: incoming.locations.length,
      collections: incoming.collections.length,
      relations: incoming.mediaRelations.length,
      playOrderGroups: incoming.playOrderGroups.length,
      calendarEvents: incoming.calendarEvents.length,
      personalNotes: incoming.personalNotes.length,
      activityLogs: incoming.activityLogs.length,
      totalRecords: countDatabaseRecords(incoming),
    },
    currentCounts: {
      items: currentDb.items.length,
      totalRecords: countDatabaseRecords(currentDb),
    },
    mergePreview: {
      addedItems,
      existingMatchedItems,
      syncProtectedItems,
      newTagsCount: incoming.tags.filter(
        (t) => !existingTagNames.has(t.name.trim().toLowerCase()),
      ).length,
      newCharactersCount: incoming.characters.filter(
        (c) => !existingCharNames.has(c.name.trim().toLowerCase()),
      ).length,
      newLocationsCount: incoming.locations.filter(
        (l) => !existingLocNames.has(l.name.trim().toLowerCase()),
      ).length,
      newCollectionsCount: incoming.collections.filter(
        (c) => !existingColNames.has(c.name.trim().toLowerCase()),
      ).length,
    },
    replacePreview: {
      toBeDeletedItems,
      addedItems,
      retainedItems,
    },
  };
}

/**
 * Imports a parsed JSON v3 backup into currentDb in either Merge or Replace All mode
 * with complete foreign-key remapping across all 16 collections.
 */
export function importJsonV3Database(
  currentDb: PlumaTsukiDatabase,
  parsed: ParsedBackupV3,
  options: { replaceAll: boolean },
): { database: PlumaTsukiDatabase; report: ImportReport } {
  const incoming = parsed.data;
  const replaceAll = options.replaceAll;

  const base: PlumaTsukiDatabase = replaceAll
    ? createEmptyDatabase()
    : {
        ...currentDb,
        tags: [...currentDb.tags],
        items: [...currentDb.items],
        reviews: [...currentDb.reviews],
        notes: [...currentDb.notes],
        tips: [...currentDb.tips],
        itemTags: [...currentDb.itemTags],
        noteTags: [...currentDb.noteTags],
        tipTags: [...currentDb.tipTags],
        playOrderGroups: [...currentDb.playOrderGroups],
        playOrderItems: [...currentDb.playOrderItems],
        mediaRelations: [...currentDb.mediaRelations],
        calendarEvents: [...currentDb.calendarEvents],
        activityLogs: [...currentDb.activityLogs],
        personalNotes: [...currentDb.personalNotes],
        calendarDateStyles: [...currentDb.calendarDateStyles],
        characters: [...currentDb.characters],
        characterProjects: [...currentDb.characterProjects],
        characterTags: [...currentDb.characterTags],
        characterLocations: [...currentDb.characterLocations],
        locations: [...currentDb.locations],
        collections: [...currentDb.collections],
        collectionItems: [...currentDb.collectionItems],
        savedFilters: [...currentDb.savedFilters],
      };

  let nextTagId = getNextId(base.tags);
  let nextItemId = getNextId(base.items);
  let nextReviewId = getNextId(base.reviews);
  let nextNoteId = getNextId(base.notes);
  let nextTipId = getNextId(base.tips);
  let nextGroupId = getNextId(base.playOrderGroups);
  let nextPlayItemId = getNextId(base.playOrderItems);
  let nextRelationId = getNextId(base.mediaRelations);
  let nextCalEventId = getNextId(base.calendarEvents);
  let nextLogId = getNextId(base.activityLogs);
  let nextPersonalNoteId = getNextId(base.personalNotes);
  let nextCharId = getNextId(base.characters);
  let nextLocId = getNextId(base.locations);
  let nextColId = getNextId(base.collections);
  let nextFilterId = getNextId(base.savedFilters);

  const oldToNewTagId = new Map<number, number>();
  const oldToNewItemId = new Map<number, number>();
  const oldToNewNoteId = new Map<number, number>();
  const oldToNewTipId = new Map<number, number>();
  const oldToNewGroupId = new Map<number, number>();
  const oldToNewCharId = new Map<number, number>();
  const oldToNewLocId = new Map<number, number>();
  const oldToNewColId = new Map<number, number>();

  const newlyAddedItemIds = new Set<number>();

  let importedItems = 0;
  let skippedItems = 0;
  let protectedSkipped = 0;
  let importedTags = 0;
  let importedReviews = 0;
  let importedNotes = 0;
  let importedTips = 0;
  let importedCharacters = 0;
  let importedLocations = 0;
  let importedCollections = 0;
  let importedRelations = 0;
  let totalSkipped = 0;

  // 1. Tags
  const existingTagByName = new Map(
    base.tags.map((t) => [t.name.trim().toLowerCase(), t]),
  );
  for (const tag of incoming.tags) {
    const key = tag.name.trim().toLowerCase();
    const existing = existingTagByName.get(key);
    if (existing) {
      oldToNewTagId.set(tag.id, existing.id);
      totalSkipped += 1;
    } else {
      const assignedId = nextTagId++;
      const created: Tag = { ...tag, id: assignedId };
      base.tags.push(created);
      existingTagByName.set(key, created);
      oldToNewTagId.set(tag.id, assignedId);
      importedTags += 1;
    }
  }

  // 2. Media Items
  const existingItemBySteam = new Map<number, MediaItem>();
  const existingItemByKey = new Map<string, MediaItem>();
  for (const item of base.items) {
    if (item.steamAppId !== null) existingItemBySteam.set(item.steamAppId, item);
    existingItemByKey.set(
      getItemMatchKey(item.mediaType, item.title, item.partType, item.partNumber),
      item,
    );
  }

  const seenIncomingReplaceIds = new Set<number>();

  for (const item of incoming.items) {
    if (replaceAll) {
      if (item.id > 0 && seenIncomingReplaceIds.has(item.id)) {
        skippedItems += 1;
        totalSkipped += 1;
        continue;
      }
      if (item.id > 0) {
        seenIncomingReplaceIds.add(item.id);
      }
      const assignedId = nextItemId++;
      const created: MediaItem = { ...item, id: assignedId };
      base.items.push(created);
      oldToNewItemId.set(item.id, assignedId);
      newlyAddedItemIds.add(assignedId);
      importedItems += 1;
      continue;
    }

    const existing = findMatchingExistingItem(
      item,
      existingItemBySteam,
      existingItemByKey,
    );
    if (existing) {
      oldToNewItemId.set(item.id, existing.id);
      skippedItems += 1;
      totalSkipped += 1;
      if (existing.isSyncProtected) {
        protectedSkipped += 1;
      }
    } else {
      const assignedId = nextItemId++;
      const created: MediaItem = { ...item, id: assignedId };
      base.items.push(created);
      if (created.steamAppId !== null) {
        existingItemBySteam.set(created.steamAppId, created);
      }
      existingItemByKey.set(
        getItemMatchKey(
          created.mediaType,
          created.title,
          created.partType,
          created.partNumber,
        ),
        created,
      );
      oldToNewItemId.set(item.id, assignedId);
      newlyAddedItemIds.add(assignedId);
      importedItems += 1;
    }
  }

  // 3. Reviews (never overwrite existing review for an item)
  const itemsWithReview = new Set(base.reviews.map((r) => r.mediaItemId));
  for (const review of incoming.reviews) {
    const mappedItemId = oldToNewItemId.get(review.mediaItemId);
    if (!mappedItemId) {
      totalSkipped += 1;
      continue;
    }
    if (itemsWithReview.has(mappedItemId)) {
      totalSkipped += 1;
      continue;
    }
    base.reviews.push({
      ...review,
      id: nextReviewId++,
      mediaItemId: mappedItemId,
    });
    itemsWithReview.add(mappedItemId);
    importedReviews += 1;
  }

  // 4. Notes (preserve existing personal notes; add non-duplicate notes)
  const existingNoteKeys = new Set(
    base.notes.map(
      (n) => `${n.mediaItemId}::${n.title.trim().toLowerCase()}::${n.content.trim()}`,
    ),
  );
  for (const note of incoming.notes) {
    const mappedItemId = oldToNewItemId.get(note.mediaItemId);
    if (!mappedItemId) {
      totalSkipped += 1;
      continue;
    }
    // In Merge mode, avoid modifying existing items' notes if identical or already present
    const key = `${mappedItemId}::${note.title.trim().toLowerCase()}::${note.content.trim()}`;
    if (!replaceAll && !newlyAddedItemIds.has(mappedItemId) && existingNoteKeys.has(key)) {
      totalSkipped += 1;
      continue;
    }
    if (!replaceAll && !newlyAddedItemIds.has(mappedItemId)) {
      // Never overwrite or clutter existing items' personal notes in Merge mode
      totalSkipped += 1;
      continue;
    }
    const assignedId = nextNoteId++;
    base.notes.push({
      ...note,
      id: assignedId,
      mediaItemId: mappedItemId,
    });
    existingNoteKeys.add(key);
    oldToNewNoteId.set(note.id, assignedId);
    importedNotes += 1;
  }

  // 5. Tips (preserve existing personal tips in Merge mode)
  for (const tip of incoming.tips) {
    const mappedItemId = oldToNewItemId.get(tip.mediaItemId);
    if (!mappedItemId) {
      totalSkipped += 1;
      continue;
    }
    if (!replaceAll && !newlyAddedItemIds.has(mappedItemId)) {
      totalSkipped += 1;
      continue;
    }
    const assignedId = nextTipId++;
    base.tips.push({
      ...tip,
      id: assignedId,
      mediaItemId: mappedItemId,
    });
    oldToNewTipId.set(tip.id, assignedId);
    importedTips += 1;
  }

  // 6. Item/Note/Tip tags
  const existingItemTagSet = new Set(
    base.itemTags.map((it) => `${it.itemId}:${it.tagId}`),
  );
  for (const it of incoming.itemTags) {
    const mappedItemId = oldToNewItemId.get(it.itemId);
    const mappedTagId = oldToNewTagId.get(it.tagId);
    if (!mappedItemId || !mappedTagId) continue;
    if (!replaceAll && !newlyAddedItemIds.has(mappedItemId)) continue;
    const key = `${mappedItemId}:${mappedTagId}`;
    if (existingItemTagSet.has(key)) continue;
    existingItemTagSet.add(key);
    base.itemTags.push({ itemId: mappedItemId, tagId: mappedTagId });
  }

  const existingNoteTagSet = new Set(
    base.noteTags.map((nt) => `${nt.noteId}:${nt.tagId}`),
  );
  for (const nt of incoming.noteTags) {
    const mappedNoteId = oldToNewNoteId.get(nt.noteId);
    const mappedTagId = oldToNewTagId.get(nt.tagId);
    if (!mappedNoteId || !mappedTagId) continue;
    const key = `${mappedNoteId}:${mappedTagId}`;
    if (existingNoteTagSet.has(key)) continue;
    existingNoteTagSet.add(key);
    base.noteTags.push({ noteId: mappedNoteId, tagId: mappedTagId });
  }

  const existingTipTagSet = new Set(
    base.tipTags.map((tt) => `${tt.tipId}:${tt.tagId}`),
  );
  for (const tt of incoming.tipTags) {
    const mappedTipId = oldToNewTipId.get(tt.tipId);
    const mappedTagId = oldToNewTagId.get(tt.tagId);
    if (!mappedTipId || !mappedTagId) continue;
    const key = `${mappedTipId}:${mappedTagId}`;
    if (existingTipTagSet.has(key)) continue;
    existingTipTagSet.add(key);
    base.tipTags.push({ tipId: mappedTipId, tagId: mappedTagId });
  }

  // 7. Play Order Groups & Items
  const existingGroupByTitle = new Map(
    base.playOrderGroups.map((g) => [g.title.trim().toLowerCase(), g]),
  );
  for (const group of incoming.playOrderGroups) {
    const key = group.title.trim().toLowerCase();
    const existing = existingGroupByTitle.get(key);
    if (existing) {
      oldToNewGroupId.set(group.id, existing.id);
    } else {
      const assignedId = nextGroupId++;
      const created: PlayOrderGroup = { ...group, id: assignedId };
      base.playOrderGroups.push(created);
      existingGroupByTitle.set(key, created);
      oldToNewGroupId.set(group.id, assignedId);
    }
  }

  const existingPlayItemSet = new Set(
    base.playOrderItems.map((pi) => `${pi.groupId}:${pi.mediaItemId}`),
  );
  for (const pi of incoming.playOrderItems) {
    const mappedGroupId = oldToNewGroupId.get(pi.groupId);
    const mappedItemId = oldToNewItemId.get(pi.mediaItemId);
    if (!mappedGroupId || !mappedItemId) continue;
    const key = `${mappedGroupId}:${mappedItemId}`;
    if (existingPlayItemSet.has(key)) continue;
    existingPlayItemSet.add(key);
    base.playOrderItems.push({
      ...pi,
      id: nextPlayItemId++,
      groupId: mappedGroupId,
      mediaItemId: mappedItemId,
    });
  }

  // 8. Media Relations
  const existingRelSet = new Set(
    base.mediaRelations.map(
      (r) => `${r.sourceItemId}:${r.targetItemId}:${r.relationType}`,
    ),
  );
  for (const rel of incoming.mediaRelations) {
    const src = oldToNewItemId.get(rel.sourceItemId);
    const tgt = oldToNewItemId.get(rel.targetItemId);
    if (!src || !tgt || src === tgt) continue;
    const key = `${src}:${tgt}:${rel.relationType}`;
    if (existingRelSet.has(key)) {
      totalSkipped += 1;
      continue;
    }
    existingRelSet.add(key);
    base.mediaRelations.push({
      ...rel,
      id: nextRelationId++,
      sourceItemId: src,
      targetItemId: tgt,
    });
    importedRelations += 1;
  }

  // 9. Calendar Events
  const existingCalKeys = new Set(
    base.calendarEvents.map(
      (ev) => `${ev.dateString}::${ev.title.trim().toLowerCase()}::${ev.mediaItemId ?? ''}`,
    ),
  );
  for (const ev of incoming.calendarEvents) {
    const mappedItemId =
      ev.mediaItemId !== null ? (oldToNewItemId.get(ev.mediaItemId) ?? null) : null;
    const key = `${ev.dateString}::${ev.title.trim().toLowerCase()}::${mappedItemId ?? ''}`;
    if (existingCalKeys.has(key)) continue;
    existingCalKeys.add(key);
    base.calendarEvents.push({
      ...ev,
      id: nextCalEventId++,
      mediaItemId: mappedItemId,
    });
  }

  // 10. Activity Logs (keep existing + import non-duplicate timestamps)
  const existingLogKeys = new Set(
    base.activityLogs.map((l) => `${l.eventType}:${l.timestamp}:${l.targetTitle}`),
  );
  for (const log of incoming.activityLogs) {
    const key = `${log.eventType}:${log.timestamp}:${log.targetTitle}`;
    if (existingLogKeys.has(key)) continue;
    existingLogKeys.add(key);
    base.activityLogs.push({
      ...log,
      id: nextLogId++,
      targetId:
        log.targetId !== null
          ? (oldToNewItemId.get(log.targetId) ?? log.targetId)
          : null,
    });
  }

  // 11. Personal Notes
  const existingPersonalNoteKeys = new Set(
    base.personalNotes.map(
      (pn) => `${pn.title.trim().toLowerCase()}::${pn.content.trim()}`,
    ),
  );
  for (const pn of incoming.personalNotes) {
    const key = `${pn.title.trim().toLowerCase()}::${pn.content.trim()}`;
    if (existingPersonalNoteKeys.has(key)) continue;
    existingPersonalNoteKeys.add(key);
    const remappedAttached = pn.attachedItemIds
      .map((id) => oldToNewItemId.get(id))
      .filter((id): id is number => id !== undefined);
    base.personalNotes.push({
      ...pn,
      id: nextPersonalNoteId++,
      attachedItemIds: remappedAttached,
    });
  }

  // 12. Calendar Date Styles
  const existingDateStyles = new Set(
    base.calendarDateStyles.map((ds) => ds.dateString),
  );
  for (const ds of incoming.calendarDateStyles) {
    if (existingDateStyles.has(ds.dateString)) continue;
    existingDateStyles.add(ds.dateString);
    base.calendarDateStyles.push({ ...ds });
  }

  // 13. Characters & Links
  const existingCharByName = new Map(
    base.characters.map((c) => [c.name.trim().toLowerCase(), c]),
  );
  for (const char of incoming.characters) {
    const key = char.name.trim().toLowerCase();
    const existing = existingCharByName.get(key);
    if (existing) {
      oldToNewCharId.set(char.id, existing.id);
      totalSkipped += 1;
    } else {
      const assignedId = nextCharId++;
      const created: Character = { ...char, id: assignedId };
      base.characters.push(created);
      existingCharByName.set(key, created);
      oldToNewCharId.set(char.id, assignedId);
      importedCharacters += 1;
    }
  }

  const existingCharProjSet = new Set(
    base.characterProjects.map((cp) => `${cp.characterId}:${cp.mediaItemId}`),
  );
  for (const cp of incoming.characterProjects) {
    const mappedCharId = oldToNewCharId.get(cp.characterId);
    const mappedItemId = oldToNewItemId.get(cp.mediaItemId);
    if (!mappedCharId || !mappedItemId) continue;
    const key = `${mappedCharId}:${mappedItemId}`;
    if (existingCharProjSet.has(key)) continue;
    existingCharProjSet.add(key);
    base.characterProjects.push({
      characterId: mappedCharId,
      mediaItemId: mappedItemId,
      createdAt: cp.createdAt,
    });
  }

  const existingCharTagSet = new Set(
    base.characterTags.map((ct) => `${ct.characterId}:${ct.tagId}`),
  );
  for (const ct of incoming.characterTags) {
    const mappedCharId = oldToNewCharId.get(ct.characterId);
    const mappedTagId = oldToNewTagId.get(ct.tagId);
    if (!mappedCharId || !mappedTagId) continue;
    const key = `${mappedCharId}:${mappedTagId}`;
    if (existingCharTagSet.has(key)) continue;
    existingCharTagSet.add(key);
    base.characterTags.push({
      characterId: mappedCharId,
      tagId: mappedTagId,
    });
  }

  // 14. Locations
  const existingLocByName = new Map(
    base.locations.map((l) => [l.name.trim().toLowerCase(), l]),
  );
  for (const loc of incoming.locations) {
    const key = loc.name.trim().toLowerCase();
    const existing = existingLocByName.get(key);
    if (existing) {
      oldToNewLocId.set(loc.id, existing.id);
      totalSkipped += 1;
    } else {
      const assignedId = nextLocId++;
      const mappedItemId =
        loc.mediaItemId !== null
          ? (oldToNewItemId.get(loc.mediaItemId) ?? null)
          : null;
      const created: Location = {
        ...loc,
        id: assignedId,
        mediaItemId: mappedItemId,
      };
      base.locations.push(created);
      existingLocByName.set(key, created);
      oldToNewLocId.set(loc.id, assignedId);
      importedLocations += 1;
    }
  }

  // Character <-> Locations links
  const existingCharLocSet = new Set(
    base.characterLocations.map(
      (cl) => `${cl.characterId}:${cl.locationId}:${cl.relationType}`,
    ),
  );
  for (const cl of incoming.characterLocations) {
    const mappedCharId = oldToNewCharId.get(cl.characterId);
    const mappedLocId = oldToNewLocId.get(cl.locationId);
    if (!mappedCharId || !mappedLocId) continue;
    const key = `${mappedCharId}:${mappedLocId}:${cl.relationType}`;
    if (existingCharLocSet.has(key)) continue;
    existingCharLocSet.add(key);
    base.characterLocations.push({
      characterId: mappedCharId,
      locationId: mappedLocId,
      relationType: cl.relationType,
      createdAt: cl.createdAt,
    });
  }

  // 15. Collections & Collection Items
  const existingColByName = new Map(
    base.collections.map((c) => [c.name.trim().toLowerCase(), c]),
  );
  for (const col of incoming.collections) {
    const key = col.name.trim().toLowerCase();
    const existing = existingColByName.get(key);
    if (existing) {
      oldToNewColId.set(col.id, existing.id);
      totalSkipped += 1;
    } else {
      const assignedId = nextColId++;
      const created: Collection = { ...col, id: assignedId };
      base.collections.push(created);
      existingColByName.set(key, created);
      oldToNewColId.set(col.id, assignedId);
      importedCollections += 1;
    }
  }

  const existingColItemSet = new Set(
    base.collectionItems.map(
      (ci) => `${ci.collectionId}:${ci.itemType}:${ci.itemId}`,
    ),
  );
  for (const ci of incoming.collectionItems) {
    const mappedColId = oldToNewColId.get(ci.collectionId);
    if (!mappedColId) continue;

    let mappedEntityId: number | undefined;
    const upperType = ci.itemType.toUpperCase();
    if (upperType === 'CHARACTER') {
      mappedEntityId = oldToNewCharId.get(ci.itemId);
    } else if (upperType === 'LOCATION') {
      mappedEntityId = oldToNewLocId.get(ci.itemId);
    } else {
      mappedEntityId = oldToNewItemId.get(ci.itemId);
    }
    if (!mappedEntityId) continue;

    const key = `${mappedColId}:${ci.itemType}:${mappedEntityId}`;
    if (existingColItemSet.has(key)) continue;
    existingColItemSet.add(key);
    base.collectionItems.push({
      collectionId: mappedColId,
      itemType: ci.itemType,
      itemId: mappedEntityId,
      createdAt: ci.createdAt,
    });
  }

  // 16. Saved Filters
  const existingFilterNames = new Set(
    base.savedFilters.map((f) => f.name.trim().toLowerCase()),
  );
  for (const sf of incoming.savedFilters) {
    const key = sf.name.trim().toLowerCase();
    if (existingFilterNames.has(key)) continue;
    existingFilterNames.add(key);
    base.savedFilters.push({
      ...sf,
      id: nextFilterId++,
      tags: sf.tags
        .map((tid) => oldToNewTagId.get(tid))
        .filter((tid): tid is number => tid !== undefined),
    });
  }

  const totalImported =
    importedItems +
    importedTags +
    importedReviews +
    importedNotes +
    importedTips +
    importedCharacters +
    importedLocations +
    importedCollections +
    importedRelations;

  const importLog = buildActivityLogEntry(base.activityLogs, {
    eventType: 'IMPORT',
    targetId: null,
    targetTitle: replaceAll ? 'Повна заміна (JSON v3)' : 'Об’єднання (JSON v3)',
    oldValue: String(currentDb.items.length),
    newValue: String(base.items.length),
    description: `Імпорт JSON v${parsed.meta.schemaVersion} (${
      replaceAll ? 'повна заміна' : 'об’єднання'
    }): додано ${importedItems} тайтлів, пропущено ${skippedItems}.`,
  });
  base.activityLogs.push(importLog);

  return {
    database: base,
    report: {
      replaceAll,
      importedItems,
      skippedItems,
      protectedSkipped,
      importedTags,
      importedReviews,
      importedNotes,
      importedTips,
      importedCharacters,
      importedLocations,
      importedCollections,
      importedRelations,
      totalImported,
      totalSkipped,
    },
  };
}
