import { parseAirDate } from '../shared/episode-matcher.ts';
import {
  DEFAULT_ENABLED_SITES,
  getSitesForHost,
  type SiteId,
} from '../shared/settings.ts';
import type { ExternalIds } from '../shared/types.ts';

export type PlexSurface = 'watch' | 'app';
export type PlexContentKind = 'movie' | 'show' | 'season' | 'unknown';

export interface ParsedPlexWatchPath {
  surface: 'watch';
  kind: 'movie' | 'show' | 'season';
  slug: string;
  seasonNumber?: number;
  locale?: string;
}

export interface ParsedPlexAppHash {
  surface: 'app';
  provider: string;
  plexId: string;
}

export type ParsedPlexDetailsUrl = ParsedPlexWatchPath | ParsedPlexAppHash;

export interface PlexInjectionTarget {
  element: HTMLElement;
  placement: 'append' | 'after' | 'before';
  variant: 'inline' | 'block';
  surface: PlexSurface;
}

export interface PlexPageContext {
  surface: PlexSurface;
  kind: PlexContentKind;
  plexId?: string;
  plexParentId?: string;
  slug?: string;
  target: PlexInjectionTarget;
  ids: ExternalIds;
  isAnime: boolean;
  searchTitle: string;
  signature: string;
}

export interface PlexJsonLdItem {
  kind: 'movie' | 'show';
  plexId?: string;
  slug?: string;
  name?: string;
  durationSeconds?: number;
  airDate?: string;
  isAnime?: boolean;
}

const PLEX_KEY_REGEX = /^[0-9a-f]{24}$/i;

const EXCLUDED_ANCESTOR_SELECTOR = [
  'nav',
  'footer',
  '[role="navigation"]',
  '[role="banner"]',
  '[role="dialog"]',
  '[aria-modal="true"]',
  '[inert]',
  '[data-testid*="nav" i]',
  '[data-testid*="sidebar" i]',
  '[data-testid*="header" i]',
  '[data-testid*="footer" i]',
  '[data-watchcompanion]',
].join(', ');

const WATCH_WATCHLIST_BUTTON_SELECTORS = [
  '[data-testid="metadata-top-level-items"] [data-testid="upsellWatchlist"]',
  '[data-testid="metadata-top-level-items"] [data-testid="addToWatchlist"]',
  '[data-testid="metadata-top-level-items"] [data-testid="removeFromWatchlist"]',
  '[data-testid="metadata-top-level-items"] [data-id="upsellWatchlist"]',
  '[data-testid="metadata-top-level-items"] [data-id="addToWatchlist"]',
  '[data-testid="metadata-top-level-items"] [data-id="removeFromWatchlist"]',
  '[data-testid="upsellWatchlist"]',
  '[data-testid="addToWatchlist"]',
  '[data-testid="removeFromWatchlist"]',
  '[data-id="upsellWatchlist"]',
  '[data-id="addToWatchlist"]',
  '[data-id="removeFromWatchlist"]',
];

const WATCH_WATCHLIST_LABEL_PATTERN =
  /(?:add to watchlist|remove from watchlist|in watchlist|added to watchlist|добавить в список просмотра|убрать из списка просмотра|в списке просмотра)/i;

const APP_PLAYED_BUTTON_SELECTORS = [
  '[data-testid="metadata-top-level-items"] [data-testid="preplay-togglePlayedState"]',
  '[data-testid="metadata-top-level-items"] [data-testid="preplay-watched"]',
  '[data-testid="preplay-togglePlayedState"]',
  '[data-testid="preplay-watched"]',
];

const APP_PLAYED_LABEL_PATTERN =
  /(?:отметить как просмотрен|убрать отметку о просмотре|отметить как непросмотрен|mark as played|mark as unplayed|mark as watched|mark as unwatched)/i;

const SEASON_SUBTITLE_PATTERN =
  /^(?:season|сезон|series|staffel|saison|temporada|stagione)\s*\d+\b/i;

const EPISODE_SUBTITLE_PATTERN =
  /^(?:s\d+\s*[·•:\-–—]?\s*e\d+|episode\s*\d+|серия\s*\d+|эпизод\s*\d+)\b/i;

const ANIME_TOKEN_PATTERN = /(?:^|[\s,•·/|;])(?:anime|аниме)(?:$|[\s,•·/|;])/i;
const ANIME_HREF_PATTERN = /(?:\/category\/anime\b|\/genre\/anime\b|[?&]genre=anime\b)/i;

const WATCH_STOP_SELECTOR = [
  'h1',
  '[data-testid="metadata-title"]',
  '[data-testid="metadata-ratings"]',
  '[data-testid="watch"]',
].join(', ');

const APP_STOP_SELECTOR = [
  'h1',
  '[data-testid="metadata-title"]',
  '[data-testid="metadata-ratings"]',
  '[data-testid="metadata-children"]',
].join(', ');

export function isPlexWatchHostname(hostname: string): boolean {
  return hostname.toLowerCase() === 'watch.plex.tv';
}

