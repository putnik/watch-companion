import { parseAirDate, parseEpisodeHeading } from '../../shared/episode-matcher.ts';
import type { ExternalIds, WatchedEpisodeInfo } from '../../shared/types.ts';
import {
  cleanCrunchyrollDocumentTitle,
  humanizeCrunchyrollSlug,
  isCrunchyrollHostname,
  parseCrunchyrollPath,
} from '../crunchyroll.ts';
import type { CinemaWatchAdapter } from './types.ts';

export interface ParsedCrunchyrollWatchPath {
  episodeId: string;
  slug?: string;
  locale?: string;
}

interface JsonLdEpisodeMetadata {
  episodeId?: string;
  seriesUrl?: string;
  seriesTitle?: string;
  seasonNumber?: number;
  episodeNumber?: number;
  title?: string;
  airDate?: string;
}

const EXCLUDED_WATCH_ANCESTOR_SELECTOR = [
  'header',
  'nav',
  'footer',
  '[class*="erc-header"]',
  '[class*="up-next"]',
  '[class*="carousel"]',
  '[class*="episode-card"]',
  '[class*="playable-card"]',
  '[class*="browse-card"]',
  '[class*="comments"]',
  '[data-t*="up-next"]',
  '[data-t*="comment"]',
].join(', ');

const MEDIA_INFO_CONTAINER_SELECTORS = [
  '.erc-current-media-info',
  '[class*="erc-current-media-info"]',
  '[class*="current-media-info"]',
  '[data-t="current-media-info"]',
];

const SERIES_LINK_SELECTORS = [
  '.erc-current-media-info a[href*="/series/"]',
  '[class*="current-media-info"] a[href*="/series/"]',
  '[data-t="show-title-link"][href*="/series/"]',
  '[class*="show-title-link"][href*="/series/"]',
  'a[data-t="show-title-link"]',
  'main a[href*="/series/"]',
  'a[href*="/series/"]',
];

const EPISODE_HEADING_SELECTORS = [
  '.erc-current-media-info h1',
  '[class*="current-media-info"] h1',
  '[data-t="episode-title"]',
  '[class*="current-media-info"] [class*="title"]',
  'main h1',
  'h1',
];

const RELEASE_DATE_SELECTORS = [
  '.erc-current-media-info time',
  '[class*="current-media-info"] time',
  '[data-t*="release-date"]',
  '[class*="release-date"]',
  '[class*="air-date"]',
  'main time',
];

