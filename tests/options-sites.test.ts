import assert from 'node:assert/strict';
import test from 'node:test';
import { createSiteCountryFlag, createSiteIcon } from '../src/content/icons.ts';
import { clearLookupCache, type StorageAreaLike } from '../src/shared/cache.ts';
import {
  DEFAULT_ENABLED_SITES,
  DEFAULT_SHOW_MISSING_LINKS,
  DEFAULT_SITE_ORDER,
  SUPPORTED_SITES,
  filterSiteIds,
  getAvailableSiteCountries,
  getShowMissingLinks,
  getSiteCountryMeta,
  getSiteOption,
  moveSelectedSite,
  setShowMissingLinks,
  sortSiteIdsAlphabetically,
  splitSitesBySelection,
} from '../src/shared/settings.ts';

class MockSvgElement {
  readonly tagName: string;
  readonly attrs = new Map<string, string>();
  readonly children: MockSvgElement[] = [];
  textContent = '';

  constructor(tagName: string) {
    this.tagName = tagName;
  }

  setAttribute(name: string, value: string): void {
    this.attrs.set(name, value);
  }

  getAttribute(name: string): string | null {
    return this.attrs.get(name) ?? null;
  }

  appendChild(child: MockSvgElement): MockSvgElement {
    this.children.push(child);
    return child;
  }
}

test('all supported sites define country metadata with global and Russia categories', () => {
  assert.deepEqual(getAvailableSiteCountries(), ['global', 'RU']);

  assert.equal(getSiteOption('okko').country, 'RU');
  assert.equal(getSiteOption('kinopoisk').country, 'RU');
  assert.equal(getSiteOption('myshows').country, 'RU');

  for (const id of [
    'wikidata',
    'crunchyroll',
    'disneyplus',
    'plex',
    'imdb',
    'tmdb',
    'trakt',
    'letterboxd',
    'rottentomatoes',
    'metacritic',
    'tvguide',
    'tvmaze',
    'mal',
  ] as const) {
    assert.equal(getSiteOption(id).country, 'global');
  }

  for (const site of SUPPORTED_SITES) {
    const meta = getSiteCountryMeta(site.country);
    assert.ok(meta.label.length > 0);
    assert.ok(meta.filterLabel.length > 0);
    assert.ok(meta.flag.length > 0);
  }
});

test('splitSitesBySelection and filterSiteIds separate selected/unselected and filter by role & country', () => {
  const { selected, unselected } = splitSitesBySelection(DEFAULT_SITE_ORDER, DEFAULT_ENABLED_SITES);

  assert.deepEqual(selected, [...DEFAULT_ENABLED_SITES]);
  assert.deepEqual(unselected, [
    'imdb',
    'kinopoisk',
    'tmdb',
    'trakt',
    'letterboxd',
    'rottentomatoes',
    'metacritic',
    'tvguide',
    'tvmaze',
    'mal',
  ]);

  assert.deepEqual(filterSiteIds(unselected, { role: 'all', country: 'all' }), unselected);
  assert.deepEqual(filterSiteIds(unselected, { role: 'database' }), [
    'imdb',
    'kinopoisk',
    'tmdb',
    'letterboxd',
    'rottentomatoes',
    'metacritic',
    'tvguide',
    'tvmaze',
  ]);
  assert.deepEqual(filterSiteIds(unselected, { role: 'tracker' }), ['trakt', 'mal']);
  assert.deepEqual(filterSiteIds(unselected, { role: 'cinema' }), []);

  assert.deepEqual(filterSiteIds(unselected, { country: 'RU' }), ['kinopoisk']);
  assert.deepEqual(filterSiteIds(unselected, { country: 'global' }), [
    'imdb',
    'tmdb',
    'trakt',
    'letterboxd',
    'rottentomatoes',
    'metacritic',
    'tvguide',
    'tvmaze',
    'mal',
  ]);
  assert.deepEqual(filterSiteIds(unselected, { role: 'database', country: 'global' }), [
    'imdb',
    'tmdb',
    'letterboxd',
    'rottentomatoes',
    'metacritic',
    'tvguide',
    'tvmaze',
  ]);
  assert.deepEqual(filterSiteIds(unselected, { role: 'tracker', country: 'RU' }), []);
});

