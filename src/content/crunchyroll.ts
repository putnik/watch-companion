import {
  DEFAULT_ENABLED_SITES,
  getSitesForHost,
  type SiteId,
} from '../shared/settings.ts';
import type { ExternalIds } from '../shared/types.ts';

export interface ParsedCrunchyrollPath {
  seriesId: string;
  slug?: string;
  locale?: string;
}

export interface CrunchyrollInjectionTarget {
  element: HTMLElement;
  placement: 'append' | 'after';
  variant: 'inline' | 'block';
}

export interface CrunchyrollPageContext {
  seriesId: string;
  target: CrunchyrollInjectionTarget;
  ids: ExternalIds;
  searchTitle: string;
  signature: string;
}

const EXCLUDED_ANCESTOR_SELECTOR = [
  'header',
  'nav',
  'footer',
  '[class*="erc-header"]',
  '[class*="carousel"]',
  '[class*="browse-card"]',
  '[class*="playable-card"]',
  '[class*="up-next-card"]',
  '[class*="episode-card"]',
].join(', ');

const ACTION_BAR_SELECTORS = [
  '[data-t="series-hero-actions"]',
  '[class*="series-hero-actions"]',
  '[class*="erc-series-hero"] [class*="action-buttons"]',
  '[class*="series-hero"] [class*="action-buttons"]',
  '[class*="erc-series-hero"] [class*="hero-actions"]',
  '[class*="series-hero"] [class*="hero-actions"]',
  '[data-t*="series-hero"] [class*="action-buttons"]',
  '[data-t*="series-hero"] [class*="hero-actions"]',
];

const HERO_ACTION_BUTTON_SELECTORS = [
  '[data-t="watchlist-button"]',
  '[data-t="add-to-watchlist-btn"]',
  '[data-t="bookmark-button"]',
  '[data-t="start-watching-btn"]',
  '[data-t="continue-watching-btn"]',
  '[class*="erc-series-hero"] [class*="watchlist-button"]',
  '[class*="series-hero"] [class*="watchlist-button"]',
];

const HEADING_LINE_SELECTORS = ['.hero-heading-line', '[class*="hero-heading-line"]'];

const RATING_SELECTORS = [
  '[class*="erc-series-hero"] [class*="star-rating"]',
  '[class*="series-hero"] [class*="star-rating"]',
  '[data-t="star-rating"]',
];

const TITLE_HEADING_SELECTORS = [
  '[class*="erc-series-hero"] h1',
  '[class*="series-hero"] h1',
  '[class*="hero-heading-line"] h1',
  '[data-t*="series-hero"] h1',
  'main h1',
  'h1',
];

const LOGO_IMAGE_SELECTORS = [
  '[class*="erc-series-hero"] img[alt]',
  '[class*="series-hero"] img[alt]',
  '[class*="hero-logo"] img[alt]',
  '[data-t*="series-logo"] img[alt]',
];

export function isCrunchyrollHostname(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  return lower === 'crunchyroll.com' || lower.endsWith('.crunchyroll.com');
}

