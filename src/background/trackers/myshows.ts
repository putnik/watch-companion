import type { StorageAreaLike } from '../../shared/cache.ts';
import { extractDistinctAirDates } from '../../shared/episode-matcher.ts';
import type { TrackerEpisode, WikidataLookupResult } from '../../shared/types.ts';
import { buildMyShowsEpisodeUrl, buildMyShowsUrl } from '../../shared/urls.ts';
import type { MarkEpisodeOutcome, WatchTrackerAdapter } from './types.ts';

export const MYSHOWS_RPC_ENDPOINT = 'https://myshows.me/v3/rpc/';
export const MYSHOWS_SESSION_ENDPOINT = 'https://myshows.me/api/session';
export const MYSHOWS_TOKEN_STORAGE_KEY = 'wc_myshows_token:v1';

const ACTIVE_WATCH_STATUSES = new Set(['watching', 'finished', 'cancelled']);

interface JsonRpcErrorPayload {
  code?: number;
  message?: string;
  data?: unknown;
}

interface JsonRpcResponse<T> {
  jsonrpc?: string;
  id?: number | string;
  result?: T;
  error?: JsonRpcErrorPayload;
}

interface MyShowsRawEpisode {
  id?: number | string;
  title?: string;
  seasonNumber?: number;
  episodeNumber?: number;
  airDate?: string | null;
  airDateUTC?: string | null;
  isSpecial?: boolean;
}

interface MyShowsShowResponse {
  id?: number;
  episodes?: MyShowsRawEpisode[];
}

interface MyShowsProfileEpisodeResponse {
  id?: number;
  watchDate?: string | null;
}

interface MyShowsProfileShowResponse {
  watchStatus?: string | null;
}

export class MyShowsRpcError extends Error {
  readonly code: number;

  constructor(code: number, message: string) {
    super(message);
    this.name = 'MyShowsRpcError';
    this.code = code;
  }
}

export interface MyShowsTrackerDeps {
  fetchImpl?: typeof fetch;
  tokenStorage?: StorageAreaLike | null;
  timeoutMs?: number;
}

function getDefaultSessionStorage(): StorageAreaLike | null {
  try {
    return chrome?.storage?.session ?? null;
  } catch {
    return null;
  }
}

async function readCachedToken(storage: StorageAreaLike | null): Promise<string | null> {
  if (!storage) return null;
  try {
    const stored = await storage.get(MYSHOWS_TOKEN_STORAGE_KEY);
    const token = stored[MYSHOWS_TOKEN_STORAGE_KEY];
    return typeof token === 'string' && token.trim() ? token.trim() : null;
  } catch {
    return null;
  }
}

async function writeCachedToken(storage: StorageAreaLike | null, token: string): Promise<void> {
  if (!storage) return;
  try {
    await storage.set({ [MYSHOWS_TOKEN_STORAGE_KEY]: token });
  } catch {
    // Non-fatal: session token caching is best-effort.
  }
}

async function clearCachedToken(storage: StorageAreaLike | null): Promise<void> {
  if (!storage) return;
  try {
    await storage.remove(MYSHOWS_TOKEN_STORAGE_KEY);
  } catch {
    // Non-fatal.
  }
}

