import {
  getStatusCategory,
  MEDIA_TYPE_META,
  type MediaType,
} from '../types/media';
import type { MediaItem, TagCategory } from '../types/schema';
import { isActiveStatus, isCompletedStatus } from '../utils/mediaHelpers';
import { en } from './en';
import type {
  AppLanguage,
  TranslationDictionary,
  TranslationKey,
} from './types';
import { uk } from './uk';

export const DICTIONARIES: Record<AppLanguage, TranslationDictionary> = {
  uk: uk as unknown as TranslationDictionary,
  en: en as unknown as TranslationDictionary,
};

export function getDictionary(lang: AppLanguage): TranslationDictionary {
  return DICTIONARIES[lang] ?? DICTIONARIES.uk;
}

export function t(
  lang: AppLanguage,
  key: TranslationKey,
  params?: Record<string, string | number>,
): string {
  const dict = getDictionary(lang);
  const parts = key.split('.');
  let current: unknown = dict;

  for (const part of parts) {
    if (current && typeof current === 'object' && part in current) {
      current = (current as Record<string, unknown>)[part];
    } else {
      current = undefined;
      break;
    }
  }

  // Fallback to Ukrainian dictionary if missing in English
  if (typeof current !== 'string' && lang !== 'uk') {
    let fallback: unknown = DICTIONARIES.uk;
    for (const part of parts) {
      if (fallback && typeof fallback === 'object' && part in fallback) {
        fallback = (fallback as Record<string, unknown>)[part];
      } else {
        fallback = undefined;
        break;
      }
    }
    current = fallback;
  }

  let template = typeof current === 'string' ? current : key;
  if (params) {
    for (const [k, v] of Object.entries(params)) {
      template = template.replaceAll(`{${k}}`, String(v));
    }
  }
  return template;
}

const MEDIA_ACCENT_COLORS: Record<MediaType, string> = {
  GAME: '#84CC16',
  BOOK: '#38BDF8',
  MOVIE: '#F59E0B',
  SERIES: '#A855F7',
  ANIME: '#F472B6',
  MANGA: '#10B981',
};

export interface LocalizedMediaTypeMeta {
  type: MediaType;
  label: string;
  singularLabel: string;
  progressUnitLabel: string;
  creatorPrimaryLabel: string;
  creatorSecondaryLabel: string;
  completionLabel: string;
  accentColor: string;
}

const EN_MEDIA_META: Record<
  MediaType,
  Omit<LocalizedMediaTypeMeta, 'type' | 'accentColor'>
> = {
  GAME: {
    label: 'Games',
    singularLabel: 'Game',
    progressUnitLabel: 'Hours played',
    creatorPrimaryLabel: 'Developer',
    creatorSecondaryLabel: 'Publisher',
    completionLabel: 'Playthroughs',
  },
  BOOK: {
    label: 'Books',
    singularLabel: 'Book',
    progressUnitLabel: 'Pages',
    creatorPrimaryLabel: 'Author',
    creatorSecondaryLabel: 'Publisher',
    completionLabel: 'Reads',
  },
  MOVIE: {
    label: 'Movies',
    singularLabel: 'Movie',
    progressUnitLabel: 'Minutes',
    creatorPrimaryLabel: 'Director',
    creatorSecondaryLabel: 'Studio',
    completionLabel: 'Watches',
  },
  SERIES: {
    label: 'TV Series',
    singularLabel: 'Series',
    progressUnitLabel: 'Episodes',
    creatorPrimaryLabel: 'Director / Showrunner',
    creatorSecondaryLabel: 'Network',
    completionLabel: 'Watches',
  },
  ANIME: {
    label: 'Anime',
    singularLabel: 'Anime',
    progressUnitLabel: 'Episodes',
    creatorPrimaryLabel: 'Studio',
    creatorSecondaryLabel: 'Director',
    completionLabel: 'Watches',
  },
  MANGA: {
    label: 'Manga',
    singularLabel: 'Manga',
    progressUnitLabel: 'Chapters',
    creatorPrimaryLabel: 'Mangaka / Author',
    creatorSecondaryLabel: 'Publisher',
    completionLabel: 'Reads',
  },
};

