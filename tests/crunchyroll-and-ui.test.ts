import test from 'node:test';
import assert from 'node:assert/strict';
import {
  cleanCrunchyrollDocumentTitle,
  humanizeCrunchyrollSlug,
  isCrunchyrollHostname,
  parseCrunchyrollPath,
} from '../src/content/crunchyroll.ts';
import { buildCrunchyrollLinkDescriptors } from '../src/content/ui.ts';
import { clearLookupCache, type StorageAreaLike } from '../src/shared/cache.ts';
import {
  DEFAULT_ENABLED_SITES,
  DEFAULT_SITE_ORDER,
  getEnabledSites,
  getSiteOrder,
  getSiteSettings,
  getSitesForHost,
  moveSiteRelative,
  normalizeEnabledSites,
  normalizeSiteOrder,
  reorderSiteList,
  setEnabledSites,
  setSiteOrder,
  setSiteSettings,
} from '../src/shared/settings.ts';
import { EMPTY_LOOKUP_RESULT } from '../src/shared/sparql.ts';
import {
  CRUNCHYROLL_SEARCH_MAX_LENGTH,
  buildCrunchyrollSearchUrl,
  buildImdbSearchUrl,
  buildImdbUrl,
  buildKinopoiskSearchUrl,
  buildKinopoiskUrl,
  buildMalSearchUrl,
  buildMalUrl,
  buildMyShowsSearchUrl,
  buildMyShowsUrl,
  buildTmdbMovieUrl,
  buildTmdbSearchUrl,
  buildTmdbTvUrl,
  buildTraktSearchUrl,
  buildTraktUrl,
  truncateCrunchyrollSearchQuery,
} from '../src/shared/urls.ts';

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

test('isCrunchyrollHostname matches crunchyroll.com and subdomains only', () => {
  assert.equal(isCrunchyrollHostname('www.crunchyroll.com'), true);
  assert.equal(isCrunchyrollHostname('crunchyroll.com'), true);
  assert.equal(isCrunchyrollHostname('myshows.me'), false);
  assert.equal(isCrunchyrollHostname('evilcrunchyroll.com'), false);
});

test('parseCrunchyrollPath parses localized and non-localized series URLs', () => {
  assert.deepEqual(
    parseCrunchyrollPath('/ru/series/GT00361955/a-wild-last-boss-appeared'),
    {
      locale: 'ru',
      seriesId: 'GT00361955',
      slug: 'a-wild-last-boss-appeared',
    },
  );

  assert.deepEqual(
    parseCrunchyrollPath('/pt-br/series/gg5h5xqx4/frieren-beyond-journeys-end/'),
    {
      locale: 'pt-br',
      seriesId: 'GG5H5XQX4',
      slug: 'frieren-beyond-journeys-end',
    },
  );

  assert.deepEqual(parseCrunchyrollPath('/series/GT00361955/a-wild-last-boss-appeared'), {
    seriesId: 'GT00361955',
    slug: 'a-wild-last-boss-appeared',
  });

  assert.deepEqual(parseCrunchyrollPath('/series/GT00361955'), {
    seriesId: 'GT00361955',
  });

  assert.equal(parseCrunchyrollPath('/ru/watch/G14U41234/episode-1'), null);
  assert.equal(parseCrunchyrollPath('/ru/series/'), null);
  assert.equal(parseCrunchyrollPath('/ru/series/GT00361955/slug/extra'), null);
  assert.equal(parseCrunchyrollPath('/'), null);
});

test('cleanCrunchyrollDocumentTitle and humanizeCrunchyrollSlug extract clean search terms', () => {
  assert.equal(
    cleanCrunchyrollDocumentTitle('A Wild Last Boss Appeared! - Watch on Crunchyroll'),
    'A Wild Last Boss Appeared!',
  );
  assert.equal(
    cleanCrunchyrollDocumentTitle('A Wild Last Boss Appeared! — смотреть на Crunchyroll'),
    'A Wild Last Boss Appeared!',
  );
  assert.equal(cleanCrunchyrollDocumentTitle('Crunchyroll'), '');
  assert.equal(
    humanizeCrunchyrollSlug('a-wild-last-boss-appeared'),
    'a wild last boss appeared',
  );
});

