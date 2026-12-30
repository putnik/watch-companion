import {
  DEFAULT_ENABLED_SITES,
  getSitesForHost,
  type SiteId,
} from '../shared/settings.ts';
import type { ExternalIds } from '../shared/types.ts';

export type TmdbPageKind = 'movie' | 'tv';

export interface ParsedTmdbPath {
  kind: TmdbPageKind;
  tmdbId: string;
  slug?: string;
}

export interface TmdbInjectionTarget {
  element: HTMLElement;
  placement: 'append' | 'after' | 'before';
  variant: 'inline' | 'block';
}

export interface TmdbPageContext {
  kind: TmdbPageKind;
  tmdbId: string;
  target: TmdbInjectionTarget;
  ids: ExternalIds;
  isAnime: boolean;
  searchTitle: string;
  signature: string;
}

const EXCLUDED_ANCESTOR_SELECTOR = [
  'header.normal',
  'nav',
  'footer',
  '[role="navigation"]',
  '[role="banner"]',
  '[role="dialog"]',
  '.k-window',
  '.search_bar',
  '.sub_media',
  '[data-watchcompanion]',
].join(', ');

const ACTIONS_BAR_SELECTORS = [
  '#original_header ul.auto.actions',
  '.header_poster_wrapper ul.auto.actions',
  'section.header ul.auto.actions',
  '#original_header ul.actions',
  '.header_poster_wrapper ul.actions',
  'section.header ul.actions',
];

const HEADER_INFO_SELECTORS = [
  '#original_header .header_info',
  '.header_poster_wrapper .header_info',
  'section.header .header_info',
];

const TITLE_BLOCK_SELECTORS = [
  '#original_header .title',
  '.header_poster_wrapper .title',
  'section.header .title',
];

const TITLE_TEXT_SELECTORS = [
  '#original_header .title h2 a',
  '.header_poster_wrapper .title h2 a',
  'section.header .title h2 a',
  '#original_header .title h2',
  '.header_poster_wrapper .title h2',
  'section.header h2',
  'main h2',
  'h1',
];

