import type { StorageAreaLike } from './cache.ts';
import {
  EXTRA_FILM_SITES,
  getExtraFilmSite,
  type ExtraFilmSiteId,
} from './film-sites.ts';
import {
  DEFAULT_LANGUAGE,
  detectBrowserLanguage,
  formatCountryFilterLabel,
  formatCountryLabel,
  normalizeLanguage,
  t,
  type Language,
  type MessageKey,
} from './i18n.ts';
import type { CinemaId, EntityKind, SiteCountry, SiteRole, TrackerId } from './types.ts';

export { DEFAULT_LANGUAGE, detectBrowserLanguage, normalizeLanguage, type Language };

export type CoreSiteId =
  | 'wikidata'
  | 'myshows'
  | 'crunchyroll'
  | 'disneyplus'
  | 'okko'
  | 'plex'
  | 'imdb'
  | 'kinopoisk'
  | 'tmdb'
  | 'trakt'
  | 'letterboxd'
  | 'rottentomatoes'
  | 'metacritic'
  | 'tvguide'
  | 'tvmaze'
  | 'mal';

export type SiteId = CoreSiteId | ExtraFilmSiteId;

export type HostSiteId =
  | 'myshows'
  | 'crunchyroll'
  | 'disneyplus'
  | 'okko'
  | 'plex'
  | 'imdb'
  | 'kinopoisk'
  | 'tmdb'
  | 'trakt'
  | 'letterboxd'
  | 'rottentomatoes'
  | 'metacritic'
  | 'tvguide'
  | 'tvmaze';

export interface SiteOption {
  id: SiteId;
  label: string;
  roles: readonly SiteRole[];
  country: SiteCountry;
  homepage: string;
}

export interface SiteCountryMeta {
  code: SiteCountry;
  label: string;
  filterLabel: string;
  flag: string;
}

export function countryCodeToFlagEmoji(country: SiteCountry): string {
  if (country === 'global') {
    return '🌐';
  }
  const upper = country.toUpperCase();
  if (/^[A-Z]{2}$/.test(upper)) {
    return String.fromCodePoint(
      0x1f1e6 + upper.charCodeAt(0) - 65,
      0x1f1e6 + upper.charCodeAt(1) - 65,
    );
  }
  return '🏳️';
}

export const CORE_SUPPORTED_SITES: readonly SiteOption[] = [
  {
    id: 'wikidata',
    label: 'Wikidata',
    roles: ['database'],
    country: 'global',
    homepage: 'https://www.wikidata.org/',
  },
  {
    id: 'myshows',
    label: 'MyShows',
    roles: ['tracker'],
    country: 'RU',
    homepage: 'https://myshows.me/',
  },
  {
    id: 'crunchyroll',
    label: 'Crunchyroll',
    roles: ['cinema'],
    country: 'global',
    homepage: 'https://www.crunchyroll.com/',
  },
  {
    id: 'disneyplus',
    label: 'Disney+',
    roles: ['cinema'],
    country: 'global',
    homepage: 'https://www.disneyplus.com/',
  },
  {
    id: 'okko',
    label: 'Okko',
    roles: ['cinema'],
    country: 'RU',
    homepage: 'https://okko.tv/',
  },
  {
    id: 'plex',
    label: 'Plex',
    roles: ['cinema'],
    country: 'global',
    homepage: 'https://watch.plex.tv/',
  },
  {
    id: 'imdb',
    label: 'IMDb',
    roles: ['database'],
    country: 'global',
    homepage: 'https://www.imdb.com/',
  },
  {
    id: 'kinopoisk',
    label: 'Kinopoisk',
    roles: ['database'],
    country: 'RU',
    homepage: 'https://www.kinopoisk.ru/',
  },
  {
    id: 'tmdb',
    label: 'TMDB',
    roles: ['database'],
    country: 'global',
    homepage: 'https://www.themoviedb.org/',
  },
  {
    id: 'trakt',
    label: 'Trakt.tv',
    roles: ['tracker'],
    country: 'global',
    homepage: 'https://trakt.tv/',
  },
  {
    id: 'letterboxd',
    label: 'Letterboxd',
    roles: ['database'],
    country: 'global',
    homepage: 'https://letterboxd.com/',
  },
  {
    id: 'rottentomatoes',
    label: 'Rotten Tomatoes',
    roles: ['database'],
    country: 'global',
    homepage: 'https://www.rottentomatoes.com/',
  },
  {
    id: 'metacritic',
    label: 'Metacritic',
    roles: ['database'],
    country: 'global',
    homepage: 'https://www.metacritic.com/',
  },
  {
    id: 'tvguide',
    label: 'TV Guide',
    roles: ['database'],
    country: 'global',
    homepage: 'https://www.tvguide.com/',
  },
  {
    id: 'tvmaze',
    label: 'TVmaze',
    roles: ['database'],
    country: 'global',
    homepage: 'https://www.tvmaze.com/',
  },
  {
    id: 'mal',
    label: 'MyAnimeList',
    roles: ['tracker'],
    country: 'global',
    homepage: 'https://myanimelist.net/',
  },
] as const;