export function isPlexAppHostname(hostname: string): boolean {
  return hostname.toLowerCase() === 'app.plex.tv';
}

export function isPlexHostname(hostname: string): boolean {
  return isPlexWatchHostname(hostname) || isPlexAppHostname(hostname);
}

export function normalizePlexMediaKey(raw: string | null | undefined): string | null {
  const trimmed = raw?.trim();
  if (!trimmed || !PLEX_KEY_REGEX.test(trimmed)) {
    return null;
  }
  return trimmed.toLowerCase();
}

export function extractPlexIdFromUri(rawUri: string | null | undefined): string | null {
  if (!rawUri) return null;

  const candidates = [rawUri];
  try {
    const decoded = decodeURIComponent(rawUri);
    if (decoded !== rawUri) {
      candidates.push(decoded);
    }
    const doubleDecoded = decodeURIComponent(decoded);
    if (doubleDecoded !== decoded) {
      candidates.push(doubleDecoded);
    }
  } catch {
    // Ignore malformed percent-encoding.
  }

  for (const candidate of candidates) {
    const match = candidate.match(/\/library\/metadata\/([0-9a-f]{24})(?:\/children)?(?:[/?#&]|$)/i);
    if (match?.[1]) {
      return match[1].toLowerCase();
    }
  }

  return null;
}

export function parsePlexWatchPath(pathname: string): ParsedPlexWatchPath | null {
  const match = pathname.match(
    /^(?:\/([a-z]{2}(?:-[a-z0-9]{2,4})?))?\/(movie|show)\/([a-z0-9][a-z0-9_-]*)(?:\/season\/(\d+))?\/?$/i,
  );
  if (!match?.[2] || !match[3]) {
    return null;
  }

  const locale = match[1]?.toLowerCase();
  const baseKind = match[2].toLowerCase() as 'movie' | 'show';
  const slug = match[3].toLowerCase();
  const seasonNum = match[4] ? Number(match[4]) : undefined;

  if (baseKind === 'movie' && seasonNum !== undefined) {
    return null;
  }

  if (seasonNum !== undefined && Number.isFinite(seasonNum)) {
    return {
      surface: 'watch',
      kind: 'season',
      slug,
      seasonNumber: seasonNum,
      ...(locale ? { locale } : {}),
    };
  }

  return {
    surface: 'watch',
    kind: baseKind,
    slug,
    ...(locale ? { locale } : {}),
  };
}

export function parsePlexAppHash(hash: string): ParsedPlexAppHash | null {
  const trimmed = hash.trim();
  if (!trimmed) return null;

  const stripped = trimmed.replace(/^#!?/, '');
  const queryIndex = stripped.indexOf('?');
  const routePath = queryIndex >= 0 ? stripped.slice(0, queryIndex) : stripped;
  const queryString = queryIndex >= 0 ? stripped.slice(queryIndex + 1) : '';

  const providerMatch = routePath.match(/^\/provider\/([^/?#]+)\/details\/?$/i);
  if (!providerMatch?.[1] || !queryString) {
    return null;
  }

  const params = new URLSearchParams(queryString);
  const rawKey = params.get('key');
  const plexId = extractPlexIdFromUri(rawKey);
  if (!plexId) {
    return null;
  }

  return {
    surface: 'app',
    provider: providerMatch[1].toLowerCase(),
    plexId,
  };
}

export function parsePlexDetailsUrl(url: URL): ParsedPlexDetailsUrl | null {
  if (isPlexWatchHostname(url.hostname)) {
    return parsePlexWatchPath(url.pathname);
  }
  if (isPlexAppHostname(url.hostname)) {
    return parsePlexAppHash(url.hash);
  }
  return null;
}

export function cleanPlexDocumentTitle(rawTitle: string): string {
  const cleaned = rawTitle
    .replace(/\s*[—–\-|]\s*Plex(?:\.tv)?\s*$/i, '')
    .replace(/\s+Free\s+on\s+Plex\s*$/i, '')
    .replace(/\s+on\s+Plex\s*$/i, '')
    .replace(/\s+(?:Full\s+Movie|Streaming|Online)(?:\s+Free)?\s*$/i, '')
    .replace(/^Watch\s+/i, '')
    .replace(/\s*\(\d{4}(?:\s*[–—\-]\s*\d{4})?\)\s*$/i, '')
    .trim();

  if (!cleaned || /^plex(?:\.tv)?$/i.test(cleaned)) {
    return '';
  }

  return cleaned;
}

export function humanizePlexSlug(slug: string): string {
  return slug
    .replace(/-(?:19\d{2}|20\d{2})$/, '')
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Parses ISO-8601 durations including Plex's "P0Y0M0DT0H0M6348S" format.
 */
export function parsePlexIso8601DurationSeconds(raw: string | null | undefined): number | null {
  if (!raw) return null;
  const match = raw
    .trim()
    .match(
      /^P(?:(\d+)Y)?(?:(\d+)M)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/i,
    );
  if (!match) return null;

  const days = match[3] ? Number(match[3]) : 0;
  const hours = match[4] ? Number(match[4]) : 0;
  const minutes = match[5] ? Number(match[5]) : 0;
  const seconds = match[6] ? Number(match[6]) : 0;
  const total = days * 86400 + hours * 3600 + minutes * 60 + seconds;
  if (!Number.isFinite(total) || total < 60 || total > 36_000) {
    return null;
  }
  return total;
}

/**
 * Parses English and Russian human-readable durations such as:
 * "1h 45m", "1 hour 45 minutes", "1час. 45мин.", "1 ч 45 мин", "105 min", "105 мин."
 */
export function parsePlexHumanDurationSeconds(raw: string | null | undefined): number | null {
  if (!raw) return null;
  const text = raw.replace(/\s+/g, ' ').trim();
  if (!text || text.length > 120) return null;

  // Reject "осталось 1час. 44мин." / "1h 44m left" remaining-time badges.
  if (/(?:осталось|left|remaining)/i.test(text)) {
    return null;
  }

  const hmMatch = text.match(
    /(?:^|[^\d])(\d{1,2})\s*(?:час(?:а|ов)?\.?|ч\.?|hours?|hrs?|h)(?:\s*(\d{1,2})\s*(?:минут[аы]?\.?|мин\.?|м\.?|minutes?|mins?|m))?(?:$|[^a-zа-яё\d])/iu,
  );
  if (hmMatch?.[1]) {
    const hours = Number(hmMatch[1]);
    const mins = hmMatch[2] ? Number(hmMatch[2]) : 0;
    const total = hours * 3600 + mins * 60;
    if (total >= 60 && total <= 36_000) {
      return total;
    }
  }

  const minsOnlyMatch = text.match(
    /(?:^|[^\d])(\d{1,3})\s*(?:минут[аы]?\.?|мин\.?|minutes?|mins?|m)(?:$|[^a-zа-яё\d])/iu,
  );
  if (minsOnlyMatch?.[1]) {
    const total = Number(minsOnlyMatch[1]) * 60;
    if (total >= 60 && total <= 36_000) {
      return total;
    }
  }

  return null;
}

function collectJsonLdNodes(raw: unknown, out: Record<string, unknown>[]): void {
  if (!raw || typeof raw !== 'object') return;
  if (Array.isArray(raw)) {
    for (const item of raw) collectJsonLdNodes(item, out);
    return;
  }
  const obj = raw as Record<string, unknown>;
  out.push(obj);
  if (Array.isArray(obj['@graph'])) {
    collectJsonLdNodes(obj['@graph'], out);
  }
}

function hasAnimeTokenInJsonLdValue(value: unknown): boolean {
  if (typeof value === 'string') {
    return ANIME_TOKEN_PATTERN.test(value);
  }
  if (Array.isArray(value)) {
    return value.some((item) => hasAnimeTokenInJsonLdValue(item));
  }
  return false;
}

function extractSlugFromWatchUrl(rawUrl: string): string | null {
  try {
    const resolved = new URL(rawUrl, 'https://watch.plex.tv');
    const parsed = parsePlexWatchPath(resolved.pathname);
    if (parsed) return parsed.slug;
    const watchMatch = resolved.pathname.match(
      /^(?:\/[a-z]{2}(?:-[a-z0-9]{2,4})?)?\/watch\/(?:movie|show)\/([a-z0-9][a-z0-9_-]*)\/?$/i,
    );
    return watchMatch?.[1]?.toLowerCase() ?? null;
  } catch {
    return null;
  }
}

export function extractPlexJsonLdItem(
  doc: Document,
  expectedSlug?: string,
): PlexJsonLdItem | null {
  const scripts = doc.querySelectorAll<HTMLScriptElement>('script[type="application/ld+json"]');
  const lowerExpected = expectedSlug?.toLowerCase();

  for (const script of Array.from(scripts)) {
    const content = script.textContent?.trim();
    if (!content) continue;

    let parsed: unknown;
    try {
      parsed = JSON.parse(content);
    } catch {
      continue;
    }

    const nodes: Record<string, unknown>[] = [];
    collectJsonLdNodes(parsed, nodes);

    let breadcrumbSlug: string | undefined;
    for (const node of nodes) {
      if (node['@type'] === 'BreadcrumbList' && Array.isArray(node.itemListElement)) {
        for (const item of node.itemListElement) {
          if (item && typeof item === 'object' && typeof (item as { item?: unknown }).item === 'string') {
            const foundSlug = extractSlugFromWatchUrl((item as { item: string }).item);
            if (foundSlug) {
              breadcrumbSlug = foundSlug;
            }
          }
        }
      }
    }

    for (const node of nodes) {
      const type = node['@type'];
      const isMovie =
        type === 'Movie' || (Array.isArray(type) && type.includes('Movie'));
      const isShow =
        type === 'TVSeries' ||
        type === 'TVSeason' ||
        (Array.isArray(type) && (type.includes('TVSeries') || type.includes('TVSeason')));
      if (!isMovie && !isShow) continue;

      const videoObj =
        node.video && typeof node.video === 'object'
          ? (node.video as Record<string, unknown>)
          : null;
      const contentUrl =
        (typeof videoObj?.contentUrl === 'string' && videoObj.contentUrl) ||
        (typeof node.url === 'string' && node.url) ||
        '';

      const nodeSlug =
        (contentUrl ? extractSlugFromWatchUrl(contentUrl) : null) ?? breadcrumbSlug;

      // Guard against stale SSR JSON-LD after SPA client-side navigation.
      if (lowerExpected && nodeSlug && nodeSlug !== lowerExpected) {
        continue;
      }

      const plexId =
        extractPlexIdFromUri(contentUrl) ??
        (typeof videoObj?.embedUrl === 'string' ? extractPlexIdFromUri(videoObj.embedUrl) : null) ??
        undefined;

      const name = typeof node.name === 'string' ? cleanPlexDocumentTitle(node.name) : '';
      const durationSeconds =
        (typeof node.duration === 'string' ? parsePlexIso8601DurationSeconds(node.duration) : null) ??
        (typeof videoObj?.duration === 'string'
          ? parsePlexIso8601DurationSeconds(videoObj.duration)
          : null);
      const airDate =
        typeof node.datePublished === 'string'
          ? (parseAirDate(node.datePublished) ?? undefined)
          : typeof node.dateCreated === 'string'
            ? (parseAirDate(node.dateCreated) ?? undefined)
            : undefined;
      const isAnime =
        hasAnimeTokenInJsonLdValue(node.genre) || hasAnimeTokenInJsonLdValue(node.keywords);

      return {
        kind: isMovie ? 'movie' : 'show',
        ...(plexId ? { plexId } : {}),
        ...(nodeSlug ? { slug: nodeSlug } : {}),
        ...(name ? { name } : {}),
        ...(durationSeconds !== null ? { durationSeconds } : {}),
        ...(airDate ? { airDate } : {}),
        ...(isAnime ? { isAnime: true } : {}),
      };
    }
  }

  return null;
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

function isInsideExcludedContainer(el: HTMLElement): boolean {
  if (el.closest(EXCLUDED_ANCESTOR_SELECTOR)) {
    return true;
  }

  const header = el.closest('header');
  if (header && !header.closest('main')) {
    if (
      typeof header.querySelector === 'function' &&
      !header.querySelector('h1') &&
      header.querySelector('nav, [role="navigation"], input[type="search"], [data-testid="searchButton"]')
    ) {
      return true;
    }
  }

  return false;
}

function isUsableHeroElement(el: HTMLElement | null): el is HTMLElement {
  if (!el) return false;
  if (isInsideExcludedContainer(el)) return false;
  return !isVisuallyHidden(el);
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Extracts a 24-hex P11460 Plex media key from a watch.plex.tv page DOM/scripts
 * when bridge metadata is not yet available (e.g. VOD watch links, JSON-LD, SSR RSC scripts).
 */
export function extractPlexWatchDomId(
  doc: Document,
  slug: string,
  kind: 'movie' | 'show' | 'season' = 'movie',
): string | null {
  const lowerSlug = slug.toLowerCase();

  // 1. Direct watch CTA link inside hero (<a data-testid="watch" href="...uri=...">).
  const watchLinks = doc.querySelectorAll<HTMLAnchorElement>(
    '[data-testid="metadata-top-level-items"] a[data-testid="watch"][href], a[data-testid="watch"][href], [data-testid="metadata-top-level-items"] a[href*="/library/metadata/"], [data-testid="metadata-top-level-items"] a[href*="metadata%2F"]',
  );
  for (const link of Array.from(watchLinks)) {
    if (isInsideExcludedContainer(link)) continue;
    const href = link.getAttribute('href') ?? link.href ?? '';
    if (!href) continue;

    // If the link is a /watch/<kind>/<slug> link, verify slug matches current route.
    const linkSlug = extractSlugFromWatchUrl(href);
    if (linkSlug && linkSlug !== lowerSlug) continue;

    const id = extractPlexIdFromUri(href);
    if (id) return id;
  }

  // 2. JSON-LD video.contentUrl (with slug guard against stale SSR JSON-LD).
  const jsonLd = extractPlexJsonLdItem(doc, lowerSlug);
  if (jsonLd?.plexId) {
    return jsonLd.plexId;
  }

  // 3. Inline Next.js RSC payload scripts (SSR direct load) scoped to the current slug.
  const escapedSlug = escapeRegExp(lowerSlug);
  const routeKind = kind === 'movie' ? 'movie' : 'show';
  const rscPatterns: RegExp[] = [
    new RegExp(
      `tv\\.plex\\.provider\\.(?:discover|metadata|vod)-([0-9a-f]{24})[\\s\\S]{0,160}\\/${routeKind}\\/${escapedSlug}(?:["\\\\/?#]|$)`,
      'i',
    ),
    new RegExp(
      `\\\\?"ratingKey\\\\?"\\s*:\\s*\\\\?"([0-9a-f]{24})\\\\?"[\\s\\S]{0,240}\\\\?"slug\\\\?"\\s*:\\s*\\\\?"${escapedSlug}\\\\?"`,
      'i',
    ),
    new RegExp(
      `\\\\?"slug\\\\?"\\s*:\\s*\\\\?"${escapedSlug}\\\\?"[\\s\\S]{0,240}\\\\?"ratingKey\\\\?"\\s*:\\s*\\\\?"([0-9a-f]{24})\\\\?"`,
      'i',
    ),
  ];

  const scripts = doc.querySelectorAll<HTMLScriptElement>('script:not([src])');
  for (const script of Array.from(scripts)) {
    const text = script.textContent ?? '';
    if (!text || text.length < 40 || !text.toLowerCase().includes(lowerSlug)) continue;
    for (const pattern of rscPatterns) {
      const match = text.match(pattern);
      if (match?.[1]) {
        return match[1].toLowerCase();
      }
    }
  }

  return null;
}

/**
 * On app.plex.tv season/episode pages, h1[data-testid="metadata-title"] contains a link
 * pointing to the parent TV show's metadata details URL.
 */
export function extractPlexAppParentId(doc: Document, currentPlexId?: string): string | null {
  const titleEl = doc.querySelector<HTMLElement>('[data-testid="metadata-title"]');
  if (!titleEl || isInsideExcludedContainer(titleEl)) return null;

  const links = titleEl.querySelectorAll<HTMLAnchorElement>('a[href]');
  for (const link of Array.from(links)) {
    const href = link.getAttribute('href') ?? link.href ?? '';
    if (!href) continue;

    let hash = '';
    try {
      hash = new URL(href, 'https://app.plex.tv/desktop/').hash;
    } catch {
      hash = href;
    }

    const parsed = parsePlexAppHash(hash);
    if (parsed?.plexId && parsed.plexId !== currentPlexId?.toLowerCase()) {
      return parsed.plexId;
    }
  }

  return null;
}

export function detectPlexAppContentKind(
  doc: Document,
  currentPlexId?: string,
): PlexContentKind {
  const parentId = extractPlexAppParentId(doc, currentPlexId);
  const subtitle = (
    doc.querySelector<HTMLElement>('[data-testid="metadata-subtitle"]')?.textContent ?? ''
  )
    .replace(/\s+/g, ' ')
    .trim();

  if (parentId || SEASON_SUBTITLE_PATTERN.test(subtitle) || EPISODE_SUBTITLE_PATTERN.test(subtitle)) {
    return 'season';
  }

  // On app.plex.tv, movie pages have duration in metadata-line1 (e.g. "1час. 45мин." or "1h 45m")
  // and/or source=movies in genre links and/or "Режиссёр"/"Directed by" in metadata-subtitle.
  const line1 = doc.querySelector<HTMLElement>('[data-testid="metadata-line1"]');
  if (line1 && !isInsideExcludedContainer(line1)) {
    if (parsePlexHumanDurationSeconds(line1.textContent) !== null) {
      return 'movie';
    }
    const genreLinks = line1.querySelectorAll<HTMLAnchorElement>('a[href]');
    for (const link of Array.from(genreLinks)) {
      const href = link.getAttribute('href') ?? '';
      if (/[?&]source=movies(?:&|$)/i.test(href)) {
        return 'movie';
      }
      if (/[?&]source=shows(?:&|$)/i.test(href)) {
        return 'show';
      }
    }
  }

  if (/(?:режисс[её]р|directed by)/i.test(subtitle)) {
    return 'movie';
  }

  // Show pages render a Seasons hub or Season N cards inside metadata-children.
  const children = doc.querySelector<HTMLElement>('[data-testid="metadata-children"]');
  if (children) {
    const hubTitles = children.querySelectorAll<HTMLElement>(
      '[data-testid="hubTitle"], [data-testid="metadataTitleLink"]',
    );
    for (const el of Array.from(hubTitles)) {
      const text = (el.textContent ?? '').replace(/\s+/g, ' ').trim();
      if (/^(?:seasons?|сезоны?)$/i.test(text) || SEASON_SUBTITLE_PATTERN.test(text)) {
        return 'show';
      }
    }
  }

  return 'unknown';
}

export function extractPlexSearchTitle(
  doc: Document,
  parsed?: ParsedPlexDetailsUrl | null,
): string {
  const titleEl = doc.querySelector<HTMLElement>(
    '[data-testid="metadata-title"], main h1, h1',
  );
  if (titleEl && !isInsideExcludedContainer(titleEl)) {
    const text = (titleEl.textContent ?? '').replace(/\s+/g, ' ').trim();
    const cleaned = cleanPlexDocumentTitle(text);
    if (cleaned) {
      return cleaned;
    }
  }

  if (!parsed || parsed.surface === 'watch') {
    const slug = parsed?.surface === 'watch' ? parsed.slug : undefined;
    const jsonLd = extractPlexJsonLdItem(doc, slug);
    if (jsonLd?.name) {
      return jsonLd.name;
    }

    const ogUrl = doc
      .querySelector<HTMLMetaElement>('meta[property="og:url"]')
      ?.getAttribute('content');
    const ogSlug = ogUrl ? extractSlugFromWatchUrl(ogUrl) : null;
    if (!slug || !ogSlug || ogSlug === slug) {
      const ogTitle = doc
        .querySelector<HTMLMetaElement>('meta[property="og:title"]')
        ?.getAttribute('content');
      if (ogTitle) {
        const cleanedOg = cleanPlexDocumentTitle(ogTitle);
        if (cleanedOg) return cleanedOg;
      }
    }
  }

  const fromDocTitle = cleanPlexDocumentTitle(doc.title ?? '');
  if (fromDocTitle) {
    return fromDocTitle;
  }

  if (parsed?.surface === 'watch') {
    return humanizePlexSlug(parsed.slug);
  }

  return '';
}

export function detectPlexAnime(
  doc: Document,
  parsed?: ParsedPlexDetailsUrl | null,
): boolean {
  const topLevel =
    doc.querySelector<HTMLElement>('[data-testid="metadata-top-level-items"]') ??
    doc.querySelector<HTMLElement>('main') ??
    doc.body;

  if (topLevel) {
    const lineNodes = topLevel.querySelectorAll<HTMLElement>(
      '[data-testid="metadata-line1"], [data-testid="metadata-line2"]',
    );
    for (const node of Array.from(lineNodes)) {
      if (isInsideExcludedContainer(node)) continue;
      const links = node.querySelectorAll<HTMLAnchorElement>('a[href]');
      for (const link of Array.from(links)) {
        const href = link.getAttribute('href') ?? '';
        if (ANIME_HREF_PATTERN.test(href)) {
          return true;
        }
        const text = (link.textContent ?? '').replace(/\s+/g, ' ').trim();
        if (text && ANIME_TOKEN_PATTERN.test(text)) {
          return true;
        }
      }
      const text = (node.textContent ?? '').replace(/\s+/g, ' ').trim();
      if (text && text.length <= 200 && ANIME_TOKEN_PATTERN.test(text)) {
        return true;
      }
    }
  }

  if (!parsed || parsed.surface === 'watch') {
    const slug = parsed?.surface === 'watch' ? parsed.slug : undefined;
    const jsonLd = extractPlexJsonLdItem(doc, slug);
    if (jsonLd?.isAnime) {
      return true;
    }

    const tags = doc.querySelectorAll<HTMLMetaElement>('meta[property="video:tag"]');
    for (const tag of Array.from(tags)) {
      const content = tag.getAttribute('content') ?? '';
      if (ANIME_TOKEN_PATTERN.test(content)) {
        return true;
      }
    }
  }

  return false;
}

export function extractPlexDurationSeconds(
  doc: Document,
  expectedSlug?: string,
): number | null {
  const jsonLd = extractPlexJsonLdItem(doc, expectedSlug);
  if (jsonLd?.durationSeconds) {
    return jsonLd.durationSeconds;
  }

  const durationEl = doc.querySelector<HTMLElement>('[data-testid="duration"]');
  if (durationEl && !isInsideExcludedContainer(durationEl)) {
    const fromEl =
      parsePlexHumanDurationSeconds(durationEl.textContent) ??
      parsePlexHumanDurationSeconds(durationEl.getAttribute('aria-label'));
    if (fromEl !== null) {
      return fromEl;
    }
  }

  const line1 = doc.querySelector<HTMLElement>('[data-testid="metadata-line1"]');
  if (line1 && !isInsideExcludedContainer(line1)) {
    const fromLine1 = parsePlexHumanDurationSeconds(line1.textContent);
    if (fromLine1 !== null) {
      return fromLine1;
    }
  }

  const ogUrl = doc
    .querySelector<HTMLMetaElement>('meta[property="og:url"]')
    ?.getAttribute('content');
  const ogSlug = ogUrl ? extractSlugFromWatchUrl(ogUrl) : null;
  if (!expectedSlug || !ogSlug || ogSlug === expectedSlug.toLowerCase()) {
    const metaDuration = doc
      .querySelector<HTMLMetaElement>('meta[property="video:duration"]')
      ?.getAttribute('content');
    if (metaDuration && /^\d+$/.test(metaDuration.trim())) {
      const sec = Number(metaDuration.trim());
      if (sec >= 60 && sec <= 36_000) {
        return sec;
      }
    }
  }

  return null;
}

export function extractPlexAirDate(
  doc: Document,
  expectedSlug?: string,
): string | null {
  const jsonLd = extractPlexJsonLdItem(doc, expectedSlug);
  if (jsonLd?.airDate) {
    return jsonLd.airDate;
  }

  const ogUrl = doc
    .querySelector<HTMLMetaElement>('meta[property="og:url"]')
    ?.getAttribute('content');
  const ogSlug = ogUrl ? extractSlugFromWatchUrl(ogUrl) : null;
  if (!expectedSlug || !ogSlug || ogSlug === expectedSlug.toLowerCase()) {
    const metaDate = doc
      .querySelector<HTMLMetaElement>('meta[property="video:release_date"]')
      ?.getAttribute('content');
    const parsed = parseAirDate(metaDate);
    if (parsed) {
      return parsed;
    }
  }

  return null;
}

function isHorizontalRowContainer(el: HTMLElement): boolean {
  if (typeof window !== 'undefined' && typeof window.getComputedStyle === 'function') {
    const style = window.getComputedStyle(el);
    if (style) {
      const display = style.display ?? '';
      if (display === 'flex' || display === 'inline-flex') {
        const dir = style.flexDirection || 'row';
        return dir === 'row' || dir === 'row-reverse';
      }
    }
  }
  return false;
}

function isStopWrapper(el: HTMLElement, stopSelector: string): boolean {
  const tag = el.tagName?.toUpperCase() ?? '';
  if (
    tag === 'MAIN' ||
    tag === 'SECTION' ||
    tag === 'ARTICLE' ||
    tag === 'BODY' ||
    tag === 'HTML'
  ) {
    return true;
  }
  if (
    el.getAttribute('data-testid') === 'metadata-top-level-items' ||
    el.getAttribute('data-testid') === 'metadata'
  ) {
    return true;
  }
  if (typeof el.querySelector === 'function' && el.querySelector(stopSelector)) {
    return true;
  }
  return false;
}

function countInteractiveControls(el: HTMLElement): number {
  if (typeof el.querySelectorAll !== 'function') return 0;
  return el.querySelectorAll('a, button, [role="button"]').length;
}

function resolveActionRowAnchor(
  button: HTMLElement,
  stopSelector: string,
): HTMLElement {
  let current: HTMLElement = button;

  for (let depth = 0; depth < 3; depth++) {
    const parent = current.parentElement;
    if (!parent || !isUsableHeroElement(parent) || isStopWrapper(parent, stopSelector)) {
      break;
    }

    if (isHorizontalRowContainer(parent)) {
      current = parent;
      continue;
    }

    // In jsdom / unit tests without computed flex styles, climb to the direct action row
    // container that holds this button (and its sibling action buttons) without crossing
    // into the outer column wrapper.
    if (current === button) {
      const controls = countInteractiveControls(parent);
      if (controls >= 1 && controls <= 8) {
        current = parent;
        continue;
      }
    }

    break;
  }

  return current;
}

function findWatchWatchlistButton(doc: Document): HTMLElement | null {
  for (const selector of WATCH_WATCHLIST_BUTTON_SELECTORS) {
    const candidates = doc.querySelectorAll<HTMLElement>(selector);
    for (const candidate of Array.from(candidates)) {
      if (isUsableHeroElement(candidate)) {
        return candidate;
      }
    }
  }

  const scope =
    doc.querySelector<HTMLElement>('[data-testid="metadata-top-level-items"]') ??
    doc.querySelector<HTMLElement>('main') ??
    doc.body ??
    doc;
  const controls = scope.querySelectorAll<HTMLElement>('a, button, [role="button"]');
  for (const el of Array.from(controls)) {
    if (!isUsableHeroElement(el)) continue;
    const text = (el.textContent ?? '').replace(/\s+/g, ' ').trim();
    const ariaLabel = (el.getAttribute('aria-label') ?? '').replace(/\s+/g, ' ').trim();
    const title = (el.getAttribute('title') ?? '').replace(/\s+/g, ' ').trim();
    if (
      (text.length > 0 && text.length <= 50 && WATCH_WATCHLIST_LABEL_PATTERN.test(text)) ||
      WATCH_WATCHLIST_LABEL_PATTERN.test(ariaLabel) ||
      WATCH_WATCHLIST_LABEL_PATTERN.test(title)
    ) {
      return el;
    }
  }

  return null;
}

export function findPlexWatchInjectionTarget(doc: Document): PlexInjectionTarget | null {
  const watchlistBtn = findWatchWatchlistButton(doc);
  if (watchlistBtn) {
    const rowAnchor = resolveActionRowAnchor(watchlistBtn, WATCH_STOP_SELECTOR);
    return {
      element: rowAnchor,
      placement: 'before',
      variant: 'block',
      surface: 'watch',
    };
  }

  const watchBtn = doc.querySelector<HTMLElement>(
    '[data-testid="metadata-top-level-items"] [data-testid="watch"], [data-testid="watch"]',
  );
  if (isUsableHeroElement(watchBtn)) {
    const rowAnchor = resolveActionRowAnchor(
      watchBtn,
      'h1, [data-testid="metadata-title"], [data-testid="metadata-ratings"]',
    );
    return {
      element: rowAnchor,
      placement: 'after',
      variant: 'block',
      surface: 'watch',
    };
  }

  const ratings = doc.querySelector<HTMLElement>(
    '[data-testid="metadata-top-level-items"] [data-testid="metadata-ratings"]',
  );
  if (isUsableHeroElement(ratings)) {
    return {
      element: ratings,
      placement: 'after',
      variant: 'block',
      surface: 'watch',
    };
  }

  const heading = doc.querySelector<HTMLElement>(
    '[data-testid="metadata-title"], main h1, h1',
  );
  if (isUsableHeroElement(heading)) {
    return {
      element: heading,
      placement: 'after',
      variant: 'block',
      surface: 'watch',
    };
  }

  return null;
}

function findAppPlayedButton(doc: Document): HTMLElement | null {
  for (const selector of APP_PLAYED_BUTTON_SELECTORS) {
    const candidates = doc.querySelectorAll<HTMLElement>(selector);
    for (const candidate of Array.from(candidates)) {
      if (isUsableHeroElement(candidate)) {
        return candidate;
      }
    }
  }

  const scope =
    doc.querySelector<HTMLElement>('[data-testid="metadata-top-level-items"]') ??
    doc.querySelector<HTMLElement>('main') ??
    doc.body ??
    doc;
  const buttons = scope.querySelectorAll<HTMLElement>('button, [role="button"]');
  for (const btn of Array.from(buttons)) {
    if (!isUsableHeroElement(btn)) continue;
    const text = (btn.textContent ?? '').replace(/\s+/g, ' ').trim();
    const ariaLabel = (btn.getAttribute('aria-label') ?? '').replace(/\s+/g, ' ').trim();
    const title = (btn.getAttribute('title') ?? '').replace(/\s+/g, ' ').trim();
    if (
      (text.length > 0 && text.length <= 60 && APP_PLAYED_LABEL_PATTERN.test(text)) ||
      APP_PLAYED_LABEL_PATTERN.test(ariaLabel) ||
      APP_PLAYED_LABEL_PATTERN.test(title)
    ) {
      return btn;
    }
  }

  return null;
}

export function findPlexAppInjectionTarget(doc: Document): PlexInjectionTarget | null {
  const playedBtn = findAppPlayedButton(doc);
  if (playedBtn) {
    const rowAnchor = resolveActionRowAnchor(playedBtn, APP_STOP_SELECTOR);
    return {
      element: rowAnchor,
      placement: 'before',
      variant: 'block',
      surface: 'app',
    };
  }

  const playBtn = doc.querySelector<HTMLElement>(
    '[data-testid="metadata-top-level-items"] [data-testid="preplay-play"], [data-testid="preplay-play"]',
  );
  if (isUsableHeroElement(playBtn)) {
    const rowAnchor = resolveActionRowAnchor(playBtn, APP_STOP_SELECTOR);
    return {
      element: rowAnchor,
      placement: 'before',
      variant: 'block',
      surface: 'app',
    };
  }

  const heading = doc.querySelector<HTMLElement>(
    '[data-testid="metadata-title"], main h1, h1',
  );
  if (isUsableHeroElement(heading)) {
    return {
      element: heading,
      placement: 'after',
      variant: 'block',
      surface: 'app',
    };
  }

  return null;
}

export function findPlexInjectionTarget(
  doc: Document,
  surface: PlexSurface,
): PlexInjectionTarget | null {
  return surface === 'watch'
    ? findPlexWatchInjectionTarget(doc)
    : findPlexAppInjectionTarget(doc);
}

export function extractPlexPageContext(
  doc: Document,
  url: URL,
  enabledSites: readonly SiteId[] = DEFAULT_ENABLED_SITES,
  bridgeIds?: { plexId?: string; plexParentId?: string },
): PlexPageContext | null {
  const parsed = parsePlexDetailsUrl(url);
  if (!parsed) return null;

  const target = findPlexInjectionTarget(doc, parsed.surface);
  if (!target) return null;

  let plexId: string | undefined;
  let plexParentId: string | undefined;
  let kind: PlexContentKind;
  let slug: string | undefined;

  if (parsed.surface === 'app') {
    plexId = parsed.plexId;
    plexParentId = extractPlexAppParentId(doc, plexId) ?? undefined;
    kind = detectPlexAppContentKind(doc, plexId);
  } else {
    slug = parsed.slug;
    kind = parsed.kind;
    plexId =
      normalizePlexMediaKey(bridgeIds?.plexId) ??
      extractPlexWatchDomId(doc, parsed.slug, parsed.kind) ??
      undefined;
    plexParentId = normalizePlexMediaKey(bridgeIds?.plexParentId) ?? undefined;
    if (plexParentId && plexParentId === plexId) {
      plexParentId = undefined;
    }
  }

  const ids: ExternalIds = {
    ...(plexId ? { plexId } : {}),
    ...(plexParentId ? { plexParentId } : {}),
  };

  const isAnime = detectPlexAnime(doc, parsed);
  const searchTitle = extractPlexSearchTitle(doc, parsed);
  const hostSites = getSitesForHost(enabledSites, 'plex');

  const signature = JSON.stringify({
    site: 'plex',
    surface: parsed.surface,
    kind,
    plexId: plexId ?? null,
    plexParentId: plexParentId ?? null,
    slug: slug ?? null,
    isAnime,
    searchTitle,
    sites: hostSites,
  });

  return {
    surface: parsed.surface,
    kind,
    ...(plexId ? { plexId } : {}),
    ...(plexParentId ? { plexParentId } : {}),
    ...(slug ? { slug } : {}),
    target,
    ids,
    isAnime,
    searchTitle,
    signature,
  };
}
