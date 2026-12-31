import {
  getSitesForHost,
  isSiteSupportedForEntityKind,
  type SiteId,
} from '../shared/settings.ts';
import type { EntityKind, EpisodePosition, ExternalIds } from '../shared/types.ts';

export type TvmazePageKind = 'show' | 'season' | 'episode';

export interface TvmazeInjectionTarget {
  element: HTMLElement;
  placement: 'after' | 'before' | 'append';
  variant: 'block' | 'inline';
}

export interface ParsedTvmazePath {
  kind: TvmazePageKind;
  entityKind: EntityKind;
  tvmazeId: string;
  slug: string;
}

export interface TvmazePageContext {
  kind: TvmazePageKind;
  entityKind: EntityKind;
  tvmazeId: string;
  slug: string;
  parentShowId?: string;
  seasonNumber?: number;
  episodePosition?: EpisodePosition;
  ids: ExternalIds;
  searchTitle: string;
  isAnime: boolean;
  isDark: boolean;
  target: TvmazeInjectionTarget;
  signature: string;
}

export function isTvmazeHostname(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  return lower === 'tvmaze.com' || lower === 'www.tvmaze.com';
}

export function parseTvmazePath(pathname: string): ParsedTvmazePath | null {
  const cleaned = pathname.replace(/\/+$/, '');
  const match = cleaned.match(/^\/(shows|seasons|episodes)\/([1-9]\d*)(?:\/([^/]+))?$/i);
  if (!match?.[1] || !match?.[2]) {
    return null;
  }

  const section = match[1].toLowerCase();
  const tvmazeId = match[2];
  const slug = (match[3] ?? '').toLowerCase();

  if (section === 'shows') {
    return { kind: 'show', entityKind: 'title', tvmazeId, slug };
  }
  if (section === 'seasons') {
    return { kind: 'season', entityKind: 'season', tvmazeId, slug };
  }
  return { kind: 'episode', entityKind: 'episode', tvmazeId, slug };
}