export const SUPPORTED_SITES: readonly SiteOption[] = /* @__PURE__ */ (() => [
  ...CORE_SUPPORTED_SITES,
  ...EXTRA_FILM_SITES.map((site) => ({
    id: site.id,
    label: site.nameEn,
    roles: site.roles,
    country: site.country,
    homepage: site.homepage,
  })),
])();

/**
 * Sites that have dedicated Wikidata properties for non-title entities (seasons / episodes).
 * `null` means all supported sites apply (standard show/movie pages).
 */
export const ENTITY_KIND_SUPPORTED_SITES: Readonly<Record<EntityKind, ReadonlySet<SiteId> | null>> = {
  title: null,
  season: new Set<SiteId>([
    'wikidata',
    'plex',
    'tmdb',
    'trakt',
    'rottentomatoes',
    'metacritic',
    'tvmaze',
  ]),
  episode: new Set<SiteId>([
    'wikidata',
    'plex',
    'imdb',
    'kinopoisk',
    'tmdb',
    'trakt',
    'rottentomatoes',
    'metacritic',
    'tvmaze',
  ]),
};

export function isSiteSupportedForEntityKind(site: SiteId, entityKind: EntityKind): boolean {
  const supported = ENTITY_KIND_SUPPORTED_SITES[entityKind];
  return supported === null || supported.has(site);
}

export type SiteRoleFilter = 'all' | SiteRole;
export type SiteCountryFilter = 'all' | SiteCountry;

export interface SiteFilterCriteria {
  role?: SiteRoleFilter;
  country?: SiteCountryFilter;
  query?: string;
  language?: Language;
}

export const DEFAULT_SITE_ORDER: readonly SiteId[] = /* @__PURE__ */ (() =>
  SUPPORTED_SITES.map((site) => site.id))();

export const DEFAULT_ENABLED_SITES: readonly SiteId[] = [
  'wikidata',
  'myshows',
  'crunchyroll',
  'disneyplus',
  'okko',
  'plex',
];

export const DEFAULT_AUTO_TRACK_ENABLED = true;
export const DEFAULT_DEBUG_MODE_ENABLED = false;
export const DEFAULT_SHOW_MISSING_LINKS = false;

export const SCROBBLE_CINEMAS: readonly CinemaId[] = [
  'crunchyroll',
  'disneyplus',
  'okko',
  'plex',
] as const;

export const SCROBBLE_TRACKERS: readonly TrackerId[] = ['myshows'] as const;

export const DEFAULT_SCROBBLE_CINEMAS: Readonly<Record<CinemaId, boolean>> = {
  crunchyroll: true,
  disneyplus: true,
  okko: true,
  plex: true,
};

export const DEFAULT_SCROBBLE_TRACKERS: Readonly<Record<TrackerId, boolean>> = {
  myshows: true,
};

export const SETTINGS_STORAGE_KEY = 'wc_settings:enabled_sites:v1';
export const SITE_ORDER_STORAGE_KEY = 'wc_settings:site_order:v1';
export const AUTO_TRACK_STORAGE_KEY = 'wc_settings:auto_track:v1';
export const SCROBBLE_CINEMAS_STORAGE_KEY = 'wc_settings:scrobble_cinemas:v1';
export const SCROBBLE_TRACKERS_STORAGE_KEY = 'wc_settings:scrobble_trackers:v1';
export const DEBUG_MODE_STORAGE_KEY = 'wc_settings:debug_mode:v1';
export const SHOW_MISSING_LINKS_STORAGE_KEY = 'wc_settings:show_missing_links:v1';
export const LANGUAGE_STORAGE_KEY = 'wc_settings:language:v1';

export interface SiteSettings {
  enabledSites: SiteId[];
  siteOrder: SiteId[];
}

