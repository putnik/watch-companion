import { computeTitleSimilarity } from '../../shared/episode-matcher.ts';
import type { WatchedEpisodeInfo } from '../../shared/types.ts';
import { buildOkkoMovieUrl } from '../../shared/urls.ts';
import {
  cleanOkkoDocumentTitle,
  extractOkkoMovieAirDate,
  extractOkkoMovieDurationSeconds,
  extractOkkoSearchTitle,
  humanizeOkkoSlug,
  isOkkoHostname,
  parseOkkoPath,
} from '../okko.ts';
import type { CinemaWatchAdapter } from './types.ts';

const SESSION_MOVIE_MAP_KEY = 'wc_okko_movie_map:v1';
const SESSION_RECENT_MOVIE_KEY = 'wc_okko_recent_movie:v1';
const MAX_CACHED_MOVIE_ENTRIES = 100;
const RECENT_MOVIE_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours

export type ParsedOkkoWatchPath =
  | { kind: 'movie'; movieId: string }
  | { kind: 'player'; playerId: string };

interface CachedOkkoMovieMetadata {
  movieId: string;
  title?: string;
  expectedDurationSeconds?: number;
  airDate?: string;
  updatedAt: number;
}

const movieMetadataCache = new Map<string, CachedOkkoMovieMetadata>();
let recentMovieCache: CachedOkkoMovieMetadata | null = null;
let sessionHydrated = false;

export function parseOkkoWatchPath(pathname: string): ParsedOkkoWatchPath | null {
  const movieMatch = pathname.match(
    /^\/movie\/([a-z0-9][a-z0-9_-]*)(?:\/(?:player|watch))?\/?$/i,
  );
  if (movieMatch?.[1]) {
    return {
      kind: 'movie',
      movieId: movieMatch[1].toLowerCase(),
    };
  }

  const playerMatch = pathname.match(/^\/(?:player|watch)\/([a-z0-9][a-z0-9_-]*)\/?$/i);
  if (playerMatch?.[1]) {
    return {
      kind: 'player',
      playerId: playerMatch[1].toLowerCase(),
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

  const savedList = safeReadSessionStorage<CachedOkkoMovieMetadata[]>(SESSION_MOVIE_MAP_KEY);
  if (Array.isArray(savedList)) {
    for (const item of savedList) {
      if (item && typeof item.movieId === 'string' && /^[a-z0-9][a-z0-9_-]*$/i.test(item.movieId)) {
        movieMetadataCache.set(item.movieId.toLowerCase(), {
          ...item,
          movieId: item.movieId.toLowerCase(),
        });
      }
    }
  }

  const savedRecent = safeReadSessionStorage<CachedOkkoMovieMetadata>(SESSION_RECENT_MOVIE_KEY);
  if (
    savedRecent &&
    typeof savedRecent.movieId === 'string' &&
    /^[a-z0-9][a-z0-9_-]*$/i.test(savedRecent.movieId) &&
    typeof savedRecent.updatedAt === 'number'
  ) {
    recentMovieCache = {
      ...savedRecent,
      movieId: savedRecent.movieId.toLowerCase(),
    };
  }
}

function persistMovieCache(): void {
  const entries = Array.from(movieMetadataCache.values())
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .slice(0, MAX_CACHED_MOVIE_ENTRIES);

  if (movieMetadataCache.size > MAX_CACHED_MOVIE_ENTRIES) {
    movieMetadataCache.clear();
    for (const entry of entries) {
      movieMetadataCache.set(entry.movieId, entry);
    }
  }

  safeWriteSessionStorage(SESSION_MOVIE_MAP_KEY, entries);
}

export function rememberOkkoMovieContext(
  doc: Document,
  movieId: string,
  knownTitle?: string,
  now: number = Date.now(),
): void {
  hydrateFromSession();

  const normalizedId = movieId.trim().toLowerCase();
  if (!/^[a-z0-9][a-z0-9_-]*$/i.test(normalizedId)) return;

  const existing = movieMetadataCache.get(normalizedId);
  const extractedTitle = knownTitle?.trim() || extractOkkoSearchTitle(doc, normalizedId) || undefined;
  const extractedDuration = extractOkkoMovieDurationSeconds(doc, normalizedId);
  const extractedAirDate = extractOkkoMovieAirDate(doc, normalizedId);

  const merged: CachedOkkoMovieMetadata = {
    movieId: normalizedId,
    ...(extractedTitle || existing?.title ? { title: extractedTitle || existing?.title } : {}),
    ...(extractedDuration !== null
      ? { expectedDurationSeconds: extractedDuration }
      : existing?.expectedDurationSeconds !== undefined
        ? { expectedDurationSeconds: existing.expectedDurationSeconds }
        : {}),
    ...(extractedAirDate || existing?.airDate
      ? { airDate: extractedAirDate || existing?.airDate }
      : {}),
    updatedAt: now,
  };

  movieMetadataCache.set(normalizedId, merged);
  recentMovieCache = merged;
  persistMovieCache();
  safeWriteSessionStorage(SESSION_RECENT_MOVIE_KEY, merged);
}

export function resetOkkoWatchState(): void {
  movieMetadataCache.clear();
  recentMovieCache = null;
  sessionHydrated = false;
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      window.sessionStorage.removeItem(SESSION_MOVIE_MAP_KEY);
      window.sessionStorage.removeItem(SESSION_RECENT_MOVIE_KEY);
    }
  } catch {
    // Ignore storage errors.
  }
}

