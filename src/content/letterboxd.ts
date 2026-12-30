import { getSitesForHost, type SiteId } from '../shared/settings.ts';
import type { ExternalIds } from '../shared/types.ts';

export interface LetterboxdInjectionTarget {
  element: HTMLElement;
  placement: 'after' | 'before' | 'append';
  variant: 'block' | 'inline';
}

export interface LetterboxdPageContext {
  filmSlug: string;
  ids: ExternalIds;
  searchTitle: string;
  isAnime: boolean;
  target: LetterboxdInjectionTarget;
  signature: string;
}

const LETTERBOXD_TAB_SUBPAGES = new Set(['cast', 'crew', 'details', 'genres', 'releases']);

export function isLetterboxdHostname(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  return lower === 'letterboxd.com' || lower === 'www.letterboxd.com';
}

export function parseLetterboxdPath(pathname: string): { filmSlug: string } | null {
  const cleaned = pathname.replace(/\/+$/, '');
  const match = cleaned.match(/^\/film\/([a-z0-9][a-z0-9_-]*)(?:\/([a-z0-9_-]+))?$/i);
  if (!match?.[1]) {
    return null;
  }

  const subpage = match[2]?.toLowerCase();
  if (subpage && !LETTERBOXD_TAB_SUBPAGES.has(subpage)) {
    return null;
  }

  return { filmSlug: match[1].toLowerCase() };
}