const ANIME_KEYWORD_HREF_PATTERN = /\/keyword\/210024(?:[-/?#]|$)/i;
const ANIME_TOKEN_PATTERN = /(?:^|[\s,•·/|;])(?:anime|аниме)(?:$|[\s,•·/|;])/i;

export function isTmdbHostname(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  return lower === 'themoviedb.org' || lower.endsWith('.themoviedb.org');
}

export function parseTmdbPath(pathname: string): ParsedTmdbPath | null {
  const match = pathname.match(/^\/(movie|tv)\/(\d+)(?:-([^/?#]+))?\/?$/i);
  if (!match?.[1] || !match[2]) {
    return null;
  }

  const kind: TmdbPageKind = match[1].toLowerCase() === 'tv' ? 'tv' : 'movie';
  let slug: string | undefined;
  if (match[3]) {
    try {
      slug = decodeURIComponent(match[3]).trim();
    } catch {
      slug = match[3].trim();
    }
  }

  return {
    kind,
    tmdbId: match[2],
    ...(slug ? { slug } : {}),
  };
}

export function cleanTmdbDocumentTitle(rawTitle: string): string {
  const cleaned = rawTitle
    .replace(/\s*[—–\-|]\s*(?:The Movie Database(?:\s*\(TMDB\))?|TMDB).*$/i, '')
    .replace(
      /\s*\((?:(?:TV\s+Series|TV\s+Mini\s+Series|Сериал)\s+)?\d{4}(?:\s*[–—\-]\s*(?:\d{4})?)?\)\s*$/i,
      '',
    )
    .trim();

  if (!cleaned || /^(?:tmdb|the movie database)$/i.test(cleaned)) {
    return '';
  }

  return cleaned;
}

export function humanizeTmdbSlug(slug: string): string {
  return slug
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function isVisuallyHidden(el: HTMLElement): boolean {
  if (el.hidden || el.getAttribute('aria-hidden') === 'true') {
    return true;
  }

  const className = typeof el.className === 'string' ? el.className : '';
  if (/\b(?:sr-only|visually-hidden|hide)\b/i.test(className)) {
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
  if (header && !header.closest('#original_header, .header_poster_wrapper, main')) {
    return true;
  }

  return false;
}

function isUsableHeroElement(el: HTMLElement | null): el is HTMLElement {
  if (!el) return false;
  if (isInsideExcludedContainer(el)) return false;
  return !isVisuallyHidden(el);
}

export function extractTmdbSearchTitle(doc: Document, slug?: string): string {
  for (const selector of TITLE_TEXT_SELECTORS) {
    const el = doc.querySelector<HTMLElement>(selector);
    if (!el || isInsideExcludedContainer(el)) continue;
    const cleaned = cleanTmdbDocumentTitle(el.textContent?.replace(/\s+/g, ' ').trim() ?? '');
    if (cleaned) {
      return cleaned;
    }
  }

  const ogTitle = doc
    .querySelector<HTMLMetaElement>('meta[property="og:title"]')
    ?.getAttribute('content');
  if (ogTitle) {
    const cleanedOg = cleanTmdbDocumentTitle(ogTitle);
    if (cleanedOg) return cleanedOg;
  }

  const fromDocTitle = cleanTmdbDocumentTitle(doc.title ?? '');
  if (fromDocTitle) {
    return fromDocTitle;
  }

  return slug ? humanizeTmdbSlug(slug) : '';
}

export function detectTmdbAnime(doc: Document): boolean {
  const keywordLinks = doc.querySelectorAll<HTMLAnchorElement>(
    'section.keywords a[href], ul.keywords a[href], a[href*="/keyword/210024"]',
  );

  for (const link of Array.from(keywordLinks)) {
    if (isInsideExcludedContainer(link)) continue;
    const href = link.getAttribute('href') ?? '';
    if (ANIME_KEYWORD_HREF_PATTERN.test(href)) {
      return true;
    }
    const text = (link.textContent ?? '').replace(/\s+/g, ' ').trim();
    if (text && ANIME_TOKEN_PATTERN.test(text)) {
      return true;
    }
  }

  const genreLinks = doc.querySelectorAll<HTMLAnchorElement>('.facts .genres a[href]');
  for (const link of Array.from(genreLinks)) {
    if (isInsideExcludedContainer(link)) continue;
    const text = (link.textContent ?? '').replace(/\s+/g, ' ').trim();
    if (text && /^(?:anime|аниме)$/i.test(text)) {
      return true;
    }
  }

  return false;
}

export function findTmdbInjectionTarget(doc: Document): TmdbInjectionTarget | null {
  for (const selector of ACTIONS_BAR_SELECTORS) {
    const candidates = doc.querySelectorAll<HTMLElement>(selector);
    for (const el of Array.from(candidates)) {
      if (isUsableHeroElement(el)) {
        return { element: el, placement: 'after', variant: 'block' };
      }
    }
  }

  for (const selector of HEADER_INFO_SELECTORS) {
    const el = doc.querySelector<HTMLElement>(selector);
    if (isUsableHeroElement(el)) {
      return { element: el, placement: 'before', variant: 'block' };
    }
  }

  for (const selector of TITLE_BLOCK_SELECTORS) {
    const el = doc.querySelector<HTMLElement>(selector);
    if (isUsableHeroElement(el)) {
      return { element: el, placement: 'after', variant: 'block' };
    }
  }

  for (const selector of TITLE_TEXT_SELECTORS) {
    const el = doc.querySelector<HTMLElement>(selector);
    if (!el || isInsideExcludedContainer(el)) continue;
    const anchor = el.closest<HTMLElement>('h2, h1') ?? el;
    if (!isVisuallyHidden(anchor)) {
      return { element: anchor, placement: 'after', variant: 'block' };
    }
    if (isUsableHeroElement(anchor.parentElement)) {
      return { element: anchor.parentElement, placement: 'append', variant: 'block' };
    }
  }

  return null;
}

function parseRgbColor(value: string): { r: number; g: number; b: number; a: number } | null {
  const match = value.match(
    /rgba?\(\s*([\d.]+)\s*[,\s]\s*([\d.]+)\s*[,\s]\s*([\d.]+)(?:\s*[,/]\s*([\d.]+))?\s*\)/i,
  );
  if (!match) return null;
  const r = Number(match[1]);
  const g = Number(match[2]);
  const b = Number(match[3]);
  const a = match[4] !== undefined ? Number(match[4]) : 1;
  if (![r, g, b, a].every(Number.isFinite)) return null;
  return { r, g, b, a };
}

function getColorLuminance(rgb: { r: number; g: number; b: number }): number {
  return 0.2126 * rgb.r + 0.7152 * rgb.g + 0.0722 * rgb.b;
}

export function isTmdbDarkSurface(element: HTMLElement): boolean {
  const hero =
    typeof element.closest === 'function'
      ? element.closest<HTMLElement>('section.header, .header_poster_wrapper, #original_header') ??
        element
      : element;

  if (typeof window !== 'undefined' && typeof window.getComputedStyle === 'function') {
    const textColor = parseRgbColor(window.getComputedStyle(hero).color ?? '');
    if (textColor && textColor.a > 0.2) {
      return getColorLuminance(textColor) > 160;
    }

    let node: HTMLElement | null = hero;
    while (node) {
      const bg = parseRgbColor(window.getComputedStyle(node).backgroundColor ?? '');
      if (bg && bg.a > 0.2) {
        return getColorLuminance(bg) < 128;
      }
      node = node.parentElement;
    }
  }

  if (typeof hero.closest === 'function') {
    if (hero.closest('.header.large.border.first.white, .header_poster_wrapper.false')) {
      return false;
    }
  }

  // TMDB title hero banners default to dark backdrop overlays.
  return true;
}

export function extractTmdbPageContext(
  doc: Document,
  pathname: string,
  enabledSites: readonly SiteId[] = DEFAULT_ENABLED_SITES,
): TmdbPageContext | null {
  const parsed = parseTmdbPath(pathname);
  if (!parsed) return null;

  const target = findTmdbInjectionTarget(doc);
  if (!target) return null;

  const ids: ExternalIds =
    parsed.kind === 'tv' ? { tmdbTvId: parsed.tmdbId } : { tmdbMovieId: parsed.tmdbId };

  const isAnime = detectTmdbAnime(doc);
  const searchTitle = extractTmdbSearchTitle(doc, parsed.slug);
  const hostSites = getSitesForHost(enabledSites, 'tmdb');

  const signature = JSON.stringify({
    site: 'tmdb',
    kind: parsed.kind,
    pathname,
    tmdbId: parsed.tmdbId,
    isAnime,
    searchTitle,
    enabledSites: hostSites,
  });

  return {
    kind: parsed.kind,
    tmdbId: parsed.tmdbId,
    target,
    ids,
    isAnime,
    searchTitle,
    signature,
  };
}