test('service URL builders create direct and search URLs for all Crunchyroll target sites', () => {
  assert.equal(buildMyShowsUrl('88123'), 'https://myshows.me/view/88123/');
  assert.equal(
    buildMyShowsSearchUrl('A Wild Last Boss Appeared!'),
    'https://myshows.me/search/?q=A+Wild+Last+Boss+Appeared%21',
  );
  assert.equal(buildMyShowsSearchUrl('   '), 'https://myshows.me/search/');

  assert.equal(buildImdbUrl('tt1234567'), 'https://www.imdb.com/title/tt1234567/');
  assert.equal(
    buildImdbSearchUrl('Frieren'),
    'https://www.imdb.com/find/?q=Frieren',
  );

  assert.equal(buildKinopoiskUrl('5544332'), 'https://www.kinopoisk.ru/film/5544332/');
  assert.equal(
    buildKinopoiskSearchUrl('Frieren'),
    'https://www.kinopoisk.ru/index.php?kp_query=Frieren',
  );
  assert.equal(buildKinopoiskSearchUrl(''), 'https://www.kinopoisk.ru/s/');

  assert.equal(buildTmdbTvUrl('240411'), 'https://www.themoviedb.org/tv/240411');
  assert.equal(buildTmdbMovieUrl('129'), 'https://www.themoviedb.org/movie/129');
  assert.equal(
    buildTmdbSearchUrl('Frieren'),
    'https://www.themoviedb.org/search?query=Frieren',
  );

  assert.equal(
    buildTraktUrl('shows/a-wild-last-boss-appeared'),
    'https://trakt.tv/shows/a-wild-last-boss-appeared',
  );
  assert.equal(
    buildTraktSearchUrl('Frieren'),
    'https://trakt.tv/search?query=Frieren',
  );

  assert.equal(buildMalUrl('59643'), 'https://myanimelist.net/anime/59643');
  assert.equal(
    buildMalSearchUrl('A Wild Last Boss Appeared!'),
    'https://myanimelist.net/anime.php?q=A+Wild+Last+Boss+Appeared%21',
  );
});

test('buildCrunchyrollSearchUrl truncates long queries on space boundary within max length', () => {
  assert.equal(CRUNCHYROLL_SEARCH_MAX_LENGTH, 32);

  // Truncates before the cut word instead of leaving "Ce"
  assert.equal(
    truncateCrunchyrollSearchQuery('Cultural Exchange with a Game Centre Girl'),
    'Cultural Exchange with a Game',
  );
  assert.equal(
    buildCrunchyrollSearchUrl('Cultural Exchange with a Game Centre Girl'),
    'https://www.crunchyroll.com/search?q=Cultural+Exchange+with+a+Game',
  );

  // Normalizes extra spaces before checking length and truncating
  assert.equal(
    truncateCrunchyrollSearchQuery('  Cultural   Exchange   with   a   Game   Centre   Girl  '),
    'Cultural Exchange with a Game',
  );

  // Keeps query unchanged when length is <= 32
  const exact32 = 'Cultural Exchange with a Game Ce';
  assert.equal(exact32.length, 32);
  assert.equal(truncateCrunchyrollSearchQuery(exact32), exact32);

  // Keeps a full word that ends right at the 32-char boundary
  assert.equal(
    truncateCrunchyrollSearchQuery('Cultural Exchange with a Game Ce next'),
    'Cultural Exchange with a Game Ce',
  );

  // Falls back to hard slice when a single word exceeds max length
  const longWord = 'Supercalifragilisticexpialidocious';
  assert.equal(truncateCrunchyrollSearchQuery(longWord), longWord.slice(0, 32));
  assert.equal(truncateCrunchyrollSearchQuery(longWord).length, 32);

  // Empty / whitespace query produces bare search URL
  assert.equal(buildCrunchyrollSearchUrl('   '), 'https://www.crunchyroll.com/search');
});

