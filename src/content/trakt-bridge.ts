import {
  TRAKT_BRIDGE_SOURCE,
  extractImdbIdFromUrl,
  extractLetterboxdIdFromUrl,
  extractRottenTomatoesIdFromUrl,
  parseTraktPath,
  type TraktBridgeMetadataItem,
  type TraktPageKind,
} from './trakt.ts';

const BRIDGE_INSTALLED_FLAG = '__watchcompanionTraktBridgeInstalled';
const MAX_BUFFERED_ITEMS = 120;

const WATCHED_API_HOST_PATTERN = /(?:^|\.)trakt\.tv$/i;
const IGNORED_ASSET_PATTERN =
  /\.(?:m4s|m4a|m4v|mp4|ts|m3u8|mpd|vtt|ttml|jpg|jpeg|png|webp|gif|svg|css|js|woff2?)(?:$|\?)/i;

const bufferedByTraktId = new Map<string, TraktBridgeMetadataItem>();

function resolveRequestUrl(input: RequestInfo | URL): string {
  if (typeof input === 'string') return input;
  if (input instanceof URL) return input.toString();
  if (typeof Request !== 'undefined' && input instanceof Request) return input.url;
  return '';
}

function isCandidateTraktFetchUrl(rawUrl: string): boolean {
  if (!rawUrl || IGNORED_ASSET_PATTERN.test(rawUrl)) return false;
  try {
    const resolved = new URL(rawUrl, window.location.origin);
    if (!WATCHED_API_HOST_PATTERN.test(resolved.hostname)) return false;
    return /\/(?:movies|shows)\//i.test(resolved.pathname);
  } catch {
    return false;
  }
}

function parseMediaTargetFromRequestUrl(
  rawUrl: string,
): { traktId: string; kind: TraktPageKind } | null {
  try {
    const resolved = new URL(rawUrl, 'https://app.trakt.tv');
    // Match /movies/<slug>, /movies/<slug>/ratings, /api/.../movies/<slug>/..., etc.
    // Skip season/episode specific endpoints so episode IDs don't overwrite the show's IDs.
    if (/\/seasons\/\d+/i.test(resolved.pathname) || /\/episodes\/\d+/i.test(resolved.pathname)) {
      return null;
    }

    const match = resolved.pathname.match(
      /\/(movies|shows)\/([a-z0-9][a-z0-9_-]*)(?:\/(?:ratings|extended|summary|__data\.json))?\/?$/i,
    );
    if (!match?.[1] || !match[2]) return null;

    const parsed = parseTraktPath(`/${match[1]}/${match[2]}`);
    if (!parsed) return null;

    return {
      traktId: parsed.traktId,
      kind: parsed.kind,
    };
  } catch {
    return null;
  }
}

function extractStringCandidate(
  obj: Record<string, unknown>,
  keys: readonly string[],
): string | null {
  for (const key of keys) {
    const val = obj[key];
    if (typeof val === 'string' && val.trim()) {
      return val.trim();
    }
  }
  return null;
}

function extractFromIdsObject(
  idsObj: Record<string, unknown>,
  kind: TraktPageKind,
  out: Partial<TraktBridgeMetadataItem>,
): void {
  const traktNum =
    typeof idsObj.trakt === 'number' && Number.isInteger(idsObj.trakt) && idsObj.trakt > 0
      ? String(idsObj.trakt)
      : typeof idsObj.trakt === 'string' && /^\d+$/.test(idsObj.trakt.trim())
        ? idsObj.trakt.trim()
        : null;
  if (kind === 'movie' && traktNum && !out.traktMovieId) {
    out.traktMovieId = traktNum;
  }

  const imdb = extractImdbIdFromUrl(typeof idsObj.imdb === 'string' ? idsObj.imdb : null);
  if (imdb && !out.imdbId) {
    out.imdbId = imdb;
  }

  const tmdbNum =
    typeof idsObj.tmdb === 'number' && Number.isInteger(idsObj.tmdb) && idsObj.tmdb > 0
      ? String(idsObj.tmdb)
      : typeof idsObj.tmdb === 'string' && /^\d+$/.test(idsObj.tmdb.trim())
        ? idsObj.tmdb.trim()
        : null;
  if (tmdbNum) {
    if (kind === 'movie' && !out.tmdbMovieId) out.tmdbMovieId = tmdbNum;
    if (kind === 'show' && !out.tmdbTvId) out.tmdbTvId = tmdbNum;
  }

  const rtCandidate = extractStringCandidate(idsObj, [
    'rotten_tomatoes',
    'rottenTomatoes',
    'rt',
    'rotten',
  ]);
  const rtId = extractRottenTomatoesIdFromUrl(rtCandidate);
  if (rtId && !out.rottenTomatoesId) {
    out.rottenTomatoesId = rtId;
  }

  if (kind === 'movie') {
    const lbCandidate = extractStringCandidate(idsObj, ['letterboxd', 'letterboxdSlug']);
    const lbId = extractLetterboxdIdFromUrl(lbCandidate);
    if (lbId && !out.letterboxdId) {
      out.letterboxdId = lbId;
    }
  }
}

