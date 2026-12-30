import test from 'node:test';
import assert from 'node:assert/strict';
import {
  cleanTraktDocumentTitle,
  detectTraktAnime,
  extractImdbIdFromUrl,
  extractLetterboxdIdFromUrl,
  extractRottenTomatoesIdFromUrl,
  extractTraktExternalIdsFromLinks,
  extractTraktMovieNumericId,
  extractTraktPageContext,
  extractTraktSearchTitle,
  findTraktInjectionTarget,
  getTraktBridgeMetadata,
  humanizeTraktSlug,
  isTraktDarkSurface,
  isTraktHostname,
  parseTraktPath,
  recordTraktBridgeMetadata,
  resetTraktBridgeState,
} from '../src/content/trakt.ts';
import { extractTraktBridgeMetadataFromPayload } from '../src/content/trakt-bridge.ts';
import {
  buildTraktLinkDescriptors,
  renderTraktWatchCompanionLinks,
} from '../src/content/ui.ts';
import { getSitesForHost } from '../src/shared/settings.ts';
import {
  EMPTY_LOOKUP_RESULT,
  buildLookupCacheKey,
  buildSparqlQuery,
  normalizeExternalIds,
  parseSparqlResponse,
} from '../src/shared/sparql.ts';

interface FakeElement {
  tagName: string;
  id?: string;
  className?: string;
  textContent?: string;
  href?: string;
  hidden?: boolean;
  attrs: Record<string, string>;
  parentElement: FakeElement | null;
  children: FakeElement[];
  getAttribute(name: string): string | null;
  hasAttribute(name: string): boolean;
  closest(selector: string): FakeElement | null;
  querySelector(selector: string): FakeElement | null;
  querySelectorAll(selector: string): FakeElement[];
  getBoundingClientRect(): { width: number; height: number };
}

function matchesSingleToken(el: FakeElement, token: string): boolean {
  const tagMatch = token.match(/^([a-z][a-z0-9]*)/i);
  if (tagMatch && el.tagName.toLowerCase() !== tagMatch[1]!.toLowerCase()) {
    return false;
  }

  const idMatch = token.match(/#([a-z0-9_-]+)/i);
  if (idMatch && el.getAttribute('id') !== idMatch[1]) {
    return false;
  }

  const attrMatches = token.matchAll(
    /\[([a-z0-9_-]+)(?:(\*?=)"([^"]*)"(?:\s+i)?)?\]/gi,
  );
  let matchedAnyAttr = false;
  for (const m of attrMatches) {
    matchedAnyAttr = true;
    const attrName = m[1]!;
    const op = m[2];
    const expected = m[3];
    if (!op) {
      if (!el.hasAttribute(attrName)) return false;
      continue;
    }
    const actual = el.getAttribute(attrName);
    if (actual === null) return false;
    if (op === '=') {
      if (actual.toLowerCase() !== expected!.toLowerCase()) return false;
    } else if (op === '*=') {
      if (!actual.toLowerCase().includes(expected!.toLowerCase())) return false;
    }
  }

  const withoutAttrs = token.replace(/\[[^\]]*\]/g, '');
  const classMatches = withoutAttrs.matchAll(/\.([a-z0-9_-]+)/gi);
  let matchedAnyClass = false;
  for (const m of classMatches) {
    matchedAnyClass = true;
    const classes = (el.className ?? '').split(/\s+/);
    if (!classes.includes(m[1]!)) return false;
  }

  return Boolean(tagMatch || idMatch || matchedAnyAttr || matchedAnyClass);
}

function matchesSimpleSelector(el: FakeElement, selector: string): boolean {
  const parts = selector
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);

  for (const part of parts) {
    const tokens = part.split(/\s+/).filter(Boolean);
    if (tokens.length > 1) {
      const last = tokens[tokens.length - 1]!;
      if (!matchesSingleToken(el, last)) continue;
      let ancestor = el.parentElement;
      let tokenIdx = tokens.length - 2;
      while (ancestor && tokenIdx >= 0) {
        if (matchesSingleToken(ancestor, tokens[tokenIdx]!)) {
          tokenIdx--;
        }
        ancestor = ancestor.parentElement;
      }
      if (tokenIdx < 0) return true;
      continue;
    }

    if (matchesSingleToken(el, part)) return true;
  }

  return false;
}

