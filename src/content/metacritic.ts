import { getSitesForHost, type SiteId } from '../shared/settings.ts';
import type { ExternalIds } from '../shared/types.ts';

export interface MetacriticInjectionTarget {
  element: HTMLElement;
  placement: 'after' | 'before' | 'append';
  variant: 'block' | 'inline';
}

export interface MetacriticPageContext {
  metacriticId: string;
  kind: 'movie' | 'tv';
  ids: ExternalIds;
  searchTitle: string;
  isAnime: boolean;
  target: MetacriticInjectionTarget;
  signature: string;
}

export function isMetacriticHostname(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  return lower === 'metacritic.com' || lower === 'www.metacritic.com';
}

export function parseMetacriticPath(
  pathname: string,
): { metacriticId: string; kind: 'movie' | 'tv'; slug: string } | null {
  const cleaned = pathname.replace(/\/+$/, '');
  const match = cleaned.match(/^\/(movie|tv)\/([a-z0-9][a-z0-9_-]*)$/i);
  if (!match?.[1] || !match?.[2]) {
    return null;
  }

  const kind = match[1].toLowerCase() as 'movie' | 'tv';
  const slug = match[2].toLowerCase();
  return {
    metacriticId: `${kind}/${slug}`,
    kind,
    slug,
  };
}

