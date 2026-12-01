import {
  hasElectronNetBridge,
  type ElectronNetFetchOptions,
  type ElectronNetFetchResponse,
} from '../types/electron';
import type { MediaType } from '../types/media';

export { hasElectronNetBridge };
export type { ElectronNetFetchOptions, ElectronNetFetchResponse };

export type MetadataSource =
  | 'steam'
  | 'animelib'
  | 'mangalib'
  | 'tmdb'
  | 'google_books'
  | 'open_library';

export interface MetadataSearchResult {
  externalId: string;
  externalUrl?: string;
  source: MetadataSource;
  mediaType: MediaType;
  title: string;
  originalTitle?: string;
  creator?: string;
  description?: string;
  imageUrl?: string;
  releaseYear?: number;
  totalProgress?: number; // pages, episodes, chapters, or minutes
  genres?: string[];
  ageRating?: string;
  steamAppId?: string;
}

export interface MetadataSearchContext {
  tmdbApiKey?: string;
  steamApiKey?: string;
  cdnlibsToken?: string;
  animelibToken?: string;
  mangalibToken?: string;
}

export type MetadataSearchErrorCode =
  | 'MISSING_API_KEY'
  | 'CORS_BLOCKED'
  | 'NETWORK_ERROR'
  | 'HTTP_ERROR'
  | 'INVALID_QUERY';

export class MetadataSearchError extends Error {
  readonly code: MetadataSearchErrorCode;
  readonly source: MetadataSource;
  readonly status?: number;

  constructor(
    code: MetadataSearchErrorCode,
    source: MetadataSource,
    message: string,
    status?: number,
  ) {
    super(message);
    this.name = 'MetadataSearchError';
    this.code = code;
    this.source = source;
    this.status = status;
  }
}

export interface MetadataSearchResponse {
  results: MetadataSearchResult[];
  source: MetadataSource;
  fallbackUsed?: boolean;
  corsWarning?: boolean;
}

const FETCH_TIMEOUT_MS = 12000;
const TMDB_API_BASE = 'https://api.themoviedb.org/3';
const TMDB_IMAGE_BASE = 'https://image.tmdb.org/t/p/w500';
const CDNLIBS_API_BASE = 'https://api.cdnlibs.org/api';
const STEAM_STORE_BASE = 'https://store.steampowered.com';

export function getPrimarySourceForMediaType(mediaType: MediaType): MetadataSource {
  switch (mediaType) {
    case 'BOOK':
      return 'google_books';
    case 'MOVIE':
    case 'SERIES':
      return 'tmdb';
    case 'ANIME':
      return 'animelib';
    case 'MANGA':
      return 'mangalib';
    case 'GAME':
      return 'steam';
  }
}

export function getSourceDisplayName(source: MetadataSource): string {
  switch (source) {
    case 'steam':
      return 'Steam';
    case 'animelib':
      return 'AnimeLib';
    case 'mangalib':
      return 'MangaLib';
    case 'tmdb':
      return 'TMDB';
    case 'google_books':
      return 'Google Books';
    case 'open_library':
      return 'Open Library';
  }
}

export function getExternalPlatformName(source: MetadataSource): string {
  switch (source) {
    case 'steam':
      return 'STEAM';
    case 'animelib':
      return 'ANIMELIB';
    case 'mangalib':
      return 'MANGALIB';
    case 'tmdb':
      return 'TMDB';
    case 'google_books':
      return 'GOOGLE_BOOKS';
    case 'open_library':
      return 'OPEN_LIBRARY';
  }
}

function stripHtml(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const cleaned = raw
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
  return cleaned || undefined;
}

function extractYear(raw: unknown): number | undefined {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    const rounded = Math.trunc(raw);
    if (rounded >= 1800 && rounded <= 2100) return rounded;
    return undefined;
  }
  if (typeof raw !== 'string') return undefined;
  const match = raw.match(/\b(1[89]\d{2}|20\d{2}|2100)\b/);
  if (!match) return undefined;
  return Number.parseInt(match[1], 10);
}

function normalizeHttpsUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  if (trimmed.startsWith('http://')) {
    return `https://${trimmed.slice('http://'.length)}`;
  }
  if (trimmed.startsWith('https://')) {
    return trimmed;
  }
  if (trimmed.startsWith('//')) {
    return `https:${trimmed}`;
  }
  return undefined;
}

