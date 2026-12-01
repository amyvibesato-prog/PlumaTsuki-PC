import type { AppSettings } from '../storage/StorageAdapter';
import {
  hasElectronNetBridge,
  type ElectronLoginProvider,
} from '../types/electron';
import type { MediaType } from '../types/media';
import type {
  ExternalId,
  MediaItem,
  PlumaTsukiDatabase,
} from '../types/schema';
import { buildActivityLogEntry, getNextId } from '../utils/mediaHelpers';

export type ImportProvider = ElectronLoginProvider;

export type ImportPhase =
  | 'connecting'
  | 'fetching_list'
  | 'enriching'
  | 'merging'
  | 'done'
  | 'cancelled';

export interface ImportProgress {
  current: number;
  total: number;
  currentTitle: string;
  phase: ImportPhase;
}

export interface ImportLibraryResult {
  added: number;
  updated: number;
  skipped: number;
  errors: string[];
  cancelled: boolean;
  nextDb: PlumaTsukiDatabase;
}

export interface ImportLibraryOptions {
  settings: AppSettings;
  currentDb: PlumaTsukiDatabase;
  enrichDetails?: boolean;
  signal?: AbortSignal;
  onProgress?: (progress: ImportProgress) => void;
}

const REQUEST_TIMEOUT_MS = 15000;
const ENRICH_THROTTLE_MS = 250;
const MAX_BOOKMARK_PAGES = 100;
const CDNLIBS_API_BASE = 'https://api.cdnlibs.org/api';
const STEAM_API_BASE = 'https://api.steampowered.com';
const STEAM_STORE_BASE = 'https://store.steampowered.com';
const STEAMSPY_API_BASE = 'https://steamspy.com/api.php';

class ImportFetchError extends Error {
  readonly code: 'CORS_BLOCKED' | 'UNAUTHORIZED' | 'HTTP_ERROR' | 'NETWORK_ERROR' | 'ABORTED';
  readonly status?: number;

  constructor(
    code: 'CORS_BLOCKED' | 'UNAUTHORIZED' | 'HTTP_ERROR' | 'NETWORK_ERROR' | 'ABORTED',
    message: string,
    status?: number,
  ) {
    super(message);
    this.name = 'ImportFetchError';
    this.code = code;
    this.status = status;
  }
}

function normalizeTitleKey(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/['’"`.,:;!?()[\]{}\-–—_/\\]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function stripHtml(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function extractYear(raw: unknown): number | null {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    const rounded = Math.trunc(raw);
    return rounded >= 1800 && rounded <= 2100 ? rounded : null;
  }
  if (typeof raw !== 'string') return null;
  const match = raw.match(/\b(1[89]\d{2}|20\d{2}|2100)\b/);
  return match ? Number.parseInt(match[1], 10) : null;
}

function normalizeHttpsUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('http://')) {
    return `https://${trimmed.slice('http://'.length)}`;
  }
  if (trimmed.startsWith('https://')) {
    return trimmed;
  }
  if (trimmed.startsWith('//')) {
    return `https:${trimmed}`;
  }
  return '';
}

function normalizeAgeRating(raw: unknown): string {
  if (raw === null || raw === undefined) return '';
  const str = String(raw).trim().toUpperCase();
  if (!str) return '';
  const numMatch = str.match(/(\d{1,2})/);
  if (numMatch) {
    const age = Number.parseInt(numMatch[1], 10);
    if (age >= 18) return '18+';
    if (age >= 16) return '16+';
    if (age >= 12) return '12+';
    if (age >= 6) return '6+';
    return '0+';
  }
  return '';
}

function mergeUniqueStrings(
  existing: readonly string[],
  incoming: readonly string[],
  max = 12,
): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of [...existing, ...incoming]) {
    if (typeof raw !== 'string') continue;
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(trimmed);
    if (out.length >= max) break;
  }
  return out;
}

function upsertExternalId(
  list: readonly ExternalId[],
  platform: string,
  externalId: string,
  url: string,
): ExternalId[] {
  const upperPlatform = platform.toUpperCase();
  const idx = list.findIndex(
    (entry) => entry.platform.toUpperCase() === upperPlatform,
  );
  if (idx >= 0) {
    const current = list[idx];
    if (current.externalId === externalId && (current.url || !url)) {
      return [...list];
    }
    return list.map((entry, index) =>
      index === idx
        ? {
            ...entry,
            externalId: entry.externalId || externalId,
            url: entry.url || url,
          }
        : entry,
    );
  }
  return [
    ...list,
    {
      platform: upperPlatform,
      customPlatformName: '',
      externalId,
      url,
      addedAt: Date.now(),
    },
  ];
}

function sleepCancellable(ms: number, signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) {
    return Promise.reject(new ImportFetchError('ABORTED', 'Import cancelled'));
  }
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);

    const onAbort = () => {
      window.clearTimeout(timer);
      reject(new ImportFetchError('ABORTED', 'Import cancelled'));
    };

    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

async function performTextFetch(
  url: string,
  headers?: Record<string, string>,
  signal?: AbortSignal,
): Promise<string> {
  if (signal?.aborted) {
    throw new ImportFetchError('ABORTED', 'Import cancelled');
  }

  if (hasElectronNetBridge() && window.electronAPI?.netFetch) {
    let res;
    try {
      res = await window.electronAPI.netFetch(url, {
        method: 'GET',
        headers,
        timeoutMs: REQUEST_TIMEOUT_MS,
      });
    } catch (err) {
      throw new ImportFetchError(
        'NETWORK_ERROR',
        err instanceof Error ? err.message : 'Network error',
      );
    }

    if (signal?.aborted) {
      throw new ImportFetchError('ABORTED', 'Import cancelled');
    }

    if (!res.ok) {
      if (res.status === 401 || res.status === 403) {
        throw new ImportFetchError(
          'UNAUTHORIZED',
          `HTTP ${res.status} Unauthorized`,
          res.status,
        );
      }
      throw new ImportFetchError(
        'HTTP_ERROR',
        `HTTP ${res.status}${res.statusText ? ` ${res.statusText}` : ''}`,
        res.status,
      );
    }

    return res.text;
  }

  const controller = new AbortController();
  const onExternalAbort = () => controller.abort();
  signal?.addEventListener('abort', onExternalAbort, { once: true });
  const timer = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(url, {
      method: 'GET',
      headers,
      signal: controller.signal,
    });

    if (!response.ok) {
      if (response.status === 401 || response.status === 403) {
        throw new ImportFetchError(
          'UNAUTHORIZED',
          `HTTP ${response.status} Unauthorized`,
          response.status,
        );
      }
      throw new ImportFetchError(
        'HTTP_ERROR',
        `HTTP ${response.status} ${response.statusText}`,
        response.status,
      );
    }

    return await response.text();
  } catch (err) {
    if (err instanceof ImportFetchError) {
      throw err;
    }
    if (signal?.aborted) {
      throw new ImportFetchError('ABORTED', 'Import cancelled');
    }
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new ImportFetchError('NETWORK_ERROR', 'Request timed out');
    }
    throw new ImportFetchError(
      'CORS_BLOCKED',
      err instanceof Error ? err.message : 'Blocked by browser CORS policy',
    );
  } finally {
    window.clearTimeout(timer);
    signal?.removeEventListener('abort', onExternalAbort);
  }
}

