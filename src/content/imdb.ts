import {
  DEFAULT_ENABLED_SITES,
  getSitesForHost,
  type SiteId,
} from '../shared/settings.ts';
import type { ExternalIds } from '../shared/types.ts';

export interface ParsedImdbPath {
  imdbId: string;
  locale?: string;
}

export interface ImdbInjectionTarget {
  element: HTMLElement;
  placement: 'append' | 'after' | 'before';
  variant: 'inline' | 'block';
}

export interface ImdbPageContext {
  imdbId: string;
  target: ImdbInjectionTarget;
  ids: ExternalIds;
  isAnime: boolean;
  searchTitle: string;
  signature: string;
}

const EXCLUDED_ANCESTOR_SELECTOR = [
  'header#imdbHeader',
  'nav',
  'footer',
  '[role="navigation"]',
  '[role="banner"]',
  '[data-testid="poster-watchlist-ribbon-add"]',
  '[data-testid*="ribbon" i]',
  '[class*="ipc-watchlist-ribbon"]',
  '[data-testid="MoreLikeThis"]',
  '[data-testid*="carousel" i]',
  '[data-watchcompanion]',
].join(', ');

const WATCHLIST_BUTTON_SELECTORS = [
  '[data-testid="hero-parent"] [data-testid="tm-box-wl-button"]',
  '[data-testid="tm-box-wl-button"]',
  '[data-testid="hero-parent"] button[data-testid*="watchlist" i]',
  '[data-testid="hero-parent"] [role="button"][data-testid*="watchlist" i]',
  '[data-testid="hero-parent"] button[aria-label*="watchlist" i]',
];

const WATCHLIST_LABEL_PATTERN =
  /(?:add to watchlist|in watchlist|remove from watchlist|добавить в список просмотра|в списке просмотра|список просмотра)/i;

const HERO_CHIPS_SELECTORS = [
  '[data-testid="hero-parent"] [data-testid="interests"]',
  '[data-testid="hero-parent"] [data-testid="genres"]',
  '[data-testid="interests"]',
  '[data-testid="genres"]',
];

const HERO_PLOT_SELECTORS = [
  '[data-testid="hero-parent"] [data-testid="plot"]',
  '[data-testid="plot"]',
];

const TITLE_HEADING_SELECTORS = [
  '[data-testid="hero__primary-text"]',
  'h1[data-testid="hero__pageTitle"]',
  '[data-testid="hero-parent"] h1',
  'main h1',
  'h1',
];

const ANIME_TOKEN_PATTERN = /(?:^|[\s,•·/|;])(?:anime|аниме)(?:$|[\s,•·/|;])/i;
const ANIME_INTEREST_HREF_PATTERN = /\/interest\/in0000027(?:\/|$|\?)|[?&]genres=anime(?:&|$)/i;

const WRAPPER_STOP_CONTENT_SELECTOR = [
  '[data-testid="hero-parent"]',
  '[data-testid="plot"]',
  '[data-testid="interests"]',
  '[data-testid="genres"]',
  '[data-testid="reviewContent-all-reviews"]',
  'h1',
].join(', ');

export function isImdbHostname(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  return lower === 'imdb.com' || lower.endsWith('.imdb.com');
}

export function parseImdbPath(pathname: string): ParsedImdbPath | null {
  const match = pathname.match(
    /^(?:\/([a-z]{2}(?:-[a-z0-9]{2,4})?))?\/title\/(tt\d+)\/?$/i,
  );
  if (!match?.[2]) {
    return null;
  }

  const imdbId = match[2].toLowerCase();
  const locale = match[1]?.toLowerCase();

  return {
    imdbId,
    ...(locale ? { locale } : {}),
  };
}

export function cleanImdbDocumentTitle(rawTitle: string): string {
  const cleaned = rawTitle
    .replace(/\s*⭐.*$/u, '')
    .replace(/\s*[-–—|]\s*IMDb\s*$/i, '')
    .replace(
      /\s*\((?:(?:TV\s+)?(?:Series|Mini\s+Series|Movie|Special|Short|Episode|Video|Podcast(?:\s+Series)?|Сериал|Мини-сериал|Фильм|ТВ)[^)]*|\d{4}(?:\s*[–—-]\s*(?:\d{4})?)?)\)\s*$/i,
      '',
    )
    .trim();

  if (!cleaned || /^imdb$/i.test(cleaned)) {
    return '';
  }

  return cleaned;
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
    if (rect.width > 0 && rect.height > 0 && (rect.width <= 2 || rect.height <= 2)) {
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
  if (header && !header.closest('[data-testid="hero-parent"], main')) {
    return true;
  }

  return false;
}