const VALID_SITE_IDS = /* @__PURE__ */ (() =>
  new Set<string>(SUPPORTED_SITES.map((site) => site.id)))();
const SITE_OPTION_BY_ID = /* @__PURE__ */ (() =>
  new Map<SiteId, SiteOption>(SUPPORTED_SITES.map((site) => [site.id, site])))();

function getDefaultStorage(): StorageAreaLike {
  return chrome.storage.local;
}

const SITE_NAME_KEY_BY_ID: Readonly<Record<CoreSiteId, MessageKey>> = {
  wikidata: 'site.wikidata.name',
  myshows: 'site.myshows.name',
  crunchyroll: 'site.crunchyroll.name',
  disneyplus: 'site.disneyplus.name',
  okko: 'site.okko.name',
  plex: 'site.plex.name',
  imdb: 'site.imdb.name',
  kinopoisk: 'site.kinopoisk.name',
  tmdb: 'site.tmdb.name',
  trakt: 'site.trakt.name',
  letterboxd: 'site.letterboxd.name',
  rottentomatoes: 'site.rottentomatoes.name',
  metacritic: 'site.metacritic.name',
  tvguide: 'site.tvguide.name',
  tvmaze: 'site.tvmaze.name',
  mal: 'site.mal.name',
};

export function getSiteOption(id: SiteId): SiteOption {
  return SITE_OPTION_BY_ID.get(id)!;
}

export function getSiteLabel(id: SiteId, lang: Language = DEFAULT_LANGUAGE): string {
  const extraSite = getExtraFilmSite(id);
  if (extraSite) {
    return lang === 'ru' ? extraSite.nameRu : extraSite.nameEn;
  }
  return t(SITE_NAME_KEY_BY_ID[id as CoreSiteId], lang);
}

export function hasSiteRole(id: SiteId, role: SiteRole): boolean {
  return getSiteOption(id).roles.includes(role);
}

export function isCinemaSite(id: SiteId): boolean {
  return hasSiteRole(id, 'cinema');
}

export function isTrackerSite(id: SiteId): boolean {
  return hasSiteRole(id, 'tracker');
}

export function getSitesByRole(role: SiteRole): SiteId[] {
  return SUPPORTED_SITES.filter((site) => site.roles.includes(role)).map((site) => site.id);
}

export function getSiteCountryMeta(
  country: SiteCountry,
  lang: Language = DEFAULT_LANGUAGE,
): SiteCountryMeta {
  return {
    code: country,
    flag: countryCodeToFlagEmoji(country),
    label: formatCountryLabel(country, lang),
    filterLabel: formatCountryFilterLabel(country, lang),
  };
}

export function getAvailableSiteCountries(lang: Language = DEFAULT_LANGUAGE): SiteCountry[] {
  const seen = new Set<SiteCountry>();
  for (const site of SUPPORTED_SITES) {
    seen.add(site.country);
  }
  return [...seen].sort((a, b) => {
    if (a === 'global') return -1;
    if (b === 'global') return 1;
    return getSiteCountryMeta(a, lang).filterLabel.localeCompare(
      getSiteCountryMeta(b, lang).filterLabel,
      lang,
    );
  });
}

export function splitSitesBySelection(
  siteOrder: readonly SiteId[],
  selectedSites: ReadonlySet<SiteId> | readonly SiteId[],
): { selected: SiteId[]; unselected: SiteId[] } {
  const normalizedOrder = normalizeSiteOrder(siteOrder);
  const selectedSet =
    selectedSites instanceof Set ? selectedSites : new Set<SiteId>(selectedSites);
  const selected: SiteId[] = [];
  const unselected: SiteId[] = [];

  for (const id of normalizedOrder) {
    if (selectedSet.has(id)) {
      selected.push(id);
    } else {
      unselected.push(id);
    }
  }

  return { selected, unselected };
}

export function filterSiteIds(
  siteIds: readonly SiteId[],
  criteria: SiteFilterCriteria,
): SiteId[] {
  const role = criteria.role ?? 'all';
  const country = criteria.country ?? 'all';
  const query = criteria.query?.trim().toLowerCase() ?? '';
  const lang = criteria.language ?? DEFAULT_LANGUAGE;

  return siteIds.filter((id) => {
    const site = getSiteOption(id);
    if (role !== 'all' && !site.roles.includes(role)) {
      return false;
    }
    if (country !== 'all' && site.country !== country) {
      return false;
    }
    if (query.length > 0) {
      const localizedLabel = getSiteLabel(id, lang).toLowerCase();
      const englishLabel = lang === 'en' ? localizedLabel : getSiteLabel(id, 'en').toLowerCase();
      const homepage = site.homepage.toLowerCase();
      if (
        !localizedLabel.includes(query) &&
        !englishLabel.includes(query) &&
        !homepage.includes(query)
      ) {
        return false;
      }
    }
    return true;
  });
}

