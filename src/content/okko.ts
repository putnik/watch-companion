import { parseAirDate } from '../shared/episode-matcher.ts';
import {
  DEFAULT_ENABLED_SITES,
  getSitesForHost,
  type SiteId,
} from '../shared/settings.ts';
import type { ExternalIds } from '../shared/types.ts';

export interface ParsedOkkoPath {
  kind: 'movie';
  movieId: string;
}

export interface OkkoInjectionTarget {
  element: HTMLElement;
  placement: 'append' | 'after' | 'before';
  variant: 'inline' | 'block';
}

export interface OkkoPageContext {
  kind: 'movie';
  movieId: string;
  target: OkkoInjectionTarget;
  ids: ExternalIds;
  isAnime: boolean;
  searchTitle: string;
  signature: string;
}

export interface OkkoJsonLdMovie {
  movieId?: string;
  name?: string;
  alternateName?: string;
  durationSeconds?: number;
  airDate?: string;
  isAnime?: boolean;
}

const EXCLUDED_ANCESTOR_SELECTOR = [
  'nav',
  'footer',
  '[role="navigation"]',
  '[role="banner"]',
  '[role="dialog"]',
  '[aria-modal="true"]',
  '[inert]',
  '[test-id*="header" i]',
  '[test-id*="nav" i]',
  '[test-id*="footer" i]',
  '[data-testid*="header" i]',
  '[data-testid*="nav" i]',
  '[data-testid*="footer" i]',
  '[class*="carousel" i]',
  '[class*="slider" i]',
  '[class*="similar" i]',
  '[class*="recommend" i]',
  '[class*="collection" i]',
  '[data-watchcompanion]',
].join(', ');

const ACTION_BAR_CONTAINER_SELECTORS = [
  '[test-id*="movie-actions" i]',
  '[test-id*="hero-actions" i]',
  '[test-id*="card-actions" i]',
  '[data-testid*="movie-actions" i]',
  '[data-testid*="hero-actions" i]',
  '[data-testid*="card-actions" i]',
];

const BOOKMARK_BUTTON_SELECTORS = [
  'button[test-id="remember_btn"]',
  'button[test-id*="remember" i]',
  'button[test-id*="bookmark" i]',
  'button[test-id*="favorite" i]',
  'button[test-id*="watchlist" i]',
  'button[test-id*="will-watch" i]',
  'button[data-testid*="bookmark" i]',
  'button[data-testid*="favorite" i]',
  'button[data-testid*="watchlist" i]',
  'button[aria-label*="запомнить" i]',
  'button[aria-label*="буду смотреть" i]',
  'button[aria-label*="избранн" i]',
  'button[aria-label*="в список" i]',
  'button[aria-label*="из списка" i]',
  'button[title*="запомнить" i]',
  'button[title*="буду смотреть" i]',
  'button[title*="избранн" i]',
  '[role="button"][test-id*="bookmark" i]',
  '[role="button"][data-testid*="bookmark" i]',
];

const PRIMARY_WATCH_BUTTON_SELECTORS = [
  'button[test-id="action_play"]',
  'button[test-id="play_trailer"]',
  'button[test-id*="watch" i]',
  'button[test-id*="play" i]',
  'button[test-id*="buy" i]',
  'button[test-id*="subscribe" i]',
  'button[data-testid*="watch" i]',
  'button[data-testid*="play" i]',
  'a[test-id*="watch" i]',
  'a[test-id*="play" i]',
  'a[data-testid*="watch" i]',
  'a[data-testid*="play" i]',
];

const BOOKMARK_LABEL_PATTERN =
  /(?:запомнить|буду смотреть|в списке|в избранное|избранное|добавить в список|удалить из списка|убрать из списка|bookmark|watchlist|favorite)/i;

