import test from 'node:test';
import assert from 'node:assert/strict';
import {
  cleanTmdbDocumentTitle,
  detectTmdbAnime,
  extractTmdbPageContext,
  extractTmdbSearchTitle,
  findTmdbInjectionTarget,
  humanizeTmdbSlug,
  isTmdbHostname,
  parseTmdbPath,
} from '../src/content/tmdb.ts';
import { buildTmdbLinkDescriptors, hasRenderedTmdbSignature } from '../src/content/ui.ts';
import { getSitesForHost } from '../src/shared/settings.ts';
import {
  EMPTY_LOOKUP_RESULT,
  buildLookupCacheKey,
  buildSparqlQuery,
  normalizeExternalIds,
  parseSparqlResponse,
} from '../src/shared/sparql.ts';

test('TMDB hostname, movie/tv paths, slug humanization, and document title cleaning', () => {
  assert.equal(isTmdbHostname('www.themoviedb.org'), true);
  assert.equal(isTmdbHostname('themoviedb.org'), true);
  assert.equal(isTmdbHostname('evilthemoviedb.org'), false);
  assert.equal(isTmdbHostname('imdb.com'), false);

  assert.deepEqual(
    parseTmdbPath('/movie/50619-the-twilight-saga-breaking-dawn-part-1'),
    {
      kind: 'movie',
      tmdbId: '50619',
      slug: 'the-twilight-saga-breaking-dawn-part-1',
    },
  );
  assert.deepEqual(parseTmdbPath('/movie/50619/'), {
    kind: 'movie',
    tmdbId: '50619',
  });
  assert.deepEqual(parseTmdbPath('/tv/1396-breaking-bad'), {
    kind: 'tv',
    tmdbId: '1396',
    slug: 'breaking-bad',
  });
  assert.deepEqual(parseTmdbPath('/tv/209867'), {
    kind: 'tv',
    tmdbId: '209867',
  });

  // Subpages and non-title routes must be ignored
  assert.equal(parseTmdbPath('/movie/50619-the-twilight-saga-breaking-dawn-part-1/cast'), null);
  assert.equal(parseTmdbPath('/movie/50619/reviews'), null);
  assert.equal(parseTmdbPath('/tv/1396-breaking-bad/seasons'), null);
  assert.equal(parseTmdbPath('/tv/1396-breaking-bad/season/1/episode/1'), null);
  assert.equal(parseTmdbPath('/person/12345'), null);
  assert.equal(parseTmdbPath('/collection/33514'), null);
  assert.equal(parseTmdbPath('/'), null);

  assert.equal(
    cleanTmdbDocumentTitle(
      'The Twilight Saga: Breaking Dawn - Part 1 (2011) — The Movie Database (TMDB)',
    ),
    'The Twilight Saga: Breaking Dawn - Part 1',
  );
  assert.equal(
    cleanTmdbDocumentTitle('Breaking Bad (TV Series 2008-2013) — The Movie Database (TMDB)'),
    'Breaking Bad',
  );
  assert.equal(cleanTmdbDocumentTitle('TMDB'), '');
  assert.equal(
    humanizeTmdbSlug('the-twilight-saga-breaking-dawn-part-1'),
    'the twilight saga breaking dawn part 1',
  );
});

