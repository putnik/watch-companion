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

test('all supported sites define country metadata with global, Russia, and international categories', () => {
  const countries = getAvailableSiteCountries();
  assert.equal(countries[0], 'global');
  assert.ok(countries.includes('RU'));
  assert.ok(countries.includes('US'));
  assert.ok(countries.includes('FR'));
  assert.ok(countries.includes('JP'));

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
    assert.match(site.homepage, /^https?:\/\/.+/);
  }
});

test('splitSitesBySelection and filterSiteIds separate selected/unselected and filter by role & country', () => {
  const { selected, unselected } = splitSitesBySelection(DEFAULT_SITE_ORDER, DEFAULT_ENABLED_SITES);

  assert.deepEqual(selected, [...DEFAULT_ENABLED_SITES]);
  assert.equal(unselected.length, SUPPORTED_SITES.length - DEFAULT_ENABLED_SITES.length);
  for (const coreUnselected of [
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
    'netflix',
    'filmaffinity',
    'allocine',
  ] as const) {
    assert.ok(unselected.includes(coreUnselected));
  }

  assert.deepEqual(filterSiteIds(unselected, { role: 'all', country: 'all' }), unselected);
  assert.ok(filterSiteIds(unselected, { role: 'database' }).includes('imdb'));
  assert.ok(filterSiteIds(unselected, { role: 'database' }).includes('filmaffinity'));
  assert.ok(filterSiteIds(unselected, { role: 'tracker' }).includes('trakt'));
  assert.ok(filterSiteIds(unselected, { role: 'tracker' }).includes('kinorium'));
  assert.ok(filterSiteIds(unselected, { role: 'cinema' }).includes('netflix'));
  assert.ok(filterSiteIds(unselected, { role: 'cinema' }).includes('primevideo'));

  const ruUnselected = filterSiteIds(unselected, { country: 'RU' });
  assert.ok(ruUnselected.includes('kinopoisk'));
  assert.ok(ruUnselected.includes('afisha'));
  assert.ok(ruUnselected.includes('film_ru'));
  assert.ok(ruUnselected.every((id) => getSiteOption(id).country === 'RU'));

  const globalDbUnselected = filterSiteIds(unselected, { role: 'database', country: 'global' });
  assert.ok(globalDbUnselected.includes('imdb'));
  assert.ok(globalDbUnselected.includes('filmaffinity'));
  assert.ok(
    globalDbUnselected.every(
      (id) => getSiteOption(id).country === 'global' && getSiteOption(id).roles.includes('database'),
    ),
  );
  assert.deepEqual(filterSiteIds(unselected, { role: 'tracker', country: 'RU' }), []);
});

test('filterSiteIds filters by substring across current locale, English name, and site URL', () => {
  const allIds = [...DEFAULT_SITE_ORDER];

  // Whitespace-only query does not filter
  assert.deepEqual(filterSiteIds(allIds, { query: '   ', language: 'en' }), allIds);

  // Current locale (Russian) substring match
  const ruByLocalized = filterSiteIds(allIds, { query: 'кинопоиск', language: 'ru' });
  assert.deepEqual(ruByLocalized, ['kinopoisk']);

  const ruByWikidata = filterSiteIds(allIds, { query: 'Викидан', language: 'ru' });
  assert.deepEqual(ruByWikidata, ['wikidata']);

  // English name still matches when UI language is Russian (case-insensitive + trimmed)
  const ruByEnglish = filterSiteIds(allIds, { query: '  KiNoPoIsK  ', language: 'ru' });
  assert.deepEqual(ruByEnglish, ['kinopoisk']);

  const ruByEnglishExtra = filterSiteIds(allIds, { query: 'swedish film', language: 'ru' });
  assert.deepEqual(ruByEnglishExtra, ['sfdb']);

  // Site URL / domain substring match (core and extra sites)
  assert.deepEqual(filterSiteIds(allIds, { query: 'themoviedb.org', language: 'en' }), ['tmdb']);
  assert.deepEqual(filterSiteIds(allIds, { query: 'myshows.me', language: 'ru' }), ['myshows']);
  assert.deepEqual(filterSiteIds(allIds, { query: 'svenskfilmdatabas.se', language: 'ru' }), [
    'sfdb',
  ]);
  assert.deepEqual(filterSiteIds(allIds, { query: 'KINOPOISK.RU', language: 'en' }), [
    'kinopoisk',
  ]);

  // Combined with role and country filters
  assert.deepEqual(
    filterSiteIds(allIds, { query: 'film.ru', role: 'database', country: 'RU', language: 'en' }),
    ['film_ru'],
  );
  const ruFilmDatabases = filterSiteIds(allIds, {
    query: 'film',
    role: 'database',
    country: 'RU',
    language: 'en',
  });
  assert.ok(ruFilmDatabases.includes('film_ru'));
  assert.ok(ruFilmDatabases.includes('gosfilmofond'));
  assert.ok(
    ruFilmDatabases.every(
      (id) => getSiteOption(id).country === 'RU' && getSiteOption(id).roles.includes('database'),
    ),
  );
  assert.deepEqual(
    filterSiteIds(allIds, { query: 'themoviedb.org', role: 'cinema', language: 'en' }),
    [],
  );

  // Non-matching query
  assert.deepEqual(
    filterSiteIds(allIds, { query: 'no-such-service-xyz', language: 'ru' }),
    [],
  );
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

test('createSiteIcon and createSiteCountryFlag create valid SVGs and Unicode flags for all sites and countries', () => {
  const prevDocument = globalThis.document;
  (
    globalThis as unknown as {
      document: {
        createElement: (tag: string) => MockSvgElement & { className: string };
        createElementNS: (ns: string, tag: string) => MockSvgElement;
      };
    }
  ).document = {
    createElement(tag: string) {
      return Object.assign(new MockSvgElement(tag), { className: '' });
    },
    createElementNS(_ns: string, tag: string) {
      return new MockSvgElement(tag);
    },
  };

  try {
    for (const site of SUPPORTED_SITES) {
      const icon = createSiteIcon(site.id) as unknown as MockSvgElement & {
        src?: string;
        className?: string;
      };
      if (icon.tagName === 'img') {
        assert.ok(icon.src && icon.src.includes('icons/sites/'));
        assert.match(icon.className ?? '', /watchcompanion-provider__icon--favicon/);
      } else {
        assert.equal(icon.tagName, 'svg');
        assert.ok(icon.getAttribute('viewBox'));
        assert.ok(icon.children.length > 0);
      }
    }

    const globalFlag = createSiteCountryFlag('global') as unknown as MockSvgElement;
    assert.equal(globalFlag.tagName, 'svg');
    assert.match(globalFlag.getAttribute('class') ?? '', /options__country-flag--global/);

    const ruFlag = createSiteCountryFlag('RU') as unknown as MockSvgElement & { className: string };
    assert.equal(ruFlag.tagName, 'span');
    assert.match(ruFlag.className, /options__country-flag--ru/);
    assert.equal(ruFlag.textContent, '🇷🇺');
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
