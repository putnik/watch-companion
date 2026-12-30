import { computeTitleSimilarity } from '../../shared/episode-matcher.ts';
import type { WatchedEpisodeInfo } from '../../shared/types.ts';
import { buildPlexUrl } from '../../shared/urls.ts';
import {
  cleanPlexDocumentTitle,
  detectPlexAppContentKind,
  extractPlexAirDate,
  extractPlexDurationSeconds,
  extractPlexIdFromUri,
  extractPlexSearchTitle,
  humanizePlexSlug,
  isPlexAppHostname,
  isPlexHostname,
  isPlexWatchHostname,
  normalizePlexMediaKey,
  parsePlexAppHash,
  parsePlexDetailsUrl,
} from '../plex.ts';
import type { CinemaWatchAdapter } from './types.ts';

export const PLEX_BRIDGE_SOURCE = 'watchcompanion-plex-bridge';

const SESSION_MOVIE_MAP_KEY = 'wc_plex_movie_map:v1';
const SESSION_SLUG_MAP_KEY = 'wc_plex_slug_map:v1';
const SESSION_RECENT_MOVIE_KEY = 'wc_plex_recent_movie:v1';
const MAX_CACHED_ENTRIES = 120;
const RECENT_MOVIE_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours

export interface PlexBridgeMetadataItem {
  plexId: string;
  plexParentId?: string;
  slug?: string;
  pathname?: string;
  kind?: 'movie' | 'show' | 'season' | 'episode';
  title?: string;
  durationSeconds?: number;
  airDate?: string;
  updatedAt?: number;
}

export type ParsedPlexWatchPlayback =
  | { surface: 'watch'; kind: 'movie'; slug: string; plexId?: string }
  | { surface: 'app'; provider: string; plexId: string };

interface CachedPlexMovieMetadata {
  plexId: string;
  slug?: string;
  title?: string;
  expectedDurationSeconds?: number;
  airDate?: string;
  isMovie?: boolean;
  updatedAt: number;
}

const movieByIdCache = new Map<string, CachedPlexMovieMetadata>();
const bridgeBySlugCache = new Map<string, PlexBridgeMetadataItem>();
const bridgeByPathCache = new Map<string, PlexBridgeMetadataItem>();
let recentMovieCache: CachedPlexMovieMetadata | null = null;
let sessionHydrated = false;

export function parsePlexWatchPlaybackUrl(url: URL): ParsedPlexWatchPlayback | null {
  if (isPlexWatchHostname(url.hostname)) {
    const match = url.pathname.match(
      /^(?:\/[a-z]{2}(?:-[a-z0-9]{2,4})?)?\/watch\/movie\/([a-z0-9][a-z0-9_-]*)\/?$/i,
    );
    if (!match?.[1]) {
      return null;
    }

    const slug = match[1].toLowerCase();
    const plexId =
      extractPlexIdFromUri(url.searchParams.get('uri')) ??
      extractPlexIdFromUri(url.searchParams.get('key')) ??
      undefined;

    return {
      surface: 'watch',
      kind: 'movie',
      slug,
      ...(plexId ? { plexId } : {}),
    };
  }

  if (isPlexAppHostname(url.hostname)) {
    const parsedApp = parsePlexAppHash(url.hash);
    if (!parsedApp) {
      return null;
    }
    return {
      surface: 'app',
      provider: parsedApp.provider,
      plexId: parsedApp.plexId,
    };
  }

  return null;
}

function safeReadSessionStorage<T>(key: string): T | null {
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) return null;
    const raw = window.sessionStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function safeWriteSessionStorage(key: string, value: unknown): void {
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) return;
    window.sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Non-fatal in private mode or quota overflow.
  }
}

function hydrateFromSession(): void {
  if (sessionHydrated) return;
  sessionHydrated = true;

  const savedMovies = safeReadSessionStorage<CachedPlexMovieMetadata[]>(SESSION_MOVIE_MAP_KEY);
  if (Array.isArray(savedMovies)) {
    for (const item of savedMovies) {
      const normalizedId = normalizePlexMediaKey(item?.plexId);
      if (normalizedId) {
        movieByIdCache.set(normalizedId, {
          ...item,
          plexId: normalizedId,
          ...(item.slug ? { slug: item.slug.toLowerCase() } : {}),
        });
      }
    }
  }

  const savedSlugs = safeReadSessionStorage<PlexBridgeMetadataItem[]>(SESSION_SLUG_MAP_KEY);
  if (Array.isArray(savedSlugs)) {
    for (const item of savedSlugs) {
      const normalizedId = normalizePlexMediaKey(item?.plexId);
      if (!normalizedId || !item.slug) continue;
      const slug = item.slug.toLowerCase();
      bridgeBySlugCache.set(slug, {
        ...item,
        plexId: normalizedId,
        slug,
      });
    }
  }

  const savedRecent = safeReadSessionStorage<CachedPlexMovieMetadata>(SESSION_RECENT_MOVIE_KEY);
  const recentId = normalizePlexMediaKey(savedRecent?.plexId);
  if (savedRecent && recentId && typeof savedRecent.updatedAt === 'number') {
    recentMovieCache = {
      ...savedRecent,
      plexId: recentId,
      ...(savedRecent.slug ? { slug: savedRecent.slug.toLowerCase() } : {}),
    };
  }
}

