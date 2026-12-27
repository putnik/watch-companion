import {
  DISNEYPLUS_BRIDGE_SOURCE,
  extractDisneyPlusApiMetadata,
  type DisneyPlusPlayMetadata,
} from './cinemas/disneyplus-watch.ts';

const WATCHED_API_HOST_PATTERN = /(?:bamgrid\.com|disneyplus\.com)/i;
const RELEVANT_API_PATH_PATTERN = /(?:explore|content|dmc|playback|play|entity|set|page|up-next|upnext)/i;
const IGNORED_ASSET_PATTERN = /\.(?:m4s|m4a|m4v|mp4|ts|m3u8|mpd|vtt|ttml|jpg|jpeg|png|webp|svg|css|js|woff2?)(?:$|\?)/i;

const BRIDGE_INSTALLED_FLAG = '__watchcompanionDisneyPlusBridgeInstalled';
const MAX_BUFFERED_ITEMS = 200;

const bufferedByPlayId = new Map<string, DisneyPlusPlayMetadata>();

function isCandidateMetadataUrl(rawUrl: string): boolean {
  if (!rawUrl) return false;
  if (IGNORED_ASSET_PATTERN.test(rawUrl)) return false;
  return WATCHED_API_HOST_PATTERN.test(rawUrl) && RELEVANT_API_PATH_PATTERN.test(rawUrl);
}

function resolveRequestUrl(input: RequestInfo | URL): string {
  if (typeof input === 'string') return input;
  if (input instanceof URL) return input.toString();
  if (typeof Request !== 'undefined' && input instanceof Request) return input.url;
  return '';
}

function bufferItems(items: readonly DisneyPlusPlayMetadata[]): void {
  for (const item of items) {
    const key = item.playId.toLowerCase();
    const prev = bufferedByPlayId.get(key);
    bufferedByPlayId.set(key, {
      ...(prev ?? {}),
      ...item,
      playId: key,
    });
  }

  while (bufferedByPlayId.size > MAX_BUFFERED_ITEMS) {
    const oldestKey = bufferedByPlayId.keys().next().value;
    if (oldestKey === undefined) break;
    bufferedByPlayId.delete(oldestKey);
  }
}

function postItems(items: readonly DisneyPlusPlayMetadata[]): void {
  if (items.length === 0) return;
  try {
    window.postMessage(
      {
        source: DISNEYPLUS_BRIDGE_SOURCE,
        type: 'PLAY_METADATA',
        items,
      },
      window.location.origin,
    );
  } catch {
    // Passive bridge must never disrupt the host app.
  }
}

function postExtractedMetadata(payload: unknown, requestUrl: string): void {
  try {
    const items = extractDisneyPlusApiMetadata(payload, requestUrl);
    if (items.length === 0) return;
    bufferItems(items);
    postItems(items);
  } catch {
    // Passive bridge must never disrupt the host app.
  }
}

function installFetchObserver(): void {
  const globalObj = window as unknown as Record<string, unknown>;
  if (globalObj[BRIDGE_INSTALLED_FLAG]) return;
  globalObj[BRIDGE_INSTALLED_FLAG] = true;

  window.addEventListener('message', (event: MessageEvent) => {
    if (event.source !== window || event.origin !== window.location.origin) return;
    const data = event.data as { source?: string; type?: string } | null;
    if (data?.source === DISNEYPLUS_BRIDGE_SOURCE && data.type === 'REQUEST_BUFFERED_METADATA') {
      postItems(Array.from(bufferedByPlayId.values()));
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

    if (isCandidateMetadataUrl(requestUrl)) {
      void (async () => {
        try {
          const response = await promise;
          if (!response.ok) return;
          const contentType = response.headers.get('content-type') ?? '';
          if (!contentType.includes('json')) return;
          const cloned = response.clone();
          const data: unknown = await cloned.json();
          postExtractedMetadata(data, response.url || requestUrl);
        } catch {
          // Ignore network, clone, or parse errors.
        }
      })();
    }

    return promise;
  };
}

installFetchObserver();