test('global site settings preserve custom order, normalize, filter current host, persist, and survive cache clear', async () => {
  const storage = createMemoryStorage();

  assert.deepEqual(await getEnabledSites(storage), [...DEFAULT_ENABLED_SITES]);
  assert.deepEqual(await getSiteOrder(storage), [...DEFAULT_SITE_ORDER]);
  assert.deepEqual(await getSiteSettings(storage), {
    enabledSites: [...DEFAULT_ENABLED_SITES],
    siteOrder: [...DEFAULT_SITE_ORDER],
  });

  // normalizeEnabledSites preserves user-specified order while deduplicating and dropping unknown IDs
  assert.deepEqual(
    normalizeEnabledSites(['trakt', 'crunchyroll', 'imdb', 'unknown', 'imdb']),
    ['trakt', 'crunchyroll', 'imdb'],
  );
  assert.deepEqual(normalizeEnabledSites([]), []);

  // normalizeSiteOrder preserves custom order and appends any missing sites in default order
  assert.deepEqual(normalizeSiteOrder(['mal', 'trakt', 'unknown', 'mal']), [
    'mal',
    'trakt',
    ...DEFAULT_SITE_ORDER.filter((id) => id !== 'mal' && id !== 'trakt'),
  ]);

  // reorderSiteList and moveSiteRelative move items cleanly without off-by-one shifts
  assert.deepEqual(
    reorderSiteList(DEFAULT_SITE_ORDER, 'crunchyroll', 0).slice(0, 4),
    ['crunchyroll', 'wikidata', 'myshows', 'disneyplus'],
  );
  assert.deepEqual(
    reorderSiteList(DEFAULT_SITE_ORDER, 'wikidata', DEFAULT_SITE_ORDER.length + 10).slice(-2),
    [DEFAULT_SITE_ORDER[DEFAULT_SITE_ORDER.length - 1], 'wikidata'],
  );
  assert.deepEqual(
    moveSiteRelative(DEFAULT_SITE_ORDER, 'wikidata', 'crunchyroll', 'after').slice(0, 4),
    ['myshows', 'crunchyroll', 'wikidata', 'disneyplus'],
  );
  assert.deepEqual(
    moveSiteRelative(DEFAULT_SITE_ORDER, 'mal', 'myshows', 'before').slice(0, 4),
    ['wikidata', 'mal', 'myshows', 'crunchyroll'],
  );

  // getSitesForHost excludes current host while keeping custom order
  assert.deepEqual(getSitesForHost(['crunchyroll', 'myshows', 'wikidata'], 'myshows'), [
    'crunchyroll',
    'wikidata',
  ]);
  assert.deepEqual(getSitesForHost(['myshows', 'crunchyroll', 'wikidata'], 'crunchyroll'), [
    'myshows',
    'wikidata',
  ]);

  // setEnabledSites preserves passed order
  await setEnabledSites(['trakt', 'tmdb', 'crunchyroll', 'wikidata'], storage);
  assert.deepEqual(await getEnabledSites(storage), ['trakt', 'tmdb', 'crunchyroll', 'wikidata']);

  // setSiteSettings persists full order (including disabled sites) and orders enabledSites by it
  const customOrderPrefix = [
    'mal',
    'tmdb',
    'wikidata',
    'trakt',
    'myshows',
    'imdb',
    'crunchyroll',
    'disneyplus',
    'okko',
    'plex',
    'kinopoisk',
    'letterboxd',
    'rottentomatoes',
    'metacritic',
    'tvguide',
    'tvmaze',
  ] as const;
  const customOrder = [
    ...customOrderPrefix,
    ...DEFAULT_SITE_ORDER.filter((id) => !customOrderPrefix.includes(id as (typeof customOrderPrefix)[number])),
  ];
  const saved = await setSiteSettings(
    {
      enabledSites: ['crunchyroll', 'wikidata', 'tmdb'],
      siteOrder: customOrderPrefix,
    },
    storage,
  );
  assert.deepEqual(saved, {
    enabledSites: ['tmdb', 'wikidata', 'crunchyroll'],
    siteOrder: customOrder,
  });
  assert.deepEqual(await getEnabledSites(storage), ['tmdb', 'wikidata', 'crunchyroll']);
  assert.deepEqual(await getSiteSettings(storage), {
    enabledSites: ['tmdb', 'wikidata', 'crunchyroll'],
    siteOrder: customOrder,
  });

  // setSiteOrder reorders existing enabledSites and persists both keys
  const reordered = await setSiteOrder(['crunchyroll', 'tmdb', 'wikidata'], storage);
  assert.deepEqual(reordered.enabledSites, ['crunchyroll', 'tmdb', 'wikidata']);
  assert.deepEqual(await getEnabledSites(storage), ['crunchyroll', 'tmdb', 'wikidata']);

  // Settings (both enabled sites and full order) survive cache clearing
  await clearLookupCache(storage);
  assert.deepEqual(await getEnabledSites(storage), ['crunchyroll', 'tmdb', 'wikidata']);
  assert.equal((await getSiteOrder(storage))[0], 'crunchyroll');

  await setEnabledSites([], storage);
  assert.deepEqual(await getEnabledSites(storage), []);
});