function createFakeEl(
  tagName: string,
  options: {
    id?: string;
    attrs?: Record<string, string>;
    text?: string;
    className?: string;
    children?: FakeElement[];
    rect?: { width: number; height: number };
    hidden?: boolean;
  } = {},
): FakeElement {
  const attrs: Record<string, string> = { ...(options.attrs ?? {}) };
  if (options.id) {
    attrs.id = options.id;
  }
  if (options.className) {
    attrs.class = options.className;
  }

  const el: FakeElement = {
    tagName: tagName.toUpperCase(),
    id: options.id,
    className: options.className ?? '',
    textContent: options.text ?? '',
    href: attrs.href,
    hidden: options.hidden ?? false,
    attrs,
    parentElement: null,
    children: [],
    getAttribute(name: string) {
      return name in attrs ? attrs[name]! : null;
    },
    hasAttribute(name: string) {
      return name in attrs;
    },
    closest(selector: string) {
      let cur: FakeElement | null = el;
      while (cur) {
        if (matchesSimpleSelector(cur, selector)) return cur;
        cur = cur.parentElement;
      }
      return null;
    },
    querySelector(selector: string) {
      return el.querySelectorAll(selector)[0] ?? null;
    },
    querySelectorAll(selector: string) {
      const results: FakeElement[] = [];
      const visit = (node: FakeElement) => {
        for (const child of node.children) {
          if (matchesSimpleSelector(child, selector)) {
            results.push(child);
          }
          visit(child);
        }
      };
      visit(el);
      return results;
    },
    getBoundingClientRect() {
      return options.rect ?? { width: 200, height: 36 };
    },
  };

  for (const child of options.children ?? []) {
    child.parentElement = el;
    el.children.push(child);
  }

  if (!options.text && el.children.length > 0) {
    Object.defineProperty(el, 'textContent', {
      get() {
        return el.children.map((c) => c.textContent ?? '').join(' ');
      },
      enumerable: true,
    });
  }

  return el;
}

function createFakeDoc(
  body: FakeElement,
  options: { title?: string; theme?: string; headChildren?: FakeElement[] } = {},
): Document {
  const head = createFakeEl('head', { children: options.headChildren ?? [] });
  const root = createFakeEl('html', {
    attrs: options.theme ? { 'data-theme': options.theme } : {},
    children: [head, body],
  });
  return {
    title: options.title ?? '',
    documentElement: root as unknown as HTMLElement,
    head: head as unknown as HTMLHeadElement,
    body: body as unknown as HTMLElement,
    querySelector: (sel: string) => root.querySelector(sel),
    querySelectorAll: (sel: string) => root.querySelectorAll(sel),
  } as unknown as Document;
}

test('Trakt hostnames, show/movie paths, reserved catalog slugs, and title cleaning', () => {
  assert.equal(isTraktHostname('trakt.tv'), true);
  assert.equal(isTraktHostname('www.trakt.tv'), true);
  assert.equal(isTraktHostname('app.trakt.tv'), true);
  assert.equal(isTraktHostname('api.trakt.tv'), false);
  assert.equal(isTraktHostname('eviltrakt.tv'), false);

  assert.deepEqual(parseTraktPath('/shows/hawkeye-2021'), {
    kind: 'show',
    slug: 'hawkeye-2021',
    traktId: 'shows/hawkeye-2021',
  });
  assert.deepEqual(parseTraktPath('/movies/fear-and-loathing-in-las-vegas-1998/'), {
    kind: 'movie',
    slug: 'fear-and-loathing-in-las-vegas-1998',
    traktId: 'movies/fear-and-loathing-in-las-vegas-1998',
  });

  // Rejects catalog list pages and deeper episode/sub-routes
  assert.equal(parseTraktPath('/shows/trending'), null);
  assert.equal(parseTraktPath('/movies/popular'), null);
  assert.equal(parseTraktPath('/movies/anticipated'), null);
  assert.equal(parseTraktPath('/shows/hawkeye-2021/seasons/1/episodes/1'), null);
  assert.equal(parseTraktPath('/people/terry-gilliam'), null);
  assert.equal(parseTraktPath('/'), null);

  assert.equal(cleanTraktDocumentTitle('Соколиный Глаз - Trakt Web'), 'Соколиный Глаз');
  assert.equal(
    cleanTraktDocumentTitle('Страх и ненависть в Лас-Вегасе - Trakt Web'),
    'Страх и ненависть в Лас-Вегасе',
  );
  assert.equal(cleanTraktDocumentTitle('Breaking Bad (2008) — Trakt'), 'Breaking Bad');
  assert.equal(cleanTraktDocumentTitle('Trakt Web'), '');

  assert.equal(humanizeTraktSlug('hawkeye-2021'), 'hawkeye');
  assert.equal(
    humanizeTraktSlug('fear-and-loathing-in-las-vegas-1998'),
    'fear and loathing in las vegas',
  );
});

