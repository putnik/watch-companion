import {
  DEFAULT_ENABLED_SITES,
  getSitesForHost,
  type SiteId,
} from '../shared/settings.ts';
import type { ExternalIds } from '../shared/types.ts';

export const TRAKT_BRIDGE_SOURCE = 'watchcompanion-trakt-bridge';

export type TraktPageKind = 'show' | 'movie';

export interface ParsedTraktPath {
  kind: TraktPageKind;
  slug: string;
  traktId: string;
}

export interface TraktBridgeMetadataItem {
  traktId: string;
  kind?: TraktPageKind;
  traktMovieId?: string;
  imdbId?: string;
  rottenTomatoesId?: string;
  letterboxdId?: string;
  tmdbMovieId?: string;
  tmdbTvId?: string;
  updatedAt?: number;
}

export interface TraktInjectionTarget {
  element: HTMLElement;
  placement: 'append' | 'after' | 'before';
  variant: 'inline' | 'block';
}

export interface TraktPageContext {
  kind: TraktPageKind;
  traktId: string;
  traktMovieId?: string;
  slug: string;
  target: TraktInjectionTarget;
  ids: ExternalIds;
  isAnime: boolean;
  searchTitle: string;
  signature: string;
}

const MAX_BRIDGE_CACHE_ENTRIES = 120;
const bridgeMetadataByTraktId = new Map<string, TraktBridgeMetadataItem>();

const RESERVED_CATALOG_SLUGS = new Set([
  'trending',
  'popular',
  'favorited',
  'played',
  'watched',
  'collected',
  'anticipated',
  'boxoffice',
  'updates',
  'recommended',
  'streaming',
  'top',
  'new',
  'upcoming',
]);

const EXCLUDED_ANCESTOR_SELECTOR = [
  'nav',
  'footer',
  '[role="navigation"]',
  '[role="banner"]',
  '[inert]',
  '.trakt-navbar',
  '.trakt-side-navbar',
  '.trakt-mobile-navbar',
  '.trakt-card',
  '[data-watchcompanion]',
].join(', ');

const HERO_EXCLUDED_ANCESTOR_SELECTOR = [
  EXCLUDED_ANCESTOR_SELECTOR,
  '[role="dialog"]',
  '[aria-modal="true"]',
].join(', ');

const RATINGS_BLOCK_SELECTORS = [
  '.trakt-summary-header .trakt-summary-ratings',
  '.trakt-summary-ratings',
  '#summary-ratings-wrapper .ratings',
  '#summary-ratings-wrapper',
  'ul.ratings',
];

const TITLE_SELECTORS = [
  'h1[data-testid="summary-media-title"]',
  '.trakt-summary-title h1',
  '.trakt-summary-header h1',
  '#summary-wrapper h1',
  'main h1',
  'h1',
];