function extractMovieIdFromDomLinks(doc: Document, baseUrl: string): string | null {
  const links = doc.querySelectorAll<HTMLAnchorElement>('a[href*="/movie/"]');
  for (const link of Array.from(links)) {
    const href = link.getAttribute('href') ?? link.href;
    if (!href) continue;
    try {
      const resolved = new URL(href, baseUrl);
      if (!isOkkoHostname(resolved.hostname)) continue;
      const parsed = parseOkkoPath(resolved.pathname);
      if (parsed?.movieId) return parsed.movieId;
    } catch {
      continue;
    }
  }
  return null;
}

function canUseRecentMovieFallback(
  recent: CachedOkkoMovieMetadata | null,
  playerTitle: string | null | undefined,
  now: number,
): recent is CachedOkkoMovieMetadata {
  if (!recent) return false;
  if (now - recent.updatedAt > RECENT_MOVIE_TTL_MS) return false;

  if (recent.title && playerTitle) {
    return computeTitleSimilarity(recent.title, playerTitle) >= 0.6;
  }

  return true;
}

export function extractOkkoWatchEpisode(
  doc: Document,
  url: URL,
  now: number = Date.now(),
): WatchedEpisodeInfo | null {
  hydrateFromSession();

  if (!isOkkoHostname(url.hostname)) {
    return null;
  }

  const parsedWatch = parseOkkoWatchPath(url.pathname);
  if (!parsedWatch) {
    return null;
  }

  const isCurrentBrowserUrl =
    typeof window === 'undefined' ||
    !window.location?.pathname ||
    window.location.pathname.toLowerCase() === url.pathname.toLowerCase();

  let movieId: string | null = null;
  if (parsedWatch.kind === 'movie') {
    movieId = parsedWatch.movieId;
    if (isCurrentBrowserUrl) {
      rememberOkkoMovieContext(doc, movieId, undefined, now);
    }
  } else {
    const domMovieId = isCurrentBrowserUrl ? extractMovieIdFromDomLinks(doc, url.toString()) : null;
    if (domMovieId) {
      movieId = domMovieId;
    } else {
      const playerTitle = isCurrentBrowserUrl
        ? cleanOkkoDocumentTitle(doc.title ?? '') || extractOkkoSearchTitle(doc)
        : '';
      if (canUseRecentMovieFallback(recentMovieCache, playerTitle || null, now)) {
        movieId = recentMovieCache.movieId;
      }
    }
  }

  if (!movieId) {
    return null;
  }

  const cached = movieMetadataCache.get(movieId);
  const slugTitle = humanizeOkkoSlug(movieId) || null;
  const liveTitle = isCurrentBrowserUrl ? extractOkkoSearchTitle(doc, movieId) : '';
  const title =
    (liveTitle && liveTitle.toLowerCase() !== slugTitle?.toLowerCase() ? liveTitle : null) ??
    cached?.title ??
    (liveTitle || null);

  const expectedDurationSeconds =
    (isCurrentBrowserUrl ? extractOkkoMovieDurationSeconds(doc, movieId) : null) ??
    cached?.expectedDurationSeconds ??
    null;

  const airDate =
    (isCurrentBrowserUrl ? extractOkkoMovieAirDate(doc, movieId) : null) ??
    cached?.airDate ??
    null;

  return {
    cinema: 'okko',
    episodeKey: `okko:movie:${movieId}`,
    seriesIds: { okkoMovieId: movieId },
    seriesTitle: null,
    seasonNumber: null,
    episodeNumber: null,
    title,
    slugTitle,
    airDate,
    ...(expectedDurationSeconds !== null ? { expectedDurationSeconds } : {}),
    isSpecial: false,
    url: buildOkkoMovieUrl(movieId),
  };
}

export const okkoWatchAdapter: CinemaWatchAdapter = {
  id: 'okko',
  matchesHost: isOkkoHostname,
  isWatchPage: (pathname: string) => parseOkkoWatchPath(pathname) !== null,
  extractWatchEpisode: extractOkkoWatchEpisode,
};