test('SPARQL supports Trakt P8013, P12492 (film ID), Rotten Tomatoes P1258, and Letterboxd P6127 with priorities and injection filtering', () => {
  assert.deepEqual(
    normalizeExternalIds({
      traktId: ' /Shows/Hawkeye-2021/ ',
      traktMovieId: ' 1254 ',
      rottenTomatoesId: ' /M/Fear_and_Loathing_in_Las_Vegas/ ',
      letterboxdId: ' /Fear-and-Loathing-in-Las-Vegas/ ',
    }),
    {
      traktId: 'shows/hawkeye-2021',
      traktMovieId: '1254',
      rottenTomatoesId: 'm/fear_and_loathing_in_las_vegas',
      letterboxdId: 'fear-and-loathing-in-las-vegas',
    },
  );

  assert.deepEqual(
    normalizeExternalIds({
      traktId: 'shows/foo" } ; DROP',
      traktMovieId: '1254abc',
      rottenTomatoesId: 'invalid/slug',
      letterboxdId: 'bad/slug',
    }),
    {},
  );

  assert.equal(
    buildLookupCacheKey({
      traktId: 'movies/fear-and-loathing-in-las-vegas-1998',
      traktMovieId: '1254',
      imdbId: 'tt0120669',
      rottenTomatoesId: 'm/fear_and_loathing_in_las_vegas',
      letterboxdId: 'fear-and-loathing-in-las-vegas',
    }),
    'imdb=tt0120669&trakt=movies/fear-and-loathing-in-las-vegas-1998&traktm=1254&rt=m/fear_and_loathing_in_las_vegas&lb=fear-and-loathing-in-las-vegas',
  );

  const query = buildSparqlQuery({
    traktId: 'movies/fear-and-loathing-in-las-vegas-1998',
    traktMovieId: '1254',
    imdbId: 'tt0120669',
    rottenTomatoesId: 'm/fear_and_loathing_in_las_vegas',
    letterboxdId: 'fear-and-loathing-in-las-vegas',
  });
  assert.ok(query);
  assert.match(query, /wdt:P8013 "movies\/fear-and-loathing-in-las-vegas-1998"/);
  assert.match(query, /BIND\("1:trakt" AS \?matchKey\)/);
  assert.match(query, /wdt:P12492 "1254"/);
  assert.match(query, /BIND\("1:traktMovie" AS \?matchKey\)/);
  assert.match(query, /wdt:P345 "tt0120669"/);
  assert.match(query, /BIND\("2:imdb" AS \?matchKey\)/);
  assert.match(query, /wdt:P1258 "m\/fear_and_loathing_in_las_vegas"/);
  assert.match(query, /BIND\("3:rottenTomatoes" AS \?matchKey\)/);
  assert.match(query, /wdt:P6127 "fear-and-loathing-in-las-vegas"/);
  assert.match(query, /BIND\("3:letterboxd" AS \?matchKey\)/);
  assert.match(query, /wdt:P12492 \?traktMovieIdRaw/);
  assert.match(query, /wdt:P12492 \?parentTraktMovieRaw/);
  assert.match(query, /wdt:P12492 \?childTraktMovieRaw/);

  // Direct P12492 match builds https://trakt.tv/movies/<id> when P8013 is absent
  const p12492Only = parseSparqlResponse({
    results: {
      bindings: [
        {
          item: { type: 'uri', value: 'http://www.wikidata.org/entity/Q7720242' },
          matchedBy: { type: 'literal', value: '3:letterboxd' },
        },
        {
          item: { type: 'uri', value: 'http://www.wikidata.org/entity/Q1878' },
          matchedBy: { type: 'literal', value: '1:traktMovie' },
          traktMovieId: { type: 'literal', value: '1254' },
          imdbId: { type: 'literal', value: 'tt0120669' },
        },
      ],
    },
  });
  assert.equal(p12492Only.wikidataId, 'Q1878');
  assert.equal(p12492Only.traktId, null);
  assert.equal(p12492Only.traktMovieId, '1254');
  assert.equal(p12492Only.traktUrl, 'https://trakt.tv/movies/1254');
  assert.equal(p12492Only.matchedBy, 'traktMovie');

  // Rotten Tomatoes P1258 fallback works when P8013/P12492/IMDb are absent
  const rtFallback = parseSparqlResponse({
    results: {
      bindings: [
        {
          item: { type: 'uri', value: 'http://www.wikidata.org/entity/Q65980268' },
          matchedBy: { type: 'literal', value: '3:rottenTomatoes' },
          myshowsId: { type: 'literal', value: '62362' },
        },
      ],
    },
  });
  assert.equal(rtFallback.wikidataId, 'Q65980268');
  assert.equal(rtFallback.matchedBy, 'rottenTomatoes');
  assert.equal(rtFallback.myshowsId, '62362');
});

