import {
  DEFAULT_ENABLED_SITES,
  getSitesForHost,
  type SiteId,
} from '../shared/settings.ts';
import type { ExternalIds } from '../shared/types.ts';

export type DisneyPlusPageKind = 'browse' | 'series' | 'movie';

export interface ParsedDisneyPlusPath {
  kind: DisneyPlusPageKind;
  entityId?: string;
  legacySeriesId?: string;
  legacyMovieId?: string;
  slug?: string;
  locale?: string;
}

export interface DisneyPlusInjectionTarget {
  element: HTMLElement;
  placement: 'append' | 'after';
  variant: 'inline' | 'block';
}

export interface DisneyPlusPageContext {
  currentId: string;
  kind: DisneyPlusPageKind;
  target: DisneyPlusInjectionTarget;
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
  '[data-testid="nav"]',
  '[data-testid="nav-bar"]',
  '[data-testid="navigation"]',
  '[data-testid="top-nav"]',
  '[data-testid="site-header"]',
  '[data-testid="global-nav"]',
  '[data-testid="toast"]',
  '[inert]',
  '[data-testid*="shelf"]',
  '[data-testid*="carousel"]',
  '[data-watchcompanion]',
].join(', ');

const WATCHLIST_BUTTON_SELECTORS = [
  '[data-testid="details-featured-actions"] button[data-testid="add-to-watchlist-button"]',
  '[data-testid="details-featured-actions"] button[data-testid="remove-from-watchlist-button"]',
  '[data-testid="details-featured-actions"] button[data-testid*="watchlist" i]',
  'button[data-testid="add-to-watchlist-button"]',
  'button[data-testid="remove-from-watchlist-button"]',
  'button[data-testid="watchlist-button"]',
  'button[data-testid*="watchlist" i]',
  '[data-testid*="watchlist" i] button',
  'button[data-testid*="add-to-list" i]',
  'button[data-testid*="my-list" i]',
  'button[data-gv2elementname*="watchlist" i]',
  'button[aria-label*="watchlist" i]',
  'button[aria-label*="мой список" i]',
  'button[aria-label*="список просмотра" i]',
  'button[aria-label*="добавить в список" i]',
  'button[aria-label*="удалить из списка" i]',
  'button[aria-label*="в список" i]',
  'button[aria-label*="из списка" i]',
  'button[aria-label*="mi lista" i]',
  'button[aria-label*="ma liste" i]',
  'button[aria-label*="meine liste" i]',
  'button[aria-label*="minha lista" i]',
  'button[aria-label*="la mia lista" i]',
  '[role="button"][data-testid*="watchlist" i]',
  '[role="button"][aria-label*="watchlist" i]',
];

const VIEW_ALL_PLANS_SELECTORS = [
  '[data-testid="hero"] a[data-testid*="all-plan" i]',
  '[data-testid="hero"] button[data-testid*="all-plan" i]',
  'a[data-testid*="view-all-plan" i]',
  'button[data-testid*="view-all-plan" i]',
];

const VIEW_ALL_PLANS_LABEL_PATTERN =
  /^(?:view all plan options|view all plans|see all plans|all plan options|посмотреть все тарифы|все тарифы)$/i;

const SIGNUP_CTA_SELECTORS = [
  'a[data-testid="details-signup-cta"]',
  'button[data-testid="details-signup-cta"]',
  '[data-testid="hero"] a[data-testid*="signup" i]',
  '[data-testid="hero"] button[data-testid*="signup" i]',
  '[data-testid="hero"] a[href*="/commerce/plans"]',
];

const SIGNUP_CTA_LABEL_PATTERN = /^(?:get disney\+|sign up|subscribe|подписаться|получить disney\+)$/i;

const WATCHLIST_LABEL_PATTERN =
  /(?:watchlist|мой список|список просмотра|добавить в список|удалить из списка|в список|из списка|mi lista|ma liste|meine liste|minha lista|la mia lista|add to list|remove from list|my list)/i;

const PLAY_CTA_LABEL_PATTERN =
  /^(?:play|continue|resume|watch|start watching|смотреть|продолжить)(?:\b|\s)/i;

const FALLBACK_ACTION_BUTTON_SELECTORS = [
  'button[data-testid*="play-button" i]',
  'button[data-testid*="play" i]',
  'a[data-testid*="play" i]',
  'a[href*="/play/"]',
  'button[aria-label*="play" i]',
  'button[aria-label*="continue" i]',
  'button[aria-label*="resume" i]',
  'button[aria-label*="watch" i]',
];