const ANIME_TOKEN_PATTERN = /(?:^|[\s,•·/|;])(?:anime|аниме)(?:$|[\s,•·/|;])/i;
const ANIME_GENRE_HREF_PATTERN = /\/genres?\/anime(?:[/?#]|$)|[?&]genres=anime(?:&|$)/i;

export function isTraktHostname(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  return lower === 'trakt.tv' || lower === 'www.trakt.tv' || lower === 'app.trakt.tv';
}

export function parseTraktPath(pathname: string): ParsedTraktPath | null {
  const match = pathname.match(/^\/(shows|movies)\/([a-z0-9][a-z0-9_-]*)\/?$/i);
  if (!match?.[1] || !match[2]) {
    return null;
  }

  const section = match[1].toLowerCase() as 'shows' | 'movies';
  const slug = match[2].toLowerCase();
  if (RESERVED_CATALOG_SLUGS.has(slug)) {
    return null;
  }

  return {
    kind: section === 'shows' ? 'show' : 'movie',
    slug,
    traktId: `${section}/${slug}`,
  };
}

export function extractImdbIdFromUrl(rawUrl: string | null | undefined): string | null {
  if (!rawUrl) return null;
  const trimmed = rawUrl.trim();
  if (/^tt\d+$/i.test(trimmed)) {
    return trimmed.toLowerCase();
  }
  const match = trimmed.match(/imdb\.com\/title\/(tt\d+)/i);
  return match?.[1]?.toLowerCase() ?? null;
}

export function extractRottenTomatoesIdFromUrl(rawUrl: string | null | undefined): string | null {
  if (!rawUrl) return null;
  const trimmed = rawUrl.trim();
  if (/^(?:m|tv)\/[a-z0-9][a-z0-9_-]*$/i.test(trimmed)) {
    return trimmed.toLowerCase();
  }
  const match = trimmed.match(/rottentomatoes\.com\/(m|tv)\/([a-z0-9][a-z0-9_-]*)/i);
  if (!match?.[1] || !match[2]) {
    return null;
  }
  return `${match[1].toLowerCase()}/${match[2].toLowerCase()}`;
}

export function extractLetterboxdIdFromUrl(rawUrl: string | null | undefined): string | null {
  if (!rawUrl) return null;
  const trimmed = rawUrl.trim();
  if (/^[a-z0-9][a-z0-9_-]*$/i.test(trimmed) && !trimmed.includes('.')) {
    return trimmed.toLowerCase();
  }
  const match = trimmed.match(/letterboxd\.com\/film\/([a-z0-9][a-z0-9_-]*)/i);
  return match?.[1]?.toLowerCase() ?? null;
}

export function recordTraktBridgeMetadata(
  items: readonly TraktBridgeMetadataItem[],
  now: number = Date.now(),
): boolean {
  if (items.length === 0) return false;

  let changed = false;
  for (const item of items) {
    const key = item?.traktId?.trim().toLowerCase().replace(/^\/+|\/+$/g, '');
    if (!key || !/^(?:shows|movies)\/[a-z0-9][a-z0-9_-]*$/.test(key)) continue;

    const prev = bridgeMetadataByTraktId.get(key);
    const merged: TraktBridgeMetadataItem = {
      ...(prev ?? { traktId: key }),
      traktId: key,
      ...(item.kind ? { kind: item.kind } : {}),
      ...(item.traktMovieId && /^\d+$/.test(item.traktMovieId)
        ? { traktMovieId: item.traktMovieId }
        : {}),
      ...(item.imdbId && /^tt\d+$/i.test(item.imdbId)
        ? { imdbId: item.imdbId.toLowerCase() }
        : {}),
      ...(item.rottenTomatoesId && /^(?:m|tv)\/[a-z0-9][a-z0-9_-]*$/i.test(item.rottenTomatoesId)
        ? { rottenTomatoesId: item.rottenTomatoesId.toLowerCase() }
        : {}),
      ...(item.letterboxdId && /^[a-z0-9][a-z0-9_-]*$/i.test(item.letterboxdId)
        ? { letterboxdId: item.letterboxdId.toLowerCase() }
        : {}),
      ...(item.tmdbMovieId && /^\d+$/.test(item.tmdbMovieId)
        ? { tmdbMovieId: item.tmdbMovieId }
        : {}),
      ...(item.tmdbTvId && /^\d+$/.test(item.tmdbTvId) ? { tmdbTvId: item.tmdbTvId } : {}),
      updatedAt: item.updatedAt ?? now,
    };

    const prevComparable = prev ? JSON.stringify({ ...prev, updatedAt: 0 }) : '';
    const nextComparable = JSON.stringify({ ...merged, updatedAt: 0 });
    if (prevComparable !== nextComparable) {
      changed = true;
    }

    bridgeMetadataByTraktId.set(key, merged);
  }

  while (bridgeMetadataByTraktId.size > MAX_BRIDGE_CACHE_ENTRIES) {
    const oldestKey = bridgeMetadataByTraktId.keys().next().value;
    if (oldestKey === undefined) break;
    bridgeMetadataByTraktId.delete(oldestKey);
  }

  return changed;
}

export function getTraktBridgeMetadata(traktId: string): TraktBridgeMetadataItem | null {
  return bridgeMetadataByTraktId.get(traktId.trim().toLowerCase()) ?? null;
}

export function resetTraktBridgeState(): void {
  bridgeMetadataByTraktId.clear();
}

export function cleanTraktDocumentTitle(rawTitle: string): string {
  const cleaned = rawTitle
    .replace(/\s*[—–\-|]\s*Trakt(?:\s+Web|\.tv)?\s*$/i, '')
    .replace(/\s*\(\d{4}(?:\s*[–—\-]\s*\d{4})?\)\s*$/i, '')
    .trim();

  if (!cleaned || /^trakt(?:\s+web|\.tv)?$/i.test(cleaned)) {
    return '';
  }

  return cleaned;
}

export function humanizeTraktSlug(slug: string): string {
  return slug
    .replace(/-(?:19\d{2}|20\d{2})$/, '')
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function isVisuallyHidden(el: HTMLElement): boolean {
  if (el.hidden || el.getAttribute('aria-hidden') === 'true') {
    return true;
  }

  const className = typeof el.className === 'string' ? el.className : '';
  if (/\b(?:sr-only|visually-hidden)\b/i.test(className)) {
    return true;
  }

  if (typeof window !== 'undefined' && typeof window.getComputedStyle === 'function') {
    const style = window.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden') {
      return true;
    }
  }

  if (typeof el.getBoundingClientRect === 'function') {
    const rect = el.getBoundingClientRect();
    if (rect.width <= 2 || rect.height <= 2) {
      return true;
    }
  }

  return false;
}

function isInsideExcludedContainer(el: HTMLElement, excludeDialogs = true): boolean {
  const selector = excludeDialogs ? HERO_EXCLUDED_ANCESTOR_SELECTOR : EXCLUDED_ANCESTOR_SELECTOR;
  if (el.closest(selector)) {
    return true;
  }

  const header = el.closest('header');
  if (header && !header.closest('main, .trakt-summary-header')) {
    if (
      typeof header.querySelector === 'function' &&
      !header.querySelector('h1') &&
      header.querySelector('nav, [role="navigation"], input[type="search"]')
    ) {
      return true;
    }
  }

  return false;
}

function isUsableHeroElement(el: HTMLElement | null): el is HTMLElement {
  if (!el) return false;
  if (isInsideExcludedContainer(el, true)) return false;
  return !isVisuallyHidden(el);
}

export function isTraktDarkSurface(doc: Document = document): boolean {
  const theme = doc.documentElement?.getAttribute('data-theme')?.trim().toLowerCase();
  if (theme === 'dark') return true;
  if (theme === 'light') return false;

  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    if (window.matchMedia('(prefers-color-scheme: light)').matches) {
      return false;
    }
    if (window.matchMedia('(prefers-color-scheme: dark)').matches) {
      return true;
    }
  }

  return true;
}

/**
 * Extracts the numeric Trakt.tv film ID (Wikidata P12492) from a movie page's
 * JSON-LD poster URL (https://media.trakt.tv/movies/<id>/...), poster DOM image,
 * or classic [data-movie-id] attribute.
 */
export function extractTraktMovieNumericId(
  doc: Document,
  expectedTraktId?: string,
): string | null {
  const lowerExpected = expectedTraktId?.toLowerCase();

  // 1. JSON-LD image URL (e.g. "https://media.trakt.tv/movies/1254/thumb/poster.webp")
  const scripts = doc.querySelectorAll<HTMLScriptElement>('script[type="application/ld+json"]');
  for (const script of Array.from(scripts)) {
    const raw = script.textContent?.trim();
    if (!raw) continue;
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      continue;
    }
    if (!parsed || typeof parsed !== 'object') continue;
    const node = parsed as Record<string, unknown>;
    const type = node['@type'];
    const isMovie = type === 'Movie' || (Array.isArray(type) && type.includes('Movie'));
    if (!isMovie) continue;

    // Guard against stale SSR JSON-LD after SPA navigation.
    if (lowerExpected && typeof node.url === 'string' && node.url) {
      try {
        const parsedUrl = parseTraktPath(new URL(node.url, 'https://app.trakt.tv').pathname);
        if (parsedUrl && parsedUrl.traktId !== lowerExpected) {
          continue;
        }
      } catch {
        // Ignore malformed URL.
      }
    }

    const imageCandidates: string[] = [];
    if (typeof node.image === 'string') {
      imageCandidates.push(node.image);
    } else if (Array.isArray(node.image)) {
      for (const item of node.image) {
        if (typeof item === 'string') imageCandidates.push(item);
      }
    }
    for (const imgUrl of imageCandidates) {
      const match = imgUrl.match(/media\.trakt\.tv\/movies\/(\d+)(?:\/|$)/i);
      if (match?.[1]) {
        return match[1];
      }
    }
  }

  // 2. Classic Trakt data-movie-id attribute
  const movieIdEl = doc.querySelector<HTMLElement>('[data-movie-id]');
  if (movieIdEl && !isInsideExcludedContainer(movieIdEl, true)) {
    const attrVal = movieIdEl.getAttribute('data-movie-id')?.trim();
    if (attrVal && /^\d+$/.test(attrVal)) {
      return attrVal;
    }
  }

  // 3. Summary poster image src (media.trakt.tv/movies/<id>/...)
  const posterImgs = doc.querySelectorAll<HTMLImageElement>(
    '.trakt-summary-poster img[src*="media.trakt.tv/movies/"], #summary-wrapper img[src*="media.trakt.tv/movies/"]',
  );
  for (const img of Array.from(posterImgs)) {
    if (isInsideExcludedContainer(img, true)) continue;
    const src = img.getAttribute('src') ?? img.src ?? '';
    const match = src.match(/media\.trakt\.tv\/movies\/(\d+)(?:\/|$)/i);
    if (match?.[1]) {
      return match[1];
    }
  }

  return null;
}

