export type AppLanguage = 'uk' | 'en';

export const DEFAULT_LANGUAGE: AppLanguage = 'uk';

export function isValidLanguage(value: unknown): value is AppLanguage {
  return value === 'uk' || value === 'en';
}

export type TranslationDictionary = Record<string, unknown>;
export type TranslationKey = string;