test('extractTraktSearchTitle, detectTraktAnime, and extractTraktExternalIdsFromLinks parse Trakt Web & classic DOM', () => {
  const showBody = createFakeEl('body', {
    children: [
      createFakeEl('div', {
        className: 'trakt-summary-content',
        children: [
          createFakeEl('div', {
            className: 'trakt-summary-header',
            children: [
              createFakeEl('div', {
                className: 'trakt-summary-title',
                children: [
                  createFakeEl('h1', {
                    attrs: { 'data-testid': 'summary-media-title' },
                    text: 'Соколиный Глаз',
                  }),
                  createFakeEl('div', {
                    className: 'trakt-summary-subtitle',
                    children: [
                      createFakeEl('p', {
                        className: 'secondary',
                        text: '2021 • 6 эп. • TV-14 • Драма',
                      }),
                    ],
                  }),
                ],
              }),
              createFakeEl('div', {
                className: 'trakt-summary-ratings svelte-19znhic',
                attrs: { 'data-variant': 'row' },
                text: '73 % 7,4 92 %',
              }),
            ],
          }),
        ],
      }),
    ],
  });
  const showDoc = createFakeDoc(showBody, { title: 'Соколиный Глаз - Trakt Web', theme: 'dark' });

  assert.equal(extractTraktSearchTitle(showDoc, 'hawkeye-2021'), 'Соколиный Глаз');
  assert.equal(detectTraktAnime(showDoc), false);
  assert.equal(isTraktDarkSurface(showDoc), true);

  // Anime subtitle detection without false positive on Animation
  const animeDoc = createFakeDoc(
    createFakeEl('body', {
      children: [
        createFakeEl('div', {
          className: 'trakt-summary-header',
          children: [
            createFakeEl('div', {
              className: 'trakt-summary-subtitle',
              children: [
                createFakeEl('p', {
                  className: 'secondary',
                  text: '2023 • 28 эп. • TV-14 • Аниме',
                }),
              ],
            }),
          ],
        }),
      ],
    }),
    { theme: 'light' },
  );
  assert.equal(detectTraktAnime(animeDoc), true);
  assert.equal(isTraktDarkSurface(animeDoc), false);

  // Classic & drawer external links fallback (IMDb, Rotten Tomatoes, Letterboxd, TMDB)
  assert.equal(extractImdbIdFromUrl('https://www.imdb.com/title/tt0120669/'), 'tt0120669');
  assert.equal(
    extractRottenTomatoesIdFromUrl('https://www.rottentomatoes.com/m/fear_and_loathing_in_las_vegas'),
    'm/fear_and_loathing_in_las_vegas',
  );
  assert.equal(
    extractRottenTomatoesIdFromUrl('https://www.rottentomatoes.com/tv/hawkeye/s01'),
    'tv/hawkeye',
  );
  assert.equal(
    extractLetterboxdIdFromUrl('https://letterboxd.com/film/fear-and-loathing-in-las-vegas/'),
    'fear-and-loathing-in-las-vegas',
  );

  const classicBody = createFakeEl('body', {
    children: [
      createFakeEl('div', {
        id: 'summary-wrapper',
        children: [
          createFakeEl('a', { attrs: { href: 'https://www.imdb.com/title/tt0120669/' }, text: 'IMDB' }),
          createFakeEl('a', {
            attrs: { href: 'https://www.rottentomatoes.com/m/fear_and_loathing_in_las_vegas' },
            text: 'RT',
          }),
          createFakeEl('a', {
            attrs: { href: 'https://letterboxd.com/film/fear-and-loathing-in-las-vegas/' },
            text: 'Letterboxd',
          }),
          createFakeEl('a', { attrs: { href: 'https://www.themoviedb.org/movie/1878' }, text: 'TMDB' }),
        ],
      }),
      createFakeEl('script', {
        attrs: { type: 'application/ld+json' },
        text: JSON.stringify({
          '@context': 'https://schema.org',
          '@type': 'Movie',
          name: 'Страх и ненависть в Лас-Вегасе',
          image: 'https://media.trakt.tv/movies/1254/thumb/poster.webp',
          url: 'https://app.trakt.tv/movies/fear-and-loathing-in-las-vegas-1998',
        }),
      }),
    ],
  });
  const classicDoc = createFakeDoc(classicBody);
  assert.deepEqual(extractTraktExternalIdsFromLinks(classicDoc, 'movie'), {
    imdbId: 'tt0120669',
    rottenTomatoesId: 'm/fear_and_loathing_in_las_vegas',
    letterboxdId: 'fear-and-loathing-in-las-vegas',
    tmdbMovieId: '1878',
  });
  assert.equal(
    extractTraktMovieNumericId(classicDoc, 'movies/fear-and-loathing-in-las-vegas-1998'),
    '1254',
  );
  // Stale JSON-LD guard ignores mismatched movie slug
  assert.equal(extractTraktMovieNumericId(classicDoc, 'movies/other-movie-2020'), null);
});