function normalizeAgeRating(raw: unknown): string | undefined {
  if (raw === null || raw === undefined) return undefined;
  const str = String(raw).trim().toUpperCase();
  if (!str) return undefined;

  const numMatch = str.match(/(\d{1,2})/);
  if (numMatch) {
    const age = Number.parseInt(numMatch[1], 10);
    if (age >= 18) return '18+';
    if (age >= 16) return '16+';
    if (age >= 12) return '12+';
    if (age >= 6) return '6+';
    return '0+';
  }

  if (str === 'R' || str === 'NC-17' || str === 'RX' || str === 'M' || str === 'AO') {
    return '18+';
  }
  if (str === 'PG-13' || str === 'TV-14' || str === 'T') {
    return '12+';
  }
  if (str === 'PG' || str === 'TV-PG') {
    return '6+';
  }
  if (str === 'G' || str === 'TV-G' || str === 'E') {
    return '0+';
  }
  return undefined;
}

function dedupeStrings(values: Array<string | undefined | null>, max = 8): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const val of values) {
    if (typeof val !== 'string') continue;
    const trimmed = val.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(trimmed);
    if (out.length >= max) break;
  }
  return out;
}

async function performJsonFetch<T>(
  url: string,
  source: MetadataSource,
  headers?: Record<string, string>,
): Promise<T> {
  if (hasElectronNetBridge() && window.electronAPI?.netFetch) {
    let res: ElectronNetFetchResponse;
    try {
      res = await window.electronAPI.netFetch(url, {
        method: 'GET',
        headers,
        timeoutMs: FETCH_TIMEOUT_MS,
      });
    } catch (err) {
      throw new MetadataSearchError(
        'NETWORK_ERROR',
        source,
        err instanceof Error ? err.message : 'Network request failed',
      );
    }

    if (!res.ok) {
      throw new MetadataSearchError(
        'HTTP_ERROR',
        source,
        `HTTP ${res.status}${res.statusText ? ` ${res.statusText}` : ''}`,
        res.status,
      );
    }

    return JSON.parse(res.text) as T;
  }

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    const response = await fetch(url, {
      method: 'GET',
      headers,
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new MetadataSearchError(
        'HTTP_ERROR',
        source,
        `HTTP ${response.status} ${response.statusText}`,
        response.status,
      );
    }

    return (await response.json()) as T;
  } catch (err) {
    if (err instanceof MetadataSearchError) {
      throw err;
    }
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new MetadataSearchError('NETWORK_ERROR', source, 'Request timed out');
    }
    // Browser fetch throws TypeError on CORS block or network drop
    const corsLikely =
      source === 'steam' || source === 'animelib' || source === 'mangalib';
    throw new MetadataSearchError(
      corsLikely ? 'CORS_BLOCKED' : 'NETWORK_ERROR',
      source,
      err instanceof Error ? err.message : 'Failed to fetch',
    );
  } finally {
    window.clearTimeout(timer);
  }
}

// ============================================================================
// 1. BOOK — Google Books API (Primary) + Open Library (Fallback)
// ============================================================================

interface GoogleBooksVolumeInfo {
  title?: string;
  subtitle?: string;
  authors?: string[];
  description?: string;
  publishedDate?: string;
  pageCount?: number;
  categories?: string[];
  infoLink?: string;
  canonicalVolumeLink?: string;
  imageLinks?: {
    thumbnail?: string;
    smallThumbnail?: string;
  };
}

interface GoogleBooksResponse {
  items?: Array<{
    id?: string;
    volumeInfo?: GoogleBooksVolumeInfo;
  }>;
}

interface OpenLibraryResponse {
  docs?: Array<{
    key?: string;
    title?: string;
    author_name?: string[];
    first_publish_year?: number;
    number_of_pages_median?: number;
    subject?: string[];
    cover_i?: number;
  }>;
}

