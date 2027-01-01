import { getSitesForHost, type SiteId } from '../shared/settings.ts';
import type { ExternalIds } from '../shared/types.ts';

export type TvGuidePageKind = 'tv' | 'movie';

export interface TvGuideInjectionTarget {
  element: HTMLElement;
  placement: 'after' | 'before' | 'append';
  variant: 'block' | 'inline';
}

export interface TvGuidePageContext {
  kind: TvGuidePageKind;
  tvGuideId: string;
  slug: string;
  ids: ExternalIds;
  searchTitle: string;
  isAnime: boolean;
  target: TvGuideInjectionTarget;
  signature: string;
}

export function isTvGuideHostname(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  return lower === 'tvguide.com' || lower === 'www.tvguide.com';
}

export function parseTvGuidePath(
  pathname: string,
): { kind: TvGuidePageKind; tvGuideId: string; slug: string } | null {
  const cleaned = pathname.replace(/\/+$/, '');
  const match = cleaned.match(/^\/(tvshows|movies)\/([^/]+)\/(\d{10})$/i);
  if (!match?.[1] || !match[2] || !match[3]) {
    return null;
  }

  return {
    kind: match[1].toLowerCase() === 'movies' ? 'movie' : 'tv',
    slug: match[2].toLowerCase(),
    tvGuideId: match[3],
  };
}

