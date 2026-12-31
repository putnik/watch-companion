import {
  getSitesForHost,
  isSiteSupportedForEntityKind,
  type SiteId,
} from '../shared/settings.ts';
import type { EntityKind, ExternalIds } from '../shared/types.ts';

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
    ids,
    searchTitle,
    isAnime,
    isDark,
    target,
    signature,
  };
}