export function extractTraktExternalIdsFromLinks(
  doc: Document,
  kind: TraktPageKind,
): Partial<
  Pick<ExternalIds, 'imdbId' | 'rottenTomatoesId' | 'letterboxdId' | 'tmdbMovieId' | 'tmdbTvId'>
> {
  const ids: Partial<
    Pick<ExternalIds, 'imdbId' | 'rottenTomatoesId' | 'letterboxdId' | 'tmdbMovieId' | 'tmdbTvId'>
  > = {};
  const scopes = Array.from(
    doc.querySelectorAll<HTMLElement>(
      '.trakt-summary-content, [role="dialog"], #summary-wrapper, main',
    ),
  );
  const effectiveScopes = scopes.length > 0 ? scopes : doc.body ? [doc.body] : [];

  for (const scope of effectiveScopes) {
    const links = scope.querySelectorAll<HTMLAnchorElement>(
      'a[href*="imdb.com/title/"], a[href*="rottentomatoes.com/"], a[href*="letterboxd.com/film/"], a[href*="themoviedb.org/"]',
    );
    for (const link of Array.from(links)) {
      if (isInsideExcludedContainer(link, false)) continue;
      const href = link.getAttribute('href') ?? link.href ?? '';
      if (!href) continue;

      if (!ids.imdbId) {
        const imdbId = extractImdbIdFromUrl(href);
        if (imdbId) ids.imdbId = imdbId;
      }

      if (!ids.rottenTomatoesId) {
        const rtId = extractRottenTomatoesIdFromUrl(href);
        if (rtId) ids.rottenTomatoesId = rtId;
      }

      if (kind === 'movie' && !ids.letterboxdId) {
        const lbId = extractLetterboxdIdFromUrl(href);
        if (lbId) ids.letterboxdId = lbId;
      }

      if (kind === 'movie' && !ids.tmdbMovieId) {
        const tmdbMovieMatch = href.match(/themoviedb\.org\/movie\/(\d+)/i);
        if (tmdbMovieMatch?.[1]) {
          ids.tmdbMovieId = tmdbMovieMatch[1];
        }
      }

      if (kind === 'show' && !ids.tmdbTvId) {
        const tmdbTvMatch = href.match(/themoviedb\.org\/tv\/(\d+)/i);
        if (tmdbTvMatch?.[1]) {
          ids.tmdbTvId = tmdbTvMatch[1];
        }
      }
    }
  }

  return ids;
}