function isUsableHeroElement(el: HTMLElement | null): el is HTMLElement {
  if (!el) return false;
  if (isInsideExcludedContainer(el)) return false;
  return !isVisuallyHidden(el);
}

export function extractImdbSearchTitle(doc: Document): string {
  for (const selector of TITLE_HEADING_SELECTORS) {
    const heading = doc.querySelector<HTMLElement>(selector);
    if (!heading || isInsideExcludedContainer(heading)) continue;
    const text = heading.textContent?.replace(/\s+/g, ' ').trim();
    if (text && !/^imdb$/i.test(text)) {
      return text;
    }
  }

  const ogTitle = doc
    .querySelector<HTMLMetaElement>('meta[property="og:title"]')
    ?.getAttribute('content');
  if (ogTitle) {
    const cleanedOg = cleanImdbDocumentTitle(ogTitle);
    if (cleanedOg) return cleanedOg;
  }

  return cleanImdbDocumentTitle(doc.title ?? '');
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

export function detectImdbAnime(doc: Document): boolean {
  const chipContainers = doc.querySelectorAll<HTMLElement>(
    '[data-testid="interests"], [data-testid="genres"], [data-testid="storyline-genres"]',
  );

  for (const container of Array.from(chipContainers)) {
    if (isInsideExcludedContainer(container)) continue;

    const links = container.querySelectorAll<HTMLAnchorElement>('a[href]');
    for (const link of Array.from(links)) {
      const href = link.getAttribute('href') ?? '';
      if (ANIME_INTEREST_HREF_PATTERN.test(href)) {
        return true;
      }
      const text = (link.textContent ?? '').replace(/\s+/g, ' ').trim();
      if (text && ANIME_TOKEN_PATTERN.test(text)) {
        return true;
      }
    }

    const chips = container.querySelectorAll<HTMLElement>('.ipc-chip, .ipc-chip__text, span');
    for (const chip of Array.from(chips)) {
      if (chip.children && chip.children.length > 2) continue;
      const text = (chip.textContent ?? '').replace(/\s+/g, ' ').trim();
      if (text && text.length <= 60 && ANIME_TOKEN_PATTERN.test(text)) {
        return true;
      }
    }
  }

  const ldScripts = doc.querySelectorAll<HTMLScriptElement>('script[type="application/ld+json"]');
  for (const script of Array.from(ldScripts)) {
    const raw = script.textContent?.trim();
    if (!raw) continue;
    try {
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      if (
        hasAnimeTokenInJsonLdValue(parsed.keywords) ||
        hasAnimeTokenInJsonLdValue(parsed.genre)
      ) {
        return true;
      }
    } catch {
      // Ignore malformed JSON-LD blocks.
    }
  }

  return false;
}

function isHorizontalFlexRow(el: HTMLElement): boolean {
  if (typeof window === 'undefined' || typeof window.getComputedStyle !== 'function') {
    return false;
  }
  const style = window.getComputedStyle(el);
  if (!style) return false;
  const isFlex = style.display === 'flex' || style.display === 'inline-flex';
  const dir = style.flexDirection || 'row';
  return isFlex && (dir === 'row' || dir === 'row-reverse');
}

function countNativeElementChildren(el: HTMLElement): number {
  const children = el.children ? Array.from(el.children) : [];
  let count = 0;
  for (const child of children) {
    if (
      typeof (child as Element | null)?.hasAttribute === 'function' &&
      (child as Element).hasAttribute('data-watchcompanion')
    ) {
      continue;
    }
    count++;
  }
  return count;
}

function isStopWrapper(el: HTMLElement): boolean {
  const tag = el.tagName?.toUpperCase() ?? '';
  if (tag === 'MAIN' || tag === 'SECTION' || tag === 'ARTICLE' || tag === 'BODY' || tag === 'HTML') {
    return true;
  }
  if (el.getAttribute('data-testid') === 'hero-parent') {
    return true;
  }
  if (typeof el.querySelector === 'function' && el.querySelector(WRAPPER_STOP_CONTENT_SELECTOR)) {
    return true;
  }
  return false;
}

function resolveWatchlistAnchor(button: HTMLElement): HTMLElement {
  let current: HTMLElement = button.closest<HTMLElement>('.ipc-split-button') ?? button;

  for (let depth = 0; depth < 2; depth++) {
    const parent = current.parentElement;
    if (!parent || !isUsableHeroElement(parent) || isStopWrapper(parent)) {
      break;
    }

    const childCount = countNativeElementChildren(parent);
    if (childCount === 1 || isHorizontalFlexRow(parent)) {
      current = parent;
      continue;
    }

    break;
  }

  return current;
}

function findWatchlistButton(doc: Document): HTMLElement | null {
  for (const selector of WATCHLIST_BUTTON_SELECTORS) {
    const candidates = doc.querySelectorAll<HTMLElement>(selector);
    for (const candidate of Array.from(candidates)) {
      if (!isUsableHeroElement(candidate)) continue;
      return candidate;
    }
  }

  const heroScope = doc.querySelector<HTMLElement>('[data-testid="hero-parent"]');
  if (heroScope) {
    const buttons = heroScope.querySelectorAll<HTMLElement>('button, [role="button"]');
    for (const btn of Array.from(buttons)) {
      if (!isUsableHeroElement(btn)) continue;
      const ariaLabel = btn.getAttribute('aria-label') ?? '';
      const text = (btn.textContent ?? '').replace(/\s+/g, ' ').trim();
      if (
        WATCHLIST_LABEL_PATTERN.test(ariaLabel) ||
        (text.length > 0 && text.length <= 60 && WATCHLIST_LABEL_PATTERN.test(text))
      ) {
        return btn;
      }
    }
  }

  return null;
}

export function findImdbInjectionTarget(doc: Document): ImdbInjectionTarget | null {
  const watchlistBtn = findWatchlistButton(doc);
  if (watchlistBtn) {
    return {
      element: resolveWatchlistAnchor(watchlistBtn),
      placement: 'before',
      variant: 'block',
    };
  }

  for (const selector of HERO_CHIPS_SELECTORS) {
    const el = doc.querySelector<HTMLElement>(selector);
    if (isUsableHeroElement(el)) {
      return { element: el, placement: 'after', variant: 'block' };
    }
  }

  for (const selector of HERO_PLOT_SELECTORS) {
    const el = doc.querySelector<HTMLElement>(selector);
    if (isUsableHeroElement(el)) {
      return { element: el, placement: 'after', variant: 'block' };
    }
  }

  for (const selector of TITLE_HEADING_SELECTORS) {
    const heading = doc.querySelector<HTMLElement>(selector);
    if (!heading || isInsideExcludedContainer(heading)) continue;
    const anchor = heading.closest<HTMLElement>('h1') ?? heading;
    if (!isVisuallyHidden(anchor)) {
      return { element: anchor, placement: 'after', variant: 'block' };
    }
    if (isUsableHeroElement(anchor.parentElement)) {
      return { element: anchor.parentElement, placement: 'append', variant: 'block' };
    }
  }

  return null;
}

export function extractImdbPageContext(
  doc: Document,
  pathname: string,
  enabledSites: readonly SiteId[] = DEFAULT_ENABLED_SITES,
): ImdbPageContext | null {
  const parsed = parseImdbPath(pathname);
  if (!parsed) return null;

  const target = findImdbInjectionTarget(doc);
  if (!target) return null;

  const ids: ExternalIds = {
    imdbId: parsed.imdbId,
  };

  const isAnime = detectImdbAnime(doc);
  const searchTitle = extractImdbSearchTitle(doc);
  const hostSites = getSitesForHost(enabledSites, 'imdb');

  const signature = JSON.stringify({
    site: 'imdb',
    pathname,
    imdbId: parsed.imdbId,
    isAnime,
    searchTitle,
    enabledSites: hostSites,
  });

  return {
    imdbId: parsed.imdbId,
    target,
    ids,
    isAnime,
    searchTitle,
    signature,
  };
}