async function searchGoogleBooks(query: string): Promise<MetadataSearchResult[]> {
  const url = `https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(query)}&maxResults=12`;
  const data = await performJsonFetch<GoogleBooksResponse>(url, 'google_books');
  const items = Array.isArray(data.items) ? data.items : [];

  const results: MetadataSearchResult[] = [];
  for (const item of items) {
    const info = item.volumeInfo;
    if (!item.id || !info?.title) continue;

    const rawCategories = Array.isArray(info.categories)
      ? info.categories.flatMap((c) => c.split('/').map((part) => part.trim()))
      : [];

    const imageUrl = normalizeHttpsUrl(
      info.imageLinks?.thumbnail ?? info.imageLinks?.smallThumbnail,
    );

    results.push({
      externalId: item.id,
      externalUrl:
        normalizeHttpsUrl(info.infoLink ?? info.canonicalVolumeLink) ??
        `https://books.google.com/books?id=${encodeURIComponent(item.id)}`,
      source: 'google_books',
      mediaType: 'BOOK',
      title: info.title.trim(),
      originalTitle: info.subtitle?.trim() || undefined,
      creator: Array.isArray(info.authors) ? info.authors.join(', ') : undefined,
      description: stripHtml(info.description),
      imageUrl,
      releaseYear: extractYear(info.publishedDate),
      totalProgress:
        typeof info.pageCount === 'number' && info.pageCount > 0
          ? info.pageCount
          : undefined,
      genres: dedupeStrings(rawCategories, 6),
    });
  }

  return results;
}