const TITLE_HEADING_SELECTORS = [
  '[data-testid*="details"] h1',
  '[data-testid*="hero"] h1',
  'main h1',
  'h1',
];

const LOGO_IMAGE_SELECTORS = [
  '[data-testid*="details-title"] img[alt]',
  '[data-testid*="title-treatment"] img[alt]',
  '[data-testid*="hero"] img[alt]',
  '[data-testid*="details"] img[alt]',
  'main img[alt]',
];

const GENERIC_ALT_PATTERN =
  /^(?:disney\+?|disney plus|background|banner|poster|logo|rating|icon|thumbnail|hero|artwork)$/i;

export function isDisneyPlusHostname(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  return lower === 'disneyplus.com' || lower.endsWith('.disneyplus.com');
}

export function parseDisneyPlusPath(pathname: string): ParsedDisneyPlusPath | null {
  const browseMatch = pathname.match(
    /^(?:\/([a-z]{2}(?:-[a-z0-9]{2,4})?))?\/browse\/(entity-[a-z0-9-]+)\/?$/i,
  );
  if (browseMatch?.[2]) {
    const locale = browseMatch[1]?.toLowerCase();
    return {
      kind: 'browse',
      entityId: browseMatch[2].toLowerCase(),
      ...(locale ? { locale } : {}),
    };
  }

  const legacyMatch = pathname.match(
    /^(?:\/([a-z]{2}(?:-[a-z0-9]{2,4})?))?\/(series|movies)\/([^/?#]+)\/([A-Za-z0-9_-]+)\/?$/i,
  );
  if (legacyMatch?.[2] && legacyMatch[4]) {
    const locale = legacyMatch[1]?.toLowerCase();
    const kind = legacyMatch[2].toLowerCase() === 'movies' ? 'movie' : 'series';
    let slug: string | undefined;
    try {
      slug = decodeURIComponent(legacyMatch[3] ?? '').trim();
    } catch {
      slug = legacyMatch[3]?.trim();
    }
    return {
      kind,
      ...(kind === 'series'
        ? { legacySeriesId: legacyMatch[4] }
        : { legacyMovieId: legacyMatch[4] }),
      ...(slug && slug.toLowerCase() !== 'wd' ? { slug } : {}),
      ...(locale ? { locale } : {}),
    };
  }

  return null;
}

export function cleanDisneyPlusDocumentTitle(rawTitle: string): string {
  const cleaned = rawTitle
    .replace(/\s*[|–—-]\s*(?:Watch on\s+|Stream on\s+|Смотреть на\s+)?Disney\+.*$/i, '')
    .replace(/\s*[|–—-]\s*Disney Plus.*$/i, '')
    .replace(/\s*\|\s*(?:Full episodes|Full movie|Episodes|Seasons|Все серии|Смотреть онлайн).*$/i, '')
    .replace(/^(?:Watch|Stream|Смотреть)\s+(.+?)\s*$/i, '$1')
    .trim();

  if (!cleaned || /^disney(?:\+| plus)?$/i.test(cleaned)) {
    return '';
  }

  return cleaned;
}

export function humanizeDisneyPlusSlug(slug: string): string {
  return slug
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function extractDisneyPlusSearchTitle(doc: Document, slug?: string): string {
  for (const selector of TITLE_HEADING_SELECTORS) {
    const heading = doc.querySelector<HTMLElement>(selector);
    if (!heading || isInsideExcludedContainer(heading)) continue;
    const text = heading.textContent?.replace(/\s+/g, ' ').trim();
    if (text && !/^disney(?:\+| plus)?$/i.test(text)) {
      return text;
    }
  }

  for (const selector of LOGO_IMAGE_SELECTORS) {
    const images = doc.querySelectorAll<HTMLImageElement>(selector);
    for (const img of Array.from(images)) {
      if (isInsideExcludedContainer(img)) continue;
      const alt = img.getAttribute('alt')?.replace(/\s+/g, ' ').trim();
      if (alt && !GENERIC_ALT_PATTERN.test(alt)) {
        return alt;
      }
    }
  }

  const ogTitle = doc
    .querySelector<HTMLMetaElement>('meta[property="og:title"]')
    ?.getAttribute('content');
  if (ogTitle) {
    const cleanedOg = cleanDisneyPlusDocumentTitle(ogTitle);
    if (cleanedOg) return cleanedOg;
  }

  const fromDocTitle = cleanDisneyPlusDocumentTitle(doc.title ?? '');
  if (fromDocTitle) {
    return fromDocTitle;
  }

  return slug ? humanizeDisneyPlusSlug(slug) : '';
}

export function detectDisneyPlusAnime(doc: Document): boolean {
  const scope = doc.querySelector<HTMLElement>('main') ?? doc.body;
  if (!scope) return false;

  const metaNodes = scope.querySelectorAll<HTMLElement>(
    '[data-testid*="meta"], [data-testid*="genre"], [data-testid*="details"] span, [data-testid*="details"] p, [data-testid*="details"] li',
  );
  for (const el of Array.from(metaNodes)) {
    if (isInsideExcludedContainer(el)) continue;
    if (el.children.length > 3) continue;
    const text = (el.textContent ?? '').trim();
    if (!text || text.length > 160) continue;
    if (/(?:^|[\s,•·/|])(?:anime|аниме)(?:$|[\s,•·/|])/i.test(text)) {
      return true;
    }
  }

  return false;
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

  // Exclude top-level site navigation <header>, but allow entity hero <header> inside details/main.
  const header = el.closest('header');
  if (header && !header.closest('main')) {
    if (
      typeof header.querySelector === 'function' &&
      header.querySelector('nav, [role="navigation"], a[href*="/watchlist"], a[href*="/home"]')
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

function countInteractiveControls(el: HTMLElement): number {
  return el.querySelectorAll('button, a, [role="button"]').length;
}

function resolveWatchlistInsertionAnchor(button: HTMLElement): HTMLElement {
  let current: HTMLElement = button;

  for (let depth = 0; depth < 3; depth++) {
    const parent = current.parentElement;
    if (!parent || !isUsableHeroElement(parent)) break;
    const tag = parent.tagName.toUpperCase();
    if (tag === 'MAIN' || tag === 'SECTION' || tag === 'ARTICLE' || tag === 'BODY') {
      break;
    }

    // Climb out of a single-button wrapper (e.g. tooltip wrapper div/span) if the parent's parent
    // is the horizontal action bar holding multiple action controls (Play, Trailer, Watchlist).
    if (countInteractiveControls(parent) === 1) {
      const grandParent = parent.parentElement;
      if (grandParent && isUsableHeroElement(grandParent) && countInteractiveControls(grandParent) >= 2) {
        current = parent;
        continue;
      }
    }

    break;
  }

  return current;
}

function isWatchlistNavigationLink(el: HTMLElement): boolean {
  const link = el.tagName === 'A' ? el : el.closest('a[href]');
  if (!link) return false;
  const href = link.getAttribute('href') ?? '';
  return /\/watchlist(?:\/|$|\?)/i.test(href);
}

function findWatchlistButton(doc: Document): HTMLElement | null {
  for (const selector of WATCHLIST_BUTTON_SELECTORS) {
    const candidates = doc.querySelectorAll<HTMLElement>(selector);
    for (const candidate of Array.from(candidates)) {
      if (!isUsableHeroElement(candidate)) continue;
      if (isWatchlistNavigationLink(candidate)) continue;
      return candidate;
    }
  }

  const scope = doc.querySelector<HTMLElement>('main') ?? doc.body ?? doc;
  const buttons = scope.querySelectorAll<HTMLElement>('button, [role="button"]');
  for (const btn of Array.from(buttons)) {
    if (!isUsableHeroElement(btn)) continue;
    if (isWatchlistNavigationLink(btn)) continue;

    const ariaLabel = btn.getAttribute('aria-label') ?? '';
    const title = btn.getAttribute('title') ?? '';
    const testId = btn.getAttribute('data-testid') ?? '';
    const gv2Name = btn.getAttribute('data-gv2elementname') ?? '';
    const text = (btn.textContent ?? '').replace(/\s+/g, ' ').trim();

    if (
      WATCHLIST_LABEL_PATTERN.test(ariaLabel) ||
      WATCHLIST_LABEL_PATTERN.test(title) ||
      /watchlist/i.test(testId) ||
      /watchlist/i.test(gv2Name) ||
      (text.length > 0 && text.length <= 40 && WATCHLIST_LABEL_PATTERN.test(text))
    ) {
      return btn;
    }
  }

  return null;
}

function resolveWatchlistRowTarget(button: HTMLElement): DisneyPlusInjectionTarget {
  const explicitActionsBar = button.closest<HTMLElement>(
    '[data-testid="details-featured-actions"], [data-testid*="featured-actions" i], [data-testid*="actions" i]',
  );
  if (explicitActionsBar && isUsableHeroElement(explicitActionsBar)) {
    return { element: explicitActionsBar, placement: 'after', variant: 'block' };
  }

  const anchor = resolveWatchlistInsertionAnchor(button);
  const parent = anchor.parentElement;
  if (parent && isUsableHeroElement(parent)) {
    const tag = parent.tagName.toUpperCase();
    if (
      tag !== 'MAIN' &&
      tag !== 'SECTION' &&
      tag !== 'ARTICLE' &&
      tag !== 'BODY' &&
      countInteractiveControls(parent) >= 2
    ) {
      return { element: parent, placement: 'after', variant: 'block' };
    }
  }

  return { element: anchor, placement: 'after', variant: 'block' };
}

function resolveViewAllPlansTarget(link: HTMLElement): DisneyPlusInjectionTarget {
  const linkText = (link.textContent ?? '').replace(/\s+/g, ' ').trim();
  let current: HTMLElement = link;

  for (let depth = 0; depth < 2; depth++) {
    const parent = current.parentElement;
    if (!parent || !isUsableHeroElement(parent)) break;
    const tag = parent.tagName.toUpperCase();
    if (tag === 'MAIN' || tag === 'SECTION' || tag === 'ARTICLE' || tag === 'BODY') {
      break;
    }

    const parentText = (parent.textContent ?? '').replace(/\s+/g, ' ').trim();
    if (countInteractiveControls(parent) === 1 && parentText === linkText) {
      current = parent;
      continue;
    }
    break;
  }

  return { element: current, placement: 'after', variant: 'block' };
}

function findViewAllPlansLink(doc: Document): HTMLElement | null {
  for (const selector of VIEW_ALL_PLANS_SELECTORS) {
    const candidates = doc.querySelectorAll<HTMLElement>(selector);
    for (const candidate of Array.from(candidates)) {
      if (isUsableHeroElement(candidate)) {
        return candidate;
      }
    }
  }

  const scope = doc.querySelector<HTMLElement>('[data-testid="hero"], main') ?? doc.body ?? doc;
  const controls = scope.querySelectorAll<HTMLElement>('a, button, [role="button"]');
  for (const el of Array.from(controls)) {
    if (!isUsableHeroElement(el)) continue;
    const text = (el.textContent ?? '').replace(/\s+/g, ' ').trim();
    const ariaLabel = (el.getAttribute('aria-label') ?? '').replace(/\s+/g, ' ').trim();
    if (
      (text && VIEW_ALL_PLANS_LABEL_PATTERN.test(text)) ||
      (ariaLabel && VIEW_ALL_PLANS_LABEL_PATTERN.test(ariaLabel))
    ) {
      return el;
    }
  }

  return null;
}

function resolveSignupCtaTarget(cta: HTMLElement): DisneyPlusInjectionTarget {
  // Anonymous Disney+ entity hero renders:
  // <div class="flex mt-4"><ul class="..."><li class="..."><a data-testid="details-signup-cta">GET DISNEY+</a></li></ul></div>
  const listItem = cta.parentElement;
  const list = listItem?.tagName?.toUpperCase() === 'LI' ? listItem.parentElement : null;
  const listParent = list?.tagName?.toUpperCase() === 'UL' ? list.parentElement : null;

  if (list && listParent && isUsableHeroElement(list) && isUsableHeroElement(listParent)) {
    const tag = listParent.tagName.toUpperCase();
    if (tag !== 'MAIN' && tag !== 'SECTION' && tag !== 'ARTICLE' && tag !== 'BODY') {
      return { element: listParent, placement: 'after', variant: 'block' };
    }
    return { element: list, placement: 'after', variant: 'block' };
  }

  if (list && isUsableHeroElement(list)) {
    return { element: list, placement: 'after', variant: 'block' };
  }

  return { element: cta, placement: 'after', variant: 'block' };
}

function findSignupCtaButton(doc: Document): HTMLElement | null {
  for (const selector of SIGNUP_CTA_SELECTORS) {
    const candidates = doc.querySelectorAll<HTMLElement>(selector);
    for (const candidate of Array.from(candidates)) {
      if (!isUsableHeroElement(candidate)) continue;
      const testId = candidate.getAttribute('data-testid') ?? '';
      if (/^(?:sticky|toaster)-signup-cta$/i.test(testId)) continue;
      return candidate;
    }
  }

  const hero = doc.querySelector<HTMLElement>('[data-testid="hero"], main');
  if (hero) {
    const links = hero.querySelectorAll<HTMLElement>('a, button, [role="button"]');
    for (const el of Array.from(links)) {
      if (!isUsableHeroElement(el)) continue;
      const text = (el.textContent ?? '').replace(/\s+/g, ' ').trim();
      if (text && SIGNUP_CTA_LABEL_PATTERN.test(text)) {
        return el;
      }
    }
  }

  return null;
}

export function findDisneyPlusInjectionTarget(doc: Document): DisneyPlusInjectionTarget | null {
  const watchlistBtn = findWatchlistButton(doc);
  if (watchlistBtn) {
    return resolveWatchlistRowTarget(watchlistBtn);
  }

  const viewAllPlansLink = findViewAllPlansLink(doc);
  if (viewAllPlansLink) {
    return resolveViewAllPlansTarget(viewAllPlansLink);
  }

  const signupCta = findSignupCtaButton(doc);
  if (signupCta) {
    return resolveSignupCtaTarget(signupCta);
  }

  for (const selector of FALLBACK_ACTION_BUTTON_SELECTORS) {
    const candidates = doc.querySelectorAll<HTMLElement>(selector);
    for (const btn of Array.from(candidates)) {
      if (!isUsableHeroElement(btn)) continue;
      const bar =
        btn.closest<HTMLElement>('[data-testid*="actions" i], [class*="actions"]') ??
        btn.parentElement;
      if (isUsableHeroElement(bar)) {
        return { element: bar, placement: 'after', variant: 'block' };
      }
    }
  }

  const scope = doc.querySelector<HTMLElement>('main') ?? doc.body ?? doc;
  const actionButtons = scope.querySelectorAll<HTMLElement>('button, a[href*="/play/"], [role="button"]');
  for (const btn of Array.from(actionButtons)) {
    if (!isUsableHeroElement(btn)) continue;
    const text = (btn.textContent ?? '').replace(/\s+/g, ' ').trim();
    const ariaLabel = btn.getAttribute('aria-label') ?? '';
    if (
      (text.length > 0 && text.length <= 32 && PLAY_CTA_LABEL_PATTERN.test(text)) ||
      PLAY_CTA_LABEL_PATTERN.test(ariaLabel)
    ) {
      const bar =
        btn.closest<HTMLElement>('[data-testid*="actions" i], [class*="actions"]') ??
        btn.parentElement;
      if (isUsableHeroElement(bar)) {
        return { element: bar, placement: 'after', variant: 'block' };
      }
    }
  }

  for (const selector of TITLE_HEADING_SELECTORS) {
    const heading = doc.querySelector<HTMLElement>(selector);
    if (!heading || isInsideExcludedContainer(heading)) continue;
    if (!isVisuallyHidden(heading)) {
      return { element: heading, placement: 'after', variant: 'block' };
    }
    if (isUsableHeroElement(heading.parentElement)) {
      return { element: heading.parentElement, placement: 'append', variant: 'block' };
    }
  }

  return null;
}

export function extractDisneyPlusPageContext(
  doc: Document,
  pathname: string,
  enabledSites: readonly SiteId[] = DEFAULT_ENABLED_SITES,
): DisneyPlusPageContext | null {
  const parsed = parseDisneyPlusPath(pathname);
  if (!parsed) return null;

  const target = findDisneyPlusInjectionTarget(doc);
  if (!target) return null;

  const ids: ExternalIds = {
    ...(parsed.entityId ? { disneyPlusId: parsed.entityId } : {}),
    ...(parsed.legacySeriesId ? { disneyPlusSeriesId: parsed.legacySeriesId } : {}),
    ...(parsed.legacyMovieId ? { disneyPlusMovieId: parsed.legacyMovieId } : {}),
  };

  const currentId = parsed.entityId ?? parsed.legacySeriesId ?? parsed.legacyMovieId ?? '';
  if (!currentId) return null;

  const isAnime = detectDisneyPlusAnime(doc);
  const searchTitle = extractDisneyPlusSearchTitle(doc, parsed.slug);
  const hostSites = getSitesForHost(enabledSites, 'disneyplus');

  const signature = JSON.stringify({
    site: 'disneyplus',
    pathname,
    disneyPlusId: ids.disneyPlusId ?? '',
    disneyPlusSeriesId: ids.disneyPlusSeriesId ?? '',
    disneyPlusMovieId: ids.disneyPlusMovieId ?? '',
    isAnime,
    searchTitle,
    enabledSites: hostSites,
  });

  return {
    currentId,
    kind: parsed.kind,
    target,
    ids,
    isAnime,
    searchTitle,
    signature,
  };
}