test('buildCrunchyrollLinkDescriptors respects enabledSites, hides Crunchyroll itself, and covers all other sites', () => {
  const fullResult = {
    ...EMPTY_LOOKUP_RESULT,
    wikidataId: 'Q12345',
    wikidataUrl: 'https://www.wikidata.org/wiki/Q12345',
    myshowsId: '88123',
    myshowsUrl: 'https://myshows.me/view/88123/',
    crunchyrollId: 'GT00361955',
    crunchyrollUrl: 'https://www.crunchyroll.com/series/GT00361955',
    imdbId: 'tt33123456',
    imdbUrl: 'https://www.imdb.com/title/tt33123456/',
    kinopoiskId: '5544332',
    kinopoiskUrl: 'https://www.kinopoisk.ru/film/5544332/',
    tmdbId: '240411',
    tmdbUrl: 'https://www.themoviedb.org/tv/240411',
    traktId: 'shows/a-wild-last-boss-appeared',
    traktUrl: 'https://trakt.tv/shows/a-wild-last-boss-appeared',
    malId: '59643',
    malUrl: 'https://myanimelist.net/anime/59643',
    matchedBy: 'crunchyroll' as const,
  };

  // Default sites when Disney+ is not linked -> Wikidata and MyShows only (no missing cinema-to-cinema search link)
  const defaultLinks = buildCrunchyrollLinkDescriptors(fullResult, {
    searchTitle: 'A Wild Last Boss Appeared!',
  });
  assert.deepEqual(
    defaultLinks.map((l) => l.kind),
    ['wikidata', 'myshows'],
  );

  // When Disney+ IS linked in Wikidata -> shown on Crunchyroll as direct link
  const withLinkedDisney = buildCrunchyrollLinkDescriptors(
    {
      ...fullResult,
      disneyPlusId: 'entity-6e31f304-024a-41a2-97a5-5a7ced0345a8',
      disneyPlusUrl: 'https://www.disneyplus.com/browse/entity-6e31f304-024a-41a2-97a5-5a7ced0345a8',
    },
    {
      searchTitle: 'A Wild Last Boss Appeared!',
    },
  );
  assert.deepEqual(
    withLinkedDisney.map((l) => ({ kind: l.kind, isMissing: l.isMissing })),
    [
      { kind: 'wikidata', isMissing: false },
      { kind: 'myshows', isMissing: false },
      { kind: 'disneyplus', isMissing: false },
    ],
  );

  // All 8 sites enabled in custom reversed order -> 7 links in that exact order (Crunchyroll itself excluded)
  const allPresent = buildCrunchyrollLinkDescriptors(fullResult, {
    searchTitle: 'A Wild Last Boss Appeared!',
    enabledSites: ['mal', 'trakt', 'tmdb', 'kinopoisk', 'imdb', 'crunchyroll', 'myshows', 'wikidata'],
  });
  assert.deepEqual(
    allPresent.map((l) => ({ kind: l.kind, href: l.href, isMissing: l.isMissing })),
    [
      { kind: 'mal', href: 'https://myanimelist.net/anime/59643', isMissing: false },
      { kind: 'trakt', href: 'https://trakt.tv/shows/a-wild-last-boss-appeared', isMissing: false },
      { kind: 'tmdb', href: 'https://www.themoviedb.org/tv/240411', isMissing: false },
      { kind: 'kinopoisk', href: 'https://www.kinopoisk.ru/film/5544332/', isMissing: false },
      { kind: 'imdb', href: 'https://www.imdb.com/title/tt33123456/', isMissing: false },
      { kind: 'myshows', href: 'https://myshows.me/view/88123/', isMissing: false },
      { kind: 'wikidata', href: 'https://www.wikidata.org/wiki/Q12345', isMissing: false },
    ],
  );

  // Only Crunchyroll enabled -> nothing shown on Crunchyroll itself
  const onlySelf = buildCrunchyrollLinkDescriptors(fullResult, {
    searchTitle: 'A Wild Last Boss Appeared!',
    enabledSites: ['crunchyroll'],
  });
  assert.deepEqual(onlySelf, []);

  // All sites enabled when nothing found -> empty by default (no gray search links)
  assert.deepEqual(
    buildCrunchyrollLinkDescriptors(
      { ...EMPTY_LOOKUP_RESULT },
      {
        searchTitle: 'A Wild Last Boss Appeared!',
        enabledSites: ['wikidata', 'myshows', 'imdb', 'kinopoisk', 'tmdb', 'trakt', 'mal'],
      },
    ),
    [],
  );

  // When showMissingLinks is enabled and nothing found -> all gray search links
  const allMissing = buildCrunchyrollLinkDescriptors(
    { ...EMPTY_LOOKUP_RESULT },
    {
      searchTitle: 'A Wild Last Boss Appeared!',
      enabledSites: ['wikidata', 'myshows', 'imdb', 'kinopoisk', 'tmdb', 'trakt', 'mal'],
      showMissingLinks: true,
    },
  );
  assert.deepEqual(
    allMissing.map((l) => ({ kind: l.kind, href: l.href, isMissing: l.isMissing })),
    [
      {
        kind: 'wikidata',
        href: 'https://www.wikidata.org/w/index.php?search=A+Wild+Last+Boss+Appeared%21',
        isMissing: true,
      },
      {
        kind: 'myshows',
        href: 'https://myshows.me/search/?q=A+Wild+Last+Boss+Appeared%21',
        isMissing: true,
      },
      {
        kind: 'imdb',
        href: 'https://www.imdb.com/find/?q=A+Wild+Last+Boss+Appeared%21',
        isMissing: true,
      },
      {
        kind: 'kinopoisk',
        href: 'https://www.kinopoisk.ru/index.php?kp_query=A+Wild+Last+Boss+Appeared%21',
        isMissing: true,
      },
      {
        kind: 'tmdb',
        href: 'https://www.themoviedb.org/search?query=A+Wild+Last+Boss+Appeared%21',
        isMissing: true,
      },
      {
        kind: 'trakt',
        href: 'https://trakt.tv/search?query=A+Wild+Last+Boss+Appeared%21',
        isMissing: true,
      },
      {
        kind: 'mal',
        href: 'https://myanimelist.net/anime.php?q=A+Wild+Last+Boss+Appeared%21',
        isMissing: true,
      },
    ],
  );

  // Subset selection (IMDb + Trakt only)
  const subset = buildCrunchyrollLinkDescriptors(fullResult, {
    searchTitle: 'A Wild Last Boss Appeared!',
    enabledSites: ['imdb', 'trakt'],
  });
  assert.deepEqual(
    subset.map((l) => l.kind),
    ['imdb', 'trakt'],
  );

  // Empty selection -> no links at all
  const empty = buildCrunchyrollLinkDescriptors(fullResult, {
    searchTitle: 'A Wild Last Boss Appeared!',
    enabledSites: [],
  });
  assert.deepEqual(empty, []);

  // Legacy P4110 fallback -> gray direct Wikidata link with P11330 hint
  const legacy = buildCrunchyrollLinkDescriptors(
    {
      ...EMPTY_LOOKUP_RESULT,
      wikidataId: 'Q555',
      wikidataUrl: 'https://www.wikidata.org/wiki/Q555',
      matchedBy: 'crunchyrollLegacy',
    },
    {
      searchTitle: 'Attack on Titan',
      enabledSites: ['wikidata'],
    },
  );
  assert.equal(legacy.length, 1);
  assert.equal(legacy[0]?.isMissing, true);
  assert.equal(legacy[0]?.href, 'https://www.wikidata.org/wiki/Q555');
  assert.match(legacy[0]?.title ?? '', /P4110.*P11330/);
});