async function performJsonFetch<T>(
  url: string,
  headers?: Record<string, string>,
  signal?: AbortSignal,
): Promise<T> {
  const text = await performTextFetch(url, headers, signal);
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new ImportFetchError('HTTP_ERROR', 'Invalid JSON response');
  }
}

function formatErrorReason(err: unknown, providerLabel: string): string {
  if (err instanceof ImportFetchError) {
    if (err.code === 'CORS_BLOCKED') {
      return `${providerLabel}: CORS blocked in browser preview (works natively in desktop Electron .exe build)`;
    }
    if (err.code === 'UNAUTHORIZED') {
      return `${providerLabel}: authorization failed (HTTP ${err.status ?? 401}) — check token or API key`;
    }
    return `${providerLabel}: ${err.message}`;
  }
  return err instanceof Error ? `${providerLabel}: ${err.message}` : `${providerLabel}: unexpected error`;
}

function appendImportActivityLog(
  db: PlumaTsukiDatabase,
  providerLabel: string,
  added: number,
  updated: number,
  skipped: number,
  cancelled: boolean,
): PlumaTsukiDatabase {
  const summaryParts = [
    `+${added} нових`,
    `${updated} оновлено`,
    `${skipped} пропущено`,
  ];
  const suffix = cancelled ? ' (зупинено користувачем)' : '';
  const logEntry = buildActivityLogEntry(db.activityLogs, {
    eventType: 'LIBRARY_IMPORT',
    targetId: null,
    targetTitle: providerLabel,
    oldValue: String(skipped),
    newValue: `+${added} / ~${updated}`,
    description: `Імпорт бібліотеки ${providerLabel}: ${summaryParts.join(', ')}${suffix}.`,
  });
  return {
    ...db,
    activityLogs: [...db.activityLogs, logEntry],
  };
}

function createBaseMediaItem(
  nextId: number,
  mediaType: MediaType,
  title: string,
  status: string,
): MediaItem {
  const now = Date.now();
  return {
    id: nextId,
    mediaType,
    title,
    creator: '',
    description: '',
    imageUrl: '',
    externalUrl: '',
    steamAppId: null,
    externalIds: [],
    genres: [],
    steamTags: [],
    status,
    isFavorite: false,
    isHidden: false,
    isProtected: false,
    isSyncProtected: false,
    currentProgress: 0,
    totalProgress: 0,
    hasNoTargetUnits: mediaType === 'GAME',
    completionCount: 0,
    releaseYear: null,
    ageRating: '',
    partNumber: null,
    partType: '',
    eventDate: null,
    eventLabel: '',
    customBgUriOrPreset: '',
    customBgDimming: 0.4,
    customBgOpacity: 1.0,
    createdAt: now,
    updatedAt: now,
    steamUpdatedAt: null,
  };
}

// ============================================================================
// 1. STEAM LIBRARY IMPORT
// ============================================================================

interface SteamOwnedGame {
  appid: number;
  name?: string;
  playtime_forever?: number;
}

interface SteamOwnedGamesResponse {
  response?: {
    game_count?: number;
    games?: SteamOwnedGame[];
  };
}

interface SteamResolveVanityResponse {
  response?: {
    success?: number;
    steamid?: string;
    message?: string;
  };
}

interface SteamAppDetailsResponseEntry {
  success?: boolean;
  data?: {
    name?: string;
    short_description?: string;
    header_image?: string;
    developers?: string[];
    publishers?: string[];
    genres?: Array<{ description?: string }>;
    release_date?: { date?: string };
    required_age?: number | string;
  };
}

interface SteamSpyResponse {
  tags?: Record<string, number> | unknown[];
}