function extractFromRatingsObject(
  ratingsObj: Record<string, unknown>,
  kind: TraktPageKind,
  out: Partial<TraktBridgeMetadataItem>,
): void {
  const imdbBlock = ratingsObj.imdb;
  if (imdbBlock && typeof imdbBlock === 'object' && !Array.isArray(imdbBlock)) {
    const link = extractStringCandidate(imdbBlock as Record<string, unknown>, [
      'link',
      'url',
      'href',
      'id',
    ]);
    const imdbId = extractImdbIdFromUrl(link);
    if (imdbId && !out.imdbId) out.imdbId = imdbId;
  }

  for (const rtKey of ['rotten_tomatoes', 'rottenTomatoes', 'rt', 'rotten']) {
    const rtBlock = ratingsObj[rtKey];
    if (rtBlock && typeof rtBlock === 'object' && !Array.isArray(rtBlock)) {
      const link = extractStringCandidate(rtBlock as Record<string, unknown>, [
        'link',
        'url',
        'href',
        'slug',
        'id',
      ]);
      const rtId = extractRottenTomatoesIdFromUrl(link);
      if (rtId && !out.rottenTomatoesId) {
        out.rottenTomatoesId = rtId;
      }
    }
  }

  if (kind === 'movie') {
    const lbBlock = ratingsObj.letterboxd;
    if (lbBlock && typeof lbBlock === 'object' && !Array.isArray(lbBlock)) {
      const link = extractStringCandidate(lbBlock as Record<string, unknown>, [
        'link',
        'url',
        'href',
        'slug',
        'id',
      ]);
      const lbId = extractLetterboxdIdFromUrl(link);
      if (lbId && !out.letterboxdId) {
        out.letterboxdId = lbId;
      }
    }
  }
}

export function extractTraktBridgeMetadataFromPayload(
  payload: unknown,
  requestUrl: string,
): TraktBridgeMetadataItem | null {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return null;
  }

  const target = parseMediaTargetFromRequestUrl(requestUrl);
  if (!target) return null;

  const root = payload as Record<string, unknown>;
  const out: Partial<TraktBridgeMetadataItem> = {};

  const unwrapTargets: Record<string, unknown>[] = [root];
  if (root.movie && typeof root.movie === 'object' && !Array.isArray(root.movie)) {
    unwrapTargets.push(root.movie as Record<string, unknown>);
  }
  if (root.show && typeof root.show === 'object' && !Array.isArray(root.show)) {
    unwrapTargets.push(root.show as Record<string, unknown>);
  }
  if (root.data && typeof root.data === 'object' && !Array.isArray(root.data)) {
    unwrapTargets.push(root.data as Record<string, unknown>);
  }

  for (const obj of unwrapTargets) {
    // Check ids object (guard slug match if present)
    if (obj.ids && typeof obj.ids === 'object' && !Array.isArray(obj.ids)) {
      const idsObj = obj.ids as Record<string, unknown>;
      const objSlug = typeof idsObj.slug === 'string' ? idsObj.slug.trim().toLowerCase() : null;
      const expectedSlug = target.traktId.split('/')[1];
      if (!objSlug || !expectedSlug || objSlug === expectedSlug) {
        extractFromIdsObject(idsObj, target.kind, out);
      }
    }

    // Check top-level or nested ratings object (e.g. /movies/<slug>/ratings or extended summary)
    extractFromRatingsObject(obj, target.kind, out);
    if (obj.ratings && typeof obj.ratings === 'object' && !Array.isArray(obj.ratings)) {
      extractFromRatingsObject(obj.ratings as Record<string, unknown>, target.kind, out);
    }

    // Check explicit external links array/object if present (e.g. externalLinks / links)
    for (const linksKey of ['links', 'externalLinks', 'external_links']) {
      const linksVal = obj[linksKey];
      if (linksVal && typeof linksVal === 'object' && !Array.isArray(linksVal)) {
        const rec = linksVal as Record<string, unknown>;
        if (!out.imdbId) {
          const imdbId = extractImdbIdFromUrl(typeof rec.imdb === 'string' ? rec.imdb : null);
          if (imdbId) out.imdbId = imdbId;
        }
        if (!out.rottenTomatoesId) {
          const rtUrl = extractStringCandidate(rec, ['rotten_tomatoes', 'rottenTomatoes', 'rt']);
          const rtId = extractRottenTomatoesIdFromUrl(rtUrl);
          if (rtId) out.rottenTomatoesId = rtId;
        }
        if (target.kind === 'movie' && !out.letterboxdId) {
          const lbId = extractLetterboxdIdFromUrl(
            typeof rec.letterboxd === 'string' ? rec.letterboxd : null,
          );
          if (lbId) out.letterboxdId = lbId;
        }
      }
    }
  }

  if (
    !out.traktMovieId &&
    !out.imdbId &&
    !out.rottenTomatoesId &&
    !out.letterboxdId &&
    !out.tmdbMovieId &&
    !out.tmdbTvId
  ) {
    return null;
  }

  return {
    traktId: target.traktId,
    kind: target.kind,
    ...out,
    updatedAt: Date.now(),
  };
}

