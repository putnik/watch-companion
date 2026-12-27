import type { StorageAreaLike } from './cache.ts';
import { formatEpisodeLabel } from './episode-matcher.ts';
import { getSiteOption } from './settings.ts';
import type {
  TrackerSyncResult,
  WatchHistoryEntry,
  WatchHistoryTrackerEntry,
  WatchedEpisodeInfo,
} from './types.ts';

export const WATCH_HISTORY_STORAGE_KEY = 'wc_watch_history:v1';
export const WATCH_HISTORY_MAX_ENTRIES = 100;

function getDefaultStorage(): StorageAreaLike {
  return chrome.storage.local;
}

function isValidTrackerEntry(value: unknown): value is WatchHistoryTrackerEntry {
  if (!value || typeof value !== 'object') return false;
  const item = value as Partial<WatchHistoryTrackerEntry>;
  return (
    typeof item.tracker === 'string' &&
    typeof item.trackerLabel === 'string' &&
    typeof item.status === 'string'
  );
}

function isValidHistoryEntry(value: unknown): value is WatchHistoryEntry {
  if (!value || typeof value !== 'object') return false;
  const item = value as Partial<WatchHistoryEntry>;
  return (
    typeof item.id === 'string' &&
    typeof item.watchedAt === 'number' &&
    Number.isFinite(item.watchedAt) &&
    typeof item.cinema === 'string' &&
    typeof item.cinemaLabel === 'string' &&
    typeof item.episodeKey === 'string' &&
    typeof item.url === 'string' &&
    Array.isArray(item.trackers) &&
    item.trackers.every(isValidTrackerEntry)
  );
}

export function formatWatchedEpisodeLabel(episode: WatchedEpisodeInfo): string | null {
  const hasSeason =
    typeof episode.seasonNumber === 'number' && Number.isFinite(episode.seasonNumber);
  const hasEpisode =
    typeof episode.episodeNumber === 'number' && Number.isFinite(episode.episodeNumber);

  if (hasSeason && hasEpisode) {
    return formatEpisodeLabel(episode.seasonNumber!, episode.episodeNumber!);
  }
  if (hasEpisode) {
    return `E${episode.episodeNumber}`;
  }
  return null;
}

export function buildWatchHistoryEntry(
  episode: WatchedEpisodeInfo,
  results: readonly TrackerSyncResult[],
  watchedAt: number = Date.now(),
): WatchHistoryEntry {
  const cinemaLabel = getSiteOption(episode.cinema).label;
  const trackers: WatchHistoryTrackerEntry[] = [];

  for (const res of results) {
    if (res.status === 'not_linked' || res.status === 'disabled') {
      continue;
    }

    const url = res.episodeUrl || res.showUrl;
    trackers.push({
      tracker: res.tracker,
      trackerLabel: res.trackerLabel,
      status: res.status,
      ...(res.episodeId ? { episodeId: res.episodeId } : {}),
      ...(res.episodeLabel ? { episodeLabel: res.episodeLabel } : {}),
      ...(res.episodeTitle ? { episodeTitle: res.episodeTitle } : {}),
      ...(url ? { url } : {}),
      ...(res.error ? { error: res.error } : {}),
    });
  }

  return {
    id: `${watchedAt}:${episode.episodeKey}:${Math.random().toString(36).slice(2, 8)}`,
    watchedAt,
    cinema: episode.cinema,
    cinemaLabel,
    episodeKey: episode.episodeKey,
    seriesTitle: episode.seriesTitle ?? null,
    episodeLabel: formatWatchedEpisodeLabel(episode),
    episodeTitle: episode.title ?? episode.slugTitle ?? null,
    url: episode.url,
    trackers,
  };
}

export async function getWatchHistory(
  storage: StorageAreaLike = getDefaultStorage(),
): Promise<WatchHistoryEntry[]> {
  const stored = await storage.get(WATCH_HISTORY_STORAGE_KEY);
  const raw = stored[WATCH_HISTORY_STORAGE_KEY];
  if (!Array.isArray(raw)) {
    return [];
  }
  return raw.filter(isValidHistoryEntry);
}

export async function appendWatchHistoryEntry(
  entry: WatchHistoryEntry,
  storage: StorageAreaLike = getDefaultStorage(),
): Promise<WatchHistoryEntry[]> {
  const existing = await getWatchHistory(storage);
  const next = [entry, ...existing].slice(0, WATCH_HISTORY_MAX_ENTRIES);
  await storage.set({ [WATCH_HISTORY_STORAGE_KEY]: next });
  return next;
}

export async function clearWatchHistory(
  storage: StorageAreaLike = getDefaultStorage(),
): Promise<number> {
  const existing = await getWatchHistory(storage);
  await storage.remove(WATCH_HISTORY_STORAGE_KEY);
  return existing.length;
}
