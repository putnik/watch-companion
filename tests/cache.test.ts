import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CACHE_TTL_MS,
  clearLookupCache,
  getCachedLookup,
  getCacheStats,
  pruneExpiredCache,
  setCachedLookup,
  type StorageAreaLike,
} from '../src/shared/cache.ts';
import type { WikidataLookupResult } from '../src/shared/types.ts';

function createMemoryStorage(): StorageAreaLike & { store: Map<string, unknown> } {
  const store = new Map<string, unknown>();
  return {
    store,
    async get(keys?: string | string[] | null) {
      if (keys == null) {
        return Object.fromEntries(store.entries());
      }
      const list = Array.isArray(keys) ? keys : [keys];
      const out: Record<string, unknown> = {};
      for (const k of list) {
        if (store.has(k)) out[k] = store.get(k);
      }
      return out;
    },
    async set(items: Record<string, unknown>) {
      for (const [k, v] of Object.entries(items)) {
        store.set(k, v);
      }
    },
    async remove(keys: string | string[]) {
      const list = Array.isArray(keys) ? keys : [keys];
      for (const k of list) {
        store.delete(k);
      }
    },
  };
}

const sampleResult: WikidataLookupResult = {
  wikidataId: 'Q1079',
  wikidataUrl: 'https://www.wikidata.org/wiki/Q1079',
  myshowsId: null,
  myshowsUrl: null,
  crunchyrollId: null,
  crunchyrollUrl: null,
  disneyPlusId: null,
  disneyPlusUrl: null,
  okkoId: null,
  okkoUrl: null,
  plexId: null,
  plexUrl: null,
  imdbId: null,
  imdbUrl: null,
  kinopoiskId: null,
  kinopoiskUrl: null,
  tmdbId: null,
  tmdbUrl: null,
  traktId: null,
  traktMovieId: null,
  traktUrl: null,
  malId: null,
  malUrl: null,
  matchedBy: 'imdb',
};

test('caches successful lookup for 24 hours and expires after TTL', async () => {
  const storage = createMemoryStorage();
  const t0 = 1_700_000_000_000;

  await setCachedLookup('imdb=tt0903747', sampleResult, t0, storage);

  const hit = await getCachedLookup('imdb=tt0903747', t0 + CACHE_TTL_MS - 1, storage);
  assert.ok(hit);
  assert.equal(hit.data.wikidataId, 'Q1079');

  const expired = await getCachedLookup('imdb=tt0903747', t0 + CACHE_TTL_MS, storage);
  assert.equal(expired, null);
  assert.equal(storage.store.size, 0);
});

test('pruneExpiredCache and clearLookupCache preserve non-cache keys', async () => {
  const storage = createMemoryStorage();
  const t0 = 1_700_000_000_000;

  await storage.set({ userSetting: 'keep-me', 'wd_cache:v1:old': { data: sampleResult, cachedAt: t0 + CACHE_TTL_MS } });
  await setCachedLookup('ms=1', sampleResult, t0, storage);
  await setCachedLookup('ms=2', sampleResult, t0 + CACHE_TTL_MS / 2, storage);

  const checkTime = t0 + CACHE_TTL_MS + 1000;
  const statsBefore = await getCacheStats(checkTime, storage);
  assert.deepEqual(statsBefore, { total: 2, valid: 1, expired: 1 });

  const pruned = await pruneExpiredCache(checkTime, storage);
  assert.equal(pruned, 2);
  assert.equal(storage.store.get('userSetting'), 'keep-me');
  assert.equal(storage.store.has('wd_cache:v1:old'), false);

  const cleared = await clearLookupCache(storage);
  assert.equal(cleared, 1);
  assert.equal(storage.store.get('userSetting'), 'keep-me');
});