test('SPARQL supports TMDB P4947 (movie) and P4983 (tv) lookup with normalization and cache keys', () => {
  const normalized = normalizeExternalIds({
    tmdbMovieId: ' 50619 ',
    tmdbTvId: '1396" ; DROP',
  });
  assert.deepEqual(normalized, { tmdbMovieId: '50619' });

  assert.equal(buildLookupCacheKey({ tmdbMovieId: '50619' }), 'tmdbm=50619');
  assert.equal(buildLookupCacheKey({ tmdbTvId: '1396' }), 'tmdbtv=1396');

  const movieQuery = buildSparqlQuery({ tmdbMovieId: '50619' });
  assert.ok(movieQuery);
  assert.match(movieQuery, /wdt:P4947 "50619"/);
  assert.match(movieQuery, /BIND\("2:tmdbMovie" AS \?matchKey\)/);

  const tvQuery = buildSparqlQuery({ tmdbTvId: '1396' });
  assert.ok(tvQuery);
  assert.match(tvQuery, /wdt:P4983 "1396"/);
  assert.match(tvQuery, /BIND\("2:tmdbTv" AS \?matchKey\)/);

  const parsedMovie = parseSparqlResponse({
    results: {
      bindings: [
        {
          item: { type: 'uri', value: 'http://www.wikidata.org/entity/Q60506' },
          matchedBy: { type: 'literal', value: '2:tmdbMovie' },
          tmdbMovieId: { type: 'literal', value: '50619' },
          imdbId: { type: 'literal', value: 'tt1324999' },
          kinopoiskId: { type: 'literal', value: '432424' },
        },
      ],
    },
  });
  assert.equal(parsedMovie.wikidataId, 'Q60506');
  assert.equal(parsedMovie.matchedBy, 'tmdbMovie');
  assert.equal(parsedMovie.tmdbId, '50619');
  assert.equal(parsedMovie.tmdbUrl, 'https://www.themoviedb.org/movie/50619');
  assert.equal(parsedMovie.imdbUrl, 'https://www.imdb.com/title/tt1324999/');
  assert.equal(parsedMovie.kinopoiskUrl, 'https://www.kinopoisk.ru/film/432424/');

  const parsedTv = parseSparqlResponse({
    results: {
      bindings: [
        {
          item: { type: 'uri', value: 'http://www.wikidata.org/entity/Q1079' },
          matchedBy: { type: 'literal', value: '2:tmdbTv' },
          tmdbTvId: { type: 'literal', value: '1396' },
          myshowsId: { type: 'literal', value: '198' },
        },
      ],
    },
  });
  assert.equal(parsedTv.wikidataId, 'Q1079');
  assert.equal(parsedTv.matchedBy, 'tmdbTv');
  assert.equal(parsedTv.tmdbUrl, 'https://www.themoviedb.org/tv/1396');
  assert.equal(parsedTv.myshowsUrl, 'https://myshows.me/view/198/');
});

test('extractTmdbSearchTitle and detectTmdbAnime extract hero title and detect anime keyword without matching Animation', () => {
  const titleLink = {
    textContent: 'The Twilight Saga: Breaking Dawn - Part 1',
    closest: () => null,
  };
  const docWithHero = {
    title: 'The Twilight Saga: Breaking Dawn - Part 1 (2011) — The Movie Database (TMDB)',
    querySelector(selector: string) {
      if (selector === '#original_header .title h2 a') return titleLink;
      return null;
    },
    querySelectorAll: () => [],
  } as unknown as Document;
  assert.equal(
    extractTmdbSearchTitle(docWithHero, 'the-twilight-saga-breaking-dawn-part-1'),
    'The Twilight Saga: Breaking Dawn - Part 1',
  );

  const animeKeywordLink = {
    getAttribute: (k: string) => (k === 'href' ? '/keyword/210024-anime/tv' : null),
    textContent: 'anime',
    closest: () => null,
  };
  const animeDoc = {
    querySelectorAll(selector: string) {
      if (selector.includes('keywords')) return [animeKeywordLink];
      return [];
    },
  } as unknown as Document;
  assert.equal(detectTmdbAnime(animeDoc), true);

  // Generic Animation genre without anime keyword must NOT trigger anime detection
  const animationGenreLink = {
    getAttribute: (k: string) => (k === 'href' ? '/genre/16-animation/tv' : null),
    textContent: 'Animation',
    closest: () => null,
  };
  const nonAnimeDoc = {
    querySelectorAll(selector: string) {
      if (selector.includes('.genres')) return [animationGenreLink];
      return [];
    },
  } as unknown as Document;
  assert.equal(detectTmdbAnime(nonAnimeDoc), false);
});

