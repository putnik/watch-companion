import { enMessages, type MessageKey, type Messages } from './locales/en.ts';
import { ruMessages } from './locales/ru.ts';
import type { SiteCountry, SiteRole, WikidataLookupResult } from './types.ts';

export type Language = 'en' | 'ru';

export interface LanguageOption {
  code: Language;
  label: string;
}

export const DEFAULT_LANGUAGE: Language = 'en';

export const SUPPORTED_LANGUAGES: readonly LanguageOption[] = [
  { code: 'en', label: 'English' },
  { code: 'ru', label: 'Русский' },
] as const;

const MESSAGES: Readonly<Record<Language, Messages>> = {
  en: enMessages,
  ru: ruMessages,
};

const VALID_LANGUAGES = new Set<string>(SUPPORTED_LANGUAGES.map((item) => item.code));

export function normalizeLanguage(value: unknown): Language {
  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase();
    if (VALID_LANGUAGES.has(normalized)) {
      return normalized as Language;
    }
  }
  return DEFAULT_LANGUAGE;
}

export function detectBrowserLanguage(locale?: string | null): Language {
  let candidate: string | null | undefined = locale;
  if (candidate === undefined) {
    try {
      if (typeof chrome !== 'undefined' && typeof chrome.i18n?.getUILanguage === 'function') {
        candidate = chrome.i18n.getUILanguage();
      } else if (typeof window !== 'undefined' && typeof navigator !== 'undefined') {
        candidate = navigator.language;
      }
    } catch {
      candidate = undefined;
    }
  }

  if (typeof candidate === 'string') {
    const primary = candidate.trim().toLowerCase().split(/[-_]/)[0] ?? '';
    if (VALID_LANGUAGES.has(primary)) {
      return primary as Language;
    }
  }

  return DEFAULT_LANGUAGE;
}

export function t(
  key: MessageKey,
  lang: Language = DEFAULT_LANGUAGE,
  params?: Readonly<Record<string, string | number>>,
): string {
  const dict = MESSAGES[lang] ?? MESSAGES[DEFAULT_LANGUAGE];
  const template = dict[key] ?? MESSAGES[DEFAULT_LANGUAGE][key];
  if (!params) {
    return template;
  }
  return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (match, name: string) => {
    return Object.prototype.hasOwnProperty.call(params, name) ? String(params[name]) : match;
  });
}

export function formatCacheEntryCount(count: number, lang: Language = DEFAULT_LANGUAGE): string {
  const rule = new Intl.PluralRules(lang).select(count);
  const key: MessageKey =
    rule === 'one'
      ? 'options.cache.countOne'
      : rule === 'few'
        ? 'options.cache.countFew'
        : rule === 'many'
          ? 'options.cache.countMany'
          : 'options.cache.countOther';
  return t(key, lang, { count });
}

export function formatSiteRoleLabel(role: SiteRole, lang: Language = DEFAULT_LANGUAGE): string {
  switch (role) {
    case 'cinema':
      return t('options.role.cinema', lang);
    case 'tracker':
      return t('options.role.tracker', lang);
    case 'database':
      return t('options.role.database', lang);
  }
}

const REGION_DISPLAY_NAMES_CACHE = new Map<Language, Intl.DisplayNames | null>();

function getRegionDisplayNames(lang: Language): Intl.DisplayNames | null {
  if (REGION_DISPLAY_NAMES_CACHE.has(lang)) {
    return REGION_DISPLAY_NAMES_CACHE.get(lang) ?? null;
  }
  let instance: Intl.DisplayNames | null = null;
  try {
    if (typeof Intl !== 'undefined' && typeof Intl.DisplayNames === 'function') {
      instance = new Intl.DisplayNames([lang], { type: 'region' });
    }
  } catch {
    instance = null;
  }
  REGION_DISPLAY_NAMES_CACHE.set(lang, instance);
  return instance;
}

function formatRegionCodeName(country: Exclude<SiteCountry, 'global'>, lang: Language): string {
  if (country === 'RU') {
    return t('country.RU.label', lang);
  }
  try {
    const localized = getRegionDisplayNames(lang)?.of(country);
    if (localized) {
      return localized;
    }
  } catch {
    // Fall through to raw ISO code
  }
  return country;
}

