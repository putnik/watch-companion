import test from 'node:test';
import assert from 'node:assert/strict';
import {
  QLEVER_SPARQL_ENDPOINT,
  buildLookupCacheKey,
  buildSparqlQuery,
  normalizeExternalIds,
  parseSparqlResponse,
  queryWikidataQLever,
} from '../src/shared/sparql.ts';

test('normalizeExternalIds keeps valid IDs and drops injection attempts', () => {
  const normalized = normalizeExternalIds({
    myshowsId: ' 198 ',
    imdbId: 'TT0465353',
    kinopoiskId: '277541" } ; DROP ALL',
    crunchyrollId: ' gt00361955 ',
    crunchyrollLegacyId: ' A-Wild-Last-Boss-Appeared ',
  });

  assert.deepEqual(normalized, {
    myshowsId: '198',
    imdbId: 'tt0465353',
    crunchyrollId: 'GT00361955',
    crunchyrollLegacyId: 'a-wild-last-boss-appeared',
  });

  const rejected = normalizeExternalIds({
    crunchyrollId: 'GT00361955" . ?x',
    crunchyrollLegacyId: '../evil',
  });
  assert.deepEqual(rejected, {});
});

test('buildLookupCacheKey produces deterministic sorted key', () => {
  const key = buildLookupCacheKey({
    kinopoiskId: '277541',
    imdbId: 'TT0465353',
    myshowsId: '198',
  });
  assert.equal(key, 'ms=198&imdb=tt0465353&kp=277541');

  const crKey = buildLookupCacheKey({
    crunchyrollLegacyId: 'a-wild-last-boss-appeared',
    crunchyrollId: 'gt00361955',
  });
  assert.equal(crKey, 'cr=GT00361955&crl=a-wild-last-boss-appeared');
});