test('Trakt bridge extracts P12492, IMDb, Rotten Tomatoes, Letterboxd, and TMDB from API payloads', () => {
  resetTraktBridgeState();

  const summaryItem = extractTraktBridgeMetadataFromPayload(
    {
      title: 'Fear and Loathing in Las Vegas',
      ids: {
        trakt: 1254,
        slug: 'fear-and-loathing-in-las-vegas-1998',
        imdb: 'tt0120669',
        tmdb: 1878,
      },
    },
    'https://api.trakt.tv/movies/fear-and-loathing-in-las-vegas-1998?extended=full',
  );
  assert.ok(summaryItem);
  assert.equal(summaryItem.traktId, 'movies/fear-and-loathing-in-las-vegas-1998');
  assert.equal(summaryItem.traktMovieId, '1254');
  assert.equal(summaryItem.imdbId, 'tt0120669');
  assert.equal(summaryItem.tmdbMovieId, '1878');

  const ratingsItem = extractTraktBridgeMetadataFromPayload(
    {
      imdb: { rating: 7.4, link: 'https://www.imdb.com/title/tt0120669/' },
      rotten_tomatoes: {
        rating: 50,
        link: 'https://www.rottentomatoes.com/m/fear_and_loathing_in_las_vegas',
      },
      letterboxd: {
        rating: 3.9,
        link: 'https://letterboxd.com/film/fear-and-loathing-in-las-vegas/',
      },
    },
    'https://api.trakt.tv/movies/fear-and-loathing-in-las-vegas-1998/ratings',
  );
  assert.ok(ratingsItem);
  assert.equal(ratingsItem.rottenTomatoesId, 'm/fear_and_loathing_in_las_vegas');
  assert.equal(ratingsItem.letterboxdId, 'fear-and-loathing-in-las-vegas');

  // Episode endpoints are ignored so episode IDs don't overwrite the show
  assert.equal(
    extractTraktBridgeMetadataFromPayload(
      { ids: { trakt: 999999, imdb: 'tt9999999' } },
      'https://api.trakt.tv/shows/hawkeye-2021/seasons/1/episodes/1',
    ),
    null,
  );

  // Merge both responses into bridge cache
  assert.equal(recordTraktBridgeMetadata([summaryItem]), true);
  assert.equal(recordTraktBridgeMetadata([ratingsItem]), true);
  assert.equal(recordTraktBridgeMetadata([ratingsItem]), false); // idempotent

  const merged = getTraktBridgeMetadata('movies/fear-and-loathing-in-las-vegas-1998');
  assert.equal(merged?.traktMovieId, '1254');
  assert.equal(merged?.imdbId, 'tt0120669');
  assert.equal(merged?.rottenTomatoesId, 'm/fear_and_loathing_in_las_vegas');
  assert.equal(merged?.letterboxdId, 'fear-and-loathing-in-las-vegas');
  assert.equal(merged?.tmdbMovieId, '1878');
});