export function formatCountryLabel(country: SiteCountry, lang: Language = DEFAULT_LANGUAGE): string {
  if (country === 'global') {
    return t('country.global.label', lang);
  }
  return formatRegionCodeName(country, lang);
}

export function formatCountryFilterLabel(
  country: SiteCountry,
  lang: Language = DEFAULT_LANGUAGE,
): string {
  if (country === 'global') {
    return t('country.global.filterLabel', lang);
  }
  if (country === 'RU') {
    return t('country.RU.filterLabel', lang);
  }
  return formatRegionCodeName(country, lang);
}

export function formatMatchSourceLabel(
  matchedBy: WikidataLookupResult['matchedBy'],
  lang: Language = DEFAULT_LANGUAGE,
): string {
  switch (matchedBy) {
    case 'imdb':
      return t('ui.matchSource.imdb', lang);
    case 'kinopoisk':
      return t('ui.matchSource.kinopoisk', lang);
    case 'tmdbMovie':
      return t('ui.matchSource.tmdbMovie', lang);
    case 'tmdbTv':
      return t('ui.matchSource.tmdbTv', lang);
    case 'tmdbSeason':
      return t('ui.matchSource.tmdbSeason', lang);
    case 'tmdbEpisode':
      return t('ui.matchSource.tmdbEpisode', lang);
    case 'crunchyrollLegacy':
      return t('ui.matchSource.crunchyrollLegacy', lang);
    case 'disneyPlusSeries':
      return t('ui.matchSource.disneyPlusSeries', lang);
    case 'disneyPlusMovie':
      return t('ui.matchSource.disneyPlusMovie', lang);
    case 'okkoMovie':
      return t('ui.matchSource.okkoMovie', lang);
    case 'plex':
    case 'plexParent':
      return t('ui.matchSource.plex', lang);
    case 'trakt':
      return t('ui.matchSource.trakt', lang);
    case 'traktMovie':
      return t('ui.matchSource.traktMovie', lang);
    case 'rottenTomatoes':
      return t('ui.matchSource.rottenTomatoes', lang);
    case 'letterboxd':
      return t('ui.matchSource.letterboxd', lang);
    case 'metacritic':
      return t('ui.matchSource.metacritic', lang);
    case 'tvGuide':
      return t('ui.matchSource.tvGuide', lang);
    case 'tvGuideMovie':
      return t('ui.matchSource.tvGuideMovie', lang);
    case 'tvmazeShow':
      return t('ui.matchSource.tvmazeShow', lang);
    case 'tvmazeSeason':
      return t('ui.matchSource.tvmazeSeason', lang);
    case 'tvmazeEpisode':
      return t('ui.matchSource.tvmazeEpisode', lang);
    default:
      return t('ui.matchSource.other', lang);
  }
}

export function applyTranslations(root: Document | ParentNode, lang: Language): void {
  if ('documentElement' in root && root.documentElement) {
    root.documentElement.lang = lang;
  }

  for (const el of root.querySelectorAll<HTMLElement>('[data-i18n]')) {
    const key = el.dataset.i18n as MessageKey | undefined;
    if (key && key in enMessages) {
      el.textContent = t(key, lang);
    }
  }

  for (const el of root.querySelectorAll<HTMLElement>('[data-i18n-title]')) {
    const key = el.dataset.i18nTitle as MessageKey | undefined;
    if (key && key in enMessages) {
      el.title = t(key, lang);
    }
  }

  for (const el of root.querySelectorAll<HTMLElement>('[data-i18n-aria-label]')) {
    const key = el.dataset.i18nAriaLabel as MessageKey | undefined;
    if (key && key in enMessages) {
      el.setAttribute('aria-label', t(key, lang));
    }
  }

  for (const el of root.querySelectorAll<HTMLElement>('[data-i18n-placeholder]')) {
    const key = el.dataset.i18nPlaceholder as MessageKey | undefined;
    if (key && key in enMessages) {
      el.setAttribute('placeholder', t(key, lang));
    }
  }
}

export type { MessageKey, Messages };