async function searchOpenLibrary(query: string): Promise<MetadataSearchResult[]> {
  const url = `https://openlibrary.org/search.json?q=${encodeURIComponent(query)}&limit=10`;
  const data = await performJsonFetch<OpenLibraryResponse>(url, 'open_library');
  const docs = Array.isArray(data.docs) ? data.docs : [];

  const results: MetadataSearchResult[] = [];
  for (const doc of docs) {
    if (!doc.key || !doc.title) continue;
    const cleanId = doc.key.replace(/^\/works\//, '');
    results.push({
      externalId: cleanId,
      externalUrl: `https://openlibrary.org${doc.key}`,
      source: 'open_library',
      mediaType: 'BOOK',
      title: doc.title.trim(),
      creator: Array.isArray(doc.author_name)
        ? doc.author_name.slice(0, 3).join(', ')
        : undefined,
      imageUrl:
        typeof doc.cover_i === 'number' && doc.cover_i > 0
          ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-M.jpg`
          : undefined,
      releaseYear: extractYear(doc.first_publish_year),
      totalProgress:
        typeof doc.number_of_pages_median === 'number' &&
        doc.number_of_pages_median > 0
          ? doc.number_of_pages_median
          : undefined,
      genres: Array.isArray(doc.subject) ? dedupeStrings(doc.subject, 5) : undefined,
    });
  }

  return results;
}

async function searchBooks(query: string): Promise<MetadataSearchResponse> {
  let primaryError: unknown = null;
  try {
    const primary = await searchGoogleBooks(query);
    if (primary.length > 0) {
      return { results: primary, source: 'google_books', fallbackUsed: false };
    }
  } catch (err) {
    primaryError = err;
  }

  try {
    const fallback = await searchOpenLibrary(query);
    return { results: fallback, source: 'open_library', fallbackUsed: true };
  } catch (fallbackErr) {
    if (primaryError instanceof MetadataSearchError) {
      throw primaryError;
    }
    throw fallbackErr;
  }
}

// ============================================================================
// 2. MOVIE & SERIES — TMDB API (uk-UA)
// ============================================================================

interface TmdbSearchItem {
  id?: number;
  title?: string;
  original_title?: string;
  name?: string;
  original_name?: string;
  overview?: string;
  poster_path?: string | null;
  release_date?: string;
  first_air_date?: string;
}

interface TmdbSearchResponse {
  results?: TmdbSearchItem[];
}

interface TmdbDetailResponse {
  id?: number;
  title?: string;
  original_title?: string;
  name?: string;
  original_name?: string;
  overview?: string;
  poster_path?: string | null;
  release_date?: string;
  first_air_date?: string;
  runtime?: number | null;
  number_of_episodes?: number | null;
  genres?: Array<{ id?: number; name?: string }>;
  created_by?: Array<{ name?: string }>;
  credits?: {
    crew?: Array<{ name?: string; job?: string }>;
  };
}

async function searchTmdb(
  query: string,
  mediaType: 'MOVIE' | 'SERIES',
  ctx: MetadataSearchContext,
): Promise<MetadataSearchResponse> {
  const apiKey = ctx.tmdbApiKey?.trim();
  if (!apiKey) {
    throw new MetadataSearchError(
      'MISSING_API_KEY',
      'tmdb',
      'TMDB API key is not configured',
    );
  }

  const endpoint = mediaType === 'MOVIE' ? 'search/movie' : 'search/tv';
  const url = `${TMDB_API_BASE}/${endpoint}?api_key=${encodeURIComponent(apiKey)}&language=uk-UA&query=${encodeURIComponent(query)}`;
  const data = await performJsonFetch<TmdbSearchResponse>(url, 'tmdb');
  const rawList = Array.isArray(data.results) ? data.results.slice(0, 12) : [];

  const results: MetadataSearchResult[] = [];
  for (const item of rawList) {
    if (!item.id) continue;
    const title = (mediaType === 'MOVIE' ? item.title : item.name)?.trim();
    if (!title) continue;
    const originalTitle = (
      mediaType === 'MOVIE' ? item.original_title : item.original_name
    )?.trim();
    const dateStr =
      mediaType === 'MOVIE' ? item.release_date : item.first_air_date;

    results.push({
      externalId: String(item.id),
      externalUrl: `https://www.themoviedb.org/${mediaType === 'MOVIE' ? 'movie' : 'tv'}/${item.id}`,
      source: 'tmdb',
      mediaType,
      title,
      originalTitle:
        originalTitle && originalTitle !== title ? originalTitle : undefined,
      description: item.overview?.trim() || undefined,
      imageUrl: item.poster_path ? `${TMDB_IMAGE_BASE}${item.poster_path}` : undefined,
      releaseYear: extractYear(dateStr),
    });
  }

  return { results, source: 'tmdb' };
}

async function fetchTmdbDetails(
  result: MetadataSearchResult,
  ctx: MetadataSearchContext,
): Promise<MetadataSearchResult> {
  const apiKey = ctx.tmdbApiKey?.trim();
  if (!apiKey) return result;

  const isMovie = result.mediaType === 'MOVIE';
  const kind = isMovie ? 'movie' : 'tv';
  const url = `${TMDB_API_BASE}/${kind}/${encodeURIComponent(result.externalId)}?api_key=${encodeURIComponent(apiKey)}&language=uk-UA&append_to_response=credits`;

  const detail = await performJsonFetch<TmdbDetailResponse>(url, 'tmdb');
  const genres = Array.isArray(detail.genres)
    ? dedupeStrings(detail.genres.map((g) => g.name), 8)
    : result.genres;

  let creator = result.creator;
  if (isMovie) {
    const directors = Array.isArray(detail.credits?.crew)
      ? detail.credits!.crew
          .filter((member) => member.job === 'Director')
          .map((member) => member.name)
      : [];
    const dedupedDirectors = dedupeStrings(directors, 3);
    if (dedupedDirectors.length > 0) {
      creator = dedupedDirectors.join(', ');
    }
  } else {
    const creators = Array.isArray(detail.created_by)
      ? dedupeStrings(detail.created_by.map((c) => c.name), 3)
      : [];
    if (creators.length > 0) {
      creator = creators.join(', ');
    }
  }

  const totalProgress = isMovie
    ? typeof detail.runtime === 'number' && detail.runtime > 0
      ? detail.runtime
      : result.totalProgress
    : typeof detail.number_of_episodes === 'number' &&
        detail.number_of_episodes > 0
      ? detail.number_of_episodes
      : result.totalProgress;

  return {
    ...result,
    title: (isMovie ? detail.title : detail.name)?.trim() || result.title,
    description: detail.overview?.trim() || result.description,
    imageUrl: detail.poster_path
      ? `${TMDB_IMAGE_BASE}${detail.poster_path}`
      : result.imageUrl,
    releaseYear:
      extractYear(isMovie ? detail.release_date : detail.first_air_date) ??
      result.releaseYear,
    creator,
    totalProgress,
    genres,
  };
}

// ============================================================================
// 3. ANIME — AnimeLib ONLY (strictly /api/anime + Site-Id: 5)
// ============================================================================

interface CdnLibsNamedEntity {
  id?: number;
  name?: string;
}

interface AnimeLibItem {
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
  genres?: CdnLibsNamedEntity[];
  tags?: CdnLibsNamedEntity[];
  studios?: CdnLibsNamedEntity[];
  items_count?: {
    uploaded?: number;
    total?: number;
  };
  episodes_count?: number;
}

interface AnimeLibListResponse {
  data?: AnimeLibItem[];
}

interface AnimeLibDetailResponse {
  data?: AnimeLibItem;
}

interface AnimeLibEpisodesResponse {
  data?: Array<{ id?: number }>;
}

function buildAnimeLibHeaders(ctx: MetadataSearchContext): Record<string, string> {
  const headers: Record<string, string> = {
    'Site-Id': '5',
    Accept: 'application/json',
  };
  const token = (ctx.animelibToken || ctx.cdnlibsToken || '').trim();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

async function searchAnimeLib(
  query: string,
  ctx: MetadataSearchContext,
): Promise<MetadataSearchResponse> {
  // Strictly AnimeLib endpoint only (/api/anime + Site-Id: 5)
  const url = `${CDNLIBS_API_BASE}/anime?q=${encodeURIComponent(query)}&page=1`;
  const headers = buildAnimeLibHeaders(ctx);
  const resp = await performJsonFetch<AnimeLibListResponse>(url, 'animelib', headers);
  const items = Array.isArray(resp.data) ? resp.data.slice(0, 12) : [];

  const results: MetadataSearchResult[] = [];
  for (const item of items) {
    const slug = (item.slug_url || item.slug || (item.id ? String(item.id) : '')).trim();
    const title = (item.rus_name || item.name || item.eng_name || '').trim();
    if (!slug || !title) continue;

    const orig = (item.eng_name || item.name || '').trim();
    const episodesCount =
      item.items_count?.total ??
      item.items_count?.uploaded ??
      item.episodes_count;

    results.push({
      externalId: slug,
      externalUrl: `https://anilib.me/ru/anime/${encodeURIComponent(slug)}`,
      source: 'animelib',
      mediaType: 'ANIME',
      title,
      originalTitle: orig && orig !== title ? orig : undefined,
      description: stripHtml(item.summary),
      imageUrl: normalizeHttpsUrl(item.cover?.default ?? item.cover?.thumbnail),
      releaseYear: extractYear(item.releaseDateString ?? item.releaseDate),
      totalProgress:
        typeof episodesCount === 'number' && episodesCount > 0
          ? episodesCount
          : undefined,
      ageRating: normalizeAgeRating(item.ageRestriction?.label),
    });
  }

  return { results, source: 'animelib' };
}

async function fetchAnimeLibDetails(
  result: MetadataSearchResult,
  ctx: MetadataSearchContext,
): Promise<MetadataSearchResult> {
  const headers = buildAnimeLibHeaders(ctx);
  const slug = encodeURIComponent(result.externalId);
  const detailUrl = `${CDNLIBS_API_BASE}/anime/${slug}?fields[]=summary&fields[]=genres&fields[]=tags&fields[]=eng_name&fields[]=releaseDate&fields[]=rate_avg`;

  const resp = await performJsonFetch<AnimeLibDetailResponse>(
    detailUrl,
    'animelib',
    headers,
  );
  const d = resp.data;
  if (!d) return result;

  let totalProgress =
    d.items_count?.total ??
    d.items_count?.uploaded ??
    d.episodes_count ??
    result.totalProgress;

  if (d.id) {
    try {
      const episodesUrl = `${CDNLIBS_API_BASE}/episodes?anime_id=${encodeURIComponent(String(d.id))}`;
      const epResp = await performJsonFetch<AnimeLibEpisodesResponse>(
        episodesUrl,
        'animelib',
        headers,
      );
      if (Array.isArray(epResp.data) && epResp.data.length > 0) {
        totalProgress = epResp.data.length;
      }
    } catch {
      // Non-fatal: keep count from detail payload if episodes list fails
    }
  }

  const genres = dedupeStrings(
    [
      ...(Array.isArray(d.genres) ? d.genres.map((g) => g.name) : []),
      ...(Array.isArray(d.tags) ? d.tags.slice(0, 4).map((tag) => tag.name) : []),
    ],
    8,
  );

  const studios = Array.isArray(d.studios)
    ? dedupeStrings(d.studios.map((s) => s.name), 3)
    : [];

  return {
    ...result,
    title: (d.rus_name || d.name || result.title).trim(),
    originalTitle: (d.eng_name || result.originalTitle)?.trim() || undefined,
    creator: studios.length > 0 ? studios.join(', ') : result.creator,
    description: stripHtml(d.summary) ?? result.description,
    imageUrl:
      normalizeHttpsUrl(d.cover?.default ?? d.cover?.thumbnail) ??
      result.imageUrl,
    releaseYear:
      extractYear(d.releaseDate ?? d.releaseDateString) ?? result.releaseYear,
    totalProgress:
      typeof totalProgress === 'number' && totalProgress > 0
        ? totalProgress
        : undefined,
    genres: genres.length > 0 ? genres : result.genres,
    ageRating:
      normalizeAgeRating(d.ageRestriction?.label) ?? result.ageRating,
  };
}

// ============================================================================
// 4. MANGA — MangaLib ONLY (strictly /api/manga + site_id[]=1,4,2, NO Site-Id: 5)
// ============================================================================

interface MangaLibItem {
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
  genres?: CdnLibsNamedEntity[];
  tags?: CdnLibsNamedEntity[];
  authors?: CdnLibsNamedEntity[];
  artists?: CdnLibsNamedEntity[];
  items_count?: {
    uploaded?: number;
    total?: number;
  };
}

interface MangaLibListResponse {
  data?: MangaLibItem[];
}

interface MangaLibDetailResponse {
  data?: MangaLibItem;
}

interface MangaLibChaptersResponse {
  data?: Array<{ id?: number }>;
}

function buildMangaLibHeaders(ctx: MetadataSearchContext): Record<string, string> {
  // Strictly NO Site-Id: 5 header for MangaLib
  const headers: Record<string, string> = {
    Accept: 'application/json',
  };
  const token = (ctx.mangalibToken || ctx.cdnlibsToken || '').trim();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

async function searchMangaLib(
  query: string,
  ctx: MetadataSearchContext,
): Promise<MetadataSearchResponse> {
  // Strictly MangaLib endpoint only (/api/manga + site_id[]=1,4,2)
  const url = `${CDNLIBS_API_BASE}/manga?site_id[]=1&site_id[]=4&site_id[]=2&q=${encodeURIComponent(query)}&page=1`;
  const headers = buildMangaLibHeaders(ctx);
  const resp = await performJsonFetch<MangaLibListResponse>(url, 'mangalib', headers);
  const items = Array.isArray(resp.data) ? resp.data.slice(0, 12) : [];

  const results: MetadataSearchResult[] = [];
  for (const item of items) {
    const slug = (item.slug_url || item.slug || (item.id ? String(item.id) : '')).trim();
    const title = (item.rus_name || item.name || item.eng_name || '').trim();
    if (!slug || !title) continue;

    const orig = (item.eng_name || item.name || '').trim();
    const chaptersCount = item.items_count?.uploaded ?? item.items_count?.total;

    results.push({
      externalId: slug,
      externalUrl: `https://mangalib.me/ru/manga/${encodeURIComponent(slug)}`,
      source: 'mangalib',
      mediaType: 'MANGA',
      title,
      originalTitle: orig && orig !== title ? orig : undefined,
      description: stripHtml(item.summary),
      imageUrl: normalizeHttpsUrl(item.cover?.default ?? item.cover?.thumbnail),
      releaseYear: extractYear(item.releaseDateString ?? item.releaseDate),
      totalProgress:
        typeof chaptersCount === 'number' && chaptersCount > 0
          ? chaptersCount
          : undefined,
      ageRating: normalizeAgeRating(item.ageRestriction?.label),
    });
  }

  return { results, source: 'mangalib' };
}

async function fetchMangaLibDetails(
  result: MetadataSearchResult,
  ctx: MetadataSearchContext,
): Promise<MetadataSearchResult> {
  const headers = buildMangaLibHeaders(ctx);
  const slug = encodeURIComponent(result.externalId);
  const detailUrl = `${CDNLIBS_API_BASE}/manga/${slug}?fields[]=summary&fields[]=genres&fields[]=tags&fields[]=authors&fields[]=artists&fields[]=eng_name`;

  const resp = await performJsonFetch<MangaLibDetailResponse>(
    detailUrl,
    'mangalib',
    headers,
  );
  const d = resp.data;
  if (!d) return result;

  let totalProgress =
    d.items_count?.uploaded ?? d.items_count?.total ?? result.totalProgress;

  try {
    const chaptersUrl = `${CDNLIBS_API_BASE}/manga/${slug}/chapters`;
    const chResp = await performJsonFetch<MangaLibChaptersResponse>(
      chaptersUrl,
      'mangalib',
      headers,
    );
    if (Array.isArray(chResp.data) && chResp.data.length > 0) {
      totalProgress = chResp.data.length;
    }
  } catch {
    // Non-fatal: keep count from detail response
  }

  const creators = dedupeStrings(
    [
      ...(Array.isArray(d.authors) ? d.authors.map((a) => a.name) : []),
      ...(Array.isArray(d.artists) ? d.artists.map((a) => a.name) : []),
    ],
    4,
  );

  const genres = dedupeStrings(
    [
      ...(Array.isArray(d.genres) ? d.genres.map((g) => g.name) : []),
      ...(Array.isArray(d.tags) ? d.tags.slice(0, 4).map((tag) => tag.name) : []),
    ],
    8,
  );

  return {
    ...result,
    title: (d.rus_name || d.name || result.title).trim(),
    originalTitle: (d.eng_name || result.originalTitle)?.trim() || undefined,
    creator: creators.length > 0 ? creators.join(', ') : result.creator,
    description: stripHtml(d.summary) ?? result.description,
    imageUrl:
      normalizeHttpsUrl(d.cover?.default ?? d.cover?.thumbnail) ??
      result.imageUrl,
    releaseYear:
      extractYear(d.releaseDate ?? d.releaseDateString) ?? result.releaseYear,
    totalProgress:
      typeof totalProgress === 'number' && totalProgress > 0
        ? totalProgress
        : undefined,
    genres: genres.length > 0 ? genres : result.genres,
    ageRating:
      normalizeAgeRating(d.ageRestriction?.label) ?? result.ageRating,
  };
}

// ============================================================================
// 5. GAME — Steam (Title search + Steam URL / AppID parsing + AppDetails)
// ============================================================================

interface SteamStoreSearchResponse {
  items?: Array<{
    id?: number;
    name?: string;
    tiny_image?: string;
  }>;
}

interface SteamAppDetailsEntry {
  success?: boolean;
  data?: {
    steam_appid?: number;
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

export function extractSteamAppId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  const urlMatch = trimmed.match(/store\.steampowered\.com\/app\/(\d{2,10})/i);
  if (urlMatch) return urlMatch[1];

  const pureIdMatch = trimmed.match(/^(\d{2,10})$/);
  if (pureIdMatch) return pureIdMatch[1];

  return null;
}

function buildSteamHeaderImageUrl(appId: string): string {
  return `https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${appId}/header.jpg`;
}

function buildSteamStoreUrl(appId: string): string {
  return `${STEAM_STORE_BASE}/app/${appId}/`;
}

async function fetchSteamAppDetailsById(
  appId: string,
): Promise<MetadataSearchResult | null> {
  const url = `${STEAM_STORE_BASE}/api/appdetails?appids=${encodeURIComponent(appId)}&l=ukrainian`;
  const payload = await performJsonFetch<Record<string, SteamAppDetailsEntry>>(
    url,
    'steam',
  );
  const entry = payload[appId];
  if (!entry?.success || !entry.data) return null;
  const d = entry.data;
  const creators = dedupeStrings(
    [...(d.developers ?? []), ...(d.developers?.length ? [] : (d.publishers ?? []))],
    3,
  );
  const genres = Array.isArray(d.genres)
    ? dedupeStrings(d.genres.map((g) => g.description), 8)
    : undefined;

  return {
    externalId: appId,
    externalUrl: buildSteamStoreUrl(appId),
    source: 'steam',
    mediaType: 'GAME',
    title: (d.name || `Steam App #${appId}`).trim(),
    creator: creators.length > 0 ? creators.join(', ') : undefined,
    description: stripHtml(d.short_description),
    imageUrl: normalizeHttpsUrl(d.header_image) ?? buildSteamHeaderImageUrl(appId),
    releaseYear: extractYear(d.release_date?.date),
    genres,
    ageRating: normalizeAgeRating(d.required_age),
    steamAppId: appId,
  };
}

async function searchSteam(query: string): Promise<MetadataSearchResponse> {
  const parsedAppId = extractSteamAppId(query);

  if (parsedAppId) {
    try {
      const detailed = await fetchSteamAppDetailsById(parsedAppId);
      if (detailed) {
        return { results: [detailed], source: 'steam' };
      }
      return { results: [], source: 'steam' };
    } catch (err) {
      if (err instanceof MetadataSearchError && err.code === 'CORS_BLOCKED') {
        // Still allow manual AppID/URL parsing in web preview when CORS blocks Steam API
        return {
          results: [
            {
              externalId: parsedAppId,
              externalUrl: buildSteamStoreUrl(parsedAppId),
              source: 'steam',
              mediaType: 'GAME',
              title: `Steam App #${parsedAppId}`,
              imageUrl: buildSteamHeaderImageUrl(parsedAppId),
              steamAppId: parsedAppId,
            },
          ],
          source: 'steam',
          corsWarning: true,
        };
      }
      throw err;
    }
  }

  const url = `${STEAM_STORE_BASE}/api/storesearch/?term=${encodeURIComponent(query)}&l=ukrainian&cc=UA`;
  const data = await performJsonFetch<SteamStoreSearchResponse>(url, 'steam');
  const items = Array.isArray(data.items) ? data.items.slice(0, 12) : [];

  const results: MetadataSearchResult[] = [];
  for (const item of items) {
    if (!item.id || !item.name) continue;
    const appId = String(item.id);
    results.push({
      externalId: appId,
      externalUrl: buildSteamStoreUrl(appId),
      source: 'steam',
      mediaType: 'GAME',
      title: item.name.trim(),
      imageUrl: buildSteamHeaderImageUrl(appId),
      steamAppId: appId,
    });
  }

  return { results, source: 'steam' };
}

async function fetchSteamDetails(
  result: MetadataSearchResult,
): Promise<MetadataSearchResult> {
  const appId = result.steamAppId || result.externalId;
  if (!appId) return result;
  const detailed = await fetchSteamAppDetailsById(appId);
  return detailed ?? result;
}

// ============================================================================
// Public Unified Entry Points
// ============================================================================

export async function searchMetadataByType(
  mediaType: MediaType,
  rawQuery: string,
  ctx: MetadataSearchContext = {},
): Promise<MetadataSearchResponse> {
  const query = rawQuery.trim();
  const primarySource = getPrimarySourceForMediaType(mediaType);
  if (!query) {
    throw new MetadataSearchError(
      'INVALID_QUERY',
      primarySource,
      'Search query is empty',
    );
  }

  switch (mediaType) {
    case 'BOOK':
      return searchBooks(query);
    case 'MOVIE':
      return searchTmdb(query, 'MOVIE', ctx);
    case 'SERIES':
      return searchTmdb(query, 'SERIES', ctx);
    case 'ANIME':
      return searchAnimeLib(query, ctx);
    case 'MANGA':
      return searchMangaLib(query, ctx);
    case 'GAME':
      return searchSteam(query);
  }
}

export async function fetchMetadataDetails(
  result: MetadataSearchResult,
  ctx: MetadataSearchContext = {},
): Promise<MetadataSearchResult> {
  try {
    switch (result.source) {
      case 'tmdb':
        return await fetchTmdbDetails(result, ctx);
      case 'animelib':
        return await fetchAnimeLibDetails(result, ctx);
      case 'mangalib':
        return await fetchMangaLibDetails(result, ctx);
      case 'steam':
        return await fetchSteamDetails(result);
      case 'google_books':
      case 'open_library':
      default:
        return result;
    }
  } catch {
    // Gracefully fall back to search result payload if detail enrichment fails
    return result;
  }
}