export function parseSteamIdInput(rawInput: string): {
  steamId64?: string;
  vanityName?: string;
} {
  const trimmed = rawInput.trim();
  if (!trimmed) return {};

  const direct64 = trimmed.match(/^(\d{17})$/);
  if (direct64) {
    return { steamId64: direct64[1] };
  }

  const profileMatch = trimmed.match(/steamcommunity\.com\/profiles\/(\d{17})/i);
  if (profileMatch) {
    return { steamId64: profileMatch[1] };
  }

  const vanityUrlMatch = trimmed.match(/steamcommunity\.com\/id\/([^/?#]+)/i);
  if (vanityUrlMatch) {
    return { vanityName: decodeURIComponent(vanityUrlMatch[1]) };
  }

  // Fallback: treat plain non-numeric handle as vanity name
  if (/^[a-zA-Z0-9_-]{2,64}$/.test(trimmed)) {
    return { vanityName: trimmed };
  }

  return {};
}

function parseSteamGamesFromXml(xmlText: string): SteamOwnedGame[] {
  const games: SteamOwnedGame[] = [];
  const gameBlocks = xmlText.match(/<game>[\s\S]*?<\/game>/gi) ?? [];
  for (const block of gameBlocks) {
    const appIdMatch = block.match(/<appID>(\d+)<\/appID>/i);
    if (!appIdMatch) continue;
    const appid = Number.parseInt(appIdMatch[1], 10);
    if (!Number.isFinite(appid)) continue;

    const nameMatch = block.match(/<name>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/name>/i);
    const hoursMatch = block.match(/<hoursOnRecord>([\d.,]+)<\/hoursOnRecord>/i);
    const hours = hoursMatch
      ? Number.parseFloat(hoursMatch[1].replace(/,/g, ''))
      : 0;
    const playtimeMinutes = Number.isFinite(hours) && hours > 0 ? Math.round(hours * 60) : 0;

    games.push({
      appid,
      name: nameMatch ? stripHtml(nameMatch[1]) : `Steam App #${appid}`,
      playtime_forever: playtimeMinutes,
    });
  }
  return games;
}

async function resolveSteamId64(
  rawSteamId: string,
  steamApiKey?: string,
  cookies?: string,
  signal?: AbortSignal,
): Promise<string> {
  const parsed = parseSteamIdInput(rawSteamId);
  if (parsed.steamId64) {
    return parsed.steamId64;
  }

  if (parsed.vanityName) {
    if (steamApiKey) {
      const url = `${STEAM_API_BASE}/ISteamUser/ResolveVanityURL/v1/?key=${encodeURIComponent(steamApiKey)}&vanityurl=${encodeURIComponent(parsed.vanityName)}`;
      const res = await performJsonFetch<SteamResolveVanityResponse>(
        url,
        undefined,
        signal,
      );
      if (res.response?.success === 1 && res.response.steamid) {
        return res.response.steamid;
      }
      throw new Error(`Could not resolve Steam vanity ID "${parsed.vanityName}"`);
    }

    if (cookies && hasElectronNetBridge()) {
      const xmlUrl = `https://steamcommunity.com/id/${encodeURIComponent(parsed.vanityName)}/?xml=1`;
      const xml = await performTextFetch(xmlUrl, { Cookie: cookies }, signal);
      const idMatch = xml.match(/<steamID64>(\d{17})<\/steamID64>/i);
      if (idMatch) {
        return idMatch[1];
      }
    }
  }

  throw new Error('Invalid SteamID64 or Steam profile URL');
}

function findMatchingSteamGame(
  items: readonly MediaItem[],
  appid: number,
  title: string,
): number {
  const appIdStr = String(appid);
  const byAppId = items.findIndex(
    (item) => item.mediaType === 'GAME' && item.steamAppId === appid,
  );
  if (byAppId >= 0) return byAppId;

  const byExternalId = items.findIndex(
    (item) =>
      item.mediaType === 'GAME' &&
      item.externalIds.some(
        (ext) =>
          ext.platform.toUpperCase() === 'STEAM' &&
          (ext.externalId === appIdStr || ext.externalId === `steam:${appIdStr}`),
      ),
  );
  if (byExternalId >= 0) return byExternalId;

  const normalized = normalizeTitleKey(title);
  if (!normalized) return -1;
  return items.findIndex(
    (item) =>
      item.mediaType === 'GAME' && normalizeTitleKey(item.title) === normalized,
  );
}

export async function importSteamLibrary(
  options: ImportLibraryOptions,
): Promise<ImportLibraryResult> {
  const { settings, currentDb, enrichDetails = false, signal, onProgress } = options;
  const errors: string[] = [];
  let added = 0;
  let updated = 0;
  let skipped = 0;
  let cancelled = false;

  const steamIdRaw = settings.steamId?.trim();
  const steamApiKey = settings.steamApiKey?.trim();
  const steamCookies = settings.steamSessionCookies?.trim();

  if (!steamIdRaw || (!steamApiKey && !(steamCookies && hasElectronNetBridge()))) {
    errors.push(
      'Steam: specify SteamID64 / Profile URL and Steam Web API Key (or sign in via Electron window).',
    );
    return { added, updated, skipped, errors, cancelled, nextDb: currentDb };
  }

  onProgress?.({ current: 0, total: 0, currentTitle: '', phase: 'connecting' });

  let steamId64: string;
  let ownedGames: SteamOwnedGame[] = [];

  try {
    steamId64 = await resolveSteamId64(
      steamIdRaw,
      steamApiKey,
      steamCookies,
      signal,
    );

    onProgress?.({
      current: 0,
      total: 0,
      currentTitle: steamId64,
      phase: 'fetching_list',
    });

    if (steamApiKey) {
      const ownedUrl = `${STEAM_API_BASE}/IPlayerService/GetOwnedGames/v1/?key=${encodeURIComponent(steamApiKey)}&steamid=${encodeURIComponent(steamId64)}&include_appinfo=1&include_played_free_games=1`;
      const headers = steamCookies ? { Cookie: steamCookies } : undefined;
      const resp = await performJsonFetch<SteamOwnedGamesResponse>(
        ownedUrl,
        headers,
        signal,
      );
      ownedGames = Array.isArray(resp.response?.games) ? resp.response.games : [];
    } else if (steamCookies && hasElectronNetBridge()) {
      const xmlUrl = `https://steamcommunity.com/profiles/${encodeURIComponent(steamId64)}/games/?tab=all&xml=1`;
      const xmlText = await performTextFetch(
        xmlUrl,
        { Cookie: steamCookies },
        signal,
      );
      ownedGames = parseSteamGamesFromXml(xmlText);
    }
  } catch (err) {
    if (err instanceof ImportFetchError && err.code === 'ABORTED') {
      cancelled = true;
      onProgress?.({ current: 0, total: 0, currentTitle: '', phase: 'cancelled' });
      return { added, updated, skipped, errors, cancelled, nextDb: currentDb };
    }
    errors.push(formatErrorReason(err, 'Steam'));
    return { added, updated, skipped, errors, cancelled, nextDb: currentDb };
  }

  if (ownedGames.length === 0) {
    onProgress?.({ current: 0, total: 0, currentTitle: '', phase: 'done' });
    return { added, updated, skipped, errors, cancelled, nextDb: currentDb };
  }

  const nextItems = [...currentDb.items];
  const total = ownedGames.length;
  let enrichRequestsMade = 0;

  for (let i = 0; i < ownedGames.length; i++) {
    if (signal?.aborted) {
      cancelled = true;
      break;
    }

    const game = ownedGames[i];
    const appId = game.appid;
    const title = (game.name || `Steam App #${appId}`).trim();
    const hours =
      Math.round(((Number(game.playtime_forever) || 0) / 60) * 10) / 10;
    const storeUrl = `${STEAM_STORE_BASE}/app/${appId}/`;
    const fallbackHeader = `https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${appId}/header.jpg`;

    onProgress?.({
      current: i + 1,
      total,
      currentTitle: title,
      phase: enrichDetails ? 'enriching' : 'merging',
    });

    const matchIdx = findMatchingSteamGame(nextItems, appId, title);
    const existing = matchIdx >= 0 ? nextItems[matchIdx] : null;

    // Respect sync protection strictly
    if (existing?.isSyncProtected) {
      skipped += 1;
      continue;
    }

    let enrichedDescription = '';
    let enrichedGenres: string[] = [];
    let enrichedImageUrl = fallbackHeader;
    let enrichedCreator = '';
    let enrichedYear: number | null = null;
    let enrichedAgeRating = '';
    let enrichedSteamTags: string[] = [];

    const needsEnrichment =
      enrichDetails &&
      (!existing ||
        !existing.description ||
        existing.genres.length === 0 ||
        existing.steamTags.length === 0 ||
        !existing.creator);

    if (needsEnrichment) {
      if (enrichRequestsMade > 0) {
        try {
          await sleepCancellable(ENRICH_THROTTLE_MS, signal);
        } catch {
          cancelled = true;
          break;
        }
      }
      enrichRequestsMade += 1;

      // 1. Steam Store AppDetails
      try {
        const detailUrl = `${STEAM_STORE_BASE}/api/appdetails?appids=${encodeURIComponent(String(appId))}&l=ukrainian`;
        const payload = await performJsonFetch<
          Record<string, SteamAppDetailsResponseEntry>
        >(detailUrl, undefined, signal);
        const entry = payload[String(appId)];
        if (entry?.success && entry.data) {
          const d = entry.data;
          enrichedDescription = stripHtml(d.short_description);
          enrichedImageUrl = normalizeHttpsUrl(d.header_image) || fallbackHeader;
          const creators = mergeUniqueStrings(
            d.developers ?? [],
            d.developers?.length ? [] : (d.publishers ?? []),
            3,
          );
          enrichedCreator = creators.join(', ');
          enrichedGenres = mergeUniqueStrings(
            [],
            (d.genres ?? []).map((g) => g.description ?? ''),
            8,
          );
          enrichedYear = extractYear(d.release_date?.date);
          enrichedAgeRating = normalizeAgeRating(d.required_age);
        }
      } catch (err) {
        if (err instanceof ImportFetchError && err.code === 'ABORTED') {
          cancelled = true;
          break;
        }
        // Non-fatal per-game detail fetch failure
      }

      // 2. SteamSpy Tags
      if (!signal?.aborted) {
        try {
          const spyUrl = `${STEAMSPY_API_BASE}?request=appdetails&appid=${encodeURIComponent(String(appId))}`;
          const spyData = await performJsonFetch<SteamSpyResponse>(
            spyUrl,
            undefined,
            signal,
          );
          if (
            spyData.tags &&
            typeof spyData.tags === 'object' &&
            !Array.isArray(spyData.tags)
          ) {
            enrichedSteamTags = Object.entries(spyData.tags)
              .sort((a, b) => Number(b[1]) - Number(a[1]))
              .map(([tagName]) => tagName.trim())
              .filter(Boolean)
              .slice(0, 8);
          }
        } catch (err) {
          if (err instanceof ImportFetchError && err.code === 'ABORTED') {
            cancelled = true;
            break;
          }
          // Non-fatal SteamSpy failure
        }
      }
    }

    if (signal?.aborted) {
      cancelled = true;
      break;
    }

    const now = Date.now();
    if (!existing) {
      const nextId = getNextId(nextItems);
      const created = createBaseMediaItem(
        nextId,
        'GAME',
        title,
        hours > 0 ? 'В процесі' : 'Не грав',
      );
      created.creator = enrichedCreator;
      created.description = enrichedDescription;
      created.imageUrl = enrichedImageUrl;
      created.externalUrl = storeUrl;
      created.steamAppId = appId;
      created.externalIds = upsertExternalId([], 'STEAM', String(appId), storeUrl);
      created.genres = enrichedGenres;
      created.steamTags = enrichedSteamTags;
      created.currentProgress = hours;
      created.hasNoTargetUnits = true;
      created.releaseYear = enrichedYear;
      created.ageRating = enrichedAgeRating;
      created.steamUpdatedAt = now;
      nextItems.push(created);
      added += 1;
    } else {
      // Strictly preserve all local protected fields (reviews, notes, tips, itemTags,
      // isFavorite, isProtected, isSyncProtected, customBg*, eventDate, completionCount)
      const nextProgress =
        hours > existing.currentProgress ? hours : existing.currentProgress;
      const nextStatus =
        existing.status === 'Не грав' && hours > 0 ? 'В процесі' : existing.status;
      const nextGenres =
        enrichedGenres.length > 0
          ? mergeUniqueStrings(existing.genres, enrichedGenres, 12)
          : existing.genres;
      const nextSteamTags =
        enrichedSteamTags.length > 0
          ? mergeUniqueStrings(existing.steamTags, enrichedSteamTags, 12)
          : existing.steamTags;
      const nextExternalIds = upsertExternalId(
        existing.externalIds,
        'STEAM',
        String(appId),
        storeUrl,
      );

      const nextCreator = existing.creator || enrichedCreator;
      const nextDesc = existing.description || enrichedDescription;
      const nextImage = existing.imageUrl || enrichedImageUrl;
      const nextExternalUrl = existing.externalUrl || storeUrl;
      const nextYear = existing.releaseYear ?? enrichedYear;
      const nextAgeRating = existing.ageRating || enrichedAgeRating;
      const nextSteamAppId = existing.steamAppId ?? appId;

      const changed =
        nextProgress !== existing.currentProgress ||
        nextStatus !== existing.status ||
        nextCreator !== existing.creator ||
        nextDesc !== existing.description ||
        nextImage !== existing.imageUrl ||
        nextExternalUrl !== existing.externalUrl ||
        nextYear !== existing.releaseYear ||
        nextAgeRating !== existing.ageRating ||
        nextSteamAppId !== existing.steamAppId ||
        nextGenres.length !== existing.genres.length ||
        nextSteamTags.length !== existing.steamTags.length ||
        nextExternalIds.length !== existing.externalIds.length;

      if (changed) {
        nextItems[matchIdx] = {
          ...existing,
          creator: nextCreator,
          description: nextDesc,
          imageUrl: nextImage,
          externalUrl: nextExternalUrl,
          steamAppId: nextSteamAppId,
          externalIds: nextExternalIds,
          genres: nextGenres,
          steamTags: nextSteamTags,
          status: nextStatus,
          currentProgress: nextProgress,
          releaseYear: nextYear,
          ageRating: nextAgeRating,
          steamUpdatedAt: now,
          updatedAt: now,
        };
        updated += 1;
      } else {
        skipped += 1;
      }
    }
  }

  let nextDb: PlumaTsukiDatabase =
    added > 0 || updated > 0
      ? { ...currentDb, items: nextItems }
      : currentDb;

  if (added > 0 || updated > 0 || !cancelled) {
    nextDb = appendImportActivityLog(
      nextDb,
      'Steam',
      added,
      updated,
      skipped,
      cancelled,
    );
  }

  onProgress?.({
    current: total,
    total,
    currentTitle: '',
    phase: cancelled ? 'cancelled' : 'done',
  });

  return { added, updated, skipped, errors, cancelled, nextDb };
}

// ============================================================================
// 2 & 3. ANIMELIB (strictly ANIME) & MANGALIB (strictly MANGA) BOOKMARKS IMPORT
// ============================================================================

interface CdnLibsBookmarkMedia {
  id?: number;
  slug?: string;
  slug_url?: string;
  name?: string;
  rus_name?: string;
  eng_name?: string;
  summary?: string;
  releaseDate?: string;
  releaseDateString?: string;
  cover?: {
    default?: string;
    thumbnail?: string;
  };
  ageRestriction?: {
    label?: string;
  };
  genres?: Array<{ name?: string }>;
  items_count?: {
    uploaded?: number;
    total?: number;
  };
  episodes_count?: number;
}

interface CdnLibsBookmarkEntry {
  id?: number;
  media_id?: number;
  status?: number | string | { id?: number; name?: string; label?: string };
  folder_id?: number;
  folder?: { id?: number; name?: string };
  progress?: number;
  item?: {
    number?: number | string;
    episode_number?: number | string;
    chapter_number?: number | string;
  };
  media?: CdnLibsBookmarkMedia;
}

interface CdnLibsBookmarksResponse {
  data?: CdnLibsBookmarkEntry[];
  meta?: {
    current_page?: number;
    last_page?: number;
    has_next_page?: boolean;
  };
  links?: {
    next?: string | null;
  };
}

function mapAnimeLibBookmarkStatus(entry: CdnLibsBookmarkEntry): string {
  const rawStatus = entry.status;
  const rawFolder = entry.folder?.name;
  const statusId =
    typeof rawStatus === 'number'
      ? rawStatus
      : typeof rawStatus === 'object' && rawStatus !== null
        ? rawStatus.id
        : entry.folder_id ?? entry.folder?.id;

  const statusName = (
    typeof rawStatus === 'string'
      ? rawStatus
      : typeof rawStatus === 'object' && rawStatus !== null
        ? (rawStatus.name ?? rawStatus.label ?? '')
        : (rawFolder ?? '')
  )
    .trim()
    .toLowerCase();

  if (statusName) {
    if (statusName.includes('смотр') || statusName.includes('watch') || statusName.includes('дивлюсь')) {
      return 'Дивлюсь';
    }
    if (statusName.includes('просмотр') || statusName.includes('complet') || statusName.includes('переглянуто')) {
      return 'Переглянуто';
    }
    if (statusName.includes('план') || statusName.includes('plan')) {
      return 'Заплановано';
    }
    if (statusName.includes('отлож') || statusName.includes('пауз') || statusName.includes('hold')) {
      return 'На паузі';
    }
    if (statusName.includes('брош') || statusName.includes('drop') || statusName.includes('кинуто')) {
      return 'Кинуто';
    }
  }

  // Standard AnimeLib folder IDs (21..25) and legacy 1..5 IDs
  switch (statusId) {
    case 21:
    case 1:
      return 'Дивлюсь';
    case 22:
    case 4:
      return 'Переглянуто';
    case 23:
    case 2:
      return 'Заплановано';
    case 24:
    case 5:
      return 'На паузі';
    case 25:
    case 3:
      return 'Кинуто';
    default:
      return 'Заплановано';
  }
}

function mapMangaLibBookmarkStatus(entry: CdnLibsBookmarkEntry): string {
  const rawStatus = entry.status;
  const rawFolder = entry.folder?.name;
  const statusId =
    typeof rawStatus === 'number'
      ? rawStatus
      : typeof rawStatus === 'object' && rawStatus !== null
        ? rawStatus.id
        : entry.folder_id ?? entry.folder?.id;

  const statusName = (
    typeof rawStatus === 'string'
      ? rawStatus
      : typeof rawStatus === 'object' && rawStatus !== null
        ? (rawStatus.name ?? rawStatus.label ?? '')
        : (rawFolder ?? '')
  )
    .trim()
    .toLowerCase();

  if (statusName) {
    if (statusName.includes('чита') && !statusName.includes('прочита')) {
      return 'Читаю';
    }
    if (statusName.includes('read') && !statusName.includes('completed')) {
      return 'Читаю';
    }
    if (statusName.includes('прочита') || statusName.includes('complet')) {
      return 'Прочитано';
    }
    if (statusName.includes('план') || statusName.includes('plan')) {
      return 'Заплановано';
    }
    if (statusName.includes('отлож') || statusName.includes('відкладено') || statusName.includes('пауз') || statusName.includes('hold')) {
      return 'Відкладено';
    }
    if (statusName.includes('брош') || statusName.includes('drop') || statusName.includes('кинуто')) {
      return 'Кинуто';
    }
  }

  switch (statusId) {
    case 1:
      return 'Читаю';
    case 2:
      return 'Заплановано';
    case 3:
      return 'Кинуто';
    case 4:
      return 'Прочитано';
    case 5:
      return 'Відкладено';
    default:
      return 'Заплановано';
  }
}

function extractBookmarkProgress(entry: CdnLibsBookmarkEntry): number {
  const raw =
    entry.progress ??
    entry.item?.episode_number ??
    entry.item?.chapter_number ??
    entry.item?.number;
  if (typeof raw === 'number' && Number.isFinite(raw) && raw > 0) {
    return Math.round(raw);
  }
  if (typeof raw === 'string') {
    const parsed = Number.parseFloat(raw);
    if (Number.isFinite(parsed) && parsed > 0) {
      return Math.round(parsed);
    }
  }
  return 0;
}

function findMatchingCdnLibsItem(
  items: readonly MediaItem[],
  mediaType: 'ANIME' | 'MANGA',
  platform: 'ANIMELIB' | 'MANGALIB',
  prefixedId: string,
  rawId: string,
  slug: string,
  title: string,
): number {
  const byExternalId = items.findIndex(
    (item) =>
      item.mediaType === mediaType &&
      item.externalIds.some(
        (ext) =>
          ext.platform.toUpperCase() === platform &&
          (ext.externalId === prefixedId ||
            ext.externalId === rawId ||
            (slug && ext.externalId === slug)),
      ),
  );
  if (byExternalId >= 0) return byExternalId;

  const normalized = normalizeTitleKey(title);
  if (!normalized) return -1;
  return items.findIndex(
    (item) =>
      item.mediaType === mediaType && normalizeTitleKey(item.title) === normalized,
  );
}

export async function importAnimeLibBookmarks(
  options: ImportLibraryOptions,
): Promise<ImportLibraryResult> {
  const { settings, currentDb, signal, onProgress } = options;
  const errors: string[] = [];
  let added = 0;
  let updated = 0;
  let skipped = 0;
  let cancelled = false;

  const token = (settings.animelibToken || settings.cdnlibsToken || '').trim();
  if (!token) {
    errors.push(
      'AnimeLib: Bearer token is missing. Paste a token or sign in via Electron window in Settings.',
    );
    return { added, updated, skipped, errors, cancelled, nextDb: currentDb };
  }

  // Strictly AnimeLib headers ('Site-Id': '5') — NEVER MangaLib
  const headers: Record<string, string> = {
    'Site-Id': '5',
    Accept: 'application/json',
    Authorization: `Bearer ${token}`,
  };

  onProgress?.({ current: 0, total: 0, currentTitle: '', phase: 'connecting' });

  const allBookmarks: CdnLibsBookmarkEntry[] = [];
  try {
    for (let page = 1; page <= MAX_BOOKMARK_PAGES; page++) {
      if (signal?.aborted) {
        cancelled = true;
        break;
      }

      onProgress?.({
        current: allBookmarks.length,
        total: allBookmarks.length,
        currentTitle: `AnimeLib — page ${page}`,
        phase: 'fetching_list',
      });

      const url = `${CDNLIBS_API_BASE}/bookmarks?page=${page}`;
      const resp = await performJsonFetch<CdnLibsBookmarksResponse>(
        url,
        headers,
        signal,
      );
      const batch = Array.isArray(resp.data) ? resp.data : [];
      if (batch.length === 0) break;
      allBookmarks.push(...batch);

      const hasNext =
        resp.meta?.has_next_page === true ||
        Boolean(resp.links?.next) ||
        (typeof resp.meta?.last_page === 'number' && page < resp.meta.last_page);
      if (!hasNext) break;
    }
  } catch (err) {
    if (err instanceof ImportFetchError && err.code === 'ABORTED') {
      cancelled = true;
      onProgress?.({ current: 0, total: 0, currentTitle: '', phase: 'cancelled' });
      return { added, updated, skipped, errors, cancelled, nextDb: currentDb };
    }
    errors.push(formatErrorReason(err, 'AnimeLib'));
    return { added, updated, skipped, errors, cancelled, nextDb: currentDb };
  }

  if (cancelled) {
    onProgress?.({ current: 0, total: 0, currentTitle: '', phase: 'cancelled' });
    return { added, updated, skipped, errors, cancelled, nextDb: currentDb };
  }

  const nextItems = [...currentDb.items];
  const total = allBookmarks.length;

  for (let i = 0; i < allBookmarks.length; i++) {
    if (signal?.aborted) {
      cancelled = true;
      break;
    }

    const entry = allBookmarks[i];
    const media = entry.media;
    const rawNumericId = media?.id ?? entry.media_id ?? entry.id;
    const rawIdStr = rawNumericId !== undefined ? String(rawNumericId) : '';
    const slug = (media?.slug_url || media?.slug || rawIdStr).trim();
    const title = (
      media?.rus_name ||
      media?.name ||
      media?.eng_name ||
      ''
    ).trim();

    if (!title || !rawIdStr) {
      skipped += 1;
      continue;
    }

    onProgress?.({
      current: i + 1,
      total,
      currentTitle: title,
      phase: 'merging',
    });

    const prefixedExternalId = `animelib:${rawIdStr}`;
    const externalUrl = `https://anilib.me/ru/anime/${encodeURIComponent(slug)}`;
    const mappedStatus = mapAnimeLibBookmarkStatus(entry);
    const importedProgress = extractBookmarkProgress(entry);
    const totalEpisodes =
      media?.items_count?.total ??
      media?.items_count?.uploaded ??
      media?.episodes_count ??
      0;
    const imageUrl = normalizeHttpsUrl(
      media?.cover?.default ?? media?.cover?.thumbnail,
    );
    const description = stripHtml(media?.summary);
    const releaseYear = extractYear(
      media?.releaseDateString ?? media?.releaseDate,
    );
    const ageRating = normalizeAgeRating(media?.ageRestriction?.label);
    const genres = mergeUniqueStrings(
      [],
      (media?.genres ?? []).map((g) => g.name ?? ''),
      8,
    );

    const matchIdx = findMatchingCdnLibsItem(
      nextItems,
      'ANIME',
      'ANIMELIB',
      prefixedExternalId,
      rawIdStr,
      slug,
      title,
    );
    const existing = matchIdx >= 0 ? nextItems[matchIdx] : null;

    if (existing?.isSyncProtected) {
      skipped += 1;
      continue;
    }

    const now = Date.now();
    if (!existing) {
      const nextId = getNextId(nextItems);
      const created = createBaseMediaItem(nextId, 'ANIME', title, mappedStatus);
      created.description = description;
      created.imageUrl = imageUrl;
      created.externalUrl = externalUrl;
      created.externalIds = upsertExternalId(
        [],
        'ANIMELIB',
        prefixedExternalId,
        externalUrl,
      );
      created.genres = genres;
      created.currentProgress =
        mappedStatus === 'Переглянуто' && importedProgress === 0 && totalEpisodes > 0
          ? totalEpisodes
          : importedProgress;
      created.totalProgress = totalEpisodes > 0 ? totalEpisodes : 0;
      created.hasNoTargetUnits = totalEpisodes <= 0;
      created.releaseYear = releaseYear;
      created.ageRating = ageRating;
      nextItems.push(created);
      added += 1;
    } else {
      const nextProgress =
        importedProgress > existing.currentProgress
          ? importedProgress
          : existing.currentProgress;
      const nextTotal =
        existing.totalProgress > 0
          ? existing.totalProgress
          : totalEpisodes > 0
            ? totalEpisodes
            : 0;
      const nextStatus = mappedStatus || existing.status;
      const nextDesc = existing.description || description;
      const nextImage = existing.imageUrl || imageUrl;
      const nextExternalUrl = existing.externalUrl || externalUrl;
      const nextYear = existing.releaseYear ?? releaseYear;
      const nextAgeRating = existing.ageRating || ageRating;
      const nextGenres =
        genres.length > 0
          ? mergeUniqueStrings(existing.genres, genres, 12)
          : existing.genres;
      const nextExternalIds = upsertExternalId(
        existing.externalIds,
        'ANIMELIB',
        prefixedExternalId,
        externalUrl,
      );

      const changed =
        nextProgress !== existing.currentProgress ||
        nextTotal !== existing.totalProgress ||
        nextStatus !== existing.status ||
        nextDesc !== existing.description ||
        nextImage !== existing.imageUrl ||
        nextExternalUrl !== existing.externalUrl ||
        nextYear !== existing.releaseYear ||
        nextAgeRating !== existing.ageRating ||
        nextGenres.length !== existing.genres.length ||
        nextExternalIds.length !== existing.externalIds.length;

      if (changed) {
        nextItems[matchIdx] = {
          ...existing,
          description: nextDesc,
          imageUrl: nextImage,
          externalUrl: nextExternalUrl,
          externalIds: nextExternalIds,
          genres: nextGenres,
          status: nextStatus,
          currentProgress: nextProgress,
          totalProgress: nextTotal,
          hasNoTargetUnits: nextTotal <= 0 ? existing.hasNoTargetUnits : false,
          releaseYear: nextYear,
          ageRating: nextAgeRating,
          updatedAt: now,
        };
        updated += 1;
      } else {
        skipped += 1;
      }
    }
  }

  let nextDb: PlumaTsukiDatabase =
    added > 0 || updated > 0
      ? { ...currentDb, items: nextItems }
      : currentDb;

  if (added > 0 || updated > 0 || !cancelled) {
    nextDb = appendImportActivityLog(
      nextDb,
      'AnimeLib',
      added,
      updated,
      skipped,
      cancelled,
    );
  }

  onProgress?.({
    current: total,
    total,
    currentTitle: '',
    phase: cancelled ? 'cancelled' : 'done',
  });

  return { added, updated, skipped, errors, cancelled, nextDb };
}

export async function importMangaLibBookmarks(
  options: ImportLibraryOptions,
): Promise<ImportLibraryResult> {
  const { settings, currentDb, signal, onProgress } = options;
  const errors: string[] = [];
  let added = 0;
  let updated = 0;
  let skipped = 0;
  let cancelled = false;

  const token = (settings.mangalibToken || settings.cdnlibsToken || '').trim();
  if (!token) {
    errors.push(
      'MangaLib: Bearer token is missing. Paste a token or sign in via Electron window in Settings.',
    );
    return { added, updated, skipped, errors, cancelled, nextDb: currentDb };
  }

  // Strictly NO Site-Id: 5 header for MangaLib — strictly MANGA only
  const headers: Record<string, string> = {
    Accept: 'application/json',
    Authorization: `Bearer ${token}`,
  };

  onProgress?.({ current: 0, total: 0, currentTitle: '', phase: 'connecting' });

  const allBookmarks: CdnLibsBookmarkEntry[] = [];
  try {
    for (let page = 1; page <= MAX_BOOKMARK_PAGES; page++) {
      if (signal?.aborted) {
        cancelled = true;
        break;
      }

      onProgress?.({
        current: allBookmarks.length,
        total: allBookmarks.length,
        currentTitle: `MangaLib — page ${page}`,
        phase: 'fetching_list',
      });

      const url = `${CDNLIBS_API_BASE}/bookmarks?site_id[]=1&site_id[]=4&site_id[]=2&page=${page}`;
      const resp = await performJsonFetch<CdnLibsBookmarksResponse>(
        url,
        headers,
        signal,
      );
      const batch = Array.isArray(resp.data) ? resp.data : [];
      if (batch.length === 0) break;
      allBookmarks.push(...batch);

      const hasNext =
        resp.meta?.has_next_page === true ||
        Boolean(resp.links?.next) ||
        (typeof resp.meta?.last_page === 'number' && page < resp.meta.last_page);
      if (!hasNext) break;
    }
  } catch (err) {
    if (err instanceof ImportFetchError && err.code === 'ABORTED') {
      cancelled = true;
      onProgress?.({ current: 0, total: 0, currentTitle: '', phase: 'cancelled' });
      return { added, updated, skipped, errors, cancelled, nextDb: currentDb };
    }
    errors.push(formatErrorReason(err, 'MangaLib'));
    return { added, updated, skipped, errors, cancelled, nextDb: currentDb };
  }

  if (cancelled) {
    onProgress?.({ current: 0, total: 0, currentTitle: '', phase: 'cancelled' });
    return { added, updated, skipped, errors, cancelled, nextDb: currentDb };
  }

  const nextItems = [...currentDb.items];
  const total = allBookmarks.length;

  for (let i = 0; i < allBookmarks.length; i++) {
    if (signal?.aborted) {
      cancelled = true;
      break;
    }

    const entry = allBookmarks[i];
    const media = entry.media;
    const rawNumericId = media?.id ?? entry.media_id ?? entry.id;
    const rawIdStr = rawNumericId !== undefined ? String(rawNumericId) : '';
    const slug = (media?.slug_url || media?.slug || rawIdStr).trim();
    const title = (
      media?.rus_name ||
      media?.name ||
      media?.eng_name ||
      ''
    ).trim();

    if (!title || !rawIdStr) {
      skipped += 1;
      continue;
    }

    onProgress?.({
      current: i + 1,
      total,
      currentTitle: title,
      phase: 'merging',
    });

    const prefixedExternalId = `mangalib:${rawIdStr}`;
    const externalUrl = `https://mangalib.me/ru/manga/${encodeURIComponent(slug)}`;
    const mappedStatus = mapMangaLibBookmarkStatus(entry);
    const importedProgress = extractBookmarkProgress(entry);
    const totalChapters =
      media?.items_count?.uploaded ?? media?.items_count?.total ?? 0;
    const imageUrl = normalizeHttpsUrl(
      media?.cover?.default ?? media?.cover?.thumbnail,
    );
    const description = stripHtml(media?.summary);
    const releaseYear = extractYear(
      media?.releaseDateString ?? media?.releaseDate,
    );
    const ageRating = normalizeAgeRating(media?.ageRestriction?.label);
    const genres = mergeUniqueStrings(
      [],
      (media?.genres ?? []).map((g) => g.name ?? ''),
      8,
    );

    const matchIdx = findMatchingCdnLibsItem(
      nextItems,
      'MANGA',
      'MANGALIB',
      prefixedExternalId,
      rawIdStr,
      slug,
      title,
    );
    const existing = matchIdx >= 0 ? nextItems[matchIdx] : null;

    if (existing?.isSyncProtected) {
      skipped += 1;
      continue;
    }

    const now = Date.now();
    if (!existing) {
      const nextId = getNextId(nextItems);
      const created = createBaseMediaItem(nextId, 'MANGA', title, mappedStatus);
      created.description = description;
      created.imageUrl = imageUrl;
      created.externalUrl = externalUrl;
      created.externalIds = upsertExternalId(
        [],
        'MANGALIB',
        prefixedExternalId,
        externalUrl,
      );
      created.genres = genres;
      created.currentProgress =
        mappedStatus === 'Прочитано' && importedProgress === 0 && totalChapters > 0
          ? totalChapters
          : importedProgress;
      created.totalProgress = totalChapters > 0 ? totalChapters : 0;
      created.hasNoTargetUnits = totalChapters <= 0;
      created.releaseYear = releaseYear;
      created.ageRating = ageRating;
      nextItems.push(created);
      added += 1;
    } else {
      const nextProgress =
        importedProgress > existing.currentProgress
          ? importedProgress
          : existing.currentProgress;
      const nextTotal =
        existing.totalProgress > 0
          ? existing.totalProgress
          : totalChapters > 0
            ? totalChapters
            : 0;
      const nextStatus = mappedStatus || existing.status;
      const nextDesc = existing.description || description;
      const nextImage = existing.imageUrl || imageUrl;
      const nextExternalUrl = existing.externalUrl || externalUrl;
      const nextYear = existing.releaseYear ?? releaseYear;
      const nextAgeRating = existing.ageRating || ageRating;
      const nextGenres =
        genres.length > 0
          ? mergeUniqueStrings(existing.genres, genres, 12)
          : existing.genres;
      const nextExternalIds = upsertExternalId(
        existing.externalIds,
        'MANGALIB',
        prefixedExternalId,
        externalUrl,
      );

      const changed =
        nextProgress !== existing.currentProgress ||
        nextTotal !== existing.totalProgress ||
        nextStatus !== existing.status ||
        nextDesc !== existing.description ||
        nextImage !== existing.imageUrl ||
        nextExternalUrl !== existing.externalUrl ||
        nextYear !== existing.releaseYear ||
        nextAgeRating !== existing.ageRating ||
        nextGenres.length !== existing.genres.length ||
        nextExternalIds.length !== existing.externalIds.length;

      if (changed) {
        nextItems[matchIdx] = {
          ...existing,
          description: nextDesc,
          imageUrl: nextImage,
          externalUrl: nextExternalUrl,
          externalIds: nextExternalIds,
          genres: nextGenres,
          status: nextStatus,
          currentProgress: nextProgress,
          totalProgress: nextTotal,
          hasNoTargetUnits: nextTotal <= 0 ? existing.hasNoTargetUnits : false,
          releaseYear: nextYear,
          ageRating: nextAgeRating,
          updatedAt: now,
        };
        updated += 1;
      } else {
        skipped += 1;
      }
    }
  }

  let nextDb: PlumaTsukiDatabase =
    added > 0 || updated > 0
      ? { ...currentDb, items: nextItems }
      : currentDb;

  if (added > 0 || updated > 0 || !cancelled) {
    nextDb = appendImportActivityLog(
      nextDb,
      'MangaLib',
      added,
      updated,
      skipped,
      cancelled,
    );
  }

  onProgress?.({
    current: total,
    total,
    currentTitle: '',
    phase: cancelled ? 'cancelled' : 'done',
  });

  return { added, updated, skipped, errors, cancelled, nextDb };
}

export async function runBulkLibraryImport(
  provider: ImportProvider,
  options: ImportLibraryOptions,
): Promise<ImportLibraryResult> {
  switch (provider) {
    case 'steam':
      return importSteamLibrary(options);
    case 'animelib':
      return importAnimeLibBookmarks(options);
    case 'mangalib':
      return importMangaLibBookmarks(options);
  }
}