test('buildTmdbLinkDescriptors excludes TMDB, handles P4947/P4983 Wikidata state, anime-only sites, and custom order', () => {
  assert.deepEqual(getSitesForHost(['wikidata', 'tmdb', 'imdb', 'kinopoisk'], 'tmdb'), [
    'wikidata',
    'imdb',
    'kinopoisk',
  ]);

  const movieResult = {
    ...EMPTY_LOOKUP_RESULT,
    wikidataId: 'Q60506',
    wikidataUrl: 'https://www.wikidata.org/wiki/Q60506',
    imdbId: 'tt1324999',
    imdbUrl: 'https://www.imdb.com/title/tt1324999/',
    kinopoiskId: '432424',
    kinopoiskUrl: 'https://www.kinopoisk.ru/film/432424/',
    tmdbId: '50619',
    tmdbUrl: 'https://www.themoviedb.org/movie/50619',
    traktId: 'movies/the-twilight-saga-breaking-dawn-part-1-2011',
    traktUrl: 'https://trakt.tv/movies/the-twilight-saga-breaking-dawn-part-1-2011',
    matchedBy: 'tmdbMovie' as const,
  };

  // Default sites on non-anime TMDB movie -> only found links (Wikidata) by default
  const defaults = buildTmdbLinkDescriptors(movieResult, {
    isAnime: false,
    searchTitle: 'The Twilight Saga: Breaking Dawn - Part 1',
    currentId: '50619',
  });
  assert.deepEqual(
    defaults.map((l) => ({ kind: l.kind, isMissing: l.isMissing })),
    [{ kind: 'wikidata', isMissing: false }],
  );

  // With showMissingLinks enabled -> adds gray MyShows, Disney+, Okko, Plex search links; Crunchyroll omitted
  const defaultsWithMissing = buildTmdbLinkDescriptors(movieResult, {
    isAnime: false,
    searchTitle: 'The Twilight Saga: Breaking Dawn - Part 1',
    currentId: '50619',
    showMissingLinks: true,
  });
  assert.deepEqual(
    defaultsWithMissing.map((l) => ({ kind: l.kind, isMissing: l.isMissing })),
    [
      { kind: 'wikidata', isMissing: false },
      { kind: 'myshows', isMissing: true },
      { kind: 'disneyplus', isMissing: true },
      { kind: 'okko', isMissing: true },
      { kind: 'plex', isMissing: true },
    ],
  );

  // Anime TMDB TV show -> includes gray Crunchyroll & MAL when missing and showMissingLinks=true
  const animeMissing = buildTmdbLinkDescriptors(
    {
      ...EMPTY_LOOKUP_RESULT,
      wikidataId: 'Q111',
      wikidataUrl: 'https://www.wikidata.org/wiki/Q111',
      tmdbId: '209867',
      tmdbUrl: 'https://www.themoviedb.org/tv/209867',
      matchedBy: 'tmdbTv',
    },
    {
      isAnime: true,
      searchTitle: "Frieren: Beyond Journey's End",
      currentId: '209867',
      enabledSites: ['wikidata', 'tmdb', 'myshows', 'crunchyroll', 'mal'],
      showMissingLinks: true,
    },
  );
  assert.deepEqual(
    animeMissing.map((l) => ({ kind: l.kind, isMissing: l.isMissing })),
    [
      { kind: 'wikidata', isMissing: false },
      { kind: 'myshows', isMissing: true },
      { kind: 'crunchyroll', isMissing: true },
      { kind: 'mal', isMissing: true },
    ],
  );

  // Custom order with TMDB excluded
  const custom = buildTmdbLinkDescriptors(movieResult, {
    isAnime: false,
    searchTitle: 'The Twilight Saga: Breaking Dawn - Part 1',
    currentId: '50619',
    enabledSites: ['kinopoisk', 'imdb', 'tmdb', 'trakt', 'wikidata'],
  });
  assert.deepEqual(
    custom.map((l) => ({ kind: l.kind, href: l.href, isMissing: l.isMissing })),
    [
      { kind: 'kinopoisk', href: 'https://www.kinopoisk.ru/film/432424/', isMissing: false },
      { kind: 'imdb', href: 'https://www.imdb.com/title/tt1324999/', isMissing: false },
      {
        kind: 'trakt',
        href: 'https://trakt.tv/movies/the-twilight-saga-breaking-dawn-part-1-2011',
        isMissing: false,
      },
      { kind: 'wikidata', href: 'https://www.wikidata.org/wiki/Q60506', isMissing: false },
    ],
  );

  // Only TMDB enabled -> empty
  assert.deepEqual(
    buildTmdbLinkDescriptors(movieResult, {
      searchTitle: 'Test',
      currentId: '50619',
      enabledSites: ['tmdb'],
    }),
    [],
  );
});