export function humanizeMetacriticSlug(slug: string): string {
  return slug
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function cleanMetacriticDocumentTitle(rawTitle: string): string {
  return rawTitle
    .replace(/\u00a0/g, ' ')
    .replace(/\s+Reviews\s*[-–—|]\s*Metacritic\s*$/i, '')
    .replace(/\s*[-–—|]\s*Metacritic\s*$/i, '')
    .replace(/\s*\(\d{4}\)\s*$/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeWhitespace(value: string | null | undefined): string {
  return (value ?? '').replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
}

export function extractMetacriticSearchTitle(doc: Document, slug?: string): string {
  const heading = doc.querySelector('h1');
  const headingText = normalizeWhitespace(heading?.textContent);
  if (headingText && !/^metacritic\b/i.test(headingText)) {
    return headingText;
  }

  const ldScripts = doc.querySelectorAll('script[type="application/ld+json"]');
  for (const script of Array.from(ldScripts)) {
    const raw = (script.textContent ?? '').trim();
    if (!raw) continue;
    try {
      const parsed = JSON.parse(raw) as { '@type'?: unknown; name?: unknown };
      if (
        (parsed['@type'] === 'Movie' || parsed['@type'] === 'TVSeries') &&
        typeof parsed.name === 'string' &&
        parsed.name.trim()
      ) {
        return normalizeWhitespace(parsed.name);
      }
    } catch {
      // Ignore malformed JSON-LD blocks.
    }
  }

  const ogTitle = doc.querySelector('meta[property="og:title"]')?.getAttribute('content');
  if (ogTitle) {
    const cleaned = cleanMetacriticDocumentTitle(ogTitle);
    if (cleaned) return cleaned;
  }

  const docTitle = cleanMetacriticDocumentTitle(doc.title ?? '');
  if (docTitle) {
    return docTitle;
  }

  return slug ? humanizeMetacriticSlug(slug) : '';
}

export function extractTvGuideShowIdFromHref(href: string): string | null {
  const match = href.match(/tvguide\.com\/tvshows\/[^/?#]+\/(\d{10})(?:\/|$|[?#])/i);
  return match?.[1] ?? null;
}

export function extractTvGuideMovieIdFromHref(href: string): string | null {
  const match = href.match(/tvguide\.com\/movies\/[^/?#]+\/(\d{10})(?:\/|$|[?#])/i);
  return match?.[1] ?? null;
}

export function extractMetacriticExternalIds(
  doc: Document,
  metacriticId: string,
  kind: 'movie' | 'tv',
): ExternalIds {
  const ids: ExternalIds = {
    metacriticId: metacriticId.toLowerCase(),
  };

  const anchors = doc.querySelectorAll('a[href]');
  for (const anchor of Array.from(anchors)) {
    const href = anchor.getAttribute('href') ?? '';
    if (!href) continue;
    if (kind === 'tv') {
      const tvGuideId = extractTvGuideShowIdFromHref(href);
      if (tvGuideId) {
        ids.tvGuideId = tvGuideId;
        break;
      }
    } else {
      const tvGuideMovieId = extractTvGuideMovieIdFromHref(href);
      if (tvGuideMovieId) {
        ids.tvGuideMovieId = tvGuideMovieId;
        break;
      }
    }
  }

  return ids;
}

export function detectMetacriticAnime(doc: Document): boolean {
  const genreLinks = doc.querySelectorAll(
    '[data-testid="hero-summary"] ul.c-genreList a, ul.c-genreList a',
  );
  for (const link of Array.from(genreLinks)) {
    const href = (link.getAttribute('href') ?? '').toLowerCase();
    const text = normalizeWhitespace(link.textContent).toLowerCase();
    if (/\/anime(?:\/|$)/.test(href) || /\banime\b/.test(text)) {
      return true;
    }
  }

  const ldScripts = doc.querySelectorAll('script[type="application/ld+json"]');
  for (const script of Array.from(ldScripts)) {
    const raw = (script.textContent ?? '').trim();
    if (!raw) continue;
    try {
      const parsed = JSON.parse(raw) as { genre?: unknown; keywords?: unknown };
      const genres = Array.isArray(parsed.genre)
        ? parsed.genre
        : typeof parsed.genre === 'string'
          ? [parsed.genre]
          : [];
      for (const genre of genres) {
        if (typeof genre === 'string' && /\banime\b/i.test(genre)) {
          return true;
        }
      }
      if (typeof parsed.keywords === 'string' && /\banime\b/i.test(parsed.keywords)) {
        return true;
      }
    } catch {
      // Ignore malformed JSON-LD blocks.
    }
  }

  return false;
}

function isUsableElement(el: HTMLElement | null): el is HTMLElement {
  if (!el) return false;
  if (el.hasAttribute('data-watchcompanion')) return false;
  if (typeof el.closest === 'function' && el.closest('[data-watchcompanion]')) return false;
  return true;
}

export function findMetacriticInjectionTarget(doc: Document): MetacriticInjectionTarget | null {
  // Primary: right after the genre tags list below Summary inside [data-testid="hero-summary"].
  const heroGenreList = doc.querySelector<HTMLElement>(
    '[data-testid="hero-summary"] ul.c-genreList',
  );
  if (isUsableElement(heroGenreList)) {
    return { element: heroGenreList, placement: 'after', variant: 'block' };
  }

  // Fallback 1: before "Learn more on ..." network links inside hero-summary if genres are absent.
  const networkLinks = doc.querySelector<HTMLElement>(
    '[data-testid="hero-summary"] [data-testid="network-links"]',
  );
  if (isUsableElement(networkLinks)) {
    return { element: networkLinks, placement: 'before', variant: 'block' };
  }

  // Fallback 2: inside the first column of hero-summary (after summary text).
  const heroSummary = doc.querySelector<HTMLElement>('[data-testid="hero-summary"]');
  if (isUsableElement(heroSummary)) {
    const firstCol = heroSummary.firstElementChild as HTMLElement | null;
    if (isUsableElement(firstCol)) {
      return { element: firstCol, placement: 'append', variant: 'block' };
    }
    return { element: heroSummary, placement: 'append', variant: 'block' };
  }

  // Fallback 3: standalone genre list anywhere on page.
  const fallbackGenreList = doc.querySelector<HTMLElement>('ul.c-genreList');
  if (isUsableElement(fallbackGenreList)) {
    return { element: fallbackGenreList, placement: 'after', variant: 'block' };
  }

  return null;
}

export function extractMetacriticPageContext(
  doc: Document,
  pathname: string,
  enabledSites?: readonly SiteId[],
): MetacriticPageContext | null {
  const parsed = parseMetacriticPath(pathname);
  if (!parsed) {
    return null;
  }

  const target = findMetacriticInjectionTarget(doc);
  if (!target) {
    return null;
  }

  const ids = extractMetacriticExternalIds(doc, parsed.metacriticId, parsed.kind);
  const searchTitle = extractMetacriticSearchTitle(doc, parsed.slug);
  const isAnime = detectMetacriticAnime(doc);
  const sitesKey = enabledSites ? getSitesForHost(enabledSites, 'metacritic').join(',') : '';

  const signature = [
    `mc=${parsed.metacriticId}`,
    `tvg=${ids.tvGuideId ?? ''}`,
    `tvgm=${ids.tvGuideMovieId ?? ''}`,
    `anime=${isAnime ? '1' : '0'}`,
    `title=${searchTitle}`,
    `sites=${sitesKey}`,
  ].join('|');

  return {
    metacriticId: parsed.metacriticId,
    kind: parsed.kind,
    ids,
    searchTitle,
    isAnime,
    target,
    signature,
  };
}