export function humanizeTvGuideSlug(slug: string): string {
  if (slug.toLowerCase() === 'wd') return '';
  return slug
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function cleanTvGuideDocumentTitle(rawTitle: string): string {
  return rawTitle
    .replace(/\u00a0/g, ' ')
    .replace(/\s*[-–—|]\s*Where to Watch(?: and Stream)?\s*[-–—|]\s*TV Guide\s*$/i, '')
    .replace(/\s*[-–—|]\s*TV Guide\s*$/i, '')
    .replace(/\s*\(\d{4}\)\s*$/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeWhitespace(value: string | null | undefined): string {
  return (value ?? '').replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
}

export function extractTvGuideSearchTitle(doc: Document, slug?: string): string {
  const heroTitle = doc.querySelector('[data-testid="tv-object-hero-title"], h1');
  const headingText = normalizeWhitespace(heroTitle?.textContent);
  if (headingText && !/^tv\s*guide\b/i.test(headingText)) {
    return headingText;
  }

  const ldScripts = doc.querySelectorAll('script[type="application/ld+json"]');
  for (const script of Array.from(ldScripts)) {
    const raw = (script.textContent ?? '').trim();
    if (!raw) continue;
    try {
      const parsed = JSON.parse(raw) as { '@type'?: unknown; name?: unknown };
      if (
        (parsed['@type'] === 'TVSeries' || parsed['@type'] === 'Movie') &&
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
    const cleaned = cleanTvGuideDocumentTitle(ogTitle);
    if (cleaned) return cleaned;
  }

  const docTitle = cleanTvGuideDocumentTitle(doc.title ?? '');
  if (docTitle) {
    return docTitle;
  }

  return slug ? humanizeTvGuideSlug(slug) : '';
}

export function extractMetacriticIdFromHref(href: string): string | null {
  const match = href.match(/metacritic\.com\/(tv|movie)\/([a-z0-9][a-z0-9_-]*)(?:\/|$|[?#])/i);
  if (!match?.[1] || !match?.[2]) return null;
  return `${match[1].toLowerCase()}/${match[2].toLowerCase()}`;
}

export function extractTvGuideExternalIds(
  doc: Document,
  tvGuideId: string,
  kind: TvGuidePageKind = 'tv',
): ExternalIds {
  const ids: ExternalIds =
    kind === 'movie' ? { tvGuideMovieId: tvGuideId } : { tvGuideId };

  // Scope Metacritic fallback extraction to the show's hero section (network-links / metascore),
  // avoiding unrelated sidebar recommendation cards.
  const heroTitle = doc.querySelector('[data-testid="tv-object-hero-title"]');
  const heroColumn = heroTitle?.parentElement ?? null;
  const scopedContainers: ParentNode[] = [];
  if (heroColumn) {
    scopedContainers.push(heroColumn);
  } else {
    const networkLinks = doc.querySelector('[data-testid="network-links"]');
    if (networkLinks) scopedContainers.push(networkLinks);
    const metascore = doc.querySelector('[data-testid="tv-object-hero-metadata"] [data-testid="metascore"]');
    if (metascore) scopedContainers.push(metascore);
  }

  for (const container of scopedContainers) {
    const anchors = container.querySelectorAll('a[href]');
    for (const anchor of Array.from(anchors)) {
      const href = anchor.getAttribute('href') ?? '';
      if (!href) continue;
      const mcId = extractMetacriticIdFromHref(href);
      if (mcId) {
        ids.metacriticId = mcId;
        return ids;
      }
    }
  }

  return ids;
}

export function detectTvGuideAnime(doc: Document): boolean {
  const metaItems = doc.querySelectorAll(
    '[data-testid="tv-object-hero-metadata"] [data-testid="metadata-item"]',
  );
  for (const item of Array.from(metaItems)) {
    const text = normalizeWhitespace(item.textContent).toLowerCase();
    if (/\banime\b/.test(text)) {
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

export function findTvGuideInjectionTarget(doc: Document): TvGuideInjectionTarget | null {
  // Primary: inside the desktop hero column, directly after the row containing Watchlist + network-links.
  const heroTitle = doc.querySelector<HTMLElement>('[data-testid="tv-object-hero-title"]');
  const heroColumn = heroTitle?.parentElement as HTMLElement | null;

  if (isUsableElement(heroColumn)) {
    const watchlistBtn = heroColumn.querySelector<HTMLElement>('[data-testid="watchlist-button"]');
    const actionRow = watchlistBtn?.parentElement as HTMLElement | null;
    if (isUsableElement(actionRow) && actionRow !== heroColumn) {
      return { element: actionRow, placement: 'after', variant: 'block' };
    }

    const networkLinks = heroColumn.querySelector<HTMLElement>('[data-testid="network-links"]');
    const networkRow = networkLinks?.parentElement as HTMLElement | null;
    if (isUsableElement(networkRow) && networkRow !== heroColumn) {
      return { element: networkRow, placement: 'after', variant: 'block' };
    }
    if (isUsableElement(networkLinks)) {
      return { element: networkLinks, placement: 'after', variant: 'block' };
    }

    const description = heroColumn.querySelector<HTMLElement>(
      '[data-testid="tv-object-hero-description"]',
    );
    if (isUsableElement(description)) {
      return { element: description, placement: 'after', variant: 'block' };
    }
  }

  // Fallback: locate Watchlist button row directly.
  const fallbackWatchlist = doc.querySelector<HTMLElement>('[data-testid="watchlist-button"]');
  const fallbackRow = fallbackWatchlist?.parentElement as HTMLElement | null;
  if (isUsableElement(fallbackRow)) {
    return { element: fallbackRow, placement: 'after', variant: 'block' };
  }

  const fallbackDesc = doc.querySelector<HTMLElement>('[data-testid="tv-object-hero-description"]');
  if (isUsableElement(fallbackDesc)) {
    return { element: fallbackDesc, placement: 'after', variant: 'block' };
  }

  return null;
}

export function extractTvGuidePageContext(
  doc: Document,
  pathname: string,
  enabledSites?: readonly SiteId[],
): TvGuidePageContext | null {
  const parsed = parseTvGuidePath(pathname);
  if (!parsed) {
    return null;
  }

  const target = findTvGuideInjectionTarget(doc);
  if (!target) {
    return null;
  }

  const ids = extractTvGuideExternalIds(doc, parsed.tvGuideId, parsed.kind);
  const searchTitle = extractTvGuideSearchTitle(doc, parsed.slug);
  const isAnime = detectTvGuideAnime(doc);
  const sitesKey = enabledSites ? getSitesForHost(enabledSites, 'tvguide').join(',') : '';

  const signature = [
    `kind=${parsed.kind}`,
    `tvg=${parsed.tvGuideId}`,
    `mc=${ids.metacriticId ?? ''}`,
    `anime=${isAnime ? '1' : '0'}`,
    `title=${searchTitle}`,
    `sites=${sitesKey}`,
  ].join('|');

  return {
    kind: parsed.kind,
    tvGuideId: parsed.tvGuideId,
    slug: parsed.slug,
    ids,
    searchTitle,
    isAnime,
    target,
    signature,
  };
}