const UK_COMPLETION_LABELS: Record<MediaType, string> = {
  GAME: 'Проходжень',
  BOOK: 'Прочитань',
  MOVIE: 'Переглядів',
  SERIES: 'Переглядів',
  ANIME: 'Переглядів',
  MANGA: 'Прочитань',
};

export function getLocalizedMediaTypeMeta(
  mediaType: MediaType,
  lang: AppLanguage,
): LocalizedMediaTypeMeta {
  if (lang === 'en') {
    const m = EN_MEDIA_META[mediaType];
    return {
      type: mediaType,
      ...m,
      accentColor: MEDIA_ACCENT_COLORS[mediaType],
    };
  }
  const base = MEDIA_TYPE_META[mediaType];
  return {
    type: mediaType,
    label: base.label,
    singularLabel: base.singularLabel,
    progressUnitLabel: base.unitLabel,
    creatorPrimaryLabel: base.creatorLabel,
    creatorSecondaryLabel: base.creatorLabel,
    completionLabel: UK_COMPLETION_LABELS[mediaType],
    accentColor: MEDIA_ACCENT_COLORS[mediaType],
  };
}

const STATUS_EN_EXACT: Record<string, string> = {
  'Не грав': 'Not Played',
  'Не читав': 'Not Read',
  'Заплановано': 'Planned',
  'В процесі': 'In Progress',
  'Читаю': 'Reading',
  'Дивлюсь': 'Watching',
  'Пройдено': 'Completed',
  'Прочитано': 'Read',
  'Переглянуто': 'Watched',
  'Пройдено повторно': 'Replayed',
  'Перечитую': 'Re-reading',
  'Переглянуто повторно': 'Rewatched',
  'На паузі': 'Paused',
  'Відкладено': 'On Hold',
  'Кинуто': 'Dropped',
  'Завершено': 'Completed',
};

/**
 * Display-only localization for canonical Ukrainian status strings stored in JSON v3.
 * Never mutates the database value.
 */
export function getLocalizedStatus(
  rawStatus: string,
  lang: AppLanguage,
): string {
  const trimmed = rawStatus.trim();
  if (lang === 'uk') {
    return trimmed || 'Заплановано';
  }
  if (STATUS_EN_EXACT[trimmed]) {
    return STATUS_EN_EXACT[trimmed];
  }
  if (isActiveStatus(trimmed)) return 'In Progress';
  if (isCompletedStatus(trimmed)) return 'Completed';
  const cat = getStatusCategory(trimmed);
  switch (cat) {
    case 'IN_PROGRESS':
      return 'In Progress';
    case 'COMPLETED':
      return 'Completed';
    case 'REPLAYED':
      return 'Replayed';
    case 'PAUSED':
      return 'Paused';
    case 'DROPPED':
      return 'Dropped';
    default:
      return trimmed || 'Planned';
  }
}

/**
 * Display-only localization for canonical Ukrainian relationType strings stored in JSON v3.
 */
export function getLocalizedRelationType(
  rawRelationType: string,
  lang: AppLanguage,
): string {
  const norm = rawRelationType.trim().toLowerCase();
  if (lang === 'uk') {
    return rawRelationType.trim() || 'Пов’язаний твір';
  }
  if (!norm) return 'Related Work';
  if (
    norm.includes('сиквел') ||
    norm.includes('продовження') ||
    norm === 'sequel'
  ) {
    return 'Sequel';
  }
  if (
    norm.includes('приквел') ||
    norm.includes('пріквел') ||
    norm.includes('передісторія') ||
    norm === 'prequel'
  ) {
    return 'Prequel';
  }
  if (norm.includes('першоджерело') || norm.includes('source')) {
    return 'Source Material';
  }
  if (norm.includes('спін') || norm.includes('spin')) {
    return 'Spin-off';
  }
  if (norm.includes('адаптація') || norm === 'adaptation') {
    return 'Adaptation';
  }
  if (norm.includes('всесвіт') || norm.includes('universe')) {
    return 'Same Universe';
  }
  if (
    norm.includes('ремейк') ||
    norm.includes('ремастер') ||
    norm.includes('remake')
  ) {
    return 'Remake / Remaster';
  }
  if (norm.includes('альтернатив') || norm.includes('alternative')) {
    return 'Alternative Version';
  }
  if (
    norm.includes('пов’язан') ||
    norm.includes("пов'язан") ||
    norm.includes('related')
  ) {
    return 'Related Work';
  }
  return rawRelationType;
}