async function fetchWithTimeout(
  fetchImpl: typeof fetch,
  url: string,
  init: RequestInit,
  timeoutMs: number,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetchImpl(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

export async function refreshMyShowsSessionToken(
  fetchImpl: typeof fetch = fetch,
  timeoutMs = 15_000,
): Promise<string | null> {
  const response = await fetchWithTimeout(
    fetchImpl,
    MYSHOWS_SESSION_ENDPOINT,
    {
      method: 'PUT',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({ locale: 'ru' }),
    },
    timeoutMs,
  );

  if (!response.ok) {
    return null;
  }

  let data: unknown;
  try {
    data = await response.json();
  } catch {
    return null;
  }

  if (data && typeof data === 'object' && 'token' in data) {
    const token = (data as { token?: unknown }).token;
    if (typeof token === 'string' && token.trim()) {
      return token.trim();
    }
  }

  return null;
}

export async function callMyShowsRpc<T>(
  method: string,
  params: Record<string, unknown>,
  options: {
    token?: string | null;
    fetchImpl?: typeof fetch;
    timeoutMs?: number;
  } = {},
): Promise<T> {
  const fetchImpl = options.fetchImpl ?? fetch;
  const timeoutMs = options.timeoutMs ?? 15_000;

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  };
  if (options.token) {
    headers.Authorization2 = `Bearer ${options.token}`;
  }

  const response = await fetchWithTimeout(
    fetchImpl,
    MYSHOWS_RPC_ENDPOINT,
    {
      method: 'POST',
      credentials: 'include',
      headers,
      body: JSON.stringify({
        jsonrpc: '2.0',
        method,
        params,
        id: 1,
      }),
    },
    timeoutMs,
  );

  if (response.status === 401 || response.status === 403) {
    throw new MyShowsRpcError(401, `MyShows HTTP ${response.status}`);
  }

  if (!response.ok) {
    throw new MyShowsRpcError(response.status, `MyShows HTTP ${response.status}: ${response.statusText}`);
  }

  const payload = (await response.json()) as JsonRpcResponse<T>;
  if (payload.error) {
    const code = typeof payload.error.code === 'number' ? payload.error.code : 500;
    const detail =
      typeof payload.error.data === 'string'
        ? payload.error.data
        : payload.error.message || 'Unknown MyShows RPC error';
    throw new MyShowsRpcError(code, detail);
  }

  return payload.result as T;
}

export function mapMyShowsEpisodes(rawEpisodes: readonly MyShowsRawEpisode[]): TrackerEpisode[] {
  const mapped: TrackerEpisode[] = [];

  for (const ep of rawEpisodes) {
    if (ep.id === undefined || ep.id === null) continue;
    const id = String(ep.id).trim();
    if (!id) continue;

    const seasonNumber =
      typeof ep.seasonNumber === 'number' && Number.isFinite(ep.seasonNumber)
        ? ep.seasonNumber
        : 0;
    const episodeNumber =
      typeof ep.episodeNumber === 'number' && Number.isFinite(ep.episodeNumber)
        ? ep.episodeNumber
        : 0;

    mapped.push({
      id,
      seasonNumber,
      episodeNumber,
      title: typeof ep.title === 'string' ? ep.title.trim() : '',
      airDates: extractDistinctAirDates([ep.airDate, ep.airDateUTC]),
      isSpecial: Boolean(ep.isSpecial) || seasonNumber === 0,
      url: buildMyShowsEpisodeUrl(id),
    });
  }

  return mapped;
}

export function createMyShowsTracker(deps: MyShowsTrackerDeps = {}): WatchTrackerAdapter {
  const fetchImpl = deps.fetchImpl ?? fetch;
  const timeoutMs = deps.timeoutMs ?? 15_000;
  const getTokenStorage = (): StorageAreaLike | null =>
    deps.tokenStorage !== undefined ? deps.tokenStorage : getDefaultSessionStorage();

  async function callAuthenticated<T>(
    method: string,
    params: Record<string, unknown>,
  ): Promise<{ ok: true; result: T } | { ok: false; authRequired: true }> {
    const storage = getTokenStorage();
    let token = await readCachedToken(storage);
    let refreshedNow = false;

    if (!token) {
      token = await refreshMyShowsSessionToken(fetchImpl, timeoutMs);
      refreshedNow = true;
      if (!token) {
        return { ok: false, authRequired: true };
      }
      await writeCachedToken(storage, token);
    }

    try {
      const result = await callMyShowsRpc<T>(method, params, { token, fetchImpl, timeoutMs });
      return { ok: true, result };
    } catch (err) {
      if (err instanceof MyShowsRpcError && err.code === 401) {
        await clearCachedToken(storage);
        if (refreshedNow) {
          return { ok: false, authRequired: true };
        }

        const nextToken = await refreshMyShowsSessionToken(fetchImpl, timeoutMs);
        if (!nextToken) {
          return { ok: false, authRequired: true };
        }
        await writeCachedToken(storage, nextToken);

        try {
          const retryResult = await callMyShowsRpc<T>(method, params, {
            token: nextToken,
            fetchImpl,
            timeoutMs,
          });
          return { ok: true, result: retryResult };
        } catch (retryErr) {
          if (retryErr instanceof MyShowsRpcError && retryErr.code === 401) {
            await clearCachedToken(storage);
            return { ok: false, authRequired: true };
          }
          throw retryErr;
        }
      }
      throw err;
    }
  }

  return {
    id: 'myshows',
    label: 'MyShows',

    getLinkedShowId(lookup: WikidataLookupResult): string | null {
      return lookup.myshowsId && /^\d+$/.test(lookup.myshowsId) ? lookup.myshowsId : null;
    },

    getShowUrl(showId: string): string {
      return buildMyShowsUrl(showId);
    },

    getEpisodeUrl(episodeId: string): string {
      return buildMyShowsEpisodeUrl(episodeId);
    },

    async fetchShowEpisodes(showId: string): Promise<TrackerEpisode[]> {
      const numericShowId = Number(showId);
      if (!Number.isInteger(numericShowId) || numericShowId <= 0) {
        return [];
      }

      const data = await callMyShowsRpc<MyShowsShowResponse>(
        'shows.GetById',
        { showId: numericShowId, withEpisodes: true },
        { fetchImpl, timeoutMs },
      );

      if (!data || !Array.isArray(data.episodes)) {
        return [];
      }

      return mapMyShowsEpisodes(data.episodes);
    },

    async markEpisodeWatched(
      showId: string,
      episode: TrackerEpisode,
    ): Promise<MarkEpisodeOutcome> {
      const numericShowId = Number(showId);
      const numericEpisodeId = Number(episode.id);
      if (!Number.isInteger(numericEpisodeId) || numericEpisodeId <= 0) {
        throw new Error(`Invalid MyShows episode ID: ${episode.id}`);
      }

      // 1. Check whether the episode is already marked as watched.
      try {
        const epState = await callAuthenticated<MyShowsProfileEpisodeResponse | null>(
          'profile.Episode',
          { episodeId: numericEpisodeId },
        );
        if (!epState.ok) {
          return { status: 'auth_required', message: 'Sign in to your MyShows account' };
        }
        if (epState.result?.watchDate) {
          return { status: 'already_watched' };
        }
      } catch (err) {
        // Ignore 404 when the episode/show is not yet in the user's profile.
        if (!(err instanceof MyShowsRpcError && err.code === 404)) {
          throw err;
        }
      }

      // 2. Ensure the show is in an active tracking status before checking the episode.
      if (Number.isInteger(numericShowId) && numericShowId > 0) {
        let isWatchingShow = false;
        try {
          const showState = await callAuthenticated<MyShowsProfileShowResponse | null>(
            'profile.Show',
            { showId: numericShowId },
          );
          if (!showState.ok) {
            return { status: 'auth_required', message: 'Sign in to your MyShows account' };
          }
          const status = showState.result?.watchStatus?.toLowerCase() ?? '';
          isWatchingShow = ACTIVE_WATCH_STATUSES.has(status);
        } catch (err) {
          if (!(err instanceof MyShowsRpcError && err.code === 404)) {
            throw err;
          }
        }

        if (!isWatchingShow) {
          const setStatus = await callAuthenticated<unknown>('manage.SetShowStatus', {
            id: numericShowId,
            status: 'watching',
          });
          if (!setStatus.ok) {
            return { status: 'auth_required', message: 'Sign in to your MyShows account' };
          }
        }
      }

      // 3. Mark the episode as watched.
      const checkRes = await callAuthenticated<unknown>('manage.CheckEpisode', {
        id: numericEpisodeId,
      });
      if (!checkRes.ok) {
        return { status: 'auth_required', message: 'Sign in to your MyShows account' };
      }

      return { status: 'marked' };
    },
  };
}

export const myShowsTracker = createMyShowsTracker();
