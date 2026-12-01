import { useCallback, useMemo } from 'react';
import { useApp } from '../context/AppContext';
import type { MediaType } from '../types/media';
import type { RouteId } from '../types/navigation';
import type { MediaItem, TagCategory } from '../types/schema';
import {
  formatLocalizedFullDate,
  formatLocalizedProgressLabel,
  getDictionary,
  getLocalizedBackupType,
  getLocalizedCalendarEventType,
  getLocalizedLocationType,
  getLocalizedMediaTypeMeta,
  getLocalizedMonthNominative,
  getLocalizedPartType,
  getLocalizedRelationType,
  getLocalizedStatus,
  getLocalizedTagCategory,
  getLocalizedWeekdaysShort,
  type LocalizedMediaTypeMeta,
  t as translateKey,
} from './helpers';
import type {
  AppLanguage,
  TranslationDictionary,
  TranslationKey,
} from './types';

export interface UseI18nResult {
  lang: AppLanguage;
  locale: string;
  dateLocale: string;
  dict: TranslationDictionary;
  setLanguage: (lang: AppLanguage) => void;
  t: (
    key: TranslationKey,
    params?: Record<string, string | number>,
  ) => string;
  routeLabel: (routeId: RouteId) => string;
  navGroupLabel: (groupId: string) => string;
  // Stage 15 convenience helpers
  mediaTypeName: (mediaType: MediaType) => string;
  mediaTypeSingular: (mediaType: MediaType) => string;
  creatorLabel: (mediaType: MediaType) => string;
  progressUnit: (mediaType: MediaType) => string;
  completionLabel: (mediaType: MediaType) => string;
  statusLabel: (rawStatus: string) => string;
  relationLabel: (rawRelationType: string) => string;
  partTypeLabel: (rawPartType: string) => string;
  locationTypeLabel: (rawType: string) => string;
  calendarEventTypeLabel: (rawType: string) => string;
  tagCategoryLabel: (category: TagCategory) => string;
  backupTypeLabel: (type: 'auto' | 'manual' | 'emergency' | string) => string;
  monthName: (monthIndex: number) => string;
  weekdaysShort: () => readonly string[];
  formatDate: (timestamp: number) => string;
  formatDateTime: (timestamp: number) => string;
  // Stage 16 explicit getters
  getMediaTypeMeta: (mediaType: MediaType) => LocalizedMediaTypeMeta;
  getStatusLabel: (rawStatus: string) => string;
  getRelationLabel: (rawRelationType: string) => string;
  getPartTypeLabel: (rawPartType: string) => string;
  getProgressLabel: (item: MediaItem) => string;
  getLocationTypeLabel: (rawType: string) => string;
  getCalendarEventTypeLabel: (rawType: string) => string;
  getTagCategoryLabel: (category: TagCategory) => string;
  getBackupTypeLabel: (
    type: 'auto' | 'manual' | 'emergency' | string,
  ) => string;
  getMonthNominative: (monthIndex: number) => string;
  getWeekdaysShort: () => readonly string[];
  formatFullDate: (dateInput: string | Date) => {
    title: string;
    weekday: string;
  };
}