export function humanizeLetterboxdSlug(slug: string): string {
  return slug
    .replace(/-\d{4}$/, '')
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function cleanLetterboxdDocumentTitle(rawTitle: string): string {
  return rawTitle
    .replace(/[\u200e\u200f\u00a0]/g, ' ')
    .replace(/\s*[•|–—-]\s*Reviews,\s*film\s*\+\s*cast\s*[•|–—-]\s*Letterboxd\s*$/i, '')
    .replace(/\s*[•|–—-]\s*Letterboxd\s*$/i, '')
    .replace(/\s+directed\s+by\s+.+$/i, '')
    .replace(/\s*\(\d{4}\)\s*$/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeWhitespace(value: string | null | undefined): string {
  return (value ?? '').replace(/[\u200e\u200f\u00a0]/g, ' ').replace(/\s+/g, ' ').trim();
}

export function extractLetterboxdSearchTitle(doc: Document, filmSlug?: string): string {
  const headingSelectors = [
    'section.production-masthead h1.primaryname .name',
    'h1.primaryname .name',
    'section.production-masthead h1',
    'h1.headline-1',
    'h1',
  ];

  for (const selector of headingSelectors) {
    const el = doc.querySelector(selector);
    const text = normalizeWhitespace(el?.textContent);
    if (text && !/^letterboxd\b/i.test(text)) {
      return text;
    }
  }

  const ogTitle = doc.querySelector('meta[property="og:title"]')?.getAttribute('content');
  if (ogTitle) {
    const cleaned = cleanLetterboxdDocumentTitle(ogTitle);
    if (cleaned) return cleaned;
  }

  const docTitle = cleanLetterboxdDocumentTitle(doc.title ?? '');
  if (docTitle) {
    return docTitle;
  }

  return filmSlug ? humanizeLetterboxdSlug(filmSlug) : '';
}

export function extractLetterboxdExternalIds(doc: Document, filmSlug: string): ExternalIds {
  const ids: ExternalIds = {
    letterboxdId: filmSlug.toLowerCase(),
  };

  // 1. TMDB ID from <body data-tmdb-type="movie|tv" data-tmdb-id="...">
  const body = doc.body;
  const bodyTmdbId = body?.getAttribute('data-tmdb-id')?.trim();
  const bodyTmdbType = body?.getAttribute('data-tmdb-type')?.trim().toLowerCase();
  if (bodyTmdbId && /^\d+$/.test(bodyTmdbId)) {
    if (bodyTmdbType === 'tv') {
      ids.tmdbTvId = bodyTmdbId;
    } else {
      ids.tmdbMovieId = bodyTmdbId;
    }
  }

  // 2. IMDb and TMDB fallback links in the film footer ("More at IMDb TMDB")
  const anchors = doc.querySelectorAll('a[href]');
  for (const anchor of Array.from(anchors)) {
    const href = anchor.getAttribute('href') ?? '';
    if (!href) continue;

    if (!ids.imdbId) {
      const imdbMatch = href.match(/imdb\.com\/title\/(tt\d+)/i);
      if (imdbMatch?.[1]) {
        ids.imdbId = imdbMatch[1].toLowerCase();
      }
    }

    if (!ids.tmdbMovieId && !ids.tmdbTvId) {
      const tmdbMovieMatch = href.match(/themoviedb\.org\/movie\/(\d+)/i);
      if (tmdbMovieMatch?.[1]) {
        ids.tmdbMovieId = tmdbMovieMatch[1];
      } else {
        const tmdbTvMatch = href.match(/themoviedb\.org\/tv\/(\d+)/i);
        if (tmdbTvMatch?.[1]) {
          ids.tmdbTvId = tmdbTvMatch[1];
        }
      }
    }

    if (ids.imdbId && (ids.tmdbMovieId || ids.tmdbTvId)) {
      break;
    }
  }

  return ids;
}

function stripJsonLdCdata(raw: string): string {
  return raw
    .replace(/^\s*\/\*\s*<!\[CDATA\[\s*\*\//, '')
    .replace(/\/\*\s*\]\]>\s*\*\/\s*$/, '')
    .trim();
}

export function detectLetterboxdAnime(doc: Document): boolean {
  const genreLinks = doc.querySelectorAll(
    '#tab-panel-genres a[href*="/films/genre/"], #tab-panel-genres a[href*="/films/theme/"], #tab-panel-genres a.text-slug',
  );
  for (const link of Array.from(genreLinks)) {
    const href = (link.getAttribute('href') ?? '').toLowerCase();
    const text = normalizeWhitespace(link.textContent).toLowerCase();
    if (
      /\/films\/genre\/anime(?:\/|$)/.test(href) ||
      text === 'anime' ||
      /\banime\b/.test(text)
    ) {
      return true;
    }
  }

  const ldScripts = doc.querySelectorAll('script[type="application/ld+json"]');
  for (const script of Array.from(ldScripts)) {
    const raw = stripJsonLdCdata(script.textContent ?? '');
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
  if (el.closest('[data-watchcompanion]')) return false;
  return true;
}

export function findLetterboxdInjectionTarget(doc: Document): LetterboxdInjectionTarget | null {
  // Primary: right after the synopsis description block and before the ad (#med_rect_atf / .pw-div).
  const synopsisBody = doc.querySelector<HTMLElement>(
    'section.production-synopsis > .review.body-text, section.production-synopsis .review.body-text',
  );
  if (isUsableElement(synopsisBody)) {
    return { element: synopsisBody, placement: 'after', variant: 'block' };
  }

  // Fallback 1: if synopsis is absent, place directly before the ad block inside production-synopsis.
  const synopsisAd = doc.querySelector<HTMLElement>(
    'section.production-synopsis #med_rect_atf, section.production-synopsis .pw-div',
  );
  if (isUsableElement(synopsisAd)) {
    return { element: synopsisAd, placement: 'before', variant: 'block' };
  }

  // Fallback 2: inside production-synopsis section itself.
  const synopsisSection = doc.querySelector<HTMLElement>('section.production-synopsis');
  if (isUsableElement(synopsisSection)) {
    return { element: synopsisSection, placement: 'append', variant: 'block' };
  }

  // Fallback 3: directly before cast/crew tabs in the main column.
  const tabs = doc.querySelector<HTMLElement>(
    'section.col-main .cast-crew-details-tabs, .cast-crew-details-tabs',
  );
  if (isUsableElement(tabs)) {
    return { element: tabs, placement: 'before', variant: 'block' };
  }

  return null;
}

export function extractLetterboxdPageContext(
  doc: Document,
  pathname: string,
  enabledSites?: readonly SiteId[],
): LetterboxdPageContext | null {
  const parsed = parseLetterboxdPath(pathname);
  if (!parsed) {
    return null;
  }

  const target = findLetterboxdInjectionTarget(doc);
  if (!target) {
    return null;
  }

  const ids = extractLetterboxdExternalIds(doc, parsed.filmSlug);
  const searchTitle = extractLetterboxdSearchTitle(doc, parsed.filmSlug);
  const isAnime = detectLetterboxdAnime(doc);
  const sitesKey = enabledSites ? getSitesForHost(enabledSites, 'letterboxd').join(',') : '';

  const signature = [
    `lb=${parsed.filmSlug}`,
    `imdb=${ids.imdbId ?? ''}`,
    `tmdbm=${ids.tmdbMovieId ?? ''}`,
    `tmdbtv=${ids.tmdbTvId ?? ''}`,
    `anime=${isAnime ? '1' : '0'}`,
    `title=${searchTitle}`,
    `sites=${sitesKey}`,
  ].join('|');

  return {
    filmSlug: parsed.filmSlug,
    ids,
    searchTitle,
    isAnime,
    target,
    signature,
  };
}