export function parseCrunchyrollWatchPath(pathname: string): ParsedCrunchyrollWatchPath | null {
  const match = pathname.match(
    /^(?:\/([a-z]{2}(?:-[a-z]{2})?))?\/watch\/([A-Za-z0-9]+)(?:\/([^/?#]+))?\/?$/i,
  );
  if (!match?.[2]) {
    return null;
  }

  const episodeId = match[2].toUpperCase();
  const locale = match[1]?.toLowerCase();
  let slug: string | undefined;

  if (match[3]) {
    try {
      slug = decodeURIComponent(match[3]).trim();
    } catch {
      slug = match[3].trim();
    }
  }

  return {
    episodeId,
    ...(slug ? { slug } : {}),
    ...(locale ? { locale } : {}),
  };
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

function parsePositiveInt(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isInteger(value) && value > 0) {
    return value;
  }
  if (typeof value === 'string' && /^\d+$/.test(value.trim())) {
    const num = Number(value.trim());
    if (Number.isInteger(num) && num > 0) return num;
  }
  return undefined;
}

export function extractMatchingJsonLdEpisode(
  doc: Document,
  currentEpisodeId: string,
): JsonLdEpisodeMetadata | null {
  const scripts = doc.querySelectorAll('script[type="application/ld+json"]');
  const upperCurrentId = currentEpisodeId.toUpperCase();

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

    for (const node of nodes) {
      const type = node['@type'];
      const isTvEpisode =
        type === 'TVEpisode' || (Array.isArray(type) && type.includes('TVEpisode'));
      if (!isTvEpisode) continue;

      // Guard against stale SSR JSON-LD after SPA client-side episode navigation.
      const urlCandidate =
        (typeof node.url === 'string' && node.url) ||
        (typeof node['@id'] === 'string' && node['@id']) ||
        '';
      if (!urlCandidate) continue;

      let jsonLdEpisodeId: string | undefined;
      try {
        const parsedUrl = new URL(urlCandidate, 'https://www.crunchyroll.com');
        jsonLdEpisodeId = parseCrunchyrollWatchPath(parsedUrl.pathname)?.episodeId;
      } catch {
        continue;
      }

      if (!jsonLdEpisodeId || jsonLdEpisodeId.toUpperCase() !== upperCurrentId) {
        continue;
      }

      const partOfSeries =
        node.partOfSeries && typeof node.partOfSeries === 'object'
          ? (node.partOfSeries as Record<string, unknown>)
          : null;
      const partOfSeason =
        node.partOfSeason && typeof node.partOfSeason === 'object'
          ? (node.partOfSeason as Record<string, unknown>)
          : null;

      const seriesUrl = typeof partOfSeries?.url === 'string' ? partOfSeries.url : undefined;
      const seriesTitle = typeof partOfSeries?.name === 'string' ? partOfSeries.name.trim() : undefined;
      const seasonNumber = parsePositiveInt(partOfSeason?.seasonNumber);
      const episodeNumber = parsePositiveInt(node.episodeNumber);
      const title = typeof node.name === 'string' ? node.name.trim() : undefined;
      const airDate =
        typeof node.datePublished === 'string'
          ? (parseAirDate(node.datePublished) ?? undefined)
          : undefined;

      return {
        episodeId: jsonLdEpisodeId,
        ...(seriesUrl ? { seriesUrl } : {}),
        ...(seriesTitle ? { seriesTitle } : {}),
        ...(seasonNumber !== undefined ? { seasonNumber } : {}),
        ...(episodeNumber !== undefined ? { episodeNumber } : {}),
        ...(title ? { title } : {}),
        ...(airDate ? { airDate } : {}),
      };
    }
  }

  return null;
}

function findMediaInfoContainer(doc: Document): HTMLElement | null {
  for (const selector of MEDIA_INFO_CONTAINER_SELECTORS) {
    const el = doc.querySelector<HTMLElement>(selector);
    if (el) return el;
  }
  return null;
}

function extractSeriesFromUrl(rawHref: string, baseUrl: string): {
  ids: ExternalIds;
} | null {
  try {
    const resolved = new URL(rawHref, baseUrl);
    if (!isCrunchyrollHostname(resolved.hostname)) return null;
    const parsed = parseCrunchyrollPath(resolved.pathname);
    if (!parsed) return null;

    const ids: ExternalIds = {
      crunchyrollId: parsed.seriesId,
      ...(parsed.slug && /^[a-z0-9][a-z0-9-]*$/i.test(parsed.slug)
        ? { crunchyrollLegacyId: parsed.slug.toLowerCase() }
        : {}),
    };
    return { ids };
  } catch {
    return null;
  }
}

function extractSeriesFromDom(
  doc: Document,
  baseUrl: string,
): { ids: ExternalIds; seriesTitle?: string } | null {
  for (const selector of SERIES_LINK_SELECTORS) {
    const links = doc.querySelectorAll<HTMLAnchorElement>(selector);
    for (const link of Array.from(links)) {
      if (link.closest(EXCLUDED_WATCH_ANCESTOR_SELECTOR)) continue;
      const href = link.getAttribute('href') ?? link.href;
      if (!href) continue;
      const extracted = extractSeriesFromUrl(href, baseUrl);
      if (extracted) {
        const text = link.textContent?.replace(/\s+/g, ' ').trim();
        return {
          ids: extracted.ids,
          ...(text ? { seriesTitle: text } : {}),
        };
      }
    }
  }
  return null;
}

function extractHeadingTextFromDom(doc: Document): string | null {
  for (const selector of EPISODE_HEADING_SELECTORS) {
    const elements = doc.querySelectorAll<HTMLElement>(selector);
    for (const el of Array.from(elements)) {
      if (el.closest(EXCLUDED_WATCH_ANCESTOR_SELECTOR)) continue;
      const text = el.textContent?.replace(/\s+/g, ' ').trim();
      if (text && !/^crunchyroll$/i.test(text)) {
        return text;
      }
    }
  }
  return null;
}

function extractSeasonNumberFromMediaInfo(container: HTMLElement | null): number | null {
  if (!container) return null;
  const elements = container.querySelectorAll<HTMLElement>('span, p, div, h2, h3, h4, a');
  for (const el of Array.from(elements)) {
    if (el.children.length > 2) continue;
    const text = (el.textContent ?? '').replace(/\s+/g, ' ').trim();
    if (!text || text.length > 80) continue;

    const match = text.match(/(?:^|\b)(?:Season|Сезон|S)\s*(\d+)\b/i);
    if (match?.[1]) {
      const num = Number(match[1]);
      if (Number.isInteger(num) && num > 0 && num <= 50) {
        return num;
      }
    }
  }
  return null;
}

function extractAirDateFromDom(doc: Document, mediaInfo: HTMLElement | null): string | null {
  for (const selector of RELEASE_DATE_SELECTORS) {
    const elements = doc.querySelectorAll<HTMLElement>(selector);
    for (const el of Array.from(elements)) {
      if (el.closest(EXCLUDED_WATCH_ANCESTOR_SELECTOR)) continue;
      const dt = el.getAttribute('datetime');
      const parsedFromAttr = parseAirDate(dt);
      if (parsedFromAttr) return parsedFromAttr;
      const parsedFromText = parseAirDate(el.textContent);
      if (parsedFromText) return parsedFromText;
    }
  }

  // Fallback: scan short metadata lines inside the current media info container
  // (e.g. "Released on Feb 25, 2025", "Дата выхода: 25.02.2025").
  if (mediaInfo) {
    const metaNodes = mediaInfo.querySelectorAll<HTMLElement>('span, p, div');
    for (const el of Array.from(metaNodes)) {
      if (el.children.length > 2) continue;
      const text = (el.textContent ?? '').replace(/\s+/g, ' ').trim();
      if (!text || text.length > 90) continue;
      const parsed = parseAirDate(text);
      if (parsed) return parsed;
    }
  }

  return null;
}

export function extractCrunchyrollWatchEpisode(
  doc: Document,
  url: URL,
): WatchedEpisodeInfo | null {
  if (!isCrunchyrollHostname(url.hostname)) {
    return null;
  }

  const parsedWatch = parseCrunchyrollWatchPath(url.pathname);
  if (!parsedWatch) {
    return null;
  }

  const jsonLd = extractMatchingJsonLdEpisode(doc, parsedWatch.episodeId);
  const mediaInfo = findMediaInfoContainer(doc);

  const domSeries = extractSeriesFromDom(doc, url.toString());
  const jsonLdSeries = jsonLd?.seriesUrl
    ? extractSeriesFromUrl(jsonLd.seriesUrl, url.toString())
    : null;

  const seriesIds = domSeries?.ids ?? jsonLdSeries?.ids;
  if (!seriesIds?.crunchyrollId) {
    return null;
  }

  const rawHeading =
    extractHeadingTextFromDom(doc) ??
    jsonLd?.title ??
    cleanCrunchyrollDocumentTitle(doc.title ?? '');
  const parsedHeading = parseEpisodeHeading(rawHeading);

  const seasonNumber =
    parsedHeading.seasonNumber ??
    jsonLd?.seasonNumber ??
    extractSeasonNumberFromMediaInfo(mediaInfo);

  const episodeNumber = parsedHeading.episodeNumber ?? jsonLd?.episodeNumber ?? null;

  const jsonLdTitleParsed = jsonLd?.title ? parseEpisodeHeading(jsonLd.title) : null;
  const title = parsedHeading.title ?? jsonLdTitleParsed?.title ?? jsonLd?.title ?? null;

  const slugTitle = parsedWatch.slug ? humanizeCrunchyrollSlug(parsedWatch.slug) : null;
  const airDate = extractAirDateFromDom(doc, mediaInfo) ?? jsonLd?.airDate ?? null;

  return {
    cinema: 'crunchyroll',
    episodeKey: `crunchyroll:${parsedWatch.episodeId}`,
    seriesIds,
    seriesTitle: domSeries?.seriesTitle ?? jsonLd?.seriesTitle ?? null,
    seasonNumber,
    episodeNumber,
    title,
    slugTitle,
    airDate,
    isSpecial: parsedHeading.isSpecial,
    url: url.toString(),
  };
}

export const crunchyrollWatchAdapter: CinemaWatchAdapter = {
  id: 'crunchyroll',
  matchesHost: isCrunchyrollHostname,
  isWatchPage: (pathname: string) => parseCrunchyrollWatchPath(pathname) !== null,
  extractWatchEpisode: extractCrunchyrollWatchEpisode,
};
