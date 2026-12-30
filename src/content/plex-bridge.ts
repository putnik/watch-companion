import {
  PLEX_BRIDGE_SOURCE,
  type PlexBridgeMetadataItem,
} from './cinemas/plex-watch.ts';
import {
  extractPlexIdFromUri,
  normalizePlexMediaKey,
  parsePlexWatchPath,
} from './plex.ts';

const BRIDGE_INSTALLED_FLAG = '__watchcompanionPlexBridgeInstalled';
const MAX_BUFFERED_ITEMS = 120;

const WATCHED_API_HOST_PATTERN = /(?:watch\.plex\.tv|provider\.plex\.tv)/i;
const IGNORED_ASSET_PATTERN =
  /\.(?:m4s|m4a|m4v|mp4|ts|m3u8|mpd|vtt|ttml|jpg|jpeg|png|webp|svg|css|js|woff2?)(?:$|\?)/i;

const HERO_PROBE_SELECTORS = [
  '[data-testid="metadata-top-level-items"] [data-testid="upsellWatchlist"]',
  '[data-testid="metadata-top-level-items"] [data-testid="addToWatchlist"]',
  '[data-testid="metadata-top-level-items"] [data-testid="removeFromWatchlist"]',
  '[data-testid="metadata-top-level-items"] [data-testid="markAsWatched"]',
  '[data-testid="metadata-top-level-items"] [data-testid="markAsUnwatched"]',
  '[data-testid="metadata-top-level-items"] [data-testid="shareMetadata"]',
  '[data-testid="metadata-top-level-items"] [data-testid="watch"]',
  '[data-testid="metadata-top-level-items"] [data-testid="createPost"]',
  '[data-testid="upsellWatchlist"]',
  '[data-testid="addToWatchlist"]',
  '[data-testid="removeFromWatchlist"]',
  '[data-testid="shareMetadata"]',
  '[data-testid="metadata-top-level-items"]',
  '[data-testid="metadata"]',
];

const bufferedByKey = new Map<string, PlexBridgeMetadataItem>();

function resolveRequestUrl(input: RequestInfo | URL): string {
  if (typeof input === 'string') return input;
  if (input instanceof URL) return input.toString();
  if (typeof Request !== 'undefined' && input instanceof Request) return input.url;
  return '';
}

function isCandidateFetchUrl(rawUrl: string): boolean {
  if (!rawUrl || IGNORED_ASSET_PATTERN.test(rawUrl)) return false;
  try {
    const resolved = new URL(rawUrl, window.location.origin);
    return WATCHED_API_HOST_PATTERN.test(resolved.hostname);
  } catch {
    return false;
  }
}

function bufferAndPost(items: readonly PlexBridgeMetadataItem[]): void {
  if (items.length === 0) return;

  for (const item of items) {
    const key = `${item.pathname ?? item.slug ?? ''}:${item.plexId}`;
    const prev = bufferedByKey.get(key);
    bufferedByKey.set(key, {
      ...(prev ?? {}),
      ...item,
    });
  }

  while (bufferedByKey.size > MAX_BUFFERED_ITEMS) {
    const oldestKey = bufferedByKey.keys().next().value;
    if (oldestKey === undefined) break;
    bufferedByKey.delete(oldestKey);
  }

  try {
    window.postMessage(
      {
        source: PLEX_BRIDGE_SOURCE,
        type: 'PAGE_METADATA',
        items,
      },
      window.location.origin,
    );
  } catch {
    // Passive bridge must never disrupt the host app.
  }
}

function normalizeMetadataKind(raw: unknown): PlexBridgeMetadataItem['kind'] | undefined {
  if (typeof raw !== 'string') return undefined;
  const lower = raw.trim().toLowerCase();
  if (lower === 'movie' || lower === 'show' || lower === 'season' || lower === 'episode') {
    return lower;
  }
  return undefined;
}