function persistCaches(): void {
  const movieEntries = Array.from(movieByIdCache.values())
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .slice(0, MAX_CACHED_ENTRIES);
  if (movieByIdCache.size > MAX_CACHED_ENTRIES) {
    movieByIdCache.clear();
    for (const entry of movieEntries) {
      movieByIdCache.set(entry.plexId, entry);
    }
  }
  safeWriteSessionStorage(SESSION_MOVIE_MAP_KEY, movieEntries);

  const slugEntries = Array.from(bridgeBySlugCache.values())
    .sort((a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0))
    .slice(0, MAX_CACHED_ENTRIES);
  if (bridgeBySlugCache.size > MAX_CACHED_ENTRIES) {
    bridgeBySlugCache.clear();
    for (const entry of slugEntries) {
      if (entry.slug) bridgeBySlugCache.set(entry.slug, entry);
    }
  }
  safeWriteSessionStorage(SESSION_SLUG_MAP_KEY, slugEntries);
}

export function recordPlexBridgeMetadata(
  items: readonly PlexBridgeMetadataItem[],
  now: number = Date.now(),
): void {
  hydrateFromSession();
  if (items.length === 0) return;

  let changed = false;
  for (const raw of items) {
    const plexId = normalizePlexMediaKey(raw?.plexId);
    if (!plexId) continue;

    const plexParentId = normalizePlexMediaKey(raw.plexParentId) ?? undefined;
    const slug = raw.slug?.trim().toLowerCase() || undefined;
    const pathname = raw.pathname?.trim().toLowerCase() || undefined;
    const normalized: PlexBridgeMetadataItem = {
      plexId,
      ...(plexParentId && plexParentId !== plexId ? { plexParentId } : {}),
      ...(slug ? { slug } : {}),
      ...(pathname ? { pathname } : {}),
      ...(raw.kind ? { kind: raw.kind } : {}),
      ...(raw.title ? { title: raw.title.trim() } : {}),
      ...(typeof raw.durationSeconds === 'number' && Number.isFinite(raw.durationSeconds)
        ? { durationSeconds: raw.durationSeconds }
        : {}),
      ...(raw.airDate ? { airDate: raw.airDate } : {}),
      updatedAt: raw.updatedAt ?? now,
    };

    if (slug) {
      const prev = bridgeBySlugCache.get(slug);
      bridgeBySlugCache.set(slug, {
        ...(prev ?? {}),
        ...normalized,
        slug,
      });
      changed = true;
    }

    if (pathname) {
      const prev = bridgeByPathCache.get(pathname);
      bridgeByPathCache.set(pathname, {
        ...(prev ?? {}),
        ...normalized,
        pathname,
      });
      changed = true;
    }

    if (normalized.kind === 'movie' || normalized.durationSeconds) {
      const prevMovie = movieByIdCache.get(plexId);
      const merged: CachedPlexMovieMetadata = {
        ...(prevMovie ?? { plexId, updatedAt: now }),
        plexId,
        ...(slug ? { slug } : {}),
        ...(normalized.title ? { title: normalized.title } : {}),
        ...(normalized.durationSeconds !== undefined
          ? { expectedDurationSeconds: normalized.durationSeconds }
          : {}),
        ...(normalized.airDate ? { airDate: normalized.airDate } : {}),
        ...(normalized.kind === 'movie' ? { isMovie: true } : {}),
        updatedAt: now,
      };
      movieByIdCache.set(plexId, merged);
      changed = true;
    }
  }

  if (changed) {
    persistCaches();
  }
}

export function getPlexBridgeMetadataForPage(
  pathname: string,
  slug?: string,
): PlexBridgeMetadataItem | null {
  hydrateFromSession();

  const normalizedPath = pathname.trim().toLowerCase();
  const byPath = bridgeByPathCache.get(normalizedPath);
  if (byPath) return byPath;

  if (slug) {
    const bySlug = bridgeBySlugCache.get(slug.trim().toLowerCase());
    if (bySlug) return bySlug;
  }

  return null;
}

