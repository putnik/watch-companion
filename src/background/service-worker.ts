import {
  clearLookupCache,
  getCachedLookup,
  getCacheStats,
  pruneExpiredCache,
  setCachedLookup,
} from '../shared/cache.ts';
import {
  appendDebugLogEntry,
  type DebugLogEntry,
} from '../shared/debug-log.ts';
import {
  appendWatchHistoryEntry,
  buildWatchHistoryEntry,
  getWatchHistory,
} from '../shared/history.ts';
import {
  WATCH_COMPLETION_THRESHOLD,
  isValidPlaybackCompletionForEpisode,
} from '../shared/playback.ts';
import { isExtraFilmSiteId } from '../shared/film-sites.ts';
import {
  getAutoTrackEnabled,
  getDebugModeEnabled,
  getEnabledSites,
  getScrobbleCinemas,
  getScrobbleTrackers,
  initializeDefaultLanguage,
} from '../shared/settings.ts';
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
const RECENT_HISTORY_DEDUP_WINDOW_MS = 30 * 60 * 1000; // 30 minutes

// Ephemeral deduplication for simultaneous lookups while the SW is awake.
const inFlightLookups = new Map<string, Promise<WikidataLookupResult>>();

// Serialize debug log appends to avoid lost writes when multiple frames log concurrently.
let debugLogQueue: Promise<void> = Promise.resolve();

function enqueueDebugLog(entry: DebugLogEntry): void {
  debugLogQueue = debugLogQueue
    .then(async () => {
      const enabled = await getDebugModeEnabled();
      if (!enabled) return;
      console.debug('[WatchCompanion:sw]', entry.source, entry.event, entry.data ?? {});
      await appendDebugLogEntry(entry);
    })
    .catch(() => {
      // Debug logging must never fail extension operations.
    });
}

function logSwDebug(event: string, data: Record<string, unknown>, url?: string): void {
  enqueueDebugLog({
    ts: Date.now(),
    source: 'sw',
    event,
    ...(url ? { url } : {}),
    data,
  });
}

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

  const enabledSites = await getEnabledSites();
  const extraSiteIds = enabledSites.filter(isExtraFilmSiteId);
  const lookupKey = buildLookupCacheKey(ids, extraSiteIds);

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
          const result = await queryWikidataQLever(ids, fetch, 15_000, extraSiteIds);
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
    await initializeDefaultLanguage();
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
  frameId: number | undefined,
  currentTime: number,
  duration: number,
  progress: number,
  ended: boolean,
  mediaKey: string,
  sourceUrl?: string,
): Promise<PlayerProgressResponse> {
  logSwDebug(
    'progress_received',
    {
      tabId: tabId ?? null,
      frameId: frameId ?? null,
      t: Math.round(currentTime * 100) / 100,
      d: Math.round(duration * 100) / 100,
      progress: Math.round(progress * 1000) / 1000,
      ended,
      mediaKey: mediaKey.slice(0, 80),
      sourceUrl: sourceUrl ?? null,
    },
    sourceUrl,
  );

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
        { type: 'GET_WATCH_CONTEXT', ...(sourceUrl ? { targetUrl: sourceUrl } : {}) },
        { frameId: 0 },
      )) as WatchContextResponse | undefined;
    } catch (err) {
      logSwDebug('watch_context_error', {
        tabId,
        sourceUrl: sourceUrl ?? null,
        error: err instanceof Error ? err.message : String(err),
      });
      return { ok: true, handled: false };
    }

    if (!watchContextResp?.ok || !watchContextResp.context) {
      logSwDebug('watch_context_empty', {
        tabId,
        sourceUrl: sourceUrl ?? null,
        ok: watchContextResp?.ok ?? false,
      });
      return { ok: true, handled: false };
    }

    const episode = watchContextResp.context;
    if (!isValidPlaybackCompletionForEpisode(episode, currentTime, duration, progress, ended)) {
      logSwDebug('validation_rejected', {
        episodeKey: episode.episodeKey,
        t: Math.round(currentTime * 100) / 100,
        d: Math.round(duration * 100) / 100,
        progress: Math.round(progress * 1000) / 1000,
        ended,
        expectedDurationSeconds: episode.expectedDurationSeconds ?? null,
      });
      return { ok: true, handled: false };
    }

    const [autoTrackEnabled, scrobbleCinemas, scrobbleTrackers] = await Promise.all([
      getAutoTrackEnabled(),
      getScrobbleCinemas(),
      getScrobbleTrackers(),
    ]);
    const cinemaEnabled = Boolean(scrobbleCinemas[episode.cinema]);

    if (!cinemaEnabled) {
      logSwDebug('cinema_scrobble_disabled', {
        cinema: episode.cinema,
        episodeKey: episode.episodeKey,
      });
      return { ok: true, handled: false };
    }

    let results: TrackerSyncResult[] = [];

    if (autoTrackEnabled) {
      try {
        results = await syncWatchedEpisode(episode, {
          enabledTrackers: scrobbleTrackers,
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

    let historyAppended = false;
    try {
      const now = Date.now();
      const recentHistory = await getWatchHistory();
      const recentlyLogged = recentHistory.some(
        (entry) =>
          entry.episodeKey === episode.episodeKey &&
          now - entry.watchedAt < RECENT_HISTORY_DEDUP_WINDOW_MS,
      );
      const hasNewlyMarked = results.some((r) => r.status === 'marked');

      if (!recentlyLogged || hasNewlyMarked) {
        const historyEntry = buildWatchHistoryEntry(episode, results, now);
        await appendWatchHistoryEntry(historyEntry);
        historyAppended = true;
      }
    } catch (historyErr) {
      console.warn('[WatchCompanion] Failed to persist watch history:', historyErr);
    }

    logSwDebug('sync_completed', {
      episodeKey: episode.episodeKey,
      seriesTitle: episode.seriesTitle ?? null,
      s: episode.seasonNumber ?? null,
      e: episode.episodeNumber ?? null,
      title: episode.title ?? null,
      autoTrackEnabled,
      historyAppended,
      results: results.map((r) => ({
        tracker: r.tracker,
        status: r.status,
        episodeLabel: r.episodeLabel ?? null,
        episodeId: r.episodeId ?? null,
        error: r.error ?? null,
      })),
    });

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
        sender.frameId,
        Number(message.currentTime ?? 0),
        Number(message.duration ?? 0),
        Number(message.progress ?? 0),
        Boolean(message.ended),
        String(message.mediaKey ?? ''),
        typeof message.sourceUrl === 'string' ? message.sourceUrl : undefined,
      );
      sendResponse(response);
    })();
    return true;
  }

  if (message.type === 'DEBUG_LOG') {
    enqueueDebugLog({
      ts: typeof message.ts === 'number' && Number.isFinite(message.ts) ? message.ts : Date.now(),
      source: message.source,
      event: message.event,
      ...(typeof message.url === 'string' ? { url: message.url } : {}),
      ...(message.data && typeof message.data === 'object' ? { data: message.data } : {}),
    });
    sendResponse({ ok: true });
    return false;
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