function bufferAndPost(item: TraktBridgeMetadataItem): void {
  const prev = bufferedByTraktId.get(item.traktId);
  const merged: TraktBridgeMetadataItem = {
    ...(prev ?? {}),
    ...item,
  };
  bufferedByTraktId.set(item.traktId, merged);

  while (bufferedByTraktId.size > MAX_BUFFERED_ITEMS) {
    const oldestKey = bufferedByTraktId.keys().next().value;
    if (oldestKey === undefined) break;
    bufferedByTraktId.delete(oldestKey);
  }

  try {
    window.postMessage(
      {
        source: TRAKT_BRIDGE_SOURCE,
        type: 'MEDIA_METADATA',
        items: [merged],
      },
      window.location.origin,
    );
  } catch {
    // Passive bridge must never disrupt the host app.
  }
}

function installBridge(): void {
  const globalObj = window as unknown as Record<string, unknown>;
  if (globalObj[BRIDGE_INSTALLED_FLAG]) return;
  globalObj[BRIDGE_INSTALLED_FLAG] = true;

  window.addEventListener('message', (event: MessageEvent) => {
    if (event.source !== window || event.origin !== window.location.origin) return;
    const data = event.data as { source?: string; type?: string } | null;
    if (data?.source === TRAKT_BRIDGE_SOURCE && data.type === 'REQUEST_BUFFERED_METADATA') {
      const items = Array.from(bufferedByTraktId.values());
      if (items.length > 0) {
        try {
          window.postMessage(
            {
              source: TRAKT_BRIDGE_SOURCE,
              type: 'MEDIA_METADATA',
              items,
            },
            window.location.origin,
          );
        } catch {
          // Non-fatal.
        }
      }
    }
  });

  const originalFetch = window.fetch;
  if (typeof originalFetch !== 'function') return;

  window.fetch = function wrappedFetch(
    input: RequestInfo | URL,
    init?: RequestInit,
  ): Promise<Response> {
    const promise = originalFetch.call(this, input, init);
    const requestUrl = resolveRequestUrl(input);

    if (isCandidateTraktFetchUrl(requestUrl)) {
      void (async () => {
        try {
          const response = await promise;
          if (!response.ok) return;
          const contentType = response.headers.get('content-type') ?? '';
          if (!contentType.includes('json')) return;
          const cloned = response.clone();
          const data: unknown = await cloned.json();
          const extracted = extractTraktBridgeMetadataFromPayload(
            data,
            response.url || requestUrl,
          );
          if (extracted) {
            bufferAndPost(extracted);
          }
        } catch {
          // Ignore network, clone, or parse errors.
        }
      })();
    }

    return promise;
  };
}

if (typeof window !== 'undefined') {
  installBridge();
}