export function sortSiteIdsAlphabetically(
  siteIds: readonly SiteId[],
  lang: Language = DEFAULT_LANGUAGE,
): SiteId[] {
  return [...siteIds].sort((a, b) =>
    getSiteLabel(a, lang).localeCompare(getSiteLabel(b, lang), lang, {
      sensitivity: 'base',
    }),
  );
}

export function moveSelectedSite(
  siteOrder: readonly SiteId[],
  selectedSites: ReadonlySet<SiteId> | readonly SiteId[],
  siteId: SiteId,
  direction: 'up' | 'down',
): SiteId[] {
  const { selected } = splitSitesBySelection(siteOrder, selectedSites);
  const index = selected.indexOf(siteId);
  if (index === -1) {
    return normalizeSiteOrder(siteOrder);
  }

  const neighborIndex = direction === 'up' ? index - 1 : index + 1;
  const neighborId = selected[neighborIndex];
  if (!neighborId) {
    return normalizeSiteOrder(siteOrder);
  }

  return moveSiteRelative(
    siteOrder,
    siteId,
    neighborId,
    direction === 'up' ? 'before' : 'after',
  );
}

export function normalizeSiteOrder(value: unknown): SiteId[] {
  if (!Array.isArray(value)) {
    return [...DEFAULT_SITE_ORDER];
  }

  const ordered: SiteId[] = [];
  const seen = new Set<SiteId>();

  for (const item of value) {
    if (typeof item === 'string' && VALID_SITE_IDS.has(item)) {
      const id = item as SiteId;
      if (!seen.has(id)) {
        seen.add(id);
        ordered.push(id);
      }
    }
  }

  for (const id of DEFAULT_SITE_ORDER) {
    if (!seen.has(id)) {
      seen.add(id);
      ordered.push(id);
    }
  }

  return ordered;
}

export function normalizeEnabledSites(
  value: unknown,
  siteOrder?: readonly SiteId[],
): SiteId[] {
  const order = siteOrder ? normalizeSiteOrder(siteOrder) : null;

  if (!Array.isArray(value)) {
    if (order) {
      const defaults = new Set<SiteId>(DEFAULT_ENABLED_SITES);
      return order.filter((id) => defaults.has(id));
    }
    return [...DEFAULT_ENABLED_SITES];
  }

  const ordered: SiteId[] = [];
  const seen = new Set<SiteId>();

  for (const item of value) {
    if (typeof item === 'string' && VALID_SITE_IDS.has(item)) {
      const id = item as SiteId;
      if (!seen.has(id)) {
        seen.add(id);
        ordered.push(id);
      }
    }
  }

  if (order) {
    return order.filter((id) => seen.has(id));
  }

  return ordered;
}

export function reorderSiteList(
  order: readonly SiteId[],
  siteId: SiteId,
  targetIndex: number,
): SiteId[] {
  const list = normalizeSiteOrder(order);
  const fromIndex = list.indexOf(siteId);
  if (fromIndex === -1) {
    return list;
  }

  const clampedIndex = Math.max(0, Math.min(list.length - 1, Math.trunc(targetIndex)));
  if (fromIndex === clampedIndex) {
    return list;
  }

  const next = [...list];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(clampedIndex, 0, moved!);
  return next;
}

export function moveSiteRelative(
  order: readonly SiteId[],
  draggedId: SiteId,
  targetId: SiteId,
  position: 'before' | 'after',
): SiteId[] {
  const list = normalizeSiteOrder(order);
  if (draggedId === targetId) {
    return list;
  }

  const withoutDragged = list.filter((id) => id !== draggedId);
  if (withoutDragged.length === list.length) {
    return list;
  }

  const targetIndex = withoutDragged.indexOf(targetId);
  if (targetIndex === -1) {
    return list;
  }

  const insertIndex = position === 'before' ? targetIndex : targetIndex + 1;
  withoutDragged.splice(insertIndex, 0, draggedId);
  return withoutDragged;
}

export function getSitesForHost(sites: readonly SiteId[], currentHost: HostSiteId): SiteId[] {
  return normalizeEnabledSites(sites).filter((id) => id !== currentHost);
}