test('findTmdbInjectionTarget places links after ul.auto.actions and falls back to .header_info', () => {
  const actionsUl = {
    tagName: 'UL',
    hidden: false,
    className: 'auto actions',
    getAttribute: () => null,
    closest: () => null,
    parentElement: null,
    getBoundingClientRect: () => ({ width: 520, height: 68 }),
  };

  const docWithActions = {
    title: 'The Twilight Saga: Breaking Dawn - Part 1 (2011) — The Movie Database (TMDB)',
    querySelector(selector: string) {
      if (selector === '#original_header .title h2 a') {
        return {
          textContent: 'The Twilight Saga: Breaking Dawn - Part 1',
          closest: () => null,
        };
      }
      return null;
    },
    querySelectorAll(selector: string) {
      if (selector === '#original_header ul.auto.actions') return [actionsUl];
      return [];
    },
  } as unknown as Document;

  const target = findTmdbInjectionTarget(docWithActions);
  assert.ok(target);
  assert.equal(target.element, actionsUl as unknown as HTMLElement);
  assert.equal(target.placement, 'after');
  assert.equal(target.variant, 'block');

  const ctx = extractTmdbPageContext(
    docWithActions,
    '/movie/50619-the-twilight-saga-breaking-dawn-part-1',
    ['wikidata', 'imdb', 'tmdb'],
  );
  assert.ok(ctx);
  assert.equal(ctx.kind, 'movie');
  assert.equal(ctx.tmdbId, '50619');
  assert.deepEqual(ctx.ids, { tmdbMovieId: '50619' });
  assert.equal(ctx.searchTitle, 'The Twilight Saga: Breaking Dawn - Part 1');
  assert.equal(ctx.isAnime, false);

  // Signature check works
  const renderedSibling = {
    dataset: { watchcompanion: 'container', watchcompanionSignature: 'tmdb-sig-1' },
  };
  assert.equal(
    hasRenderedTmdbSignature(
      {
        element: { nextElementSibling: renderedSibling } as unknown as HTMLElement,
        placement: 'after',
        variant: 'block',
      },
      'tmdb-sig-1',
    ),
    true,
  );

  // Fallback to .header_info (placement: 'before') when actions list is absent
  const headerInfoEl = {
    tagName: 'DIV',
    hidden: false,
    className: 'header_info',
    getAttribute: () => null,
    closest: () => null,
    parentElement: null,
    getBoundingClientRect: () => ({ width: 520, height: 180 }),
  };
  const docFallback = {
    querySelector(selector: string) {
      if (selector === '#original_header .header_info') return headerInfoEl;
      return null;
    },
    querySelectorAll: () => [],
  } as unknown as Document;

  const fallbackTarget = findTmdbInjectionTarget(docFallback);
  assert.ok(fallbackTarget);
  assert.equal(fallbackTarget.element, headerInfoEl as unknown as HTMLElement);
  assert.equal(fallbackTarget.placement, 'before');
  assert.equal(fallbackTarget.variant, 'block');
});
