import type { StorageAreaLike } from './cache.ts';
import type { SiteRole } from './types.ts';

export type SiteId =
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
  | 'mal';

export type HostSiteId =
  | 'myshows'
  | 'crunchyroll'
  | 'disneyplus'
  | 'okko'
  | 'plex'
  | 'imdb'
  | 'kinopoisk'
  | 'tmdb'
  | 'trakt';

export interface SiteOption {
  id: SiteId;
  label: string;
  roles: readonly SiteRole[];
}

export const SUPPORTED_SITES: readonly SiteOption[] = [
  { id: 'wikidata', label: 'Викиданные', roles: ['database'] },
  { id: 'myshows', label: 'MyShows', roles: ['tracker'] },
  { id: 'crunchyroll', label: 'Crunchyroll', roles: ['cinema'] },
  { id: 'disneyplus', label: 'Disney+', roles: ['cinema'] },
  { id: 'okko', label: 'Okko', roles: ['cinema'] },
  { id: 'plex', label: 'Plex', roles: ['cinema'] },
  { id: 'imdb', label: 'IMDb', roles: ['database'] },
  { id: 'kinopoisk', label: 'Кинопоиск', roles: ['database'] },
  { id: 'tmdb', label: 'TMDB', roles: ['database'] },
  { id: 'trakt', label: 'Trakt.tv', roles: ['tracker'] },
  { id: 'mal', label: 'MyAnimeList', roles: ['tracker'] },
] as const;

export const DEFAULT_SITE_ORDER: readonly SiteId[] = SUPPORTED_SITES.map((site) => site.id);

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

export const SETTINGS_STORAGE_KEY = 'wc_settings:enabled_sites:v1';
export const SITE_ORDER_STORAGE_KEY = 'wc_settings:site_order:v1';
export const AUTO_TRACK_STORAGE_KEY = 'wc_settings:auto_track:v1';
export const DEBUG_MODE_STORAGE_KEY = 'wc_settings:debug_mode:v1';

export interface SiteSettings {
  enabledSites: SiteId[];
  siteOrder: SiteId[];
}

const VALID_SITE_IDS = new Set<string>(SUPPORTED_SITES.map((site) => site.id));
const SITE_OPTION_BY_ID = new Map<SiteId, SiteOption>(
  SUPPORTED_SITES.map((site) => [site.id, site]),
);

function getDefaultStorage(): StorageAreaLike {
  return chrome.storage.local;
}

export function getSiteOption(id: SiteId): SiteOption {
  return SITE_OPTION_BY_ID.get(id)!;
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