/**
 * Display-only localization for partType labels ('Частина', 'Сезон', 'Том', etc.)
 */
export function getLocalizedPartType(
  rawPartType: string,
  lang: AppLanguage,
): string {
  const trimmed = rawPartType.trim();
  if (!trimmed) return '';
  if (lang === 'uk') return trimmed;
  const norm = trimmed.toLowerCase();
  if (norm === 'частина' || norm === 'part') return 'Part';
  if (norm === 'сезон' || norm === 'season') return 'Season';
  if (norm === 'том' || norm === 'volume') return 'Volume';
  if (norm === 'книга' || norm === 'book') return 'Book';
  if (norm === 'арка' || norm === 'arc') return 'Arc';
  if (norm === 'диск' || norm === 'disc') return 'Disc';
  if (norm === 'dlc') return 'DLC';
  if (norm === 'фільм' || norm === 'film') return 'Film';
  return trimmed;
}

export function formatLocalizedProgressLabel(
  item: MediaItem,
  lang: AppLanguage,
): string {
  const doneLabel = lang === 'en' ? 'Done' : 'Завершено';
  const notDoneLabel = lang === 'en' ? 'Not started' : 'Не завершено';
  switch (item.mediaType) {
    case 'GAME': {
      const done = isCompletedStatus(item.status) || item.currentProgress > 0;
      if (item.totalProgress && item.totalProgress > 0) {
        return `${item.currentProgress} / ${item.totalProgress}`;
      }
      return done ? doneLabel : `${item.currentProgress}`;
    }
    case 'MOVIE': {
      const done = isCompletedStatus(item.status) || item.currentProgress >= 1;
      if (item.totalProgress && item.totalProgress > 1) {
        return `${item.currentProgress} / ${item.totalProgress}`;
      }
      return done ? `1 / 1 (${doneLabel})` : `0 / 1 (${notDoneLabel})`;
    }
    case 'ANIME':
    case 'SERIES': {
      const total =
        item.totalProgress && item.totalProgress > 0
          ? ` / ${item.totalProgress}`
          : '';
      return `${item.currentProgress}${total} ${lang === 'en' ? 'ep.' : 'сер.'}`;
    }
    case 'MANGA': {
      const total =
        item.totalProgress && item.totalProgress > 0
          ? ` / ${item.totalProgress}`
          : '';
      return `${item.currentProgress}${total} ${lang === 'en' ? 'ch.' : 'розд.'}`;
    }
    case 'BOOK': {
      const total =
        item.totalProgress && item.totalProgress > 0
          ? ` / ${item.totalProgress}`
          : '';
      return `${item.currentProgress}${total} ${lang === 'en' ? 'p.' : 'стор.'}`;
    }
  }
}

export function getLocalizedLocationType(
  rawType: string,
  lang: AppLanguage,
): string {
  const trimmed = rawType.trim();
  if (!trimmed) return lang === 'en' ? 'Location' : 'Локація';
  if (lang === 'uk') return trimmed;
  const norm = trimmed.toLowerCase();
  if (norm === 'локація' || norm === 'location') return 'Location';
  if (norm === 'місто' || norm === 'city') return 'City';
  if (norm.includes('регіон') || norm.includes('світ') || norm === 'world') {
    return 'Region / World';
  }
  if (
    norm.includes('підземелля') ||
    norm.includes('данж') ||
    norm === 'dungeon'
  ) {
    return 'Dungeon';
  }
  if (norm.includes('база') || norm.includes('табір')) return 'Base / Camp';
  if (norm.includes('будівля') || norm.includes('споруда')) {
    return 'Building / Structure';
  }
  if (norm.includes('косміч')) return 'Space Object';
  return trimmed;
}