export function extractTraktSearchTitle(doc: Document, slug?: string): string {
  for (const selector of TITLE_SELECTORS) {
    const el = doc.querySelector<HTMLElement>(selector);
    if (!el || isInsideExcludedContainer(el, true)) continue;
    const cleaned = cleanTraktDocumentTitle(el.textContent?.replace(/\s+/g, ' ').trim() ?? '');
    if (cleaned) {
      return cleaned;
    }
  }

  const ogTitle = doc
    .querySelector<HTMLMetaElement>('meta[property="og:title"]')
    ?.getAttribute('content');
  if (ogTitle) {
    const cleanedOg = cleanTraktDocumentTitle(ogTitle);
    if (cleanedOg) return cleanedOg;
  }

  const fromDocTitle = cleanTraktDocumentTitle(doc.title ?? '');
  if (fromDocTitle) {
    return fromDocTitle;
  }

  return slug ? humanizeTraktSlug(slug) : '';
}

export function detectTraktAnime(doc: Document): boolean {
  const scope =
    doc.querySelector<HTMLElement>(
      '.trakt-summary-header, .trakt-summary-content, #summary-wrapper, main',
    ) ?? doc.body;
  if (!scope) return false;

  const subtitleNodes = scope.querySelectorAll<HTMLElement>(
    '.trakt-summary-subtitle, .trakt-summary-subtitle p, .genres, [itemprop="genre"]',
  );
  for (const node of Array.from(subtitleNodes)) {
    if (isInsideExcludedContainer(node, true)) continue;
    const text = (node.textContent ?? '').replace(/\s+/g, ' ').trim();
    if (text && text.length <= 200 && ANIME_TOKEN_PATTERN.test(text)) {
      return true;
    }
  }

  const genreLinks = scope.querySelectorAll<HTMLAnchorElement>('a[href]');
  for (const link of Array.from(genreLinks)) {
    if (isInsideExcludedContainer(link, true)) continue;
    const href = link.getAttribute('href') ?? '';
    if (ANIME_GENRE_HREF_PATTERN.test(href)) {
      return true;
    }
    const text = (link.textContent ?? '').replace(/\s+/g, ' ').trim();
    if (text && /^(?:anime|аниме)$/i.test(text)) {
      return true;
    }
  }

  return false;
}

