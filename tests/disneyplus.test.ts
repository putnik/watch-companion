import test from 'node:test';
import assert from 'node:assert/strict';
import { createMyShowsTracker, MYSHOWS_RPC_ENDPOINT, MYSHOWS_SESSION_ENDPOINT } from '../src/background/trackers/myshows.ts';
import { syncWatchedEpisode } from '../src/background/trackers/index.ts';
import {
  captureDisneyPlusPlayDomSnapshot,
  extractDisneyPlusApiMetadata,
  extractDisneyPlusWatchEpisode,
  parseDisneyPlusPlayPath,
  recordDisneyPlusApiMetadata,
  rememberDisneyPlusBrowseContext,
  resetDisneyPlusWatchState,
} from '../src/content/cinemas/disneyplus-watch.ts';
import {
  cleanDisneyPlusDocumentTitle,
  findDisneyPlusInjectionTarget,
  isDisneyPlusHostname,
  parseDisneyPlusPath,
} from '../src/content/disneyplus.ts';
import { buildDisneyPlusLinkDescriptors, buildLinkDescriptors } from '../src/content/ui.ts';
import type { StorageAreaLike } from '../src/shared/cache.ts';
import { matchEpisode, parseEpisodeHeading } from '../src/shared/episode-matcher.ts';
import { buildWatchHistoryEntry } from '../src/shared/history.ts';
import {
  EMPTY_LOOKUP_RESULT,
  buildLookupCacheKey,
  buildSparqlQuery,
  normalizeExternalIds,
  parseSparqlResponse,
} from '../src/shared/sparql.ts';
import {
  buildDisneyPlusBrowseUrl,
  buildDisneyPlusMovieUrl,
  buildDisneyPlusSearchUrl,
  buildDisneyPlusSeriesUrl,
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

test('Disney+ hostname, browse paths, play paths, document titles, and URL builders', () => {
  assert.equal(isDisneyPlusHostname('www.disneyplus.com'), true);
  assert.equal(isDisneyPlusHostname('disneyplus.com'), true);
  assert.equal(isDisneyPlusHostname('evildisneyplus.com'), false);

  assert.deepEqual(
    parseDisneyPlusPath('/browse/entity-6e31f304-024a-41a2-97a5-5a7ced0345a8'),
    {
      kind: 'browse',
      entityId: 'entity-6e31f304-024a-41a2-97a5-5a7ced0345a8',
    },
  );
  assert.deepEqual(
    parseDisneyPlusPath('/en-gb/browse/entity-6E31F304-024A-41A2-97A5-5A7CED0345A8/'),
    {
      kind: 'browse',
      locale: 'en-gb',
      entityId: 'entity-6e31f304-024a-41a2-97a5-5a7ced0345a8',
    },
  );
  assert.deepEqual(parseDisneyPlusPath('/series/jessica-jones/4Pf3l5x'), {
    kind: 'series',
    legacySeriesId: '4Pf3l5x',
    slug: 'jessica-jones',
  });
  assert.deepEqual(parseDisneyPlusPath('/en-us/movies/wd/1Q2w3E'), {
    kind: 'movie',
    locale: 'en-us',
    legacyMovieId: '1Q2w3E',
  });
  assert.equal(parseDisneyPlusPath('/browse/home'), null);
  assert.equal(parseDisneyPlusPath('/browse/search'), null);
  assert.equal(parseDisneyPlusPath('/browse/watchlist'), null);
  assert.equal(parseDisneyPlusPath('/play/801a523e-1044-4c29-8252-aac803432260'), null);

  assert.deepEqual(parseDisneyPlusPlayPath('/play/801a523e-1044-4c29-8252-aac803432260'), {
    playId: '801a523e-1044-4c29-8252-aac803432260',
  });
  assert.deepEqual(parseDisneyPlusPlayPath('/en-gb/play/801A523E-1044-4C29-8252-AAC803432260/'), {
    locale: 'en-gb',
    playId: '801a523e-1044-4c29-8252-aac803432260',
  });
  assert.equal(parseDisneyPlusPlayPath('/browse/entity-6e31f304-024a-41a2-97a5-5a7ced0345a8'), null);

  assert.equal(cleanDisneyPlusDocumentTitle('Watch Jessica Jones | Disney+'), 'Jessica Jones');
  assert.equal(
    cleanDisneyPlusDocumentTitle('Watch Jessica Jones | Full episodes | Disney+'),
    'Jessica Jones',
  );
  assert.equal(cleanDisneyPlusDocumentTitle('Jessica Jones - Disney+'), 'Jessica Jones');
  assert.equal(cleanDisneyPlusDocumentTitle('Disney+'), '');

  assert.equal(
    buildDisneyPlusBrowseUrl('entity-6e31f304-024a-41a2-97a5-5a7ced0345a8'),
    'https://www.disneyplus.com/browse/entity-6e31f304-024a-41a2-97a5-5a7ced0345a8',
  );
  assert.equal(
    buildDisneyPlusSeriesUrl('4Pf3l5x'),
    'https://www.disneyplus.com/series/wd/4Pf3l5x',
  );
  assert.equal(
    buildDisneyPlusMovieUrl('1Q2w3E'),
    'https://www.disneyplus.com/movies/wd/1Q2w3E',
  );
  assert.equal(buildDisneyPlusSearchUrl(), 'https://www.disneyplus.com/browse/search');
});

test('SPARQL supports Disney+ P13902 (browse), P7596 (series), and P7595 (movie) with injection filtering', () => {
  const normalized = normalizeExternalIds({
    disneyPlusId: ' ENTITY-6E31F304-024A-41A2-97A5-5A7CED0345A8 ',
    disneyPlusSeriesId: '4Pf3l5x" ; DROP',
    disneyPlusMovieId: '1Q2w3E',
  });
  assert.deepEqual(normalized, {
    disneyPlusId: 'entity-6e31f304-024a-41a2-97a5-5a7ced0345a8',
    disneyPlusMovieId: '1Q2w3E',
  });

  assert.equal(
    buildLookupCacheKey({ disneyPlusId: 'entity-6e31f304-024a-41a2-97a5-5a7ced0345a8' }),
    'dp=entity-6e31f304-024a-41a2-97a5-5a7ced0345a8',
  );

  const query = buildSparqlQuery({
    disneyPlusId: 'entity-6e31f304-024a-41a2-97a5-5a7ced0345a8',
  });
  assert.ok(query);
  assert.match(query, /wdt:P13902 "entity-6e31f304-024a-41a2-97a5-5a7ced0345a8"/);
  assert.match(query, /BIND\("1:disneyPlus" AS \?matchKey\)/);
  assert.match(query, /wdt:P13902 \?disneyPlusBrowseRaw/);
  assert.match(query, /wdt:P7596 \?disneyPlusSeriesRaw/);
  assert.match(query, /wdt:P7595 \?disneyPlusMovieRaw/);
  assert.match(query, /wdt:P12035 \?myshowsIdRaw/);

  const parsedBrowse = parseSparqlResponse({
    results: {
      bindings: [
        {
          item: { type: 'uri', value: 'http://www.wikidata.org/entity/Q20643655' },
          matchedBy: { type: 'literal', value: '1:disneyPlus' },
          disneyPlusBrowse: {
            type: 'literal',
            value: 'entity-6e31f304-024a-41a2-97a5-5a7ced0345a8',
          },
          myshowsId: { type: 'literal', value: '41345' },
          imdbId: { type: 'literal', value: 'tt2357547' },
        },
      ],
    },
  });
  assert.equal(parsedBrowse.wikidataId, 'Q20643655');
  assert.equal(parsedBrowse.matchedBy, 'disneyPlus');
  assert.equal(parsedBrowse.disneyPlusId, 'entity-6e31f304-024a-41a2-97a5-5a7ced0345a8');
  assert.equal(
    parsedBrowse.disneyPlusUrl,
    'https://www.disneyplus.com/browse/entity-6e31f304-024a-41a2-97a5-5a7ced0345a8',
  );
  assert.equal(parsedBrowse.myshowsUrl, 'https://myshows.me/view/41345/');

  // Legacy P7596 / P7595 fallback when P13902 is absent
  const parsedLegacySeries = parseSparqlResponse({
    results: {
      bindings: [
        {
          item: { type: 'uri', value: 'http://www.wikidata.org/entity/Q20643655' },
          matchedBy: { type: 'literal', value: '1:myshows' },
          disneyPlusSeries: { type: 'literal', value: '4Pf3l5x' },
        },
      ],
    },
  });
  assert.equal(parsedLegacySeries.disneyPlusId, '4Pf3l5x');
  assert.equal(parsedLegacySeries.disneyPlusUrl, 'https://www.disneyplus.com/series/wd/4Pf3l5x');

  const parsedLegacyMovie = parseSparqlResponse({
    results: {
      bindings: [
        {
          item: { type: 'uri', value: 'http://www.wikidata.org/entity/Q171048' },
          matchedBy: { type: 'literal', value: '2:imdb' },
          disneyPlusMovie: { type: 'literal', value: '1Q2w3E' },
        },
      ],
    },
  });
  assert.equal(parsedLegacyMovie.disneyPlusUrl, 'https://www.disneyplus.com/movies/wd/1Q2w3E');
});

test('buildDisneyPlusLinkDescriptors excludes Disney+, shows linked Wikidata, and hides missing anime-only sites for non-anime', () => {
  const jessicaJonesResult = {
    ...EMPTY_LOOKUP_RESULT,
    wikidataId: 'Q20643655',
    wikidataUrl: 'https://www.wikidata.org/wiki/Q20643655',
    myshowsId: '41345',
    myshowsUrl: 'https://myshows.me/view/41345/',
    disneyPlusId: 'entity-6e31f304-024a-41a2-97a5-5a7ced0345a8',
    disneyPlusUrl: 'https://www.disneyplus.com/browse/entity-6e31f304-024a-41a2-97a5-5a7ced0345a8',
    imdbId: 'tt2357547',
    imdbUrl: 'https://www.imdb.com/title/tt2357547/',
    matchedBy: 'disneyPlus' as const,
  };

  // Default sites on non-anime Disney+ show -> Wikidata + MyShows (Disney+ excluded, missing Crunchyroll hidden)
  const nonAnimeLinks = buildDisneyPlusLinkDescriptors(jessicaJonesResult, {
    isAnime: false,
    searchTitle: 'Jessica Jones',
    currentId: 'entity-6e31f304-024a-41a2-97a5-5a7ced0345a8',
  });
  assert.deepEqual(
    nonAnimeLinks.map((l) => ({ kind: l.kind, isMissing: l.isMissing })),
    [
      { kind: 'wikidata', isMissing: false },
      { kind: 'myshows', isMissing: false },
    ],
  );

  // Anime Disney+ show without Crunchyroll link -> still omits Crunchyroll search link (cinema-to-cinema rule)
  const animeMissingCr = buildDisneyPlusLinkDescriptors(jessicaJonesResult, {
    isAnime: true,
    searchTitle: 'Medalist',
    currentId: 'entity-6e31f304-024a-41a2-97a5-5a7ced0345a8',
  });
  assert.deepEqual(
    animeMissingCr.map((l) => l.kind),
    ['wikidata', 'myshows'],
  );

  // Disney+ show WITH linked Crunchyroll -> shows direct Crunchyroll link
  const withLinkedCr = buildDisneyPlusLinkDescriptors(
    {
      ...jessicaJonesResult,
      crunchyrollId: 'GG5H5XQX4',
      crunchyrollUrl: 'https://www.crunchyroll.com/series/GG5H5XQX4',
    },
    {
      isAnime: true,
      searchTitle: 'Frieren',
      currentId: 'entity-6e31f304-024a-41a2-97a5-5a7ced0345a8',
    },
  );
  assert.deepEqual(
    withLinkedCr.map((l) => ({ kind: l.kind, isMissing: l.isMissing })),
    [
      { kind: 'wikidata', isMissing: false },
      { kind: 'myshows', isMissing: false },
      { kind: 'crunchyroll', isMissing: false },
    ],
  );

  // Matched by legacy P7596 -> Wikidata link is gray with P13902 hint
  const legacyMatched = buildDisneyPlusLinkDescriptors(
    {
      ...EMPTY_LOOKUP_RESULT,
      wikidataId: 'Q20643655',
      wikidataUrl: 'https://www.wikidata.org/wiki/Q20643655',
      matchedBy: 'disneyPlusSeries',
    },
    {
      searchTitle: 'Jessica Jones',
      enabledSites: ['wikidata'],
    },
  );
  assert.equal(legacyMatched[0]?.isMissing, true);
  assert.match(legacyMatched[0]?.title ?? '', /P7596.*P13902/);

  // On MyShows, linked Disney+ renders as colored direct link
  const onMyShows = buildLinkDescriptors(jessicaJonesResult, {
    isAnime: false,
    searchTitle: 'Jessica Jones',
    enabledSites: ['wikidata', 'disneyplus'],
  });
  assert.equal(onMyShows[1]?.kind, 'disneyplus');
  assert.equal(onMyShows[1]?.isMissing, false);
  assert.equal(
    onMyShows[1]?.href,
    'https://www.disneyplus.com/browse/entity-6e31f304-024a-41a2-97a5-5a7ced0345a8',
  );
});

test('findDisneyPlusInjectionTarget places links after Watchlist button (unwrapping tooltip container and skipping nav)', () => {
  const navWatchlist = {
    tagName: 'A',
    hidden: false,
    className: '',
    textContent: 'Watchlist',
    getAttribute: (k: string) => (k === 'href' ? '/browse/watchlist' : k === 'aria-label' ? 'Watchlist' : null),
    closest: (sel: string) => (sel.includes('nav') || sel.includes('a[href]') ? {} : null),
    parentElement: null,
    querySelectorAll: () => [],
  };

  const heroActionsBar = {
    tagName: 'DIV',
    hidden: false,
    className: 'hero-actions',
    getAttribute: () => null,
    closest: () => null,
    parentElement: null,
    querySelectorAll: () => [{}, {}], // Play + Watchlist
  };

  const watchlistWrapper = {
    tagName: 'DIV',
    hidden: false,
    className: 'tooltip-wrapper',
    getAttribute: () => null,
    closest: () => null,
    parentElement: heroActionsBar,
    querySelectorAll: () => [{}], // single child button
  };

  const watchlistBtn = {
    tagName: 'BUTTON',
    hidden: false,
    className: 'watchlist-btn',
    textContent: '',
    getAttribute: (k: string) =>
      k === 'data-testid' ? 'watchlist-button' : k === 'aria-label' ? 'Add to Watchlist' : null,
    closest: () => null,
    parentElement: watchlistWrapper,
    querySelectorAll: () => [],
  };

  const mockDoc = {
    querySelector: () => null,
    querySelectorAll(selector: string) {
      if (selector === 'button[data-testid="watchlist-button"]') {
        return [navWatchlist, watchlistBtn];
      }
      return [];
    },
  } as unknown as Document;

  const target = findDisneyPlusInjectionTarget(mockDoc);
  assert.ok(target);
  assert.equal(target.element, heroActionsBar as unknown as HTMLElement);
  assert.equal(target.placement, 'after');
  assert.equal(target.variant, 'block');

  // Watchlist button inside a hero <header data-testid="details-header"> MUST still be matched
  const heroHeaderEl = {
    closest: (sel: string) => (sel === 'main' ? {} : null),
    querySelector: () => null,
  };
  const headerWatchlistBtn = {
    tagName: 'BUTTON',
    hidden: false,
    className: '',
    textContent: 'Watchlist',
    getAttribute: (k: string) => (k === 'aria-label' ? 'Add to Watchlist' : null),
    closest: (sel: string) => (sel === 'header' ? heroHeaderEl : null),
    parentElement: null,
    querySelectorAll: () => [],
  };
  const headerDoc = {
    querySelector: () => null,
    querySelectorAll(selector: string) {
      if (selector === 'button, [role="button"]') return [headerWatchlistBtn];
      return [];
    },
  } as unknown as Document;

  const headerTarget = findDisneyPlusInjectionTarget(headerDoc);
  assert.ok(headerTarget);
  assert.equal(headerTarget.element, headerWatchlistBtn as unknown as HTMLElement);
  assert.equal(headerTarget.placement, 'after');
  assert.equal(headerTarget.variant, 'block');

  // Anonymous Disney+ entity page: places block links on the next line after GET DISNEY+ row,
  // ignoring sticky-signup-cta in nav and toaster-signup-cta in toast.
  const flexRow = {
    tagName: 'DIV',
    hidden: false,
    className: 'flex mt-4',
    getAttribute: () => null,
    closest: () => null,
    parentElement: null,
    querySelectorAll: () => [],
  };
  const ctaUl = {
    tagName: 'UL',
    hidden: false,
    className: 'ps-0 w-auto',
    getAttribute: () => null,
    closest: () => null,
    parentElement: flexRow,
    querySelectorAll: () => [],
  };
  const ctaLi = {
    tagName: 'LI',
    hidden: false,
    className: 'flex flex-col',
    getAttribute: () => null,
    closest: () => null,
    parentElement: ctaUl,
    querySelectorAll: () => [],
  };
  const detailsSignupCta = {
    tagName: 'A',
    hidden: false,
    className: 'rounded-button',
    textContent: 'GET DISNEY+',
    getAttribute: (k: string) =>
      k === 'data-testid' ? 'details-signup-cta' : k === 'href' ? '/en-lt/commerce/plans' : null,
    closest: () => null,
    parentElement: ctaLi,
    querySelectorAll: () => [],
  };
  const anonDoc = {
    querySelector: () => null,
    querySelectorAll(selector: string) {
      if (selector === 'a[data-testid="details-signup-cta"]') return [detailsSignupCta];
      return [];
    },
  } as unknown as Document;

  const anonTarget = findDisneyPlusInjectionTarget(anonDoc);
  assert.ok(anonTarget);
  assert.equal(anonTarget.element, flexRow as unknown as HTMLElement);
  assert.equal(anonTarget.placement, 'after');
  assert.equal(anonTarget.variant, 'block');

  // Anonymous Disney+ bundle comparison view: places block links after "View All Plan Options"
  // even when SELECT plan links pointing to /commerce/plans are also present.
  const selectPlanBtn = {
    tagName: 'A',
    hidden: false,
    className: '',
    textContent: 'SELECT',
    getAttribute: (k: string) => (k === 'href' ? '/commerce/plans' : null),
    closest: () => null,
    parentElement: null,
    querySelectorAll: () => [],
  };
  const viewAllPlansWrapper = {
    tagName: 'P',
    hidden: false,
    className: '',
    textContent: 'View All Plan Options',
    getAttribute: () => null,
    closest: () => null,
    parentElement: null,
    querySelectorAll: () => [{}],
  };
  const viewAllPlansLink = {
    tagName: 'A',
    hidden: false,
    className: '',
    textContent: 'View All Plan Options',
    getAttribute: (k: string) => (k === 'href' ? '/commerce/plans' : null),
    closest: () => null,
    parentElement: viewAllPlansWrapper,
    querySelectorAll: () => [],
  };
  const bundleHero = {
    querySelectorAll(selector: string) {
      if (selector === 'a, button, [role="button"]') return [selectPlanBtn, viewAllPlansLink];
      return [];
    },
  };
  const bundleDoc = {
    querySelector(selector: string) {
      if (selector === '[data-testid="hero"], main') return bundleHero;
      return null;
    },
    querySelectorAll(selector: string) {
      if (selector === '[data-testid="hero"] a[href*="/commerce/plans"]') return [selectPlanBtn];
      return [];
    },
  } as unknown as Document;

  const bundleTarget = findDisneyPlusInjectionTarget(bundleDoc);
  assert.ok(bundleTarget);
  assert.equal(bundleTarget.element, viewAllPlansWrapper as unknown as HTMLElement);
  assert.equal(bundleTarget.placement, 'after');
  assert.equal(bundleTarget.variant, 'block');
});

test('parseEpisodeHeading parses Disney+ subtitle formats (S1:E1, S1 E1, Season 1 Episode 1)', () => {
  assert.deepEqual(parseEpisodeHeading('S1:E1 AKA Ladies Night'), {
    seasonNumber: 1,
    episodeNumber: 1,
    title: 'AKA Ladies Night',
    isSpecial: false,
  });

  assert.deepEqual(parseEpisodeHeading('S1:E1 - AKA Ladies Night'), {
    seasonNumber: 1,
    episodeNumber: 1,
    title: 'AKA Ladies Night',
    isSpecial: false,
  });

  assert.deepEqual(parseEpisodeHeading('S1 E5 AKA The Sandwich Saved Me'), {
    seasonNumber: 1,
    episodeNumber: 5,
    title: 'AKA The Sandwich Saved Me',
    isSpecial: false,
  });

  assert.deepEqual(parseEpisodeHeading('Season 2, Episode 3: AKA Sole Survivor'), {
    seasonNumber: 2,
    episodeNumber: 3,
    title: 'AKA Sole Survivor',
    isSpecial: false,
  });

  assert.deepEqual(parseEpisodeHeading('Сезон 1, Серия 1 — То есть женский вечер'), {
    seasonNumber: 1,
    episodeNumber: 1,
    title: 'То есть женский вечер',
    isSpecial: false,
  });
});

test('extractDisneyPlusApiMetadata parses Explore v1.x entity pages and DMC playback payloads', () => {
  const explorePayload = {
    data: {
      page: {
        id: 'entity-6e31f304-024a-41a2-97a5-5a7ced0345a8',
        visuals: { title: 'Jessica Jones' },
        containers: [
          {
            visuals: { name: 'Season 1' },
            items: [
              {
                id: '801a523e-1044-4c29-8252-aac803432260',
                actions: [
                  {
                    type: 'playback',
                    resourceId: '801a523e-1044-4c29-8252-aac803432260',
                  },
                ],
                visuals: {
                  episodeNumber: '1',
                  episodeTitle: 'AKA Ladies Night',
                  releaseDate: '2015-11-20',
                  durationMs: 3180000,
                },
              },
            ],
          },
        ],
      },
    },
  };

  const fromExplore = extractDisneyPlusApiMetadata(
    explorePayload,
    'https://disney.api.edge.bamgrid.com/explore/v1.18/page/entity-6e31f304-024a-41a2-97a5-5a7ced0345a8',
  );
  assert.deepEqual(fromExplore, [
    {
      playId: '801a523e-1044-4c29-8252-aac803432260',
      entityId: 'entity-6e31f304-024a-41a2-97a5-5a7ced0345a8',
      seriesTitle: 'Jessica Jones',
      seasonNumber: 1,
      episodeNumber: 1,
      title: 'AKA Ladies Night',
      airDate: '2015-11-20',
      durationSeconds: 3180,
    },
  ]);

  const dmcPayload = {
    data: {
      DmcVideo: {
        video: {
          contentId: '801a523e-1044-4c29-8252-aac803432260',
          encodedSeriesId: '4Pf3l5x',
          seasonSequenceNumber: 1,
          episodeSequenceNumber: 1,
          releases: [{ releaseDate: '2015-11-20' }],
          text: {
            title: {
              full: {
                series: { default: { content: 'Jessica Jones' } },
                program: { default: { content: 'AKA Ladies Night' } },
              },
            },
          },
        },
      },
    },
  };

  const fromDmc = extractDisneyPlusApiMetadata(dmcPayload);
  assert.deepEqual(fromDmc, [
    {
      playId: '801a523e-1044-4c29-8252-aac803432260',
      legacySeriesId: '4Pf3l5x',
      seriesTitle: 'Jessica Jones',
      seasonNumber: 1,
      episodeNumber: 1,
      title: 'AKA Ladies Night',
      airDate: '2015-11-20',
    },
  ]);
});

test('extractDisneyPlusWatchEpisode reads Shadow DOM, caches snapshot, guards browse fallback, and syncs to MyShows', async () => {
  resetDisneyPlusWatchState();

  const playUrl = new URL('https://www.disneyplus.com/play/801a523e-1044-4c29-8252-aac803432260');

  // 1. Browse page remembered, then user navigates to /play/ with Shadow DOM player overlay
  const browseDoc = {
    querySelectorAll: () => [],
  } as unknown as Document;
  rememberDisneyPlusBrowseContext(
    browseDoc,
    'entity-6e31f304-024a-41a2-97a5-5a7ced0345a8',
    'Jessica Jones',
  );

  const shadowRoot = {
    querySelectorAll(selector: string) {
      if (selector === '.title-field') return [{ textContent: 'Jessica Jones' }];
      if (selector === '.subtitle-field') return [{ textContent: 'S1:E1 AKA Ladies Night' }];
      return [];
    },
  };
  const playerHostEl = { shadowRoot };

  const playDocVisibleOverlay = {
    title: 'Watch Jessica Jones | Disney+',
    querySelectorAll(selector: string) {
      if (selector === '*') return [playerHostEl];
      return [];
    },
  } as unknown as Document;

  // Snapshot captured early while overlay was visible
  captureDisneyPlusPlayDomSnapshot(playDocVisibleOverlay, playUrl);

  // Later at 90%, overlay is hidden/unmounted -> cached snapshot still provides S1:E1 + title!
  const playDocEmptyOverlay = {
    title: 'Watch Jessica Jones | Disney+',
    querySelectorAll: () => [],
  } as unknown as Document;

  const watched = extractDisneyPlusWatchEpisode(playDocEmptyOverlay, playUrl);
  assert.deepEqual(watched, {
    cinema: 'disneyplus',
    episodeKey: 'disneyplus:801a523e-1044-4c29-8252-aac803432260',
    seriesIds: {
      disneyPlusId: 'entity-6e31f304-024a-41a2-97a5-5a7ced0345a8',
    },
    seriesTitle: 'Jessica Jones',
    seasonNumber: 1,
    episodeNumber: 1,
    title: 'AKA Ladies Night',
    slugTitle: null,
    airDate: null,
    isSpecial: false,
    url: 'https://www.disneyplus.com/play/801a523e-1044-4c29-8252-aac803432260',
  });

  // 2. Title mismatch guard: if user jumped to a DIFFERENT show without API metadata, do not reuse Jessica Jones entityId!
  const otherPlayUrl = new URL('https://www.disneyplus.com/play/11111111-2222-3333-4444-555555555555');
  const otherShowDoc = {
    title: 'Watch The Mandalorian | Disney+',
    querySelectorAll: () => [],
  } as unknown as Document;
  assert.equal(extractDisneyPlusWatchEpisode(otherShowDoc, otherPlayUrl), null);

  // 3. When API bridge supplies metadata directly (e.g. cold open from Continue Watching), no browse visit is needed
  resetDisneyPlusWatchState();
  recordDisneyPlusApiMetadata([
    {
      playId: '801a523e-1044-4c29-8252-aac803432260',
      entityId: 'entity-6e31f304-024a-41a2-97a5-5a7ced0345a8',
      seriesTitle: 'Jessica Jones',
      seasonNumber: 1,
      episodeNumber: 1,
      title: 'AKA Ladies Night',
      airDate: '2015-11-20',
    },
  ]);

  const fromApi = extractDisneyPlusWatchEpisode(playDocEmptyOverlay, playUrl);
  assert.ok(fromApi);
  assert.equal(fromApi.seriesIds.disneyPlusId, 'entity-6e31f304-024a-41a2-97a5-5a7ced0345a8');
  assert.equal(fromApi.airDate, '2015-11-20');

  // 4. End-to-end match + MyShows tracking + watch history entry
  const match = matchEpisode(fromApi, [
    {
      id: '500001',
      seasonNumber: 1,
      episodeNumber: 1,
      title: 'AKA Ladies Night',
      airDates: ['2015-11-20'],
      isSpecial: false,
      url: 'https://myshows.me/view/episode/500001/',
    },
    {
      id: '500002',
      seasonNumber: 1,
      episodeNumber: 2,
      title: 'AKA Crush Syndrome',
      airDates: ['2015-11-20'],
      isSpecial: false,
      url: 'https://myshows.me/view/episode/500002/',
    },
  ]);
  assert.equal(match?.episode.id, '500001');

  const tokenStorage = createMemoryStorage();
  const syncStorage = createMemoryStorage();
  const checkedIds: number[] = [];

  const mockFetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const reqUrl = String(input);
    if (reqUrl === MYSHOWS_SESSION_ENDPOINT) {
      return new Response(JSON.stringify({ token: 'tok-dp' }), { status: 200 });
    }
    assert.equal(reqUrl, MYSHOWS_RPC_ENDPOINT);
    const body = JSON.parse(String(init?.body ?? '{}')) as {
      method: string;
      params: Record<string, unknown>;
    };
    if (body.method === 'shows.GetById') {
      return new Response(
        JSON.stringify({
          jsonrpc: '2.0',
          id: 1,
          result: {
            id: 41345,
            episodes: [
              {
                id: 500001,
                title: 'AKA Ladies Night',
                seasonNumber: 1,
                episodeNumber: 1,
                airDate: '2015-11-20',
              },
            ],
          },
        }),
        { status: 200 },
      );
    }
    if (body.method === 'profile.Episode') {
      return new Response(
        JSON.stringify({ jsonrpc: '2.0', id: 1, result: { id: 500001, watchDate: null } }),
        { status: 200 },
      );
    }
    if (body.method === 'profile.Show') {
      return new Response(
        JSON.stringify({ jsonrpc: '2.0', id: 1, result: { watchStatus: 'watching' } }),
        { status: 200 },
      );
    }
    if (body.method === 'manage.CheckEpisode') {
      checkedIds.push(Number(body.params.id));
      return new Response(JSON.stringify({ jsonrpc: '2.0', id: 1, result: true }), { status: 200 });
    }
    throw new Error(`Unexpected RPC: ${body.method}`);
  }) as typeof fetch;

  const tracker = createMyShowsTracker({ fetchImpl: mockFetch, tokenStorage });
  const results = await syncWatchedEpisode(fromApi, {
    lookupShow: async (ids) => {
      assert.equal(ids.disneyPlusId, 'entity-6e31f304-024a-41a2-97a5-5a7ced0345a8');
      return {
        ...EMPTY_LOOKUP_RESULT,
        wikidataId: 'Q20643655',
        wikidataUrl: 'https://www.wikidata.org/wiki/Q20643655',
        myshowsId: '41345',
        myshowsUrl: 'https://myshows.me/view/41345/',
        disneyPlusId: 'entity-6e31f304-024a-41a2-97a5-5a7ced0345a8',
        disneyPlusUrl:
          'https://www.disneyplus.com/browse/entity-6e31f304-024a-41a2-97a5-5a7ced0345a8',
        matchedBy: 'disneyPlus',
      };
    },
    trackers: [tracker],
    storage: syncStorage,
  });

  assert.deepEqual(checkedIds, [500001]);
  assert.equal(results[0]?.status, 'marked');
  assert.equal(results[0]?.episodeLabel, 'S01E01');

  const historyEntry = buildWatchHistoryEntry(fromApi, results, 1_700_000_000_000);
  assert.equal(historyEntry.cinema, 'disneyplus');
  assert.equal(historyEntry.cinemaLabel, 'Disney+');
  assert.equal(historyEntry.episodeLabel, 'S01E01');
  assert.equal(historyEntry.episodeTitle, 'AKA Ladies Night');
  assert.equal(historyEntry.trackers[0]?.status, 'marked');

  resetDisneyPlusWatchState();
});