export function getLocalizedCalendarEventType(
  rawType: string,
  lang: AppLanguage,
): string {
  const trimmed = rawType.trim();
  const norm = trimmed.toLowerCase();
  if (norm === 'реліз' || norm === 'release') {
    return lang === 'en' ? 'Release' : 'Реліз';
  }
  if (norm === 'початок' || norm === 'start' || norm === 'started') {
    return lang === 'en' ? 'Started' : 'Початок';
  }
  if (norm === 'сесія' || norm === 'session') {
    return lang === 'en' ? 'Session' : 'Сесія';
  }
  if (
    norm === 'завершення' ||
    norm === 'completed' ||
    norm === 'complete' ||
    norm === 'finish'
  ) {
    return lang === 'en' ? 'Completed' : 'Завершення';
  }
  if (norm === 'нагадування' || norm === 'reminder') {
    return lang === 'en' ? 'Reminder' : 'Нагадування';
  }
  if (norm === 'custom' || norm === 'подія' || norm === 'event' || !trimmed) {
    return lang === 'en' ? 'Event' : 'Подія';
  }
  return trimmed;
}

export function getLocalizedTagCategory(
  category: TagCategory,
  lang: AppLanguage,
): string {
  if (category === 'RELATION') {
    return lang === 'en' ? 'Relation Tag' : 'Тег зв’язку';
  }
  return lang === 'en' ? 'Project Tag' : 'Тег проєкту';
}

export function getLocalizedBackupType(
  type: 'auto' | 'manual' | 'emergency' | string,
  lang: AppLanguage,
): string {
  const norm = type.toLowerCase();
  if (norm.includes('auto')) {
    return lang === 'en' ? 'Auto' : 'Автоматична';
  }
  if (norm.includes('emergency') || norm.includes('pre_import')) {
    return lang === 'en' ? 'Emergency' : 'Аварійна';
  }
  return lang === 'en' ? 'Manual' : 'Ручна';
}

const MONTHS_NOMINATIVE_UK = [
  'Січень',
  'Лютий',
  'Березень',
  'Квітень',
  'Травень',
  'Червень',
  'Липень',
  'Серпень',
  'Вересень',
  'Жовтень',
  'Листопад',
  'Грудень',
] as const;

const MONTHS_NOMINATIVE_EN = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

const MONTHS_GENITIVE_UK = [
  'січня',
  'лютого',
  'березня',
  'квітня',
  'травня',
  'червня',
  'липня',
  'серпня',
  'вересня',
  'жовтня',
  'листопада',
  'грудня',
] as const;

const WEEKDAYS_SHORT_UK = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Нд'] as const;
const WEEKDAYS_SHORT_EN = [
  'Mon',
  'Tue',
  'Wed',
  'Thu',
  'Fri',
  'Sat',
  'Sun',
] as const;

const WEEKDAYS_LONG_UK = [
  'Неділя',
  'Понеділок',
  'Вівторок',
  'Середа',
  'Четвер',
  'П’ятниця',
  'Субота',
] as const;

const WEEKDAYS_LONG_EN = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;

export function getLocalizedMonthNominative(
  monthIndex: number,
  lang: AppLanguage,
): string {
  const safeIndex = Math.max(0, Math.min(11, monthIndex));
  return lang === 'en'
    ? MONTHS_NOMINATIVE_EN[safeIndex]
    : MONTHS_NOMINATIVE_UK[safeIndex];
}

export function getLocalizedWeekdaysShort(
  lang: AppLanguage,
): readonly string[] {
  return lang === 'en' ? WEEKDAYS_SHORT_EN : WEEKDAYS_SHORT_UK;
}

export function formatLocalizedFullDate(
  dateInput: string | Date,
  lang: AppLanguage,
): { title: string; weekday: string } {
  let parsed: Date;
  if (dateInput instanceof Date) {
    parsed = dateInput;
  } else {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateInput);
    if (!match) return { title: dateInput, weekday: '' };
    const year = Number.parseInt(match[1], 10);
    const month = Number.parseInt(match[2], 10) - 1;
    const day = Number.parseInt(match[3], 10);
    parsed = new Date(year, month, day);
  }
  const safeMonth = Math.max(0, Math.min(11, parsed.getMonth()));

  if (lang === 'en') {
    return {
      title: `${MONTHS_NOMINATIVE_EN[safeMonth]} ${parsed.getDate()}, ${parsed.getFullYear()}`,
      weekday: WEEKDAYS_LONG_EN[parsed.getDay()],
    };
  }
  return {
    title: `${parsed.getDate()} ${MONTHS_GENITIVE_UK[safeMonth]} ${parsed.getFullYear()}`,
    weekday: WEEKDAYS_LONG_UK[parsed.getDay()],
  };
}
