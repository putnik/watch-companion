import type { CachedLookupEntry, CacheStats, WikidataLookupResult } from './types.ts';

export const CACHE_KEY_NAMESPACE = 'wd_cache:';
export const CACHE_KEY_PREFIX = 'wd_cache:v21:';
export const CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

export interface StorageAreaLike {
  get(keys?: string | string[] | null): Promise<Record<string, unknown>>;
  set(items: Record<string, unknown>): Promise<void>;
  remove(keys: string | string[]): Promise<void>;
}

function getDefaultStorage(): StorageAreaLike {
  return chrome.storage.local;
}

function isCachedLookupEntry(value: unknown): value is CachedLookupEntry {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<CachedLookupEntry>;
  return (
    typeof candidate.cachedAt === 'number' &&
    Number.isFinite(candidate.cachedAt) &&
    candidate.data !== null &&
    typeof candidate.data === 'object'
  );
}

export function toStorageKey(lookupKey: string): string {
  return `${CACHE_KEY_PREFIX}${lookupKey}`;
}

export async function getCachedLookup(
  lookupKey: string,
  now: number = Date.now(),
  storage: StorageAreaLike = getDefaultStorage(),
): Promise<CachedLookupEntry | null> {
  const storageKey = toStorageKey(lookupKey);
  const stored = await storage.get(storageKey);
  const entry = stored[storageKey];

  if (!isCachedLookupEntry(entry)) {
    return null;
  }

  if (now - entry.cachedAt >= CACHE_TTL_MS) {
    await storage.remove(storageKey);
    return null;
  }

  return entry;
}

export async function setCachedLookup(
  lookupKey: string,
  data: WikidataLookupResult,
  now: number = Date.now(),
  storage: StorageAreaLike = getDefaultStorage(),
): Promise<CachedLookupEntry> {
  const storageKey = toStorageKey(lookupKey);
  const entry: CachedLookupEntry = { data, cachedAt: now };
  await storage.set({ [storageKey]: entry });
  return entry;
}

export async function pruneExpiredCache(
  now: number = Date.now(),
  storage: StorageAreaLike = getDefaultStorage(),
): Promise<number> {
  const all = await storage.get(null);
  const expiredKeys: string[] = [];

  for (const [key, value] of Object.entries(all)) {
    if (!key.startsWith(CACHE_KEY_NAMESPACE)) continue;
    if (!key.startsWith(CACHE_KEY_PREFIX) || !isCachedLookupEntry(value) || now - value.cachedAt >= CACHE_TTL_MS) {
      expiredKeys.push(key);
    }
  }

  if (expiredKeys.length > 0) {
    await storage.remove(expiredKeys);
  }

  return expiredKeys.length;
}

export async function clearLookupCache(
  storage: StorageAreaLike = getDefaultStorage(),
): Promise<number> {
  const all = await storage.get(null);
  const cacheKeys = Object.keys(all).filter((key) => key.startsWith(CACHE_KEY_NAMESPACE));
  if (cacheKeys.length > 0) {
    await storage.remove(cacheKeys);
  }
  return cacheKeys.length;
}

export async function getCacheStats(
  now: number = Date.now(),
  storage: StorageAreaLike = getDefaultStorage(),
): Promise<CacheStats> {
  const all = await storage.get(null);
  let total = 0;
  let valid = 0;
  let expired = 0;

  for (const [key, value] of Object.entries(all)) {
    if (!key.startsWith(CACHE_KEY_PREFIX)) continue;
    total++;
    if (isCachedLookupEntry(value) && now - value.cachedAt < CACHE_TTL_MS) {
      valid++;
    } else {
      expired++;
    }
  }

  return { total, valid, expired };
}
