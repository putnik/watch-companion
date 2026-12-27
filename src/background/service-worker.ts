import {
  clearLookupCache,
  getCachedLookup,
  getCacheStats,
  pruneExpiredCache,
  setCachedLookup,
} from '../shared/cache.ts';
import { appendWatchHistoryEntry, buildWatchHistoryEntry } from '../shared/history.ts';
import { WATCH_COMPLETION_THRESHOLD } from '../shared/playback.ts';
import { getAutoTrackEnabled } from '../shared/settings.ts';
import {
  EMPTY_LOOKUP_RESULT,
  buildLookupCacheKey,
  hasAnyExternalId,
  normalizeExternalIds,
  queryWikidataQLever,
} from '../shared/sparql.ts';
import type {
  CacheStatsResponse,
  ClearCacheResponse,
  ExtensionMessage,
  ExternalIds,
  LookupResponse,
  PlayerProgressResponse,
  TrackerSyncResult,
  WatchContextResponse,
  WikidataLookupResult,
} from '../shared/types.ts';
import { syncWatchedEpisode } from './trackers/index.ts';

const PRUNE_ALARM_NAME = 'watchcompanion-prune-cache';
const PRUNE_PERIOD_MINUTES = 24 * 60;

// Ephemeral deduplication for simultaneous lookups while the SW is awake.
const inFlightLookups = new Map<string, Promise<WikidataLookupResult>>();

async function ensurePruneAlarm(): Promise<void> {
  const existing = await chrome.alarms.get(PRUNE_ALARM_NAME);
  if (!existing) {
    chrome.alarms.create(PRUNE_ALARM_NAME, {
      periodInMinutes: PRUNE_PERIOD_MINUTES,
    });
  }
}

async function handleLookupShow(
  rawIds: ExternalIds,
  forceRefresh = false,
): Promise<LookupResponse> {
  const ids = normalizeExternalIds(rawIds);
  if (!hasAnyExternalId(ids)) {
    return { ok: true, data: { ...EMPTY_LOOKUP_RESULT }, fromCache: false };
  }

  const lookupKey = buildLookupCacheKey(ids);

  try {
    if (!forceRefresh) {
      const cached = await getCachedLookup(lookupKey);
      if (cached) {
        return {
          ok: true,
          data: cached.data,
          fromCache: true,
          cachedAt: cached.cachedAt,
        };
      }
    }

    let pending = inFlightLookups.get(lookupKey);
    if (!pending) {
      pending = (async () => {
        try {
          const result = await queryWikidataQLever(ids);
          // Only successful queries are cached for 24 hours.
          await setCachedLookup(lookupKey, result);
          return result;
        } finally {
          inFlightLookups.delete(lookupKey);
        }
      })();
      inFlightLookups.set(lookupKey, pending);
    }

    const data = await pending;
    return {
      ok: true,
      data,
      fromCache: false,
      cachedAt: Date.now(),
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.warn('[WatchCompanion] Wikidata lookup failed:', message);
    return { ok: false, error: message };
  }
}

chrome.runtime.onInstalled.addListener(async () => {
  try {
    await ensurePruneAlarm();
    await pruneExpiredCache();
  } catch (err) {
    console.warn('[WatchCompanion] onInstalled maintenance error:', err);
  }
});

chrome.runtime.onStartup.addListener(async () => {
  try {
    await ensurePruneAlarm();
    await pruneExpiredCache();
  } catch (err) {
    console.warn('[WatchCompanion] onStartup maintenance error:', err);
  }
});

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name !== PRUNE_ALARM_NAME) return;
  try {
    await pruneExpiredCache();
  } catch (err) {
    console.warn('[WatchCompanion] Cache prune failed:', err);
  }
});

async function handlePlayerProgress(
  tabId: number | undefined,
  progress: number,
  ended: boolean,
): Promise<PlayerProgressResponse> {
  if (typeof tabId !== 'number') {
    return { ok: true, handled: false };
  }

  if (!ended && progress < WATCH_COMPLETION_THRESHOLD) {
    return { ok: true, handled: false };
  }

  try {
    let watchContextResp: WatchContextResponse | undefined;
    try {
      watchContextResp = (await chrome.tabs.sendMessage(
        tabId,
        { type: 'GET_WATCH_CONTEXT' },
        { frameId: 0 },
      )) as WatchContextResponse | undefined;
    } catch {
      return { ok: true, handled: false };
    }

    if (!watchContextResp?.ok || !watchContextResp.context) {
      return { ok: true, handled: false };
    }

    const episode = watchContextResp.context;
    const autoTrackEnabled = await getAutoTrackEnabled();
    let results: TrackerSyncResult[] = [];

    if (autoTrackEnabled) {
      try {
        results = await syncWatchedEpisode(episode, {
          lookupShow: async (ids) => {
            const lookupResp = await handleLookupShow(ids, false);
            if (!lookupResp.ok) {
              throw new Error(lookupResp.error);
            }
            return lookupResp.data;
          },
        });
      } catch (syncErr) {
        const message = syncErr instanceof Error ? syncErr.message : String(syncErr);
        console.warn('[WatchCompanion] Tracker sync failed:', message);
      }
    }

    try {
      const historyEntry = buildWatchHistoryEntry(episode, results);
      await appendWatchHistoryEntry(historyEntry);
    } catch (historyErr) {
      console.warn('[WatchCompanion] Failed to persist watch history:', historyErr);
    }

    if (results.length > 0) {
      try {
        await chrome.tabs.sendMessage(
          tabId,
          {
            type: 'TRACK_EPISODE_RESULT',
            episode,
            results,
          },
          { frameId: 0 },
        );
      } catch {
        // Tab may have navigated or closed while syncing.
      }
    }

    return { ok: true, handled: true, results };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.warn('[WatchCompanion] Episode tracking failed:', message);
    return { ok: false, error: message };
  }
}

chrome.runtime.onMessage.addListener((message: ExtensionMessage, sender, sendResponse) => {
  if (!message || typeof message !== 'object' || typeof message.type !== 'string') {
    return false;
  }

  if (message.type === 'LOOKUP_SHOW') {
    (async () => {
      const response = await handleLookupShow(message.ids ?? {}, Boolean(message.forceRefresh));
      sendResponse(response);
    })();
    return true;
  }

  if (message.type === 'PLAYER_PROGRESS') {
    (async () => {
      const response = await handlePlayerProgress(
        sender.tab?.id,
        Number(message.progress ?? 0),
        Boolean(message.ended),
      );
      sendResponse(response);
    })();
    return true;
  }

  if (message.type === 'GET_CACHE_STATS') {
    (async () => {
      try {
        const stats = await getCacheStats();
        const response: CacheStatsResponse = { ok: true, stats };
        sendResponse(response);
      } catch (err) {
        const response: CacheStatsResponse = {
          ok: false,
          error: err instanceof Error ? err.message : String(err),
        };
        sendResponse(response);
      }
    })();
    return true;
  }

  if (message.type === 'CLEAR_CACHE') {
    (async () => {
      try {
        const removed = await clearLookupCache();
        const response: ClearCacheResponse = { ok: true, removed };
        sendResponse(response);
      } catch (err) {
        const response: ClearCacheResponse = {
          ok: false,
          error: err instanceof Error ? err.message : String(err),
        };
        sendResponse(response);
      }
    })();
    return true;
  }

  return false;
});