test('buildSparqlQuery uses P12035, P345, P2603 for matching and fetches all output properties including MAL (P4086)', () => {
  const single = buildSparqlQuery({ myshowsId: '198' });
  assert.ok(single);
  assert.match(single, /wdt:P12035 "198"/);
  assert.match(single, /wdt:P4983 \?tmdbTvId/);
  assert.match(single, /wdt:P4947 \?tmdbMovieId/);
  assert.match(single, /wdt:P8013 \?traktId/);
  assert.match(single, /wdt:P4086 \?malId/);
  // MAL (P4086) is fetched as an optional output link, never as a lookup match branch
  assert.doesNotMatch(single, /wdt:P4086 "/);

  const multi = buildSparqlQuery({
    myshowsId: '198',
    imdbId: 'tt0465353',
    kinopoiskId: '277541',
  });
  assert.ok(multi);
  assert.match(multi, /\bUNION\b/);
  assert.match(multi, /wdt:P12035 "198"/);
  assert.match(multi, /BIND\("1:myshows" AS \?matchKey\)/);
  assert.match(multi, /wdt:P345 "tt0465353"/);
  assert.match(multi, /BIND\("2:imdb" AS \?matchKey\)/);
  assert.match(multi, /wdt:P2603 "277541"/);
  assert.match(multi, /BIND\("3:kinopoisk" AS \?matchKey\)/);
  assert.match(multi, /GROUP BY \?item/);
  assert.match(multi, /ORDER BY \?matchedBy/);
  assert.match(multi, /wdt:P11330/);
  assert.doesNotMatch(multi, /wdt:P4086 "/);
  assert.doesNotMatch(multi, /P11721/);

  assert.equal(buildSparqlQuery({}), null);
});

test('parseSparqlResponse prioritizes myshows (P12035) > imdb > kinopoisk and resolves Crunchyroll', () => {
  const result = parseSparqlResponse({
    results: {
      bindings: [
        {
          item: { type: 'uri', value: 'http://www.wikidata.org/entity/Q100' },
          matchedBy: { type: 'literal', value: 'imdb' },
          crunchyrollSeries: { type: 'literal', value: 'GG5H5XQX4' },
        },
        {
          item: { type: 'uri', value: 'http://www.wikidata.org/entity/Q200' },
          matchedBy: { type: 'literal', value: 'myshows' },
        },
      ],
    },
  });

  assert.deepEqual(result, {
    entityKind: 'title',
    wikidataId: 'Q200',
    wikidataUrl: 'https://www.wikidata.org/wiki/Q200',
    myshowsId: null,
    myshowsUrl: null,
    crunchyrollId: 'GG5H5XQX4',
    crunchyrollUrl: 'https://www.crunchyroll.com/series/GG5H5XQX4',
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
    letterboxdId: null,
    letterboxdUrl: null,
    rottenTomatoesId: null,
    rottenTomatoesUrl: null,
    metacriticId: null,
    metacriticUrl: null,
    tvGuideId: null,
    tvGuideMovieId: null,
    tvGuideUrl: null,
    tvmazeId: null,
    tvmazeUrl: null,
    malId: null,
    malUrl: null,
    matchedBy: 'myshows',
  });
});

test('buildSparqlQuery builds Crunchyroll P11330 + P4110 lookup with MyShows, IMDb, Kinopoisk, TMDB, Trakt, MAL', () => {
  const query = buildSparqlQuery({
    crunchyrollId: 'GT00361955',
    crunchyrollLegacyId: 'a-wild-last-boss-appeared',
  });
  assert.ok(query);
  assert.match(query, /wdt:P11330 "GT00361955"/);
  assert.match(query, /wdt:P4110 "a-wild-last-boss-appeared"/);
  assert.match(query, /\bUNION\b/);
  assert.match(query, /wdt:P12035 \?myshowsId/);
  assert.match(query, /wdt:P345 \?imdbId/);
  assert.match(query, /wdt:P2603 \?kinopoiskId/);
  assert.match(query, /wdt:P4983 \?tmdbTvId/);
  assert.match(query, /wdt:P4947 \?tmdbMovieId/);
  assert.match(query, /wdt:P8013 \?traktId/);
  assert.match(query, /wdt:P4086 \?malId/);
  assert.match(query, /wdt:P12035 \?parentMyshows/);
  assert.match(query, /wdt:P12035 \?childMyshows/);
});

test('parseSparqlResponse prioritizes crunchyroll (P11330) over legacy (P4110) and resolves all services', () => {
  const direct = parseSparqlResponse({
    results: {
      bindings: [
        {
          item: { type: 'uri', value: 'http://www.wikidata.org/entity/Q999' },
          matchedBy: { type: 'literal', value: 'crunchyrollLegacy' },
        },
        {
          item: { type: 'uri', value: 'http://www.wikidata.org/entity/Q888' },
          matchedBy: { type: 'literal', value: 'crunchyroll' },
          myshowsId: { type: 'literal', value: '88123' },
          imdbId: { type: 'literal', value: 'TT33123456' },
          kinopoiskId: { type: 'literal', value: '5544332' },
          tmdbTvId: { type: 'literal', value: '240411' },
          tmdbMovieId: { type: 'literal', value: '999999' },
          traktId: { type: 'literal', value: 'shows/a-wild-last-boss-appeared' },
          malId: { type: 'literal', value: '59643' },
        },
      ],
    },
  });

  assert.deepEqual(direct, {
    entityKind: 'title',
    wikidataId: 'Q888',
    wikidataUrl: 'https://www.wikidata.org/wiki/Q888',
    myshowsId: '88123',
    myshowsUrl: 'https://myshows.me/view/88123/',
    crunchyrollId: null,
    crunchyrollUrl: null,
    disneyPlusId: null,
    disneyPlusUrl: null,
    okkoId: null,
    okkoUrl: null,
    plexId: null,
    plexUrl: null,
    imdbId: 'tt33123456',
    imdbUrl: 'https://www.imdb.com/title/tt33123456/',
    kinopoiskId: '5544332',
    kinopoiskUrl: 'https://www.kinopoisk.ru/film/5544332/',
    tmdbId: '240411',
    tmdbUrl: 'https://www.themoviedb.org/tv/240411',
    traktId: 'shows/a-wild-last-boss-appeared',
    traktMovieId: null,
    traktUrl: 'https://trakt.tv/shows/a-wild-last-boss-appeared',
    letterboxdId: null,
    letterboxdUrl: null,
    rottenTomatoesId: null,
    rottenTomatoesUrl: null,
    metacriticId: null,
    metacriticUrl: null,
    tvGuideId: null,
    tvGuideMovieId: null,
    tvGuideUrl: null,
    tvmazeId: null,
    tvmazeUrl: null,
    malId: '59643',
    malUrl: 'https://myanimelist.net/anime/59643',
    matchedBy: 'crunchyroll',
  });

  const fromParentAndMovieTmdb = parseSparqlResponse({
    results: {
      bindings: [
        {
          item: { type: 'uri', value: 'http://www.wikidata.org/entity/Q777' },
          matchedBy: { type: 'literal', value: 'crunchyroll' },
          parentMyshows: { type: 'literal', value: '45678' },
          parentTmdbMovie: { type: 'literal', value: '129' },
          parentTrakt: { type: 'literal', value: 'movies/spirited-away-2001' },
        },
      ],
    },
  });
  assert.equal(fromParentAndMovieTmdb.myshowsId, '45678');
  assert.equal(fromParentAndMovieTmdb.myshowsUrl, 'https://myshows.me/view/45678/');
  assert.equal(fromParentAndMovieTmdb.tmdbId, '129');
  assert.equal(fromParentAndMovieTmdb.tmdbUrl, 'https://www.themoviedb.org/movie/129');
  assert.equal(fromParentAndMovieTmdb.traktUrl, 'https://trakt.tv/movies/spirited-away-2001');

  const fromChild = parseSparqlResponse({
    results: {
      bindings: [
        {
          item: { type: 'uri', value: 'http://www.wikidata.org/entity/Q666' },
          matchedBy: { type: 'literal', value: 'crunchyroll' },
          childMyshows: { type: 'literal', value: '98765' },
          childImdb: { type: 'literal', value: 'tt0987654' },
          childKinopoisk: { type: 'literal', value: '112233' },
        },
      ],
    },
  });
  assert.equal(fromChild.myshowsUrl, 'https://myshows.me/view/98765/');
  assert.equal(fromChild.imdbUrl, 'https://www.imdb.com/title/tt0987654/');
  assert.equal(fromChild.kinopoiskUrl, 'https://www.kinopoisk.ru/film/112233/');
});

test('parseSparqlResponse keeps matchedBy as myshows when same item matches both P12035 and IMDb', () => {
  const result = parseSparqlResponse({
    results: {
      bindings: [
        {
          item: { type: 'uri', value: 'http://www.wikidata.org/entity/Q1079' },
          matchedBy: { type: 'literal', value: 'imdb' },
        },
        {
          item: { type: 'uri', value: 'http://www.wikidata.org/entity/Q1079' },
          matchedBy: { type: 'literal', value: 'myshows' },
        },
      ],
    },
  });

  assert.equal(result.wikidataId, 'Q1079');
  assert.equal(result.matchedBy, 'myshows');

  const prefixed = parseSparqlResponse({
    results: {
      bindings: [
        {
          item: { type: 'uri', value: 'http://www.wikidata.org/entity/Q105751950' },
          matchedBy: { type: 'literal', value: '1:myshows' },
          myshowsId: { type: 'literal', value: '79947' },
          imdbId: { type: 'literal', value: 'tt14115938' },
          kinopoiskId: { type: 'literal', value: '4901749' },
        },
      ],
    },
  });

  assert.equal(prefixed.wikidataId, 'Q105751950');
  assert.equal(prefixed.matchedBy, 'myshows');
  assert.equal(prefixed.myshowsId, '79947');
});

test('parseSparqlResponse falls back to parent series P11330 and legacy P4110', () => {
  const fromParent = parseSparqlResponse({
    results: {
      bindings: [
        {
          item: { type: 'uri', value: 'http://www.wikidata.org/entity/Q130377145' },
          matchedBy: { type: 'literal', value: 'imdb' },
          partOfCrunchyroll: { type: 'literal', value: 'GG5H5XQX4' },
        },
      ],
    },
  });
  assert.equal(fromParent.crunchyrollUrl, 'https://www.crunchyroll.com/series/GG5H5XQX4');

  const fromLegacy = parseSparqlResponse({
    results: {
      bindings: [
        {
          item: { type: 'uri', value: 'http://www.wikidata.org/entity/Q555' },
          matchedBy: { type: 'literal', value: 'kinopoisk' },
          crunchyrollLegacy: { type: 'literal', value: 'attack-on-titan' },
        },
      ],
    },
  });
  assert.equal(fromLegacy.crunchyrollUrl, 'https://www.crunchyroll.com/attack-on-titan');
});

test('parseSparqlResponse handles empty bindings and rejects malformed JSON', () => {
  const empty = parseSparqlResponse({ results: { bindings: [] } });
  assert.equal(empty.wikidataId, null);
  assert.equal(empty.crunchyrollUrl, null);

  assert.throws(() => parseSparqlResponse({}), /Malformed SPARQL response/);
});

test('queryWikidataQLever calls QLever endpoint and throws on non-OK HTTP status', async () => {
  let calledUrl = '';
  let acceptHeader = '';

  const mockFetch = (async (input: string | URL | Request, init?: RequestInit) => {
    calledUrl = String(input);
    acceptHeader = (init?.headers as Record<string, string>)?.Accept ?? '';
    return new Response(
      JSON.stringify({
        results: {
          bindings: [
            {
              item: { type: 'uri', value: 'http://www.wikidata.org/entity/Q1079' },
              matchedBy: { type: 'literal', value: 'imdb' },
            },
          ],
        },
      }),
      { status: 200, headers: { 'Content-Type': 'application/sparql-results+json' } },
    );
  }) as typeof fetch;

  const result = await queryWikidataQLever({ imdbId: 'tt0903747' }, mockFetch);
  assert.ok(calledUrl.startsWith(QLEVER_SPARQL_ENDPOINT));
  assert.equal(acceptHeader, 'application/sparql-results+json');
  assert.equal(result.wikidataId, 'Q1079');
  assert.equal(result.matchedBy, 'imdb');

  const failingFetch = (async () =>
    new Response('Service Unavailable', { status: 503, statusText: 'Service Unavailable' })) as typeof fetch;

  await assert.rejects(
    () => queryWikidataQLever({ imdbId: 'tt0903747' }, failingFetch),
    /QLever HTTP 503/,
  );
});