export function parseCrunchyrollPath(pathname: string): ParsedCrunchyrollPath | null {
  const match = pathname.match(
    /^(?:\/([a-z]{2}(?:-[a-z]{2})?))?\/series\/([A-Za-z0-9]+)(?:\/([^/?#]+))?\/?$/i,
  );
  if (!match?.[2]) {
    return null;
  }

  const seriesId = match[2].toUpperCase();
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
    seriesId,
    ...(slug ? { slug } : {}),
    ...(locale ? { locale } : {}),
  };
}

export function cleanCrunchyrollDocumentTitle(rawTitle: string): string {
  const cleaned = rawTitle
    .replace(
      /\s*[-–—|]\s*(?:Watch on\s+|Смотреть на\s+|Regarder sur\s+|Ver en\s+|Assistir na\s+|Guarda su\s+)?Crunchyroll.*$/i,
      '',
    )
    .replace(/^(?:Watch|Смотреть)\s+(.+?)\s*$/i, '$1')
    .trim();

  if (!cleaned || /^crunchyroll$/i.test(cleaned)) {
    return '';
  }

  return cleaned;
}

export function humanizeCrunchyrollSlug(slug: string): string {
  return slug
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function extractCrunchyrollSearchTitle(doc: Document, slug?: string): string {
  for (const selector of TITLE_HEADING_SELECTORS) {
    const heading = doc.querySelector<HTMLElement>(selector);
    const text = heading?.textContent?.trim();
    if (text && !/^crunchyroll$/i.test(text)) {
      return text;
    }
  }

  for (const selector of LOGO_IMAGE_SELECTORS) {
    const img = doc.querySelector<HTMLImageElement>(selector);
    const alt = img?.getAttribute('alt')?.trim();
    if (alt && !/^(?:crunchyroll|background|banner|poster|logo)$/i.test(alt)) {
      return alt;
    }
  }

  const fromDocTitle = cleanCrunchyrollDocumentTitle(doc.title ?? '');
  if (fromDocTitle) {
    return fromDocTitle;
  }

  return slug ? humanizeCrunchyrollSlug(slug) : '';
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
    // In real browsers, sr-only elements often render as 1x1px clipped boxes.
    if (rect.width > 0 && rect.height > 0 && (rect.width <= 2 || rect.height <= 2)) {
      return true;
    }
  }

  return false;
}

function isUsableHeroElement(el: HTMLElement | null): el is HTMLElement {
  if (!el) return false;
  if (el.closest(EXCLUDED_ANCESTOR_SELECTOR)) return false;
  return !isVisuallyHidden(el);
}

export function findCrunchyrollInjectionTarget(doc: Document): CrunchyrollInjectionTarget | null {
  for (const selector of ACTION_BAR_SELECTORS) {
    const candidates = doc.querySelectorAll<HTMLElement>(selector);
    for (const el of candidates) {
      if (isUsableHeroElement(el)) {
        return { element: el, placement: 'append', variant: 'inline' };
      }
    }
  }

  for (const selector of HERO_ACTION_BUTTON_SELECTORS) {
    const buttons = doc.querySelectorAll<HTMLElement>(selector);
    for (const btn of buttons) {
      if (!isUsableHeroElement(btn)) continue;
      const bar =
        btn.closest<HTMLElement>(
          '[class*="action-buttons"], [class*="hero-actions"], [class*="actions"]',
        ) ?? btn.parentElement;
      if (isUsableHeroElement(bar)) {
        return { element: bar, placement: 'append', variant: 'inline' };
      }
    }
  }

  for (const selector of HEADING_LINE_SELECTORS) {
    const el = doc.querySelector<HTMLElement>(selector);
    if (isUsableHeroElement(el)) {
      return { element: el, placement: 'append', variant: 'inline' };
    }
  }

  for (const selector of RATING_SELECTORS) {
    const el = doc.querySelector<HTMLElement>(selector);
    if (isUsableHeroElement(el)) {
      return { element: el, placement: 'append', variant: 'inline' };
    }
  }

  for (const selector of TITLE_HEADING_SELECTORS) {
    const heading = doc.querySelector<HTMLElement>(selector);
    if (!heading || heading.closest(EXCLUDED_ANCESTOR_SELECTOR)) continue;
    if (!isVisuallyHidden(heading)) {
      return { element: heading, placement: 'after', variant: 'block' };
    }
    if (isUsableHeroElement(heading.parentElement)) {
      return { element: heading.parentElement, placement: 'append', variant: 'block' };
    }
  }

  return null;
}

export function extractCrunchyrollPageContext(
  doc: Document,
  pathname: string,
  enabledSites: readonly SiteId[] = DEFAULT_ENABLED_SITES,
): CrunchyrollPageContext | null {
  const parsed = parseCrunchyrollPath(pathname);
  if (!parsed) return null;

  const target = findCrunchyrollInjectionTarget(doc);
  if (!target) return null;

  const ids: ExternalIds = {
    crunchyrollId: parsed.seriesId,
    ...(parsed.slug && /^[a-z0-9][a-z0-9-]*$/i.test(parsed.slug)
      ? { crunchyrollLegacyId: parsed.slug.toLowerCase() }
      : {}),
  };

  const searchTitle = extractCrunchyrollSearchTitle(doc, parsed.slug);
  const hostSites = getSitesForHost(enabledSites, 'crunchyroll');

  const signature = JSON.stringify({
    site: 'crunchyroll',
    pathname,
    crunchyrollId: ids.crunchyrollId ?? '',
    crunchyrollLegacyId: ids.crunchyrollLegacyId ?? '',
    searchTitle,
    enabledSites: hostSites,
  });

  return {
    seriesId: parsed.seriesId,
    target,
    ids,
    searchTitle,
    signature,
  };
}