export function rememberPlexMovieContext(
  doc: Document,
  url: URL,
  options: {
    plexId?: string;
    slug?: string;
    title?: string;
    isMovie?: boolean;
  } = {},
  now: number = Date.now(),
): void {
  hydrateFromSession();

  const parsedDetails = parsePlexDetailsUrl(url);
  const resolvedSlug =
    options.slug?.trim().toLowerCase() ??
    (parsedDetails?.surface === 'watch' ? parsedDetails.slug : undefined);

  const plexId =
    normalizePlexMediaKey(options.plexId) ??
    (parsedDetails?.surface === 'app' ? parsedDetails.plexId : null) ??
    (resolvedSlug ? bridgeBySlugCache.get(resolvedSlug)?.plexId ?? null : null);

  if (!plexId) return;

  const isMovie =
    options.isMovie ??
    (parsedDetails?.surface === 'watch'
      ? parsedDetails.kind === 'movie'
      : parsedDetails?.surface === 'app'
        ? detectPlexAppContentKind(doc, plexId) === 'movie'
        : false);

  if (!isMovie) return;

  const existing = movieByIdCache.get(plexId);
  const extractedTitle =
    options.title?.trim() || extractPlexSearchTitle(doc, parsedDetails) || undefined;
  const extractedDuration = extractPlexDurationSeconds(doc, resolvedSlug);
  const extractedAirDate = extractPlexAirDate(doc, resolvedSlug);

  const merged: CachedPlexMovieMetadata = {
    plexId,
    ...(resolvedSlug || existing?.slug ? { slug: resolvedSlug || existing?.slug } : {}),
    ...(extractedTitle || existing?.title ? { title: extractedTitle || existing?.title } : {}),
    ...(extractedDuration !== null
      ? { expectedDurationSeconds: extractedDuration }
      : existing?.expectedDurationSeconds !== undefined
        ? { expectedDurationSeconds: existing.expectedDurationSeconds }
        : {}),
    ...(extractedAirDate || existing?.airDate
      ? { airDate: extractedAirDate || existing?.airDate }
      : {}),
    isMovie: true,
    updatedAt: now,
  };

  movieByIdCache.set(plexId, merged);
  if (resolvedSlug) {
    const prevBridge = bridgeBySlugCache.get(resolvedSlug);
    bridgeBySlugCache.set(resolvedSlug, {
      ...(prevBridge ?? {}),
      plexId,
      slug: resolvedSlug,
      kind: 'movie',
      ...(merged.title ? { title: merged.title } : {}),
      ...(merged.expectedDurationSeconds !== undefined
        ? { durationSeconds: merged.expectedDurationSeconds }
        : {}),
      ...(merged.airDate ? { airDate: merged.airDate } : {}),
      updatedAt: now,
    });
  }
  recentMovieCache = merged;
  persistCaches();
  safeWriteSessionStorage(SESSION_RECENT_MOVIE_KEY, merged);
}

export function resetPlexWatchState(): void {
  movieByIdCache.clear();
  bridgeBySlugCache.clear();
  bridgeByPathCache.clear();
  recentMovieCache = null;
  sessionHydrated = false;
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      window.sessionStorage.removeItem(SESSION_MOVIE_MAP_KEY);
      window.sessionStorage.removeItem(SESSION_SLUG_MAP_KEY);
      window.sessionStorage.removeItem(SESSION_RECENT_MOVIE_KEY);
    }
  } catch {
    // Ignore storage errors.
  }
}

function canUseRecentMovieFallback(
  recent: CachedPlexMovieMetadata | null,
  playerTitle: string | null | undefined,
  now: number,
): recent is CachedPlexMovieMetadata {
  if (!recent) return false;
  if (now - recent.updatedAt > RECENT_MOVIE_TTL_MS) return false;

  if (recent.title && playerTitle) {
    return computeTitleSimilarity(recent.title, playerTitle) >= 0.6;
  }

  return true;
}

function isMatchingCurrentLocation(url: URL): boolean {
  if (typeof window === 'undefined' || !window.location) return true;
  if (isPlexAppHostname(url.hostname)) {
    const currentHash = window.location.hash ?? '';
    const currentParsed = parsePlexAppHash(currentHash);
    const targetParsed = parsePlexAppHash(url.hash);
    if (!currentParsed || !targetParsed) return currentHash === url.hash;
    return currentParsed.plexId === targetParsed.plexId;
  }
  return (window.location.pathname ?? '').toLowerCase() === url.pathname.toLowerCase();
}