export function humanizeTvmazeSlug(slug: string): string {
  const trimmed = slug.trim();
  if (!trimmed || /^[-_]+$/.test(trimmed)) return '';
  return trimmed
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function cleanTvmazeDocumentTitle(rawTitle: string): string {
  return rawTitle
    .replace(/\u00a0/g, ' ')
    .replace(/\s*[|–—-]\s*TVmaze\s*$/i, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeWhitespace(value: string | null | undefined): string {
  return (value ?? '').replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
}

function extractShowTitleFromBreadcrumbs(doc: Document): string {
  const links = doc.querySelectorAll('nav.tvm-breadcrumb-nav a[href]');
  for (const link of Array.from(links)) {
    const href = link.getAttribute('href') ?? '';
    if (/\/shows\/[1-9]\d*(?:\/|$)/i.test(href)) {
      const text = normalizeWhitespace(link.textContent);
      if (text && !/^shows$/i.test(text)) {
        return text;
      }
    }
  }
  return '';
}

export function extractTvmazeParentShowId(doc: Document): string | null {
  const links = doc.querySelectorAll('nav.tvm-breadcrumb-nav a[href]');
  for (const link of Array.from(links)) {
    const href = link.getAttribute('href') ?? '';
    const match = href.match(/\/shows\/([1-9]\d*)(?:\/|$)/i);
    if (match?.[1]) {
      return match[1];
    }
  }
  return null;
}

function parseEpisodePair(seasonRaw: string, episodeRaw: string): EpisodePosition | null {
  const seasonNumber = Number.parseInt(seasonRaw, 10);
  const episodeNumber = Number.parseInt(episodeRaw, 10);
  if (
    !Number.isInteger(seasonNumber) ||
    !Number.isInteger(episodeNumber) ||
    seasonNumber < 1 ||
    episodeNumber < 1
  ) {
    return null;
  }
  return { seasonNumber, episodeNumber };
}

function parsePositiveNumber(raw: string): number | null {
  const num = Number.parseInt(raw, 10);
  return Number.isInteger(num) && num >= 1 ? num : null;
}

export function extractTvmazeSeasonNumber(doc: Document, slug?: string): number | null {
  const heading = normalizeWhitespace(doc.querySelector('h1')?.textContent);
  const headingMatch = heading.match(/\bseason\s+(\d+)\b/i);
  if (headingMatch?.[1]) {
    return parsePositiveNumber(headingMatch[1]);
  }

  if (slug) {
    const slugMatch = slug.match(/(?:^|-)season-(\d+)(?:-|$)/i);
    if (slugMatch?.[1]) {
      return parsePositiveNumber(slugMatch[1]);
    }
  }

  const titleMatch = (doc.title ?? '').match(/\bseason\s+(\d+)\b/i);
  if (titleMatch?.[1]) {
    return parsePositiveNumber(titleMatch[1]);
  }

  return null;
}

export function extractTvmazeEpisodePosition(
  doc: Document,
  slug?: string,
): EpisodePosition | null {
  // Primary: Episode Info panel "Number: Season 2, Episode 7"
  const facts = doc.querySelectorAll('#general-info-panel .tvm-show-fact');
  for (const fact of Array.from(facts)) {
    const dt = normalizeWhitespace(fact.querySelector('dt')?.textContent).toLowerCase();
    if (dt !== 'number') continue;
    const ddText = normalizeWhitespace(fact.querySelector('dd')?.textContent);
    if (!ddText || /\bspecial\b/i.test(ddText)) {
      return null;
    }
    const match = ddText.match(/\bseason\s+(\d+)\b[\s,•·/-]*\bepisode\s+(\d+)\b/i);
    if (match?.[1] && match?.[2]) {
      return parseEpisodePair(match[1], match[2]);
    }
    return null;
  }

  // Secondary: episode URL slug e.g. "the-last-of-us-2x07-convergence"
  if (slug) {
    const slugMatch = slug.match(/(?:^|-)(\d+)x(\d+)(?:-|$)/i);
    if (slugMatch?.[1] && slugMatch?.[2]) {
      return parseEpisodePair(slugMatch[1], slugMatch[2]);
    }
  }

  // Fallback: document title e.g. "Convergence - The Last of Us 2x07 | TVmaze"
  const titleMatch = (doc.title ?? '').match(/\b(\d+)x(\d+)\b/i);
  if (titleMatch?.[1] && titleMatch?.[2]) {
    return parseEpisodePair(titleMatch[1], titleMatch[2]);
  }

  return null;
}

export function extractTvmazeSearchTitle(
  doc: Document,
  kind: TvmazePageKind,
  slug?: string,
): string {
  const headingText = normalizeWhitespace(doc.querySelector('h1')?.textContent);
  const validHeading = headingText && !/^tvmaze\b/i.test(headingText) ? headingText : '';

  if (kind === 'show') {
    if (validHeading) return validHeading;
  } else {
    const showTitle = extractShowTitleFromBreadcrumbs(doc);
    if (kind === 'season' && showTitle && validHeading) {
      return `${showTitle} ${validHeading}`;
    }
    if (kind === 'episode' && validHeading && showTitle) {
      return `${validHeading} ${showTitle}`;
    }
  }

  const ogTitle = doc.querySelector('meta[property="og:title"]')?.getAttribute('content');
  if (ogTitle) {
    const cleaned = cleanTvmazeDocumentTitle(ogTitle);
    if (cleaned) return cleaned;
  }

  const docTitle = cleanTvmazeDocumentTitle(doc.title ?? '');
  if (docTitle) {
    return docTitle;
  }

  if (validHeading) {
    return validHeading;
  }

  return slug ? humanizeTvmazeSlug(slug) : '';
}

export function detectTvmazeAnime(doc: Document): boolean {
  const genreNodes = doc.querySelectorAll(
    '.tvm-show-genre-row, #general-info-panel .tvm-show-fact dd',
  );
  for (const node of Array.from(genreNodes)) {
    const text = normalizeWhitespace(node.textContent);
    if (/\banime\b/i.test(text)) {
      return true;
    }
  }
  return false;
}

export function isTvmazeDarkSurface(doc: Document): boolean {
  const root = doc.documentElement;
  if (!root) return true;

  const themeAttr = root.getAttribute?.('data-tvm-theme')?.trim().toLowerCase();
  if (themeAttr === 'light') return false;
  if (themeAttr === 'dark') return true;

  if (typeof root.classList?.contains === 'function') {
    if (root.classList.contains('tw-dark')) return true;
    if (root.classList.contains('tw-light')) return false;
  }

  // TVmaze defines dark theme tokens on :root by default.
  return true;
}

function isUsableElement(el: HTMLElement | null): el is HTMLElement {
  if (!el) return false;
  if (el.hasAttribute('data-watchcompanion')) return false;
  if (typeof el.closest === 'function' && el.closest('[data-watchcompanion]')) return false;
  return true;
}

function findDirectChildTag(parent: Element | null, tagName: string): HTMLElement | null {
  if (!parent) return null;
  const upper = tagName.toUpperCase();
  for (const child of Array.from(parent.children)) {
    if (child.tagName === upper && isUsableElement(child as HTMLElement)) {
      return child as HTMLElement;
    }
  }
  return null;
}

export function findTvmazeInjectionTarget(
  doc: Document,
  kind: TvmazePageKind,
): TvmazeInjectionTarget | null {
  if (kind === 'show') {
    const summarySection = doc.querySelector<HTMLElement>('section.tvm-show-summary');
    if (isUsableElement(summarySection)) {
      return { element: summarySection, placement: 'after', variant: 'block' };
    }

    const watchCard = doc.querySelector<HTMLElement>('section.tvm-show-watch-card');
    if (isUsableElement(watchCard)) {
      return { element: watchCard, placement: 'before', variant: 'block' };
    }

    const showHeader = doc.querySelector<HTMLElement>('.tvm-show-main-column header.tvm-show-header');
    if (isUsableElement(showHeader)) {
      return { element: showHeader, placement: 'after', variant: 'block' };
    }
    return null;
  }

  const containerSelector = kind === 'season' ? '.tvm-season-summary' : '.tvm-episode-summary';
  const navSelector = kind === 'season' ? 'nav.tvm-season-navigation' : 'nav.tvm-episode-navigation';
  const summaryContainer = doc.querySelector<HTMLElement>(containerSelector);

  const summaryArticle = findDirectChildTag(summaryContainer, 'ARTICLE');
  if (isUsableElement(summaryArticle)) {
    return { element: summaryArticle, placement: 'after', variant: 'block' };
  }

  const scopedWatchCard =
    summaryContainer?.querySelector<HTMLElement>('section.tvm-show-watch-card') ??
    doc.querySelector<HTMLElement>('section.tvm-show-watch-card');
  if (isUsableElement(scopedWatchCard)) {
    return { element: scopedWatchCard, placement: 'before', variant: 'block' };
  }

  const nav =
    summaryContainer?.querySelector<HTMLElement>(navSelector) ??
    doc.querySelector<HTMLElement>(navSelector);
  if (isUsableElement(nav)) {
    return { element: nav, placement: 'after', variant: 'block' };
  }

  return null;
}

export function extractTvmazePageContext(
  doc: Document,
  pathname: string,
  enabledSites?: readonly SiteId[],
): TvmazePageContext | null {
  const parsed = parseTvmazePath(pathname);
  if (!parsed) {
    return null;
  }

  const target = findTvmazeInjectionTarget(doc, parsed.kind);
  if (!target) {
    return null;
  }

  const ids: ExternalIds =
    parsed.kind === 'show'
      ? { entityKind: 'title', tvmazeShowId: parsed.tvmazeId }
      : parsed.kind === 'season'
        ? { entityKind: 'season', tvmazeSeasonId: parsed.tvmazeId }
        : { entityKind: 'episode', tvmazeEpisodeId: parsed.tvmazeId };

  const parentShowId =
    parsed.kind === 'show' ? undefined : (extractTvmazeParentShowId(doc) ?? undefined);
  const seasonNumber =
    parsed.kind === 'season'
      ? (extractTvmazeSeasonNumber(doc, parsed.slug) ?? undefined)
      : undefined;
  const episodePosition =
    parsed.kind === 'episode'
      ? (extractTvmazeEpisodePosition(doc, parsed.slug) ?? undefined)
      : undefined;

  const searchTitle = extractTvmazeSearchTitle(doc, parsed.kind, parsed.slug);
  const isAnime = parsed.kind === 'show' ? detectTvmazeAnime(doc) : false;
  const isDark = isTvmazeDarkSurface(doc);
  const sitesKey = enabledSites
    ? getSitesForHost(enabledSites, 'tvmaze')
        .filter((site) => isSiteSupportedForEntityKind(site, parsed.entityKind))
        .join(',')
    : '';

  const signature = [
    `tvmKind=${parsed.kind}`,
    `tvmId=${parsed.tvmazeId}`,
    `parent=${parentShowId ?? ''}`,
    `season=${seasonNumber ?? ''}`,
    `ep=${episodePosition ? `${episodePosition.seasonNumber}x${episodePosition.episodeNumber}` : ''}`,
    `anime=${isAnime ? '1' : '0'}`,
    `theme=${isDark ? 'dark' : 'light'}`,
    `title=${searchTitle}`,
    `sites=${sitesKey}`,
  ].join('|');

  return {
    kind: parsed.kind,
    entityKind: parsed.entityKind,
    tvmazeId: parsed.tvmazeId,
    slug: parsed.slug,
    ...(parentShowId ? { parentShowId } : {}),
    ...(seasonNumber ? { seasonNumber } : {}),
    ...(episodePosition ? { episodePosition } : {}),
    ids,
    searchTitle,
    isAnime,
    isDark,
    target,
    signature,
  };
}