export async function getSiteSettings(
  storage: StorageAreaLike = getDefaultStorage(),
): Promise<SiteSettings> {
  const stored = await storage.get([SETTINGS_STORAGE_KEY, SITE_ORDER_STORAGE_KEY]);
  const hasStoredOrder = Array.isArray(stored[SITE_ORDER_STORAGE_KEY]);
  const siteOrder = normalizeSiteOrder(stored[SITE_ORDER_STORAGE_KEY]);
  const enabledSites = hasStoredOrder
    ? normalizeEnabledSites(stored[SETTINGS_STORAGE_KEY], siteOrder)
    : normalizeEnabledSites(stored[SETTINGS_STORAGE_KEY]);
  return { enabledSites, siteOrder };
}

export async function setSiteSettings(
  settings: { enabledSites: readonly SiteId[]; siteOrder: readonly SiteId[] },
  storage: StorageAreaLike = getDefaultStorage(),
): Promise<SiteSettings> {
  const siteOrder = normalizeSiteOrder(settings.siteOrder);
  const enabledSites = normalizeEnabledSites(settings.enabledSites, siteOrder);
  await storage.set({
    [SETTINGS_STORAGE_KEY]: enabledSites,
    [SITE_ORDER_STORAGE_KEY]: siteOrder,
  });
  return { enabledSites, siteOrder };
}

export async function getSiteOrder(
  storage: StorageAreaLike = getDefaultStorage(),
): Promise<SiteId[]> {
  const stored = await storage.get(SITE_ORDER_STORAGE_KEY);
  return normalizeSiteOrder(stored[SITE_ORDER_STORAGE_KEY]);
}

export async function setSiteOrder(
  order: readonly SiteId[],
  storage: StorageAreaLike = getDefaultStorage(),
): Promise<SiteSettings> {
  const stored = await storage.get(SETTINGS_STORAGE_KEY);
  const currentEnabled = normalizeEnabledSites(stored[SETTINGS_STORAGE_KEY]);
  return setSiteSettings({ enabledSites: currentEnabled, siteOrder: order }, storage);
}

export async function getEnabledSites(
  storage: StorageAreaLike = getDefaultStorage(),
): Promise<SiteId[]> {
  const stored = await storage.get(SETTINGS_STORAGE_KEY);
  return normalizeEnabledSites(stored[SETTINGS_STORAGE_KEY]);
}

export async function setEnabledSites(
  sites: readonly SiteId[],
  storage: StorageAreaLike = getDefaultStorage(),
): Promise<SiteId[]> {
  const normalized = normalizeEnabledSites(sites);
  await storage.set({ [SETTINGS_STORAGE_KEY]: normalized });
  return normalized;
}

export async function getAutoTrackEnabled(
  storage: StorageAreaLike = getDefaultStorage(),
): Promise<boolean> {
  const stored = await storage.get(AUTO_TRACK_STORAGE_KEY);
  const raw = stored[AUTO_TRACK_STORAGE_KEY];
  return typeof raw === 'boolean' ? raw : DEFAULT_AUTO_TRACK_ENABLED;
}

export async function setAutoTrackEnabled(
  enabled: boolean,
  storage: StorageAreaLike = getDefaultStorage(),
): Promise<boolean> {
  const value = Boolean(enabled);
  await storage.set({ [AUTO_TRACK_STORAGE_KEY]: value });
  return value;
}

export function normalizeScrobbleCinemas(value: unknown): Record<CinemaId, boolean> {
  const result: Record<CinemaId, boolean> = { ...DEFAULT_SCROBBLE_CINEMAS };
  if (Array.isArray(value)) {
    const enabledSet = new Set<string>(value.filter((item): item is string => typeof item === 'string'));
    for (const id of SCROBBLE_CINEMAS) {
      result[id] = enabledSet.has(id);
    }
    return result;
  }
  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    for (const id of SCROBBLE_CINEMAS) {
      if (typeof record[id] === 'boolean') {
        result[id] = record[id];
      }
    }
  }
  return result;
}

export function normalizeScrobbleTrackers(value: unknown): Record<TrackerId, boolean> {
  const result: Record<TrackerId, boolean> = { ...DEFAULT_SCROBBLE_TRACKERS };
  if (Array.isArray(value)) {
    const enabledSet = new Set<string>(value.filter((item): item is string => typeof item === 'string'));
    for (const id of SCROBBLE_TRACKERS) {
      result[id] = enabledSet.has(id);
    }
    return result;
  }
  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    for (const id of SCROBBLE_TRACKERS) {
      if (typeof record[id] === 'boolean') {
        result[id] = record[id];
      }
    }
  }
  return result;
}