test('buildTraktLinkDescriptors excludes Trakt, handles P8013 Wikidata state, and respects custom site order', () => {
  assert.deepEqual(
    getSitesForHost(['wikidata', 'trakt', 'myshows', 'imdb'], 'trakt'),
    ['wikidata', 'myshows', 'imdb'],
  );

  const fullResult = {
    ...EMPTY_LOOKUP_RESULT,
    wikidataId: 'Q65980268',
    wikidataUrl: 'https://www.wikidata.org/wiki/Q65980268',
    myshowsId: '62362',
    myshowsUrl: 'https://myshows.me/view/62362/',
    imdbId: 'tt10160804',
    imdbUrl: 'https://www.imdb.com/title/tt10160804/',
    traktId: 'shows/hawkeye-2021',
    traktUrl: 'https://trakt.tv/shows/hawkeye-2021',
    matchedBy: 'trakt' as const,
  };

  const defaults = buildTraktLinkDescriptors(fullResult, {
    isAnime: false,
    searchTitle: 'Соколиный Глаз',
    currentId: 'shows/hawkeye-2021',
  });
  assert.deepEqual(
    defaults.map((l) => ({ kind: l.kind, isMissing: l.isMissing })),
    [
      { kind: 'wikidata', isMissing: false },
      { kind: 'myshows', isMissing: false },
    ],
  );

  const defaultsWithMissing = buildTraktLinkDescriptors(fullResult, {
    isAnime: false,
    searchTitle: 'Соколиный Глаз',
    currentId: 'shows/hawkeye-2021',
    showMissingLinks: true,
  });
  assert.deepEqual(
    defaultsWithMissing.map((l) => ({ kind: l.kind, isMissing: l.isMissing })),
    [
      { kind: 'wikidata', isMissing: false },
      { kind: 'myshows', isMissing: false },
      { kind: 'disneyplus', isMissing: true },
      { kind: 'okko', isMissing: true },
      { kind: 'plex', isMissing: true },
    ],
  );

  // Linked via P12492 numeric movie ID -> colored Wikidata icon
  const linkedByP12492 = buildTraktLinkDescriptors(
    {
      ...EMPTY_LOOKUP_RESULT,
      wikidataId: 'Q1878',
      wikidataUrl: 'https://www.wikidata.org/wiki/Q1878',
      traktMovieId: '1254',
      traktUrl: 'https://trakt.tv/movies/1254',
      matchedBy: 'traktMovie',
    },
    {
      isAnime: false,
      searchTitle: 'Fear and Loathing in Las Vegas',
      currentId: 'movies/fear-and-loathing-in-las-vegas-1998',
      currentMovieId: '1254',
      enabledSites: ['wikidata'],
    },
  );
  assert.equal(linkedByP12492[0]?.isMissing, false);

  // Unlinked P8013/P12492 (found via Rotten Tomatoes / Letterboxd fallback) -> gray Wikidata link with P8013/P12492 tooltip
  const unlinkedRt = buildTraktLinkDescriptors(
    {
      ...EMPTY_LOOKUP_RESULT,
      wikidataId: 'Q65980268',
      wikidataUrl: 'https://www.wikidata.org/wiki/Q65980268',
      matchedBy: 'rottenTomatoes',
    },
    {
      isAnime: false,
      searchTitle: 'Hawkeye',
      currentId: 'shows/hawkeye-2021',
      enabledSites: ['wikidata', 'trakt'],
    },
  );
  assert.equal(unlinkedRt.length, 1);
  assert.equal(unlinkedRt[0]?.kind, 'wikidata');
  assert.equal(unlinkedRt[0]?.isMissing, true);
  assert.match(unlinkedRt[0]?.title ?? '', /Rotten Tomatoes \(P1258\).*P8013\/P12492/);

  const unlinkedLb = buildTraktLinkDescriptors(
    {
      ...EMPTY_LOOKUP_RESULT,
      wikidataId: 'Q1878',
      wikidataUrl: 'https://www.wikidata.org/wiki/Q1878',
      matchedBy: 'letterboxd',
    },
    {
      isAnime: false,
      searchTitle: 'Fear and Loathing in Las Vegas',
      currentId: 'movies/fear-and-loathing-in-las-vegas-1998',
      enabledSites: ['wikidata'],
    },
  );
  assert.equal(unlinkedLb[0]?.isMissing, true);
  assert.match(unlinkedLb[0]?.title ?? '', /Letterboxd \(P6127\).*P8013\/P12492/);
});