export function useI18n(): UseI18nResult {
  const { settings, updateSettings } = useApp();
  const lang: AppLanguage = settings.language === 'en' ? 'en' : 'uk';
  const locale = lang === 'en' ? 'en-US' : 'uk-UA';

  const dict = useMemo(() => getDictionary(lang), [lang]);

  const setLanguage = useCallback(
    (nextLang: AppLanguage) => {
      void updateSettings({ language: nextLang });
    },
    [updateSettings],
  );

  const t = useCallback(
    (key: TranslationKey, params?: Record<string, string | number>) =>
      translateKey(lang, key, params),
    [lang],
  );

  const getMediaTypeMeta = useCallback(
    (mediaType: MediaType) => getLocalizedMediaTypeMeta(mediaType, lang),
    [lang],
  );

  const mediaTypeName = useCallback(
    (mediaType: MediaType) => getLocalizedMediaTypeMeta(mediaType, lang).label,
    [lang],
  );

  const mediaTypeSingular = useCallback(
    (mediaType: MediaType) =>
      getLocalizedMediaTypeMeta(mediaType, lang).singularLabel,
    [lang],
  );

  const creatorLabel = useCallback(
    (mediaType: MediaType) =>
      getLocalizedMediaTypeMeta(mediaType, lang).creatorPrimaryLabel,
    [lang],
  );

  const progressUnit = useCallback(
    (mediaType: MediaType) =>
      getLocalizedMediaTypeMeta(mediaType, lang).progressUnitLabel,
    [lang],
  );

  const completionLabel = useCallback(
    (mediaType: MediaType) =>
      getLocalizedMediaTypeMeta(mediaType, lang).completionLabel,
    [lang],
  );

  const getStatusLabel = useCallback(
    (rawStatus: string) => getLocalizedStatus(rawStatus, lang),
    [lang],
  );

  const getRelationLabel = useCallback(
    (rawRelationType: string) =>
      getLocalizedRelationType(rawRelationType, lang),
    [lang],
  );

  const getPartTypeLabel = useCallback(
    (rawPartType: string) => getLocalizedPartType(rawPartType, lang),
    [lang],
  );

  const getProgressLabel = useCallback(
    (item: MediaItem) => formatLocalizedProgressLabel(item, lang),
    [lang],
  );

  const getLocationTypeLabel = useCallback(
    (rawType: string) => getLocalizedLocationType(rawType, lang),
    [lang],
  );

  const getCalendarEventTypeLabel = useCallback(
    (rawType: string) => getLocalizedCalendarEventType(rawType, lang),
    [lang],
  );

  const getTagCategoryLabel = useCallback(
    (category: TagCategory) => getLocalizedTagCategory(category, lang),
    [lang],
  );

  const getBackupTypeLabel = useCallback(
    (type: 'auto' | 'manual' | 'emergency' | string) =>
      getLocalizedBackupType(type, lang),
    [lang],
  );

  const getMonthNominative = useCallback(
    (monthIndex: number) => getLocalizedMonthNominative(monthIndex, lang),
    [lang],
  );

  const getWeekdaysShort = useCallback(
    () => getLocalizedWeekdaysShort(lang),
    [lang],
  );

  const formatFullDate = useCallback(
    (dateInput: string | Date) => formatLocalizedFullDate(dateInput, lang),
    [lang],
  );

  const formatDate = useCallback(
    (timestamp: number) =>
      new Date(timestamp).toLocaleDateString(locale, {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      }),
    [locale],
  );

  const formatDateTime = useCallback(
    (timestamp: number) =>
      new Date(timestamp).toLocaleString(locale, {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }),
    [locale],
  );

  const routeLabel = useCallback(
    (routeId: RouteId): string => {
      const map: Record<RouteId, { uk: string; en: string }> = {
        library: { uk: 'Бібліотека', en: 'Library' },
        active_now: { uk: 'Зараз активні', en: 'Active Now' },
        profile: { uk: 'Профіль', en: 'Profile' },
        characters: { uk: 'Персонажі', en: 'Characters' },
        locations: { uk: 'Локації', en: 'Locations' },
        collections: { uk: 'Колекції', en: 'Collections' },
        relation_map: { uk: 'Карта зв’язків', en: 'Relation Map' },
        play_order: { uk: 'Порядок проходження', en: 'Play Order' },
        calendar: { uk: 'Календар', en: 'Calendar' },
        personal_notes: { uk: 'Особисті нотатки', en: 'Personal Notes' },
        genres: { uk: 'Жанри', en: 'Genres' },
        tag_manager: { uk: 'Менеджер тегів', en: 'Tag Manager' },
        customization: { uk: 'Кастомізація', en: 'Customization' },
        settings: { uk: 'Налаштування', en: 'Settings' },
      };
      const entry = map[routeId];
      return entry ? entry[lang] : routeId;
    },
    [lang],
  );

  const navGroupLabel = useCallback(
    (groupId: string): string => {
      const map: Record<string, { uk: string; en: string }> = {
        core: { uk: 'Основне', en: 'Core' },
        worlds: { uk: 'Світи та зв’язки', en: 'Worlds & Relations' },
        planning: { uk: 'Планування', en: 'Planning' },
        system: { uk: 'Довідники й система', en: 'Directories & System' },
      };
      const entry = map[groupId];
      return entry ? entry[lang] : groupId;
    },
    [lang],
  );

  return {
    lang,
    locale,
    dateLocale: locale,
    dict,
    setLanguage,
    t,
    routeLabel,
    navGroupLabel,
    mediaTypeName,
    mediaTypeSingular,
    creatorLabel,
    progressUnit,
    completionLabel,
    statusLabel: getStatusLabel,
    relationLabel: getRelationLabel,
    partTypeLabel: getPartTypeLabel,
    locationTypeLabel: getLocationTypeLabel,
    calendarEventTypeLabel: getCalendarEventTypeLabel,
    tagCategoryLabel: getTagCategoryLabel,
    backupTypeLabel: getBackupTypeLabel,
    monthName: getMonthNominative,
    weekdaysShort: getWeekdaysShort,
    formatDate,
    formatDateTime,
    getMediaTypeMeta,
    getStatusLabel,
    getRelationLabel,
    getPartTypeLabel,
    getProgressLabel,
    getLocationTypeLabel,
    getCalendarEventTypeLabel,
    getTagCategoryLabel,
    getBackupTypeLabel,
    getMonthNominative,
    getWeekdaysShort,
    formatFullDate,
  };
}