const SECONDARY_ACTION_BUTTON_SELECTORS = [
  'button[test-id="already_watched_button"]',
  'button[test-id="not_interested_button"]',
  'button[test-id="action_share_button"]',
  'button[aria-label*="просмотрено" i]',
  'button[aria-label*="неинтересно" i]',
  'button[aria-label*="не интересно" i]',
  'button[aria-label*="поделиться" i]',
  'button[title*="просмотрено" i]',
  'button[title*="неинтересно" i]',
  'button[title*="не интересно" i]',
  'button[title*="поделиться" i]',
  'button[test-id*="watched" i]',
  'button[test-id*="viewed" i]',
  'button[test-id*="dislike" i]',
  'button[test-id*="not-interest" i]',
  'button[test-id*="not_interest" i]',
  'button[test-id*="share" i]',
  'button[data-testid*="watched" i]',
  'button[data-testid*="viewed" i]',
  'button[data-testid*="dislike" i]',
  'button[data-testid*="not-interest" i]',
  'button[data-testid*="not_interest" i]',
  'button[data-testid*="share" i]',
  '[role="button"][aria-label*="просмотрено" i]',
  '[role="button"][aria-label*="неинтересно" i]',
  '[role="button"][aria-label*="поделиться" i]',
  '[role="button"][test-id*="share" i]',
  '[role="button"][data-testid*="share" i]',
];

const SECONDARY_ACTION_LABEL_PATTERN =
  /(?:просмотрено|уже смотрел|неинтересно|не интересно|поделиться)/i;

const SECONDARY_ACTION_EXACT_LABEL_PATTERN =
  /^(?:просмотрено|уже смотрел|неинтересно|не интересно|поделиться)$/i;

const SECONDARY_ACTION_TESTID_PATTERN =
  /(?:watched|viewed|not[-_]?interest|dislike|share)/i;

const WATCH_CTA_LABEL_PATTERN =
  /^(?:смотреть|продолжить|подписаться|оформить подписку|попробовать|купить|арендовать|трейлер|play|watch)(?:\b|\s|$)/i;

const TITLE_HEADING_SELECTORS = [
  'h1[test-id*="title" i]',
  'h1[data-testid*="title" i]',
  'main h1',
  'h1',
];

const LOGO_IMAGE_SELECTORS = [
  '[test-id*="logo" i] img[alt]',
  '[data-testid*="logo" i] img[alt]',
  '[test-id*="title" i] img[alt]',
  '[data-testid*="title" i] img[alt]',
  'main img[alt]',
];

const GENERIC_ALT_PATTERN =
  /^(?:okko|окко|background|banner|poster|logo|rating|icon|thumbnail|hero|artwork|обложка|постер|логотип)$/i;

const ANIME_GENRE_HREF_PATTERN = /\/(?:genre|genres|collection)\/[^/?#]*anime/i;
const ANIME_TOKEN_PATTERN = /(?:^|[\s,•·/|;])(?:аниме|anime)(?:$|[\s,•·/|;])/i;

const ACTION_BAR_STOP_SELECTOR = ['h1', 'article', '[test-id*="description" i]'].join(', ');

export function isOkkoHostname(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  return lower === 'okko.tv' || lower.endsWith('.okko.tv');
}

export function parseOkkoPath(pathname: string): ParsedOkkoPath | null {
  const match = pathname.match(/^\/movie\/([a-z0-9][a-z0-9_-]*)\/?$/i);
  if (!match?.[1]) {
    return null;
  }

  return {
    kind: 'movie',
    movieId: match[1].toLowerCase(),
  };
}

export function cleanOkkoDocumentTitle(rawTitle: string): string {
  const cleaned = rawTitle
    .replace(/\s*[—–\-|]\s*(?:онлайн-кинотеатр\s+)?Okko.*$/i, '')
    .replace(/\s*[—–\-|]\s*(?:смотреть\s+)?онлайн.*$/i, '')
    .replace(/\s+(?:смотреть\s+)?онлайн(?:\s+бесплатно|\s+в\s+хорошем\s+качестве|\s+в\s+HD|\s+на\s+Okko)?.*$/i, '')
    .replace(/^(?:смотреть\s+)?(?:фильм|мультфильм|кино)\s+/i, '')
    .replace(/^«([^»]+)»$/, '$1')
    .replace(/^"([^"]+)"$/, '$1')
    .replace(/\s*\(\d{4}(?:\s*[–—\-]\s*\d{4})?\)\s*$/i, '')
    .trim();

  if (!cleaned || /^(?:okko|окко)$/i.test(cleaned)) {
    return '';
  }

  return cleaned;
}

