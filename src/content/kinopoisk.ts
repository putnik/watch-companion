import {
  DEFAULT_ENABLED_SITES,
  getSitesForHost,
  type SiteId,
} from '../shared/settings.ts';
import type { ExternalIds } from '../shared/types.ts';

export type KinopoiskPageKind = 'film' | 'series';

export interface ParsedKinopoiskPath {
  kind: KinopoiskPageKind;
  kinopoiskId: string;
}

export interface KinopoiskInjectionTarget {
  element: HTMLElement;
  placement: 'append' | 'after' | 'before';
  variant: 'inline' | 'block';
}

export interface KinopoiskPageContext {
  kind: KinopoiskPageKind;
  kinopoiskId: string;
  target: KinopoiskInjectionTarget;
  ids: ExternalIds;
  isAnime: boolean;
  searchTitle: string;
  signature: string;
}

const EXCLUDED_ANCESTOR_SELECTOR = [
  'nav',
  'footer',
  '[role="navigation"]',
  '[role="banner"]',
  '[role="dialog"]',
  '[class*="styles_footer"]',
  '[class*="styles_carousel"]',
  '[class*="styles_slider"]',
  '[class*="styles_similar"]',
  '[class*="styles_recommendations"]',
  '[data-watchcompanion]',
].join(', ');

const WILL_WATCH_BUTTON_PATTERN =
  /(?:буду смотреть|в списке|в папке|хочу посмотреть|удалить из списка|will watch)/i;

const WATCH_BUTTON_PATTERN =
  /(?:буду смотреть|в списке|смотреть по подписке|смотреть фильм|смотреть сериал|смотреть онлайн|смотреть бесплатно|смотреть)/i;

const ACTION_BAR_CONTAINER_SELECTORS = [
  '[class*="styles_buttonsContainer"]',
  '[data-tid="6338df7a"]',
  '[data-tid="bda26fa2"]',
  '[class*="styles_userControls"]',
  '[class*="styles_actionsContainer"]',
];

const FILM_HEADER_CLASS_PATTERN = /(?:^|\s)styles_header(?:__|\b)/i;

const ACTION_BAR_CLASS_PATTERN =
  /styles_(?:buttonsContainer|userControls|actionsContainer|buttons)(?:__|\b)/i;

const ORIGINAL_TITLE_SELECTORS = [
  '[class*="styles_originalTitle"]',
  '[itemprop="alternativeHeadline"]',
];

const TITLE_HEADING_SELECTORS = [
  'h1[itemprop="name"]',
  'h1[class*="styles_title"]',
  '[class*="styles_title"] h1',
  'main h1',
  'h1',
];

const ANIME_GENRE_HREF_PATTERN = /\/genre--anime(?:\/|$|\?)|[?&]genres?=anime(?:&|$)/i;
const ANIME_TOKEN_PATTERN = /(?:^|[\s,•·/|;])(?:аниме|anime)(?:$|[\s,•·/|;])/i;

const ACTION_BAR_STOP_SELECTOR = [
  'h1',
  '[data-test-id="genres"]',
  '[class*="styles_table"]',
  '[class*="styles_actors"]',
].join(', ');

export function isKinopoiskHostname(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  return lower === 'kinopoisk.ru' || lower.endsWith('.kinopoisk.ru');
}

export function parseKinopoiskPath(pathname: string): ParsedKinopoiskPath | null {
  const match = pathname.match(/^\/(film|series)\/(\d+)\/?$/i);
  if (!match?.[1] || !match[2]) {
    return null;
  }

  const kind: KinopoiskPageKind = match[1].toLowerCase() === 'series' ? 'series' : 'film';
  return {
    kind,
    kinopoiskId: match[2],
  };
}