test('findTraktInjectionTarget places links after .trakt-summary-ratings and falls back to classic ratings', () => {
  const ratingsBlock = createFakeEl('div', {
    className: 'trakt-summary-ratings svelte-19znhic',
    attrs: { 'data-variant': 'row' },
    text: '74 % 7,5',
  });
  const socialRow = createFakeEl('div', {
    className: 'trakt-summary-social-row svelte-xvwwaa',
  });
  const headerChildren = createFakeEl('div', {
    className: 'trakt-summary-header-children svelte-16qnzbo',
    children: [
      createFakeEl('div', {
        className: 'trakt-summary-title',
        children: [
          createFakeEl('h1', {
            attrs: { 'data-testid': 'summary-media-title' },
            text: 'Страх и ненависть в Лас-Вегасе',
          }),
        ],
      }),
      ratingsBlock,
      socialRow,
    ],
  });
  const header = createFakeEl('div', {
    className: 'trakt-summary-header svelte-16qnzbo',
    children: [headerChildren],
  });
  const doc = createFakeDoc(createFakeEl('body', { children: [header] }), { theme: 'dark' });

  const target = findTraktInjectionTarget(doc);
  assert.ok(target);
  assert.equal(target.placement, 'after');
  assert.equal(target.variant, 'block');
  assert.equal(target.element as unknown, ratingsBlock);

  resetTraktBridgeState();
  const ctx = extractTraktPageContext(doc, '/movies/fear-and-loathing-in-las-vegas-1998');
  assert.ok(ctx);
  assert.equal(ctx.kind, 'movie');
  assert.equal(ctx.traktId, 'movies/fear-and-loathing-in-las-vegas-1998');
  assert.deepEqual(ctx.ids, { traktId: 'movies/fear-and-loathing-in-las-vegas-1998' });
  assert.equal(ctx.searchTitle, 'Страх и ненависть в Лас-Вегасе');

  // Classic Trakt fallback (#summary-ratings-wrapper .ratings)
  const classicRatings = createFakeEl('ul', { className: 'ratings', text: '74%' });
  const classicWrapper = createFakeEl('div', {
    id: 'summary-ratings-wrapper',
    children: [classicRatings],
  });
  const classicTarget = findTraktInjectionTarget(
    createFakeDoc(createFakeEl('body', { children: [classicWrapper] })),
  );
  assert.ok(classicTarget);
  assert.equal(classicTarget.placement, 'after');
  assert.equal(classicTarget.element as unknown, classicRatings);
});