export function findTraktInjectionTarget(doc: Document): TraktInjectionTarget | null {
  for (const selector of RATINGS_BLOCK_SELECTORS) {
    const candidates = doc.querySelectorAll<HTMLElement>(selector);
    for (const candidate of Array.from(candidates)) {
      if (isUsableHeroElement(candidate)) {
        return { element: candidate, placement: 'after', variant: 'block' };
      }
    }
  }

  const titleContainer = doc.querySelector<HTMLElement>('.trakt-summary-title');
  if (isUsableHeroElement(titleContainer)) {
    return { element: titleContainer, placement: 'after', variant: 'block' };
  }

  for (const selector of TITLE_SELECTORS) {
    const heading = doc.querySelector<HTMLElement>(selector);
    if (isUsableHeroElement(heading)) {
      return { element: heading, placement: 'after', variant: 'block' };
    }
  }

  return null;
}

export function extractTraktPageContext(
  doc: Document,
  pathname: string,
  enabledSites: readonly SiteId[] = DEFAULT_ENABLED_SITES,
  bridgeMeta?: TraktBridgeMetadataItem | null,
): TraktPageContext | null {
  const parsed = parseTraktPath(pathname);
  if (!parsed) return null;

  const target = findTraktInjectionTarget(doc);
  if (!target) return null;

  const resolvedBridge = bridgeMeta !== undefined ? bridgeMeta : getTraktBridgeMetadata(parsed.traktId);
  const domIds = extractTraktExternalIdsFromLinks(doc, parsed.kind);

  const traktMovieId =
    parsed.kind === 'movie'
      ? (resolvedBridge?.traktMovieId ?? extractTraktMovieNumericId(doc, parsed.traktId) ?? undefined)
      : undefined;

  const imdbId = resolvedBridge?.imdbId ?? domIds.imdbId;
  const rottenTomatoesId = resolvedBridge?.rottenTomatoesId ?? domIds.rottenTomatoesId;
  const letterboxdId =
    parsed.kind === 'movie' ? (resolvedBridge?.letterboxdId ?? domIds.letterboxdId) : undefined;
  const tmdbMovieId =
    parsed.kind === 'movie' ? (resolvedBridge?.tmdbMovieId ?? domIds.tmdbMovieId) : undefined;
  const tmdbTvId =
    parsed.kind === 'show' ? (resolvedBridge?.tmdbTvId ?? domIds.tmdbTvId) : undefined;

  const ids: ExternalIds = {
    traktId: parsed.traktId,
    ...(traktMovieId ? { traktMovieId } : {}),
    ...(imdbId ? { imdbId } : {}),
    ...(rottenTomatoesId ? { rottenTomatoesId } : {}),
    ...(letterboxdId ? { letterboxdId } : {}),
    ...(tmdbMovieId ? { tmdbMovieId } : {}),
    ...(tmdbTvId ? { tmdbTvId } : {}),
  };

  const isAnime = detectTraktAnime(doc);
  const searchTitle = extractTraktSearchTitle(doc, parsed.slug);
  const hostSites = getSitesForHost(enabledSites, 'trakt');

  const signature = JSON.stringify({
    site: 'trakt',
    kind: parsed.kind,
    traktId: parsed.traktId,
    traktMovieId: traktMovieId ?? null,
    imdbId: imdbId ?? null,
    rottenTomatoesId: rottenTomatoesId ?? null,
    letterboxdId: letterboxdId ?? null,
    tmdbMovieId: tmdbMovieId ?? null,
    tmdbTvId: tmdbTvId ?? null,
    isAnime,
    searchTitle,
    sites: hostSites,
  });

  return {
    kind: parsed.kind,
    traktId: parsed.traktId,
    ...(traktMovieId ? { traktMovieId } : {}),
    slug: parsed.slug,
    target,
    ids,
    isAnime,
    searchTitle,
    signature,
  };
}
