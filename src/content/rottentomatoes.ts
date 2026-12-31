import { getSitesForHost, type SiteId } from '../shared/settings.ts';
import type { ExternalIds } from '../shared/types.ts';

export interface RottenTomatoesInjectionTarget {
  element: HTMLElement;
  placement: 'after' | 'before' | 'append';
  variant: 'block' | 'inline';
  inShadowRoot?: boolean;
}

export interface RottenTomatoesPageContext {
  rottenTomatoesId: string;
  kind: 'm' | 'tv';
  ids: ExternalIds;
  searchTitle: string;
  isAnime: boolean;
  target: RottenTomatoesInjectionTarget;
  signature: string;
}

export function isRottenTomatoesHostname(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  return lower === 'rottentomatoes.com' || lower === 'www.rottentomatoes.com';
}

export function parseRottenTomatoesPath(
  pathname: string,
): { rottenTomatoesId: string; kind: 'm' | 'tv'; slug: string } | null {
  const cleaned = pathname.replace(/\/+$/, '');
  const match = cleaned.match(/^\/(m|tv)\/([a-z0-9][a-z0-9_-]*)$/i);
  if (!match?.[1] || !match?.[2]) {
    return null;
  }

  const kind = match[1].toLowerCase() as 'm' | 'tv';
  const slug = match[2].toLowerCase();
  return {
    rottenTomatoesId: `${kind}/${slug}`,
    kind,
    slug,
  };
}

export function humanizeRottenTomatoesSlug(slug: string): string {
  return slug
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function cleanRottenTomatoesDocumentTitle(rawTitle: string): string {
  return rawTitle
    .replace(/\u00a0/g, ' ')
    .replace(/\s*\|\s*Rotten Tomatoes\s*$/i, '')
    .replace(/\s*[-–—]\s*Rotten Tomatoes\s*$/i, '')
    .replace(/\s*\(\d{4}\)\s*$/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeWhitespace(value: string | null | undefined): string {
  return (value ?? '').replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
}

export function extractRottenTomatoesSearchTitle(doc: Document, slug?: string): string {
  const mediaHero = doc.querySelector('media-hero');
  if (mediaHero) {
    // Use direct child slot="title" so we don't pick up nested <tile-video> title slots.
    const heroTitle = Array.from(mediaHero.children).find(
      (child) =>
        child.getAttribute('slot') === 'title' &&
        child.getAttribute('data-qa') !== 'video-item-title',
    );
    const heroText = normalizeWhitespace(heroTitle?.textContent);
    if (heroText) {
      return heroText;
    }
  }

  const fallbackHeading = doc.querySelector('h1[slot="title"], h1');
  const headingText = normalizeWhitespace(fallbackHeading?.textContent);
  if (headingText && !/^rotten tomatoes\b/i.test(headingText)) {
    return headingText;
  }

  const ogTitle = doc.querySelector('meta[property="og:title"]')?.getAttribute('content');
  if (ogTitle) {
    const cleaned = cleanRottenTomatoesDocumentTitle(ogTitle);
    if (cleaned) return cleaned;
  }

  const docTitle = cleanRottenTomatoesDocumentTitle(doc.title ?? '');
  if (docTitle) {
    return docTitle;
  }

  return slug ? humanizeRottenTomatoesSlug(slug) : '';
}

export function detectRottenTomatoesAnime(doc: Document): boolean {
  const mediaHero = doc.querySelector('media-hero');
  if (mediaHero) {
    for (const child of Array.from(mediaHero.children)) {
      if (child.getAttribute('slot') !== 'metadata-genre') continue;
      const text = normalizeWhitespace(child.textContent).toLowerCase();
      if (/\banime\b/.test(text)) {
        return true;
      }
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

export function findRottenTomatoesInjectionTarget(
  doc: Document,
): RottenTomatoesInjectionTarget | null {
  // Primary: inside <media-hero>'s open Shadow DOM, directly after the .cta-row holding "Trailer" & "Watchlist".
  const mediaHero = doc.querySelector<HTMLElement>('media-hero');
  const heroShadow = mediaHero?.shadowRoot ?? null;
  if (heroShadow) {
    const ctaRow = heroShadow.querySelector<HTMLElement>('.cta-row');
    if (isUsableElement(ctaRow)) {
      return {
        element: ctaRow,
        placement: 'after',
        variant: 'block',
        inShadowRoot: true,
      };
    }

    const metadata = heroShadow.querySelector<HTMLElement>('.metadata');
    if (isUsableElement(metadata)) {
      return {
        element: metadata,
        placement: 'append',
        variant: 'block',
        inShadowRoot: true,
      };
    }
  }

  // Fallback for non-shadow or legacy layouts.
  const lightCtaRow = doc.querySelector<HTMLElement>('.cta-row');
  if (isUsableElement(lightCtaRow)) {
    return {
      element: lightCtaRow,
      placement: 'after',
      variant: 'block',
      inShadowRoot: false,
    };
  }

  return null;
}

export function extractRottenTomatoesPageContext(
  doc: Document,
  pathname: string,
  enabledSites?: readonly SiteId[],
): RottenTomatoesPageContext | null {
  const parsed = parseRottenTomatoesPath(pathname);
  if (!parsed) {
    return null;
  }

  const target = findRottenTomatoesInjectionTarget(doc);
  if (!target) {
    return null;
  }

  const ids: ExternalIds = {
    rottenTomatoesId: parsed.rottenTomatoesId,
  };
  const searchTitle = extractRottenTomatoesSearchTitle(doc, parsed.slug);
  const isAnime = detectRottenTomatoesAnime(doc);
  const sitesKey = enabledSites ? getSitesForHost(enabledSites, 'rottentomatoes').join(',') : '';

  const signature = [
    `rt=${parsed.rottenTomatoesId}`,
    `anime=${isAnime ? '1' : '0'}`,
    `title=${searchTitle}`,
    `sites=${sitesKey}`,
  ].join('|');

  return {
    rottenTomatoesId: parsed.rottenTomatoesId,
    kind: parsed.kind,
    ids,
    searchTitle,
    isAnime,
    target,
    signature,
  };
}