test('sortSiteIdsAlphabetically sorts sites by localized label for English and Russian', () => {
  const sample = ['trakt', 'wikidata', 'kinopoisk', 'imdb', 'crunchyroll', 'mal'] as const;

  assert.deepEqual(sortSiteIdsAlphabetically(sample, 'en'), [
    'crunchyroll',
    'imdb',
    'kinopoisk',
    'mal',
    'trakt',
    'wikidata',
  ]);

  assert.deepEqual(sortSiteIdsAlphabetically(sample, 'ru'), [
    'wikidata',
    'kinopoisk',
    'crunchyroll',
    'imdb',
    'mal',
    'trakt',
  ]);
});

test('moveSelectedSite reorders across intervening unselected sites', () => {
  const selected = new Set(['wikidata', 'crunchyroll', 'imdb'] as const);
  const movedUp = moveSelectedSite(DEFAULT_SITE_ORDER, selected, 'imdb', 'up');
  assert.deepEqual(splitSitesBySelection(movedUp, selected).selected, [
    'wikidata',
    'imdb',
    'crunchyroll',
  ]);

  const movedDown = moveSelectedSite(movedUp, selected, 'wikidata', 'down');
  assert.deepEqual(splitSitesBySelection(movedDown, selected).selected, [
    'imdb',
    'wikidata',
    'crunchyroll',
  ]);

  // Moving boundary item or unselected item is a no-op
  assert.deepEqual(moveSelectedSite(movedDown, selected, 'imdb', 'up'), movedDown);
  assert.deepEqual(moveSelectedSite(movedDown, selected, 'crunchyroll', 'down'), movedDown);
  assert.deepEqual(moveSelectedSite(movedDown, selected, 'okko', 'up'), movedDown);
});

test('createSiteIcon and createSiteCountryFlag create valid SVGs for all sites and countries', () => {
  const prevDocument = globalThis.document;
  (globalThis as unknown as { document: { createElementNS: (ns: string, tag: string) => MockSvgElement } }).document =
    {
      createElementNS(_ns: string, tag: string) {
        return new MockSvgElement(tag);
      },
    };

  try {
    for (const site of SUPPORTED_SITES) {
      const icon = createSiteIcon(site.id) as unknown as MockSvgElement;
      assert.equal(icon.tagName, 'svg');
      assert.ok(icon.getAttribute('viewBox'));
      assert.ok(icon.children.length > 0);
    }

    const globalFlag = createSiteCountryFlag('global') as unknown as MockSvgElement;
    assert.equal(globalFlag.tagName, 'svg');
    assert.match(globalFlag.getAttribute('class') ?? '', /options__country-flag--global/);

    const ruFlag1 = createSiteCountryFlag('RU') as unknown as MockSvgElement;
    const ruFlag2 = createSiteCountryFlag('RU') as unknown as MockSvgElement;
    assert.equal(ruFlag1.tagName, 'svg');
    assert.match(ruFlag1.getAttribute('class') ?? '', /options__country-flag--ru/);
    const clip1 = ruFlag1.children[0]?.children[0]?.getAttribute('id');
    const clip2 = ruFlag2.children[0]?.children[0]?.getAttribute('id');
    assert.ok(clip1 && clip2 && clip1 !== clip2);
  } finally {
    (globalThis as unknown as { document: typeof prevDocument }).document = prevDocument;
  }
});

test('showMissingLinks setting defaults to false, persists updates, and survives cache clear', async () => {
  const store = new Map<string, unknown>();
  const storage: StorageAreaLike = {
    async get(keys) {
      if (keys == null) return Object.fromEntries(store.entries());
      const list = Array.isArray(keys) ? keys : [keys];
      const result: Record<string, unknown> = {};
      for (const key of list) {
        if (store.has(key)) result[key] = store.get(key);
      }
      return result;
    },
    async set(items) {
      for (const [k, v] of Object.entries(items)) store.set(k, v);
    },
    async remove(keys) {
      const list = Array.isArray(keys) ? keys : [keys];
      for (const key of list) store.delete(key);
    },
  };

  assert.equal(DEFAULT_SHOW_MISSING_LINKS, false);
  assert.equal(await getShowMissingLinks(storage), false);

  assert.equal(await setShowMissingLinks(true, storage), true);
  assert.equal(await getShowMissingLinks(storage), true);

  await clearLookupCache(storage);
  assert.equal(await getShowMissingLinks(storage), true);

  assert.equal(await setShowMissingLinks(false, storage), false);
  assert.equal(await getShowMissingLinks(storage), false);
});