function extractPlexIdFromActionUrl(rawUrl: unknown): string | null {
  if (typeof rawUrl !== 'string' || !rawUrl) return null;
  const direct = extractPlexIdFromUri(rawUrl);
  if (direct) return direct;

  const actionMatch = rawUrl.match(/\/metadata\/([0-9a-f]{24})(?:[/?#&]|$)/i);
  if (actionMatch?.[1]) {
    return actionMatch[1].toLowerCase();
  }

  return null;
}

interface FiberScanResult {
  plexId?: string;
  plexParentId?: string;
  slug?: string;
  kind?: PlexBridgeMetadataItem['kind'];
  title?: string;
  durationSeconds?: number;
}

function scanObjectForPlexMetadata(
  root: unknown,
  expectedSlug?: string,
): FiberScanResult | null {
  if (!root || typeof root !== 'object') return null;

  const visited = new WeakSet<object>();
  const queue: Array<{ value: unknown; depth: number }> = [{ value: root, depth: 0 }];
  const lowerSlug = expectedSlug?.toLowerCase();
  let fallback: FiberScanResult | null = null;
  let inspected = 0;

  while (queue.length > 0 && inspected < 250) {
    const current = queue.shift()!;
    const { value, depth } = current;
    if (!value || typeof value !== 'object') continue;
    if (visited.has(value)) continue;
    visited.add(value);
    inspected++;

    if (Array.isArray(value)) {
      if (depth < 5) {
        for (let i = 0; i < Math.min(value.length, 20); i++) {
          queue.push({ value: value[i], depth: depth + 1 });
        }
      }
      continue;
    }

    const obj = value as Record<string, unknown>;
    // Skip DOM nodes and React Fiber nodes when scanning props objects.
    if ('nodeType' in obj || 'stateNode' in obj || '$$typeof' in obj) {
      continue;
    }

    const objSlug = typeof obj.slug === 'string' ? obj.slug.trim().toLowerCase() : undefined;
    const objKind = normalizeMetadataKind(obj.type);
    const directRatingKey =
      normalizePlexMediaKey(typeof obj.ratingKey === 'string' ? obj.ratingKey : null) ??
      normalizePlexMediaKey(typeof obj.metadataID === 'string' ? obj.metadataID : null) ??
      normalizePlexMediaKey(typeof obj.metadataId === 'string' ? obj.metadataId : null) ??
      extractPlexIdFromActionUrl(obj.url) ??
      extractPlexIdFromActionUrl(obj.key);

    // Also inspect metrics.click.metadataItem.id (used on watch.plex.tv actions).
    const metadataItemId =
      obj.metadataItem && typeof obj.metadataItem === 'object'
        ? normalizePlexMediaKey(
            typeof (obj.metadataItem as Record<string, unknown>).id === 'string'
              ? ((obj.metadataItem as Record<string, unknown>).id as string)
              : null,
          )
        : null;

    const candidateId = directRatingKey ?? metadataItemId;
    if (candidateId) {
      const parentId =
        normalizePlexMediaKey(
          typeof obj.grandparentRatingKey === 'string' ? obj.grandparentRatingKey : null,
        ) ??
        normalizePlexMediaKey(
          typeof obj.parentRatingKey === 'string' ? obj.parentRatingKey : null,
        ) ??
        undefined;

      const durationMs =
        typeof obj.duration === 'number' && Number.isFinite(obj.duration) ? obj.duration : null;
      const durationSeconds =
        durationMs !== null && durationMs >= 60_000 && durationMs <= 36_000_000
          ? Math.round(durationMs / 1000)
          : undefined;

      const title = typeof obj.title === 'string' ? obj.title.trim() : undefined;

      const found: FiberScanResult = {
        plexId: candidateId,
        ...(parentId && parentId !== candidateId ? { plexParentId: parentId } : {}),
        ...(objSlug ? { slug: objSlug } : {}),
        ...(objKind ? { kind: objKind } : {}),
        ...(title ? { title } : {}),
        ...(durationSeconds !== undefined ? { durationSeconds } : {}),
      };

      // Reject explicitly mismatched slug (e.g. a recommendation card).
      if (lowerSlug && objSlug && objSlug !== lowerSlug) {
        continue;
      }

      if (!lowerSlug || objSlug === lowerSlug) {
        return found;
      }

      if (!fallback) {
        fallback = found;
      }
    }

    if (depth < 5) {
      for (const [k, v] of Object.entries(obj)) {
        if (k === 'children' || k === 'ref' || k.startsWith('_')) continue;
        if (v && typeof v === 'object') {
          queue.push({ value: v, depth: depth + 1 });
        }
      }
    }
  }

  return fallback;
}

function getReactFiberFromElement(el: Element): Record<string, unknown> | null {
  const keys = Object.keys(el);
  for (const key of keys) {
    if (key.startsWith('__reactFiber$') || key.startsWith('__reactInternalInstance$')) {
      const fiber = (el as unknown as Record<string, unknown>)[key];
      if (fiber && typeof fiber === 'object') {
        return fiber as Record<string, unknown>;
      }
    }
  }
  return null;
}

function probeHeroDomViaReactFiber(pathname: string): PlexBridgeMetadataItem | null {
  const parsed = parsePlexWatchPath(pathname);
  if (!parsed) return null;

  for (const selector of HERO_PROBE_SELECTORS) {
    const el = document.querySelector(selector);
    if (!el) continue;

    let fiber = getReactFiberFromElement(el);
    for (let hop = 0; hop < 18 && fiber; hop++) {
      const props = fiber.memoizedProps;
      if (props && typeof props === 'object') {
        const result = scanObjectForPlexMetadata(props, parsed.slug);
        if (result?.plexId) {
          return {
            plexId: result.plexId,
            ...(result.plexParentId ? { plexParentId: result.plexParentId } : {}),
            slug: result.slug ?? parsed.slug,
            pathname,
            kind: result.kind ?? parsed.kind,
            ...(result.title ? { title: result.title } : {}),
            ...(result.durationSeconds !== undefined
              ? { durationSeconds: result.durationSeconds }
              : {}),
            updatedAt: Date.now(),
          };
        }
      }

      const next = fiber.return;
      fiber = next && typeof next === 'object' ? (next as Record<string, unknown>) : null;
    }
  }

  return null;
}

export function extractPlexBridgeMetadataFromText(
  text: string,
  requestUrl: string,
): PlexBridgeMetadataItem[] {
  if (!text) return [];
  const items: PlexBridgeMetadataItem[] = [];

  let resolvedUrl: URL;
  try {
    resolvedUrl = new URL(requestUrl, 'https://watch.plex.tv');
  } catch {
    return items;
  }

  // 1. Direct provider.plex.tv API JSON responses (e.g. vod playQueues / discover metadata)
  if (/provider\.plex\.tv$/i.test(resolvedUrl.hostname)) {
    const urlId = extractPlexIdFromActionUrl(resolvedUrl.pathname);
    try {
      const parsed = JSON.parse(text) as Record<string, unknown>;
      const container =
        parsed.MediaContainer && typeof parsed.MediaContainer === 'object'
          ? (parsed.MediaContainer as Record<string, unknown>)
          : parsed;
      const metaList = Array.isArray(container.Metadata) ? container.Metadata : [];
      for (const entry of metaList) {
        if (!entry || typeof entry !== 'object') continue;
        const rec = entry as Record<string, unknown>;
        const plexId = normalizePlexMediaKey(
          typeof rec.ratingKey === 'string' ? rec.ratingKey : null,
        );
        if (!plexId) continue;
        const durationMs =
          typeof rec.duration === 'number' && Number.isFinite(rec.duration) ? rec.duration : null;
        const durationSeconds =
          durationMs !== null && durationMs >= 60_000 && durationMs <= 36_000_000
            ? Math.round(durationMs / 1000)
            : undefined;
        items.push({
          plexId,
          ...(typeof rec.slug === 'string' ? { slug: rec.slug.toLowerCase() } : {}),
          ...(normalizeMetadataKind(rec.type) ? { kind: normalizeMetadataKind(rec.type) } : {}),
          ...(typeof rec.title === 'string' ? { title: rec.title.trim() } : {}),
          ...(durationSeconds !== undefined ? { durationSeconds } : {}),
          ...(typeof rec.originallyAvailableAt === 'string'
            ? { airDate: rec.originallyAvailableAt.slice(0, 10) }
            : {}),
          updatedAt: Date.now(),
        });
      }
    } catch {
      // Non-JSON response.
    }

    if (items.length === 0 && urlId && /\/library\/metadata\/[0-9a-f]{24}\/userState/i.test(resolvedUrl.pathname)) {
      const currentPath =
        typeof window !== 'undefined' && window.location?.pathname ? window.location.pathname : '';
      const parsedCurrent = parsePlexWatchPath(currentPath);
      if (parsedCurrent) {
        items.push({
          plexId: urlId,
          slug: parsedCurrent.slug,
          pathname: currentPath,
          kind: parsedCurrent.kind,
          updatedAt: Date.now(),
        });
      }
    }

    return items;
  }

  // 2. watch.plex.tv Next.js RSC flight payload for /show/<slug> or /movie/<slug>
  const parsedRoute = parsePlexWatchPath(resolvedUrl.pathname);
  if (!parsedRoute) return items;

  const escapedSlug = parsedRoute.slug.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const patterns: RegExp[] = [
    new RegExp(
      `"ratingKey"\\s*:\\s*"([0-9a-f]{24})"[\\s\\S]{0,240}"slug"\\s*:\\s*"${escapedSlug}"`,
      'i',
    ),
    new RegExp(
      `"slug"\\s*:\\s*"${escapedSlug}"[\\s\\S]{0,240}"ratingKey"\\s*:\\s*"([0-9a-f]{24})"`,
      'i',
    ),
    new RegExp(
      `\\/api\\/action\\/metadata\\/([0-9a-f]{24})\\/(?:discussion|watchlist|watched|share)`,
      'i',
    ),
  ];

  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match?.[1]) {
      items.push({
        plexId: match[1].toLowerCase(),
        slug: parsedRoute.slug,
        pathname: resolvedUrl.pathname,
        kind: parsedRoute.kind,
        updatedAt: Date.now(),
      });
      break;
    }
  }

  return items;
}

function installBridge(): void {
  const globalObj = window as unknown as Record<string, unknown>;
  if (globalObj[BRIDGE_INSTALLED_FLAG]) return;
  globalObj[BRIDGE_INSTALLED_FLAG] = true;

  window.addEventListener('message', (event: MessageEvent) => {
    if (event.source !== window || event.origin !== window.location.origin) return;
    const data = event.data as {
      source?: string;
      type?: string;
      pathname?: string;
    } | null;
    if (!data || data.source !== PLEX_BRIDGE_SOURCE) return;

    if (data.type === 'REQUEST_BUFFERED_METADATA') {
      const buffered = Array.from(bufferedByKey.values());
      const probed = probeHeroDomViaReactFiber(window.location.pathname);
      const combined = probed ? [...buffered, probed] : buffered;
      if (combined.length > 0) {
        bufferAndPost(combined);
      }
      return;
    }

    if (data.type === 'REQUEST_PAGE_METADATA') {
      const targetPath =
        typeof data.pathname === 'string' && data.pathname
          ? data.pathname
          : window.location.pathname;
      const probed = probeHeroDomViaReactFiber(targetPath);
      if (probed) {
        bufferAndPost([probed]);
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

    if (isCandidateFetchUrl(requestUrl)) {
      void (async () => {
        try {
          const response = await promise;
          if (!response.ok) return;
          const contentType = response.headers.get('content-type') ?? '';
          if (
            !contentType.includes('json') &&
            !contentType.includes('x-component') &&
            !contentType.includes('text/plain')
          ) {
            return;
          }
          const cloned = response.clone();
          const text = await cloned.text();
          const items = extractPlexBridgeMetadataFromText(text, response.url || requestUrl);
          if (items.length > 0) {
            bufferAndPost(items);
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