test('renderTraktWatchCompanionLinks mounts theme-aware links inside closed Shadow DOM after ratings block', () => {
  const originalDocument = globalThis.document;
  const originalRaf = globalThis.requestAnimationFrame;

  try {
    interface MockNode {
      tagName: string;
      className: string;
      dataset: Record<string, string>;
      attrs: Record<string, string>;
      children: MockNode[];
      shadowMode?: string;
      shadowChildren?: MockNode[];
      isConnected?: boolean;
      ownerDocument?: unknown;
      setAttribute(k: string, v: string): void;
      appendChild(child: MockNode): MockNode;
      attachShadow(opts: { mode: string }): unknown;
      querySelectorAll(sel: string): MockNode[];
      insertAdjacentElement(pos: string, el: MockNode): void;
    }

    const inserted: Array<{ pos: string; el: MockNode }> = [];

    const createMockEl = (tag: string): MockNode => {
      const node: MockNode = {
        tagName: tag.toUpperCase(),
        className: '',
        dataset: {},
        attrs: {},
        children: [],
        isConnected: true,
        setAttribute(k, v) {
          this.attrs[k] = v;
        },
        appendChild(child) {
          this.children.push(child);
          return child;
        },
        attachShadow(opts) {
          this.shadowMode = opts.mode;
          this.shadowChildren = [];
          return {
            ownerDocument: mockDoc,
            appendChild(child: MockNode) {
              node.shadowChildren!.push(child);
              return child;
            },
          };
        },
        querySelectorAll() {
          return [];
        },
        insertAdjacentElement(pos, el) {
          inserted.push({ pos, el });
        },
      };
      node.ownerDocument = mockDoc;
      return node;
    };

    let currentTheme = 'dark';
    const mockDoc = {
      documentElement: {
        getAttribute: (name: string) => (name === 'data-theme' ? currentTheme : null),
      },
      createElement: (tag: string) => createMockEl(tag),
      createElementNS: (_ns: string, tag: string) => createMockEl(tag),
      querySelectorAll: () => [],
    };

    (globalThis as unknown as { document: unknown }).document = mockDoc;
    (globalThis as unknown as { requestAnimationFrame: (cb: () => void) => number }).requestAnimationFrame =
      (cb) => {
        cb();
        return 1;
      };

    const anchor = createMockEl('div') as unknown as HTMLElement;
    const result = {
      ...EMPTY_LOOKUP_RESULT,
      wikidataId: 'Q65980268',
      wikidataUrl: 'https://www.wikidata.org/wiki/Q65980268',
      myshowsId: '62362',
      myshowsUrl: 'https://myshows.me/view/62362/',
      traktId: 'shows/hawkeye-2021',
      traktUrl: 'https://trakt.tv/shows/hawkeye-2021',
      matchedBy: 'trakt' as const,
    };

    renderTraktWatchCompanionLinks(
      { element: anchor, placement: 'after', variant: 'block' },
      result,
      {
        searchTitle: 'Соколиный Глаз',
        signature: 'trakt-dark',
        enabledSites: ['wikidata', 'myshows', 'trakt'],
        currentId: 'shows/hawkeye-2021',
      },
    );

    assert.equal(inserted.length, 1);
    assert.equal(inserted[0]?.pos, 'afterend');
    assert.equal(inserted[0]?.el.shadowMode, 'closed');
    assert.match(inserted[0]?.el.className ?? '', /watchcompanion-trakt-links--dark/);

    currentTheme = 'light';
    renderTraktWatchCompanionLinks(
      { element: anchor, placement: 'after', variant: 'block' },
      result,
      {
        searchTitle: 'Соколиный Глаз',
        signature: 'trakt-light',
        enabledSites: ['wikidata', 'myshows', 'trakt'],
        currentId: 'shows/hawkeye-2021',
      },
    );

    assert.equal(inserted.length, 2);
    assert.doesNotMatch(inserted[1]?.el.className ?? '', /watchcompanion-trakt-links--dark/);
  } finally {
    (globalThis as unknown as { document: unknown }).document = originalDocument;
    (globalThis as unknown as { requestAnimationFrame: unknown }).requestAnimationFrame = originalRaf;
  }
});