export function humanizeOkkoSlug(slug: string): string {
  return slug
    .replace(/-\d{5,}$/, '')
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function parseIso8601DurationSeconds(raw: string | null | undefined): number | null {
  if (!raw) return null;
  const match = raw
    .trim()
    .match(/^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/i);
  if (!match) return null;

  const days = match[1] ? Number(match[1]) : 0;
  const hours = match[2] ? Number(match[2]) : 0;
  const minutes = match[3] ? Number(match[3]) : 0;
  const seconds = match[4] ? Number(match[4]) : 0;
  const total = days * 86400 + hours * 3600 + minutes * 60 + seconds;
  if (!Number.isFinite(total) || total < 60 || total > 36_000) {
    return null;
  }
  return total;
}

export function parseRussianDurationTextSeconds(raw: string | null | undefined): number | null {
  if (!raw) return null;
  const text = raw.replace(/\s+/g, ' ').trim();
  if (!text || text.length > 60) return null;

  // "1 ч 25 мин", "1ч 25м", "1 h 25 min", "2 ч"
  const hmMatch = text.match(
    /(?:^|\b)(\d{1,2})\s*(?:ч\.?|час(?:а|ов)?|h|hr|hrs|hours?)\s*(?:(\d{1,2})\s*(?:м\.?|мин\.?|минут[аы]?|m|min|mins|minutes?))?(?:$|\b)/i,
  );
  if (hmMatch?.[1]) {
    const hours = Number(hmMatch[1]);
    const mins = hmMatch[2] ? Number(hmMatch[2]) : 0;
    const total = hours * 3600 + mins * 60;
    if (total >= 60 && total <= 36_000) {
      return total;
    }
  }

  // "85 мин", "85 минут", "85 min"
  const minsOnlyMatch = text.match(
    /(?:^|\b)(\d{1,3})\s*(?:мин\.?|минут[аы]?|min|mins|minutes?)(?:$|\b)/i,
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

export function extractOkkoJsonLdMovie(
  doc: Document,
  expectedMovieId?: string,
): OkkoJsonLdMovie | null {
  const scripts = doc.querySelectorAll<HTMLScriptElement>('script[type="application/ld+json"]');
  const lowerExpected = expectedMovieId?.toLowerCase();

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
      const isMovie =
        type === 'Movie' ||
        type === 'VideoObject' ||
        (Array.isArray(type) && (type.includes('Movie') || type.includes('VideoObject')));
      if (!isMovie) continue;

      let nodeMovieId: string | undefined;
      const urlCandidate =
        (typeof node.url === 'string' && node.url) ||
        (typeof node['@id'] === 'string' && node['@id']) ||
        '';
      if (urlCandidate) {
        try {
          const parsedUrl = new URL(urlCandidate, 'https://okko.tv');
          nodeMovieId = parseOkkoPath(parsedUrl.pathname)?.movieId;
        } catch {
          // Ignore malformed URLs.
        }
      }

      // Guard against stale SSR JSON-LD after SPA client-side navigation.
      if (lowerExpected && nodeMovieId && nodeMovieId !== lowerExpected) {
        continue;
      }

      const name = typeof node.name === 'string' ? cleanOkkoDocumentTitle(node.name) : '';
      const alternateName =
        typeof node.alternateName === 'string' ? cleanOkkoDocumentTitle(node.alternateName) : '';
      const durationSeconds =
        typeof node.duration === 'string' ? parseIso8601DurationSeconds(node.duration) : null;
      const airDate =
        typeof node.datePublished === 'string'
          ? (parseAirDate(node.datePublished) ?? undefined)
          : typeof node.dateCreated === 'string'
            ? (parseAirDate(node.dateCreated) ?? undefined)
            : undefined;
      const isAnime =
        hasAnimeTokenInJsonLdValue(node.genre) || hasAnimeTokenInJsonLdValue(node.keywords);

      return {
        ...(nodeMovieId ? { movieId: nodeMovieId } : {}),
        ...(name ? { name } : {}),
        ...(alternateName ? { alternateName } : {}),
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
      header.querySelector('nav, [role="navigation"], input[type="search"], a[href*="/search"]')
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

export function extractOkkoSearchTitle(doc: Document, movieId?: string): string {
  for (const selector of TITLE_HEADING_SELECTORS) {
    const heading = doc.querySelector<HTMLElement>(selector);
    if (!heading || isInsideExcludedContainer(heading)) continue;
    const cleaned = cleanOkkoDocumentTitle(heading.textContent?.replace(/\s+/g, ' ').trim() ?? '');
    if (cleaned) {
      return cleaned;
    }
  }

  const jsonLd = extractOkkoJsonLdMovie(doc, movieId);
  if (jsonLd?.name) {
    return jsonLd.name;
  }

  for (const selector of LOGO_IMAGE_SELECTORS) {
    const images = doc.querySelectorAll<HTMLImageElement>(selector);
    for (const img of Array.from(images)) {
      if (isInsideExcludedContainer(img)) continue;
      const alt = img.getAttribute('alt')?.replace(/\s+/g, ' ').trim();
      if (alt && !GENERIC_ALT_PATTERN.test(alt)) {
        const cleaned = cleanOkkoDocumentTitle(alt);
        if (cleaned) return cleaned;
      }
    }
  }

  const ogTitle = doc
    .querySelector<HTMLMetaElement>('meta[property="og:title"]')
    ?.getAttribute('content');
  if (ogTitle) {
    const cleanedOg = cleanOkkoDocumentTitle(ogTitle);
    if (cleanedOg) return cleanedOg;
  }

  const fromDocTitle = cleanOkkoDocumentTitle(doc.title ?? '');
  if (fromDocTitle) {
    return fromDocTitle;
  }

  return movieId ? humanizeOkkoSlug(movieId) : '';
}

export function detectOkkoAnime(doc: Document, movieId?: string): boolean {
  const animeLinks = doc.querySelectorAll<HTMLAnchorElement>(
    'a[href*="/genre/"], a[href*="/genres/"], a[href*="/collection/"]',
  );
  for (const link of Array.from(animeLinks)) {
    if (isInsideExcludedContainer(link)) continue;
    const href = link.getAttribute('href') ?? '';
    if (ANIME_GENRE_HREF_PATTERN.test(href)) {
      return true;
    }
    const text = (link.textContent ?? '').replace(/\s+/g, ' ').trim();
    if (text && /^(?:аниме|anime)$/i.test(text)) {
      return true;
    }
  }

  const jsonLd = extractOkkoJsonLdMovie(doc, movieId);
  if (jsonLd?.isAnime) {
    return true;
  }

  const scope = doc.querySelector<HTMLElement>('main') ?? doc.body;
  if (scope) {
    const metaNodes = scope.querySelectorAll<HTMLElement>(
      '[test-id="meta_genre"], [test-id*="genre" i], [data-testid*="genre" i], [class*="genre" i]',
    );
    for (const el of Array.from(metaNodes)) {
      if (isInsideExcludedContainer(el)) continue;
      if (el.children && el.children.length > 3) continue;
      const text = (el.textContent ?? '').replace(/\s+/g, ' ').trim();
      if (text && text.length <= 120 && ANIME_TOKEN_PATTERN.test(text)) {
        return true;
      }
    }
  }

  return false;
}

export function extractOkkoMovieDurationSeconds(
  doc: Document,
  movieId?: string,
): number | null {
  const jsonLd = extractOkkoJsonLdMovie(doc, movieId);
  if (jsonLd?.durationSeconds) {
    return jsonLd.durationSeconds;
  }

  const explicitDuration = doc.querySelector<HTMLElement>('[test-id="meta_duration"]');
  if (explicitDuration && !isInsideExcludedContainer(explicitDuration)) {
    const seconds = parseRussianDurationTextSeconds(explicitDuration.textContent);
    if (seconds !== null) {
      return seconds;
    }
  }

  const scope = doc.querySelector<HTMLElement>('main') ?? doc.body;
  if (!scope) return null;

  const metaNodes = scope.querySelectorAll<HTMLElement>(
    '[test-id*="duration" i], [data-testid*="duration" i], [test-id*="meta" i], [data-testid*="meta" i], span, p, li',
  );
  for (const el of Array.from(metaNodes)) {
    if (isInsideExcludedContainer(el)) continue;
    if (el.children && el.children.length > 1) continue;
    const text = (el.textContent ?? '').replace(/\s+/g, ' ').trim();
    if (!text || text.length > 40) continue;
    const seconds = parseRussianDurationTextSeconds(text);
    if (seconds !== null) {
      return seconds;
    }
  }

  return null;
}

export function extractOkkoMovieAirDate(doc: Document, movieId?: string): string | null {
  const jsonLd = extractOkkoJsonLdMovie(doc, movieId);
  return jsonLd?.airDate ?? null;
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

function resolveActionBarAnchor(button: HTMLElement): HTMLElement {
  let current: HTMLElement = button;

  for (let depth = 0; depth < 4; depth++) {
    const parent = current.parentElement;
    if (!parent || !isUsableHeroElement(parent) || isStopWrapper(parent)) {
      break;
    }

    if (isHorizontalOrGridLayout(parent)) {
      current = parent;
      continue;
    }

    const controls = countInteractiveControls(parent);
    if (controls === 1) {
      const grandParent = parent.parentElement;
      if (
        grandParent &&
        isUsableHeroElement(grandParent) &&
        !isStopWrapper(grandParent) &&
        countInteractiveControls(grandParent) >= 2
      ) {
        current = parent;
        continue;
      }
    }

    if (current === button && controls >= 2 && controls <= 8) {
      current = parent;
      continue;
    }

    break;
  }

  return current;
}

function findBookmarkButton(doc: Document): HTMLElement | null {
  for (const selector of BOOKMARK_BUTTON_SELECTORS) {
    const candidates = doc.querySelectorAll<HTMLElement>(selector);
    for (const candidate of Array.from(candidates)) {
      if (isUsableHeroElement(candidate)) {
        return candidate;
      }
    }
  }

  const scope = doc.querySelector<HTMLElement>('main') ?? doc.body ?? doc;
  const buttons = scope.querySelectorAll<HTMLElement>('button, [role="button"]');
  for (const btn of Array.from(buttons)) {
    if (!isUsableHeroElement(btn)) continue;
    const text = (btn.textContent ?? '').replace(/\s+/g, ' ').trim();
    const ariaLabel = (btn.getAttribute('aria-label') ?? '').replace(/\s+/g, ' ').trim();
    const title = (btn.getAttribute('title') ?? '').replace(/\s+/g, ' ').trim();
    const testId = btn.getAttribute('test-id') ?? btn.getAttribute('data-testid') ?? '';

    if (
      (text.length > 0 && text.length <= 45 && BOOKMARK_LABEL_PATTERN.test(text)) ||
      BOOKMARK_LABEL_PATTERN.test(ariaLabel) ||
      BOOKMARK_LABEL_PATTERN.test(title) ||
      /(?:bookmark|watchlist|favorite|will-watch)/i.test(testId)
    ) {
      return btn;
    }
  }

  return null;
}

export function findOkkoSecondaryActionButton(doc: Document): HTMLElement | null {
  for (const selector of SECONDARY_ACTION_BUTTON_SELECTORS) {
    const candidates = doc.querySelectorAll<HTMLElement>(selector);
    for (const candidate of Array.from(candidates)) {
      if (isUsableHeroElement(candidate)) {
        return candidate;
      }
    }
  }

  const scope = doc.querySelector<HTMLElement>('main') ?? doc.body ?? doc;
  const buttons = scope.querySelectorAll<HTMLElement>('button, [role="button"]');
  for (const btn of Array.from(buttons)) {
    if (!isUsableHeroElement(btn)) continue;
    const text = (btn.textContent ?? '').replace(/\s+/g, ' ').trim();
    const ariaLabel = (btn.getAttribute('aria-label') ?? '').replace(/\s+/g, ' ').trim();
    const title = (btn.getAttribute('title') ?? '').replace(/\s+/g, ' ').trim();
    const testId = btn.getAttribute('test-id') ?? btn.getAttribute('data-testid') ?? '';

    if (
      (text.length > 0 && text.length <= 45 && SECONDARY_ACTION_LABEL_PATTERN.test(text)) ||
      SECONDARY_ACTION_LABEL_PATTERN.test(ariaLabel) ||
      SECONDARY_ACTION_LABEL_PATTERN.test(title) ||
      SECONDARY_ACTION_TESTID_PATTERN.test(testId)
    ) {
      return btn;
    }
  }

  // Support wrapper layout where label text ("Просмотрено", "Неинтересно", "Поделиться")
  // sits in a sibling span next to or below the icon button.
  const labelNodes = scope.querySelectorAll<HTMLElement>('span, div, p, label');
  for (const node of Array.from(labelNodes)) {
    if (isInsideExcludedContainer(node)) continue;
    if (node.children && node.children.length > 0) continue;
    const text = (node.textContent ?? '').replace(/\s+/g, ' ').trim();
    if (!text || text.length > 30 || !SECONDARY_ACTION_EXACT_LABEL_PATTERN.test(text)) continue;

    let wrapper: HTMLElement | null = node.parentElement;
    for (let depth = 0; depth < 2 && wrapper; depth++) {
      if (isInsideExcludedContainer(wrapper) || isStopWrapper(wrapper)) break;
      if (countInteractiveControls(wrapper) === 1 && typeof wrapper.querySelector === 'function') {
        const innerBtn = wrapper.querySelector<HTMLElement>('button, [role="button"]');
        if (isUsableHeroElement(innerBtn)) {
          return innerBtn;
        }
      }
      wrapper = wrapper.parentElement;
    }
  }

  return null;
}

function findPrimaryWatchButton(doc: Document): HTMLElement | null {
  for (const selector of PRIMARY_WATCH_BUTTON_SELECTORS) {
    const candidates = doc.querySelectorAll<HTMLElement>(selector);
    for (const candidate of Array.from(candidates)) {
      if (isUsableHeroElement(candidate)) {
        return candidate;
      }
    }
  }

  const scope = doc.querySelector<HTMLElement>('main') ?? doc.body ?? doc;
  const controls = scope.querySelectorAll<HTMLElement>('button, a, [role="button"]');
  for (const el of Array.from(controls)) {
    if (!isUsableHeroElement(el)) continue;
    const text = (el.textContent ?? '').replace(/\s+/g, ' ').trim();
    const ariaLabel = (el.getAttribute('aria-label') ?? '').replace(/\s+/g, ' ').trim();
    if (
      (text.length > 0 && text.length <= 50 && WATCH_CTA_LABEL_PATTERN.test(text)) ||
      (ariaLabel.length > 0 && WATCH_CTA_LABEL_PATTERN.test(ariaLabel))
    ) {
      return el;
    }
  }

  return null;
}

export function findOkkoInjectionTarget(doc: Document): OkkoInjectionTarget | null {
  for (const selector of ACTION_BAR_CONTAINER_SELECTORS) {
    const candidates = doc.querySelectorAll<HTMLElement>(selector);
    for (const container of Array.from(candidates)) {
      if (isUsableHeroElement(container) && !isStopWrapper(container)) {
        return { element: container, placement: 'after', variant: 'block' };
      }
    }
  }

  const bookmarkBtn = findBookmarkButton(doc);
  if (bookmarkBtn) {
    return {
      element: resolveActionBarAnchor(bookmarkBtn),
      placement: 'after',
      variant: 'block',
    };
  }

  const secondaryActionBtn = findOkkoSecondaryActionButton(doc);
  if (secondaryActionBtn) {
    return {
      element: resolveActionBarAnchor(secondaryActionBtn),
      placement: 'after',
      variant: 'block',
    };
  }

  const watchBtn = findPrimaryWatchButton(doc);
  if (watchBtn) {
    return {
      element: resolveActionBarAnchor(watchBtn),
      placement: 'after',
      variant: 'block',
    };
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

export function extractOkkoPageContext(
  doc: Document,
  pathname: string,
  enabledSites: readonly SiteId[] = DEFAULT_ENABLED_SITES,
): OkkoPageContext | null {
  const parsed = parseOkkoPath(pathname);
  if (!parsed) return null;

  const target = findOkkoInjectionTarget(doc);
  if (!target) return null;

  const ids: ExternalIds = {
    okkoMovieId: parsed.movieId,
  };

  const isAnime = detectOkkoAnime(doc, parsed.movieId);
  const searchTitle = extractOkkoSearchTitle(doc, parsed.movieId);
  const hostSites = getSitesForHost(enabledSites, 'okko');

  const signature = JSON.stringify({
    site: 'okko',
    pathname,
    okkoMovieId: parsed.movieId,
    isAnime,
    searchTitle,
    enabledSites: hostSites,
  });

  return {
    kind: parsed.kind,
    movieId: parsed.movieId,
    target,
    ids,
    isAnime,
    searchTitle,
    signature,
  };
}
