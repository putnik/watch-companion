import type { StorageAreaLike } from './cache.ts';

export const DEBUG_LOGS_STORAGE_KEY = 'wc_debug_logs:v1';
export const DEBUG_LOGS_MAX_ENTRIES = 300;

export type DebugLogSource = 'player' | 'content' | 'sw';

export interface DebugLogEntry {
  ts: number;
  source: DebugLogSource;
  event: string;
  url?: string;
  data?: Record<string, unknown>;
}

function getDefaultStorage(): StorageAreaLike {
  return chrome.storage.local;
}

function isValidDebugLogEntry(value: unknown): value is DebugLogEntry {
  if (!value || typeof value !== 'object') return false;
  const item = value as Partial<DebugLogEntry>;
  return (
    typeof item.ts === 'number' &&
    Number.isFinite(item.ts) &&
    typeof item.source === 'string' &&
    typeof item.event === 'string'
  );
}

export function sanitizeDebugData(
  data: Record<string, unknown> | undefined,
): Record<string, unknown> | undefined {
  if (!data) return undefined;
  try {
    return JSON.parse(JSON.stringify(data)) as Record<string, unknown>;
  } catch {
    return { note: 'unserializable' };
  }
}

export async function getDebugLogs(
  storage: StorageAreaLike = getDefaultStorage(),
): Promise<DebugLogEntry[]> {
  const stored = await storage.get(DEBUG_LOGS_STORAGE_KEY);
  const raw = stored[DEBUG_LOGS_STORAGE_KEY];
  if (!Array.isArray(raw)) {
    return [];
  }
  return raw.filter(isValidDebugLogEntry);
}

export async function appendDebugLogEntry(
  entry: DebugLogEntry,
  storage: StorageAreaLike = getDefaultStorage(),
): Promise<DebugLogEntry[]> {
  const existing = await getDebugLogs(storage);
  const cleanEntry: DebugLogEntry = {
    ts: Number.isFinite(entry.ts) ? entry.ts : Date.now(),
    source: entry.source,
    event: entry.event,
    ...(entry.url ? { url: entry.url.slice(0, 240) } : {}),
    ...(entry.data ? { data: sanitizeDebugData(entry.data) } : {}),
  };
  const next = [...existing, cleanEntry].slice(-DEBUG_LOGS_MAX_ENTRIES);
  await storage.set({ [DEBUG_LOGS_STORAGE_KEY]: next });
  return next;
}

export async function clearDebugLogs(
  storage: StorageAreaLike = getDefaultStorage(),
): Promise<number> {
  const existing = await getDebugLogs(storage);
  await storage.remove(DEBUG_LOGS_STORAGE_KEY);
  return existing.length;
}