export async function getScrobbleCinemas(
  storage: StorageAreaLike = getDefaultStorage(),
): Promise<Record<CinemaId, boolean>> {
  const stored = await storage.get(SCROBBLE_CINEMAS_STORAGE_KEY);
  return normalizeScrobbleCinemas(stored[SCROBBLE_CINEMAS_STORAGE_KEY]);
}

export async function setScrobbleCinemas(
  cinemas: Partial<Record<CinemaId, boolean>>,
  storage: StorageAreaLike = getDefaultStorage(),
): Promise<Record<CinemaId, boolean>> {
  const normalized = normalizeScrobbleCinemas(cinemas);
  await storage.set({ [SCROBBLE_CINEMAS_STORAGE_KEY]: normalized });
  return normalized;
}

export async function getScrobbleTrackers(
  storage: StorageAreaLike = getDefaultStorage(),
): Promise<Record<TrackerId, boolean>> {
  const stored = await storage.get(SCROBBLE_TRACKERS_STORAGE_KEY);
  return normalizeScrobbleTrackers(stored[SCROBBLE_TRACKERS_STORAGE_KEY]);
}

export async function setScrobbleTrackers(
  trackers: Partial<Record<TrackerId, boolean>>,
  storage: StorageAreaLike = getDefaultStorage(),
): Promise<Record<TrackerId, boolean>> {
  const normalized = normalizeScrobbleTrackers(trackers);
  await storage.set({ [SCROBBLE_TRACKERS_STORAGE_KEY]: normalized });
  return normalized;
}

export async function getDebugModeEnabled(
  storage: StorageAreaLike = getDefaultStorage(),
): Promise<boolean> {
  const stored = await storage.get(DEBUG_MODE_STORAGE_KEY);
  const raw = stored[DEBUG_MODE_STORAGE_KEY];
  return typeof raw === 'boolean' ? raw : DEFAULT_DEBUG_MODE_ENABLED;
}

export async function setDebugModeEnabled(
  enabled: boolean,
  storage: StorageAreaLike = getDefaultStorage(),
): Promise<boolean> {
  const value = Boolean(enabled);
  await storage.set({ [DEBUG_MODE_STORAGE_KEY]: value });
  return value;
}

export async function getShowMissingLinks(
  storage: StorageAreaLike = getDefaultStorage(),
): Promise<boolean> {
  const stored = await storage.get(SHOW_MISSING_LINKS_STORAGE_KEY);
  const raw = stored[SHOW_MISSING_LINKS_STORAGE_KEY];
  return typeof raw === 'boolean' ? raw : DEFAULT_SHOW_MISSING_LINKS;
}

export async function setShowMissingLinks(
  enabled: boolean,
  storage: StorageAreaLike = getDefaultStorage(),
): Promise<boolean> {
  const value = Boolean(enabled);
  await storage.set({ [SHOW_MISSING_LINKS_STORAGE_KEY]: value });
  return value;
}

export async function getLanguage(
  storage: StorageAreaLike = getDefaultStorage(),
  browserLocale?: string | null,
): Promise<Language> {
  const stored = await storage.get(LANGUAGE_STORAGE_KEY);
  const raw = stored[LANGUAGE_STORAGE_KEY];
  if (typeof raw === 'string') {
    return normalizeLanguage(raw);
  }
  return detectBrowserLanguage(browserLocale);
}

export async function initializeDefaultLanguage(
  storage: StorageAreaLike = getDefaultStorage(),
  browserLocale?: string | null,
): Promise<Language> {
  const stored = await storage.get(LANGUAGE_STORAGE_KEY);
  const raw = stored[LANGUAGE_STORAGE_KEY];
  if (typeof raw === 'string') {
    return normalizeLanguage(raw);
  }
  const detected = detectBrowserLanguage(browserLocale);
  await storage.set({ [LANGUAGE_STORAGE_KEY]: detected });
  return detected;
}

export async function setLanguage(
  language: Language,
  storage: StorageAreaLike = getDefaultStorage(),
): Promise<Language> {
  const normalized = normalizeLanguage(language);
  await storage.set({ [LANGUAGE_STORAGE_KEY]: normalized });
  return normalized;
}
