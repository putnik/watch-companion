import type { StorageAreaLike } from './cache.ts';
import type { TrackerId } from './types.ts';

export const SYNCED_EPISODES_STORAGE_KEY = 'wc_synced_episodes:v1';
export const SYNCED_EPISODES_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
export const SYNCED_EPISODES_MAX_ENTRIES = 300;

export interface SyncedEpisodeRecord {
  tracker: TrackerId;
  episodeKey: string;
  trackerEpisodeId: string;
  syncedAt: number;
  episodeTitle?: string;
  episodeLabel?: string;
  episodeUrl?: string;
  showUrl?: string;
}

type SyncedEpisodeMap = Record<string, SyncedEpisodeRecord>;

function getDefaultStorage(): StorageAreaLike {
  return chrome.storage.local;
}

export function buildSyncRecordKey(episodeKey: string, tracker: TrackerId): string {
  return `${tracker}:${episodeKey}`;
}

function isValidRecord(value: unknown): value is SyncedEpisodeRecord {
  if (!value || typeof value !== 'object') return false;
  const r = value as Partial<SyncedEpisodeRecord>;
  return (
    typeof r.tracker === 'string' &&
    typeof r.episodeKey === 'string' &&
    typeof r.trackerEpisodeId === 'string' &&
    typeof r.syncedAt === 'number' &&
    Number.isFinite(r.syncedAt)
  );
}

async function readMap(storage: StorageAreaLike): Promise<SyncedEpisodeMap> {
  const stored = await storage.get(SYNCED_EPISODES_STORAGE_KEY);
  const raw = stored[SYNCED_EPISODES_STORAGE_KEY];
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {};
  }
  const map: SyncedEpisodeMap = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (isValidRecord(v)) {
      map[k] = v;
    }
  }
  return map;
}

export async function getSyncedEpisodeRecord(
  episodeKey: string,
  tracker: TrackerId,
  now: number = Date.now(),
  storage: StorageAreaLike = getDefaultStorage(),
): Promise<SyncedEpisodeRecord | null> {
  const map = await readMap(storage);
  const key = buildSyncRecordKey(episodeKey, tracker);
  const record = map[key];
  if (!record) return null;
  if (now - record.syncedAt >= SYNCED_EPISODES_TTL_MS) {
    return null;
  }
  return record;
}

export async function saveSyncedEpisodeRecord(
  record: SyncedEpisodeRecord,
  now: number = record.syncedAt,
  storage: StorageAreaLike = getDefaultStorage(),
): Promise<void> {
  const map = await readMap(storage);
  const key = buildSyncRecordKey(record.episodeKey, record.tracker);
  map[key] = record;

  // Prune expired and enforce max size (keep newest).
  const activeEntries = Object.entries(map).filter(
    ([, entry]) => now - entry.syncedAt < SYNCED_EPISODES_TTL_MS,
  );
  activeEntries.sort((a, b) => b[1].syncedAt - a[1].syncedAt);
  const trimmed = Object.fromEntries(activeEntries.slice(0, SYNCED_EPISODES_MAX_ENTRIES));

  await storage.set({ [SYNCED_EPISODES_STORAGE_KEY]: trimmed });
}