export function cleanKinopoiskDocumentTitle(rawTitle: string): string {
  const cleaned = rawTitle
    .replace(/\s*[—–\-|]\s*Кинопоиск.*$/i, '')
    .replace(/\s*[—–\-|]\s*Kinopoisk.*$/i, '')
    .replace(/\s*смотреть онлайн.*$/i, '')
    .replace(
      /\s*\((?:(?:мини-)?сериал|мультсериал|фильм|тв|видео)?\s*\d{4}(?:\s*[–—\-]\s*(?:\d{4}|\.\.\.)?)?\)\s*$/i,
      '',
    )
    .replace(/\s*\((?:сериал|мини-сериал|мультсериал|фильм)\)\s*$/i, '')
    .trim();

  if (!cleaned || /^(?:кинопоиск|kinopoisk)$/i.test(cleaned)) {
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
    // Skip both 0x0 elements hidden via ancestor display:none (e.g. mobile/desktop duplicates)
    // and 1x1 sr-only clipped boxes.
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

  // Exclude only the global top navigation <header>, NOT the film hero <header> / styles_header__* block.
  const header = el.closest('header');
  if (header && !header.closest('main')) {
    if (
      typeof header.querySelector === 'function' &&
      !header.querySelector('h1') &&
      header.querySelector(
        'nav, [role="navigation"], input[name="kp_query"], input[type="search"], form[action*="/index.php"]',
      )
    ) {
      return true;
    }
  }

  return false;
}

function isUsableElement(el: HTMLElement | null): el is HTMLElement {
  if (!el) return false;
  if (isInsideExcludedContainer(el)) return false;
  return !isVisuallyHidden(el);
}

export function extractKinopoiskSearchTitle(doc: Document): string {
  for (const selector of ORIGINAL_TITLE_SELECTORS) {
    const el = doc.querySelector<HTMLElement>(selector);
    if (!el || isInsideExcludedContainer(el)) continue;
    const text = el.textContent?.replace(/\s+/g, ' ').trim();
    if (text && !/^(?:кинопоиск|kinopoisk)$/i.test(text)) {
      return text;
    }
  }

  for (const selector of TITLE_HEADING_SELECTORS) {
    const heading = doc.querySelector<HTMLElement>(selector);
    if (!heading || isInsideExcludedContainer(heading)) continue;
    const cleaned = cleanKinopoiskDocumentTitle(heading.textContent?.replace(/\s+/g, ' ').trim() ?? '');
    if (cleaned) {
      return cleaned;
    }
  }

  const ogTitle = doc
    .querySelector<HTMLMetaElement>('meta[property="og:title"]')
    ?.getAttribute('content');
  if (ogTitle) {
    const cleanedOg = cleanKinopoiskDocumentTitle(ogTitle);
    if (cleanedOg) return cleanedOg;
  }

  return cleanKinopoiskDocumentTitle(doc.title ?? '');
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

export function detectKinopoiskAnime(doc: Document): boolean {
  const genreContainers = doc.querySelectorAll<HTMLElement>(
    '[data-test-id="genres"], [class*="styles_table"], [class*="styles_info"]',
  );

  for (const container of Array.from(genreContainers)) {
    if (isInsideExcludedContainer(container)) continue;

    const links = container.querySelectorAll<HTMLAnchorElement>('a[href]');
    for (const link of Array.from(links)) {
      const href = link.getAttribute('href') ?? '';
      if (ANIME_GENRE_HREF_PATTERN.test(href)) {
        return true;
      }
      const text = (link.textContent ?? '').replace(/\s+/g, ' ').trim();
      if (text && /^(?:аниме|anime)$/i.test(text)) {
        return true;
      }
    }
  }

  const directAnimeLinks = doc.querySelectorAll<HTMLAnchorElement>(
    'a[href*="genre--anime"], a[href*="genres=anime"], a[href*="genre=anime"]',
  );
  for (const link of Array.from(directAnimeLinks)) {
    if (!isInsideExcludedContainer(link)) {
      return true;
    }
  }

  const ldScripts = doc.querySelectorAll<HTMLScriptElement>('script[type="application/ld+json"]');
  for (const script of Array.from(ldScripts)) {
    const raw = script.textContent?.trim();
    if (!raw) continue;
    try {
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      if (
        hasAnimeTokenInJsonLdValue(parsed.genre) ||
        hasAnimeTokenInJsonLdValue(parsed.keywords)
      ) {
        return true;
      }
    } catch {
      // Ignore malformed JSON-LD blocks.
    }
  }

  return false;
}

function countInteractiveControls(el: HTMLElement): number {
  if (typeof el.querySelectorAll !== 'function') return 0;
  return el.querySelectorAll('button, a, [role="button"]').length;
}

function isStopWrapper(el: HTMLElement): boolean {
  const tag = el.tagName?.toUpperCase() ?? '';
  if (tag === 'MAIN' || tag === 'SECTION' || tag === 'ARTICLE' || tag === 'BODY' || tag === 'HTML') {
    return true;
  }
  if (typeof el.querySelector === 'function' && el.querySelector(ACTION_BAR_STOP_SELECTOR)) {
    return true;
  }
  return false;
}

function isHorizontalOrGridLayout(el: HTMLElement): boolean {
  if (typeof window === 'undefined' || typeof window.getComputedStyle !== 'function') {
    return false;
  }
  const style = window.getComputedStyle(el);
  if (!style) return false;
  const display = style.display ?? '';
  if (display === 'grid' || display === 'inline-grid') {
    return true;
  }
  if (display === 'flex' || display === 'inline-flex') {
    const dir = style.flexDirection || 'row';
    return dir === 'row' || dir === 'row-reverse';
  }
  return false;
}

function isActionBarContainer(el: HTMLElement): boolean {
  const cls = typeof el.className === 'string' ? el.className : '';
  return ACTION_BAR_CLASS_PATTERN.test(cls) || el.getAttribute('data-tid') === '6338df7a';
}

function isFilmHeaderContainer(el: HTMLElement): boolean {
  const cls = typeof el.className === 'string' ? el.className : '';
  if (FILM_HEADER_CLASS_PATTERN.test(cls)) {
    return true;
  }
  return el.tagName?.toUpperCase() === 'HEADER' && !isInsideExcludedContainer(el);
}

function containsHeading(el: HTMLElement): boolean {
  return typeof el.querySelector === 'function' && Boolean(el.querySelector('h1'));
}

function findButtonsBlockInFilmHeader(button: HTMLElement): HTMLElement | null {
  let child: HTMLElement = button;

  for (let depth = 0; depth < 6; depth++) {
    const parent = child.parentElement;
    if (!parent || !isUsableElement(parent)) {
      break;
    }

    const parentTag = parent.tagName?.toUpperCase() ?? '';
    if (parentTag === 'MAIN' || parentTag === 'BODY' || parentTag === 'HTML') {
      break;
    }

    const childHasStopContent = isStopWrapper(child);
    if (!childHasStopContent && (isFilmHeaderContainer(parent) || containsHeading(parent))) {
      return child;
    }

    if (isStopWrapper(parent)) {
      break;
    }

    child = parent;
  }

  return null;
}

function resolveActionBarAnchor(button: HTMLElement): HTMLElement {
  // Prefer the direct controls block inside styles_header__* (or the parent holding h1),
  // e.g. the wrapper holding both «Буду смотреть» and «...», so our links sit inside the header
  // immediately below the entire buttons block without overlapping it.
  const headerChildBlock = findButtonsBlockInFilmHeader(button);
  if (headerChildBlock) {
    return headerChildBlock;
  }

  // Fallback when no header wrapper is detected: climb to the OUTERMOST matching action-bar
  // container and exit any horizontal flex/grid wrapper.
  let current: HTMLElement = button;
  let probe: HTMLElement | null = button;
  for (let depth = 0; depth < 6 && probe; depth++) {
    if (probe !== button && isUsableElement(probe) && !isStopWrapper(probe) && isActionBarContainer(probe)) {
      current = probe;
    }
    probe = probe.parentElement;
  }

  for (let depth = 0; depth < 4; depth++) {
    const parent = current.parentElement;
    if (!parent || !isUsableElement(parent) || isStopWrapper(parent)) {
      break;
    }
    if (isHorizontalOrGridLayout(parent)) {
      current = parent;
      continue;
    }
    if (current === button) {
      const controls = countInteractiveControls(parent);
      if (controls >= 2 && controls <= 8) {
        current = parent;
        continue;
      }
      if (controls === 1) {
        current = parent;
        continue;
      }
    }
    break;
  }

  return current;
}

function findWillWatchButton(doc: Document): HTMLElement | null {
  const scope = doc.body ?? doc;
  const buttons = scope.querySelectorAll<HTMLElement>('button, [role="button"]');

  for (const btn of Array.from(buttons)) {
    if (!isUsableElement(btn)) continue;
    const text = (btn.textContent ?? '').replace(/\s+/g, ' ').trim();
    const ariaLabel = (btn.getAttribute('aria-label') ?? '').replace(/\s+/g, ' ').trim();
    const title = (btn.getAttribute('title') ?? '').replace(/\s+/g, ' ').trim();

    if (
      (text.length > 0 && text.length <= 50 && WILL_WATCH_BUTTON_PATTERN.test(text)) ||
      WILL_WATCH_BUTTON_PATTERN.test(ariaLabel) ||
      WILL_WATCH_BUTTON_PATTERN.test(title)
    ) {
      return btn;
    }
  }

  return null;
}

function findWatchActionContainer(doc: Document): HTMLElement | null {
  let fallbackContainer: HTMLElement | null = null;

  for (const selector of ACTION_BAR_CONTAINER_SELECTORS) {
    const candidates = doc.querySelectorAll<HTMLElement>(selector);
    for (const container of Array.from(candidates)) {
      if (!isUsableElement(container) || isStopWrapper(container)) continue;
      const text = (container.textContent ?? '').replace(/\s+/g, ' ').trim();
      if (WATCH_BUTTON_PATTERN.test(text)) {
        return container;
      }
      if (!fallbackContainer && countInteractiveControls(container) > 0) {
        fallbackContainer = container;
      }
    }
  }

  return fallbackContainer;
}

export function findKinopoiskInjectionTarget(doc: Document): KinopoiskInjectionTarget | null {
  const willWatchBtn = findWillWatchButton(doc);
  if (willWatchBtn) {
    return {
      element: resolveActionBarAnchor(willWatchBtn),
      placement: 'after',
      variant: 'block',
    };
  }

  const actionContainer = findWatchActionContainer(doc);
  if (actionContainer) {
    return {
      element: resolveActionBarAnchor(actionContainer),
      placement: 'after',
      variant: 'block',
    };
  }

  for (const selector of ORIGINAL_TITLE_SELECTORS) {
    const el = doc.querySelector<HTMLElement>(selector);
    if (isUsableElement(el)) {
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
    if (isUsableElement(anchor.parentElement)) {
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

export function isKinopoiskDarkSurface(element: HTMLElement): boolean {
  if (
    typeof element.closest === 'function' &&
    element.closest('[class*="darkTheme" i], [data-theme="dark"], .dark-mode')
  ) {
    return true;
  }

  if (typeof window === 'undefined' || typeof window.getComputedStyle !== 'function') {
    return false;
  }

  let node: HTMLElement | null = element;
  while (node) {
    const style = window.getComputedStyle(node);
    const bg = parseRgbColor(style.backgroundColor ?? '');
    if (bg && bg.a > 0.2) {
      return getColorLuminance(bg) < 128;
    }
    node = node.parentElement;
  }

  // Fallback for hero sections using dark background images/gradients with transparent background-color:
  // light foreground text indicates a dark surface.
  const textColor = parseRgbColor(window.getComputedStyle(element).color ?? '');
  if (textColor && textColor.a > 0.2) {
    return getColorLuminance(textColor) > 160;
  }

  return false;
}

export function extractKinopoiskPageContext(
  doc: Document,
  pathname: string,
  enabledSites: readonly SiteId[] = DEFAULT_ENABLED_SITES,
): KinopoiskPageContext | null {
  const parsed = parseKinopoiskPath(pathname);
  if (!parsed) return null;

  const target = findKinopoiskInjectionTarget(doc);
  if (!target) return null;

  const ids: ExternalIds = {
    kinopoiskId: parsed.kinopoiskId,
  };

  const isAnime = detectKinopoiskAnime(doc);
  const searchTitle = extractKinopoiskSearchTitle(doc);
  const hostSites = getSitesForHost(enabledSites, 'kinopoisk');

  const signature = JSON.stringify({
    site: 'kinopoisk',
    pathname,
    kinopoiskId: parsed.kinopoiskId,
    isAnime,
    searchTitle,
    enabledSites: hostSites,
  });

  return {
    kind: parsed.kind,
    kinopoiskId: parsed.kinopoiskId,
    target,
    ids,
    isAnime,
    searchTitle,
    signature,
  };
}