export function extractPlexWatchEpisode(
  doc: Document,
  url: URL,
  now: number = Date.now(),
): WatchedEpisodeInfo | null {
  hydrateFromSession();

  if (!isPlexHostname(url.hostname)) {
    return null;
  }

  const parsedPlayback = parsePlexWatchPlaybackUrl(url);
  if (!parsedPlayback) {
    return null;
  }

  const isCurrentBrowserUrl = isMatchingCurrentLocation(url);

  if (parsedPlayback.surface === 'watch') {
    const slug = parsedPlayback.slug;
    const bridgeEntry = bridgeBySlugCache.get(slug);
    let plexId = parsedPlayback.plexId ?? bridgeEntry?.plexId ?? null;

    if (!plexId && isCurrentBrowserUrl) {
      const playerTitle = cleanPlexDocumentTitle(doc.title ?? '') || extractPlexSearchTitle(doc);
      if (canUseRecentMovieFallback(recentMovieCache, playerTitle || null, now)) {
        plexId = recentMovieCache.plexId;
      }
    }

    if (!plexId) {
      return null;
    }

    const cached = movieByIdCache.get(plexId);
    const slugTitle = humanizePlexSlug(slug) || null;
    const liveTitle = isCurrentBrowserUrl ? extractPlexSearchTitle(doc) : '';
    const title =
      cached?.title ??
      bridgeEntry?.title ??
      (liveTitle && liveTitle.toLowerCase() !== slugTitle?.toLowerCase() ? liveTitle : null) ??
      (liveTitle || null);

    const expectedDurationSeconds =
      cached?.expectedDurationSeconds ??
      bridgeEntry?.durationSeconds ??
      (isCurrentBrowserUrl ? extractPlexDurationSeconds(doc, slug) : null) ??
      null;

    const airDate =
      cached?.airDate ??
      bridgeEntry?.airDate ??
      (isCurrentBrowserUrl ? extractPlexAirDate(doc, slug) : null) ??
      null;

    return {
      cinema: 'plex',
      episodeKey: `plex:movie:${plexId}`,
      seriesIds: { plexId },
      seriesTitle: null,
      seasonNumber: null,
      episodeNumber: null,
      title,
      slugTitle,
      airDate,
      ...(expectedDurationSeconds !== null ? { expectedDurationSeconds } : {}),
      isSpecial: false,
      url: buildPlexUrl(plexId),
    };
  }

  // app.plex.tv playback on details URL (e.g. tv.plex.provider.vod/details?key=/library/metadata/<24hex>)
  const plexId = parsedPlayback.plexId;
  const cached = movieByIdCache.get(plexId);
  const liveKind = isCurrentBrowserUrl ? detectPlexAppContentKind(doc, plexId) : 'unknown';

  // Only track movies on app.plex.tv (never misattribute a show or season page as a movie).
  if (liveKind === 'show' || liveKind === 'season') {
    return null;
  }

  const isMovie =
    liveKind === 'movie' ||
    Boolean(cached?.isMovie) ||
    parsedPlayback.provider === 'tv.plex.provider.vod';

  if (!isMovie) {
    return null;
  }

  if (isCurrentBrowserUrl && liveKind === 'movie') {
    rememberPlexMovieContext(doc, url, { plexId, isMovie: true }, now);
  }

  const refreshedCache = movieByIdCache.get(plexId) ?? cached;
  const liveTitle = isCurrentBrowserUrl ? extractPlexSearchTitle(doc) : '';
  const title = (liveTitle || refreshedCache?.title) ?? null;
  const expectedDurationSeconds =
    (isCurrentBrowserUrl ? extractPlexDurationSeconds(doc) : null) ??
    refreshedCache?.expectedDurationSeconds ??
    null;
  const airDate =
    (isCurrentBrowserUrl ? extractPlexAirDate(doc) : null) ??
    refreshedCache?.airDate ??
    null;

  return {
    cinema: 'plex',
    episodeKey: `plex:movie:${plexId}`,
    seriesIds: { plexId },
    seriesTitle: null,
    seasonNumber: null,
    episodeNumber: null,
    title,
    slugTitle: refreshedCache?.slug ? humanizePlexSlug(refreshedCache.slug) : null,
    airDate,
    ...(expectedDurationSeconds !== null ? { expectedDurationSeconds } : {}),
    isSpecial: false,
    url: buildPlexUrl(plexId),
  };
}

export const plexWatchAdapter: CinemaWatchAdapter = {
  id: 'plex',
  matchesHost: isPlexHostname,
  isWatchPage: (pathname: string, url?: URL) => {
    if (url) {
      return parsePlexWatchPlaybackUrl(url) !== null;
    }
    return /^(?:\/[a-z]{2}(?:-[a-z0-9]{2,4})?)?\/watch\/movie\/[a-z0-9][a-z0-9_-]*\/?$/i.test(
      pathname,
    );
  },
  extractWatchEpisode: extractPlexWatchEpisode,
};
