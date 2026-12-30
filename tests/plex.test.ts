import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractPlexWatchEpisode,
  getPlexBridgeMetadataForPage,
  parsePlexWatchPlaybackUrl,
  recordPlexBridgeMetadata,
  rememberPlexMovieContext,
  resetPlexWatchState,
} from '../src/content/cinemas/plex-watch.ts';
import { extractCurrentWatchEpisode } from '../src/content/cinemas/index.ts';
import {
  cleanPlexDocumentTitle,
  detectPlexAnime,
  detectPlexAppContentKind,
  extractPlexAirDate,
  extractPlexAppParentId,
  extractPlexDurationSeconds,
  extractPlexIdFromUri,
  extractPlexPageContext,
  extractPlexSearchTitle,
  extractPlexWatchDomId,
  findPlexAppInjectionTarget,
  findPlexWatchInjectionTarget,
  humanizePlexSlug,
  isPlexAppHostname,
  isPlexHostname,
  isPlexWatchHostname,
  parsePlexAppHash,
  parsePlexDetailsUrl,
  parsePlexHumanDurationSeconds,
  parsePlexIso8601DurationSeconds,
  parsePlexWatchPath,
} from '../src/content/plex.ts';
import { extractPlexBridgeMetadataFromText } from '../src/content/plex-bridge.ts';
import {
  buildPlexLinkDescriptors,
  renderPlexWatchCompanionLinks,
} from '../src/content/ui.ts';
import { buildWatchHistoryEntry } from '../src/shared/history.ts';
import { isValidPlaybackCompletionForEpisode } from '../src/shared/playback.ts';
import { getSitesForHost } from '../src/shared/settings.ts';
import {
  EMPTY_LOOKUP_RESULT,
  buildLookupCacheKey,
  buildSparqlQuery,
  normalizeExternalIds,
  parseSparqlResponse,
} from '../src/shared/sparql.ts';
import { buildPlexSearchUrl, buildPlexUrl } from '../src/shared/urls.ts';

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

function matchesSingleToken(el: FakeElement, token: string): boolean {
  const tagMatch = token.match(/^([a-z][a-z0-9]*)/i);
  if (tagMatch && el.tagName.toLowerCase() !== tagMatch[1]!.toLowerCase()) {
    return false;
  }

  const hasNotSrc = token.includes(':not([src])');
  if (hasNotSrc && el.hasAttribute('src')) {
    return false;
  }
  const cleanToken = hasNotSrc ? token.replace(':not([src])', '') : token;

  const attrMatches = cleanToken.matchAll(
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

  const classMatches = token.matchAll(/\.([a-z0-9_-]+)/gi);
  let matchedAnyClass = false;
  for (const m of classMatches) {
    matchedAnyClass = true;
    const classes = (el.className ?? '').split(/\s+/);
    if (!classes.includes(m[1]!)) return false;
  }

  return Boolean(tagMatch || matchedAnyAttr || matchedAnyClass);
}

function createFakeEl(
  tagName: string,
  options: {
    attrs?: Record<string, string>;
    text?: string;
    className?: string;
    children?: FakeElement[];
    rect?: { width: number; height: number };
    hidden?: boolean;
  } = {},
): FakeElement {
  const attrs: Record<string, string> = { ...(options.attrs ?? {}) };
  if (options.className) {
    attrs.class = options.className;
  }

  const el: FakeElement = {
    tagName: tagName.toUpperCase(),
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
      return options.rect ?? { width: 120, height: 40 };
    },
  };

  for (const child of options.children ?? []) {
    child.parentElement = el;
    el.children.push(child);
  }

  // Compute combined textContent if no explicit text given and children exist.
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
  options: { title?: string; headChildren?: FakeElement[] } = {},
): Document {
  const head = createFakeEl('head', { children: options.headChildren ?? [] });
  const root = createFakeEl('html', { children: [head, body] });
  return {
    title: options.title ?? '',
    head: head as unknown as HTMLHeadElement,
    body: body as unknown as HTMLElement,
    querySelector: (sel: string) => root.querySelector(sel),
    querySelectorAll: (sel: string) => root.querySelectorAll(sel),
  } as unknown as Document;
}

test('Plex hostnames, watch/app URLs, URI key extraction, titles, and URL builders', () => {
  assert.equal(isPlexWatchHostname('watch.plex.tv'), true);
  assert.equal(isPlexWatchHostname('app.plex.tv'), false);
  assert.equal(isPlexAppHostname('app.plex.tv'), true);
  assert.equal(isPlexHostname('watch.plex.tv'), true);
  assert.equal(isPlexHostname('app.plex.tv'), true);
  assert.equal(isPlexHostname('plex.tv'), false);
  assert.equal(isPlexHostname('evilplex.tv'), false);

  assert.deepEqual(parsePlexWatchPath('/show/hannibal'), {
    surface: 'watch',
    kind: 'show',
    slug: 'hannibal',
  });
  assert.deepEqual(parsePlexWatchPath('/movie/fist-of-fury-1972/'), {
    surface: 'watch',
    kind: 'movie',
    slug: 'fist-of-fury-1972',
  });
  assert.deepEqual(parsePlexWatchPath('/en-GB/show/hannibal/season/1'), {
    surface: 'watch',
    kind: 'season',
    slug: 'hannibal',
    seasonNumber: 1,
    locale: 'en-gb',
  });
  assert.equal(parsePlexWatchPath('/watch/movie/fist-of-fury-1972'), null);
  assert.equal(parsePlexWatchPath('/movie/fist-of-fury-1972/cast'), null);
  assert.equal(parsePlexWatchPath('/discover/trending'), null);

  assert.deepEqual(
    parsePlexAppHash(
      '#!/provider/tv.plex.provider.metadata/details?key=/library/metadata/5d9c08544eefaa001f5daa50',
    ),
    {
      surface: 'app',
      provider: 'tv.plex.provider.metadata',
      plexId: '5d9c08544eefaa001f5daa50',
    },
  );
  assert.deepEqual(
    parsePlexAppHash(
      '#!/provider/tv.plex.provider.vod/details?key=%2Flibrary%2Fmetadata%2F5d9f3dc106d220001febeec0',
    ),
    {
      surface: 'app',
      provider: 'tv.plex.provider.vod',
      plexId: '5d9f3dc106d220001febeec0',
    },
  );
  // Person pages (/library/people/...) must be ignored.
  assert.equal(
    parsePlexAppHash(
      '#!/provider/tv.plex.provider.discover/details?key=%2Flibrary%2Fpeople%2F62fb7ccfff16a502ba58249b',
    ),
    null,
  );
  assert.equal(parsePlexAppHash('#!/media/tv.plex.provider.vod?source=movies'), null);

  assert.equal(
    extractPlexIdFromUri(
      'provider%3A%2F%2Ftv.plex.provider.vod%2Flibrary%2Fmetadata%2F5d9f3dc106d220001febeec0',
    ),
    '5d9f3dc106d220001febeec0',
  );
  assert.deepEqual(
    parsePlexDetailsUrl(
      new URL(
        'https://app.plex.tv/desktop/#!/provider/tv.plex.provider.metadata/details?key=/library/metadata/5d9c08544eefaa001f5daa50',
      ),
    ),
    {
      surface: 'app',
      provider: 'tv.plex.provider.metadata',
      plexId: '5d9c08544eefaa001f5daa50',
    },
  );

  assert.equal(
    cleanPlexDocumentTitle('Watch Fist of Fury (1972) Full Movie Free on Plex'),
    'Fist of Fury',
  );
  assert.equal(cleanPlexDocumentTitle('Watch Hannibal — Plex'), 'Hannibal');
  assert.equal(cleanPlexDocumentTitle('Plex'), '');
  assert.equal(humanizePlexSlug('fist-of-fury-1972'), 'fist of fury');
  assert.equal(humanizePlexSlug('hannibal'), 'hannibal');

  assert.equal(
    buildPlexUrl('5d9c08544eefaa001f5daa50'),
    'https://app.plex.tv/desktop/#!/provider/tv.plex.provider.metadata/details?key=/library/metadata/5d9c08544eefaa001f5daa50',
  );
  assert.equal(
    buildPlexSearchUrl('Hannibal'),
    'https://watch.plex.tv/search?query=Hannibal',
  );
  assert.equal(buildPlexSearchUrl('   '), 'https://watch.plex.tv/search');
});

test('SPARQL supports Plex P11460 lookup, parent show fallback, cache key, and injection filtering', () => {
  assert.deepEqual(
    normalizeExternalIds({
      plexId: ' 5D9C08544EEFAA001F5DAA50 ',
      plexParentId: '5d9c08544eefaa001f5daa50', // duplicate dropped
    }),
    { plexId: '5d9c08544eefaa001f5daa50' },
  );

  assert.deepEqual(
    normalizeExternalIds({
      plexId: '5d9c09bd3c3f87001f361344',
      plexParentId: '5d9c08544eefaa001f5daa50',
    }),
    {
      plexId: '5d9c09bd3c3f87001f361344',
      plexParentId: '5d9c08544eefaa001f5daa50',
    },
  );

  // Rejects invalid / injection attempts
  assert.deepEqual(
    normalizeExternalIds({
      plexId: '5d9c0854" } ; DROP',
      plexParentId: 'not-24-hex',
    }),
    {},
  );

  assert.equal(
    buildLookupCacheKey({
      plexId: '5d9c09bd3c3f87001f361344',
      plexParentId: '5d9c08544eefaa001f5daa50',
    }),
    'plex=5d9c09bd3c3f87001f361344&plexp=5d9c08544eefaa001f5daa50',
  );

  const query = buildSparqlQuery({
    plexId: '5d9c09bd3c3f87001f361344',
    plexParentId: '5d9c08544eefaa001f5daa50',
  });
  assert.ok(query);
  assert.match(query, /wdt:P11460 "5d9c09bd3c3f87001f361344"/);
  assert.match(query, /BIND\("1:plex" AS \?matchKey\)/);
  assert.match(query, /wdt:P11460 "5d9c08544eefaa001f5daa50"/);
  assert.match(query, /BIND\("4:plexParent" AS \?matchKey\)/);
  assert.match(query, /wdt:P11460 \?plexIdRaw/);
  assert.match(query, /wdt:P11460 \?parentPlexRaw/);
  assert.match(query, /wdt:P11460 \?childPlexRaw/);

  // Direct P11460 match wins over parent match
  const resolved = parseSparqlResponse({
    results: {
      bindings: [
        {
          item: { type: 'uri', value: 'http://www.wikidata.org/entity/Q2714946' },
          matchedBy: { type: 'literal', value: '4:plexParent' },
          plexId: { type: 'literal', value: '5d9c08544eefaa001f5daa50' },
          myshowsId: { type: 'literal', value: '30963' },
          imdbId: { type: 'literal', value: 'tt2243973' },
        },
      ],
    },
  });
  assert.equal(resolved.wikidataId, 'Q2714946');
  assert.equal(resolved.plexId, '5d9c08544eefaa001f5daa50');
  assert.equal(
    resolved.plexUrl,
    'https://app.plex.tv/desktop/#!/provider/tv.plex.provider.metadata/details?key=/library/metadata/5d9c08544eefaa001f5daa50',
  );
  assert.equal(resolved.myshowsId, '30963');
  assert.equal(resolved.matchedBy, 'plexParent');

  // Parent/child P11460 fallback
  const fromParent = parseSparqlResponse({
    results: {
      bindings: [
        {
          item: { type: 'uri', value: 'http://www.wikidata.org/entity/Q100' },
          matchedBy: { type: 'literal', value: '1:myshows' },
          parentPlex: { type: 'literal', value: '5d9f3dc106d220001febeec0' },
        },
      ],
    },
  });
  assert.equal(fromParent.plexId, '5d9f3dc106d220001febeec0');
  assert.equal(
    fromParent.plexUrl,
    'https://app.plex.tv/desktop/#!/provider/tv.plex.provider.metadata/details?key=/library/metadata/5d9f3dc106d220001febeec0',
  );
});

test('Plex duration, title, anime, DOM key, and app.plex.tv parent/kind extractors work accurately', () => {
  assert.equal(parsePlexIso8601DurationSeconds('P0Y0M0DT0H0M6348S'), 6348);
  assert.equal(parsePlexIso8601DurationSeconds('PT1H45M'), 6300);
  assert.equal(parsePlexHumanDurationSeconds('1h 45m'), 6300);
  assert.equal(parsePlexHumanDurationSeconds('1час. 45мин.'), 6300);
  assert.equal(parsePlexHumanDurationSeconds('R  1972  1час. 45мин.  Action'), 6300);
  assert.equal(parsePlexHumanDurationSeconds('105 мин.'), 6300);
  assert.equal(parsePlexHumanDurationSeconds('осталось 1час. 44мин.'), null);

  // watch.plex.tv movie DOM with Watch Free link & JSON-LD
  const watchLink = createFakeEl('a', {
    attrs: {
      'data-testid': 'watch',
      href: 'https://watch.plex.tv/watch/movie/fist-of-fury-1972?uri=provider%3A%2F%2Ftv.plex.provider.vod%2Flibrary%2Fmetadata%2F5d9f3dc106d220001febeec0',
    },
    text: 'Watch Free',
  });
  const watchBody = createFakeEl('body', {
    children: [
      createFakeEl('div', {
        attrs: { 'data-testid': 'metadata-top-level-items' },
        children: [
          createFakeEl('h1', { attrs: { 'data-testid': 'metadata-title' }, text: 'Fist of Fury' }),
          createFakeEl('span', { attrs: { 'data-testid': 'duration' }, text: '1h 45m' }),
          createFakeEl('span', {
            attrs: { 'data-testid': 'metadata-line2' },
            children: [
              createFakeEl('a', {
                attrs: { href: 'https://watch.plex.tv/on-demand/category/action' },
                text: 'Action',
              }),
            ],
          }),
          watchLink,
        ],
      }),
      createFakeEl('script', {
        attrs: { type: 'application/ld+json' },
        text: JSON.stringify({
          '@context': 'https://schema.org',
          '@graph': [
            {
              '@type': 'Movie',
              name: 'Fist of Fury',
              duration: 'P0Y0M0DT0H0M6348S',
              datePublished: '1972-03-22',
              genre: ['Action', 'Drama'],
              video: {
                '@type': 'VideoObject',
                contentUrl:
                  'https://watch.plex.tv/watch/movie/fist-of-fury-1972?uri=provider%3A%2F%2Ftv.plex.provider.vod%2Flibrary%2Fmetadata%2F5d9f3dc106d220001febeec0',
              },
            },
            {
              '@type': 'BreadcrumbList',
              itemListElement: [
                { '@type': 'ListItem', position: 2, name: 'Fist of Fury', item: '/movie/fist-of-fury-1972' },
              ],
            },
          ],
        }),
      }),
    ],
  });
  const watchDoc = createFakeDoc(watchBody, {
    title: 'Watch Fist of Fury (1972) Full Movie Free on Plex',
  });

  assert.equal(extractPlexWatchDomId(watchDoc, 'fist-of-fury-1972', 'movie'), '5d9f3dc106d220001febeec0');
  // Stale slug guard prevents mismatching another page
  assert.equal(extractPlexWatchDomId(watchDoc, 'other-movie', 'movie'), null);
  assert.equal(
    extractPlexSearchTitle(watchDoc, { surface: 'watch', kind: 'movie', slug: 'fist-of-fury-1972' }),
    'Fist of Fury',
  );
  assert.equal(extractPlexDurationSeconds(watchDoc, 'fist-of-fury-1972'), 6348);
  assert.equal(extractPlexAirDate(watchDoc, 'fist-of-fury-1972'), '1972-03-22');
  assert.equal(
    detectPlexAnime(watchDoc, { surface: 'watch', kind: 'movie', slug: 'fist-of-fury-1972' }),
    false,
  );

  // watch.plex.tv SSR RSC script fallback when Watch Free is absent (e.g. /show/hannibal)
  const rscBody = createFakeEl('body', {
    children: [
      createFakeEl('script', {
        text: 'self.__next_f.push([1,"{\\"ratingKey\\":\\"5d9c08544eefaa001f5daa50\\",\\"slug\\":\\"hannibal\\",\\"type\\":\\"show\\"}"])',
      }),
    ],
  });
  assert.equal(
    extractPlexWatchDomId(createFakeDoc(rscBody), 'hannibal', 'show'),
    '5d9c08544eefaa001f5daa50',
  );

  // app.plex.tv Season 1 page exposes parent show key in h1[data-testid="metadata-title"] a
  const seasonBody = createFakeEl('body', {
    children: [
      createFakeEl('div', {
        attrs: { 'data-testid': 'metadata-top-level-items' },
        children: [
          createFakeEl('h1', {
            attrs: { 'data-testid': 'metadata-title' },
            children: [
              createFakeEl('a', {
                attrs: {
                  href: 'https://app.plex.tv/desktop/#!/provider/tv.plex.provider.metadata/details?key=%2Flibrary%2Fmetadata%2F5d9c08544eefaa001f5daa50',
                },
                text: 'Ганнибал',
              }),
            ],
          }),
          createFakeEl('h2', {
            attrs: { 'data-testid': 'metadata-subtitle' },
            text: 'Season 1',
          }),
        ],
      }),
    ],
  });
  const seasonDoc = createFakeDoc(seasonBody, { title: 'Plex' });
  assert.equal(
    extractPlexAppParentId(seasonDoc, '5d9c09bd3c3f87001f361344'),
    '5d9c08544eefaa001f5daa50',
  );
  assert.equal(detectPlexAppContentKind(seasonDoc, '5d9c09bd3c3f87001f361344'), 'season');

  // app.plex.tv movie page detected via duration & director subtitle
  const appMovieBody = createFakeEl('body', {
    children: [
      createFakeEl('div', {
        attrs: { 'data-testid': 'metadata-top-level-items' },
        children: [
          createFakeEl('h1', { attrs: { 'data-testid': 'metadata-title' }, text: 'Кулак ярости' }),
          createFakeEl('h2', {
            attrs: { 'data-testid': 'metadata-subtitle' },
            text: 'Режиссёр Ло Вэй',
          }),
          createFakeEl('span', {
            attrs: { 'data-testid': 'metadata-line1' },
            text: 'R 1972 1час. 45мин. Action',
          }),
        ],
      }),
    ],
  });
  const appMovieDoc = createFakeDoc(appMovieBody, { title: 'Plex' });
  assert.equal(detectPlexAppContentKind(appMovieDoc, '5d9f3dc106d220001febeec0'), 'movie');
  assert.equal(extractPlexDurationSeconds(appMovieDoc), 6300);

  // Anime genre detection
  const animeBody = createFakeEl('body', {
    children: [
      createFakeEl('div', {
        attrs: { 'data-testid': 'metadata-top-level-items' },
        children: [
          createFakeEl('span', {
            attrs: { 'data-testid': 'metadata-line2' },
            children: [
              createFakeEl('a', {
                attrs: { href: 'https://watch.plex.tv/on-demand/category/anime' },
                text: 'Anime',
              }),
            ],
          }),
        ],
      }),
    ],
  });
  assert.equal(detectPlexAnime(createFakeDoc(animeBody)), true);
});

test('buildPlexLinkDescriptors excludes Plex, handles P11460 direct & parent state, and hides missing cross-cinema links', () => {
  assert.deepEqual(
    getSitesForHost(['wikidata', 'plex', 'myshows', 'okko'], 'plex'),
    ['wikidata', 'myshows', 'okko'],
  );

  // Direct P11460 linked show -> colored Wikidata, linked MyShows, omits missing Crunchyroll/Disney+/Okko
  const linked = buildPlexLinkDescriptors(
    {
      ...EMPTY_LOOKUP_RESULT,
      wikidataId: 'Q2714946',
      wikidataUrl: 'https://www.wikidata.org/wiki/Q2714946',
      myshowsId: '30963',
      myshowsUrl: 'https://myshows.me/view/30963/',
      plexId: '5d9c08544eefaa001f5daa50',
      plexUrl: buildPlexUrl('5d9c08544eefaa001f5daa50'),
      matchedBy: 'plex',
    },
    {
      isAnime: false,
      searchTitle: 'Hannibal',
      currentId: '5d9c08544eefaa001f5daa50',
    },
  );
  assert.deepEqual(
    linked.map((l) => ({ kind: l.kind, isMissing: l.isMissing })),
    [
      { kind: 'wikidata', isMissing: false },
      { kind: 'myshows', isMissing: false },
    ],
  );

  // Season page matched via parent show P11460 -> Wikidata still colored (linked to show P11460)
  const seasonLinked = buildPlexLinkDescriptors(
    {
      ...EMPTY_LOOKUP_RESULT,
      wikidataId: 'Q2714946',
      wikidataUrl: 'https://www.wikidata.org/wiki/Q2714946',
      plexId: '5d9c08544eefaa001f5daa50',
      plexUrl: buildPlexUrl('5d9c08544eefaa001f5daa50'),
      matchedBy: 'plexParent',
    },
    {
      isAnime: false,
      searchTitle: 'Ганнибал',
      currentId: '5d9c09bd3c3f87001f361344',
      parentId: '5d9c08544eefaa001f5daa50',
      enabledSites: ['wikidata'],
    },
  );
  assert.equal(seasonLinked[0]?.isMissing, false);

  // Unlinked P11460 (matched via IMDb) -> gray Wikidata link with P11460 tooltip
  const unlinked = buildPlexLinkDescriptors(
    {
      ...EMPTY_LOOKUP_RESULT,
      wikidataId: 'Q2714946',
      wikidataUrl: 'https://www.wikidata.org/wiki/Q2714946',
      matchedBy: 'imdb',
    },
    {
      isAnime: false,
      searchTitle: 'Hannibal',
      currentId: '5d9c08544eefaa001f5daa50',
      enabledSites: ['wikidata'],
    },
  );
  assert.equal(unlinked[0]?.isMissing, true);
  assert.match(unlinked[0]?.title ?? '', /P11460/);
});

test('findPlexWatchInjectionTarget places links before Add to Watchlist row on watch.plex.tv', () => {
  const watchlistBtn = createFakeEl('a', {
    attrs: {
      'data-id': 'upsellWatchlist',
      'data-testid': 'upsellWatchlist',
      'aria-label': 'Add to Watchlist',
    },
    text: 'Add to Watchlist',
  });
  const markWatchedBtn = createFakeEl('a', {
    attrs: { 'data-testid': 'markAsWatched', 'aria-label': 'Mark as Watched' },
    text: 'Mark as Watched',
  });
  const shareBtn = createFakeEl('button', {
    attrs: { 'data-testid': 'shareMetadata', 'aria-label': 'Share This Show' },
    text: 'Share This Show',
  });
  const secondaryActionsRow = createFakeEl('div', {
    children: [watchlistBtn, markWatchedBtn, shareBtn],
  });
  const watchFreeRow = createFakeEl('div', {
    children: [
      createFakeEl('a', { attrs: { 'data-testid': 'watch' }, text: 'Watch Free' }),
    ],
  });
  const actionsColumn = createFakeEl('div', {
    children: [watchFreeRow, secondaryActionsRow],
  });
  const topLevel = createFakeEl('div', {
    attrs: { 'data-testid': 'metadata-top-level-items' },
    children: [
      createFakeEl('h1', { attrs: { 'data-testid': 'metadata-title' }, text: 'Hannibal' }),
      actionsColumn,
    ],
  });
  const doc = createFakeDoc(createFakeEl('body', { children: [topLevel] }));

  const target = findPlexWatchInjectionTarget(doc);
  assert.ok(target);
  assert.equal(target.surface, 'watch');
  assert.equal(target.placement, 'before');
  assert.equal(target.variant, 'block');
  assert.equal(target.element as unknown, secondaryActionsRow);

  // Also works when signed in (addToWatchlist / removeFromWatchlist)
  const signedInBtn = createFakeEl('button', {
    attrs: { 'data-testid': 'removeFromWatchlist', 'aria-label': 'Remove from Watchlist' },
    text: 'In Watchlist',
  });
  const signedInRow = createFakeEl('div', { children: [signedInBtn] });
  const signedInTop = createFakeEl('div', {
    attrs: { 'data-testid': 'metadata-top-level-items' },
    children: [
      createFakeEl('h1', { attrs: { 'data-testid': 'metadata-title' }, text: 'Hannibal' }),
      signedInRow,
    ],
  });
  const signedInTarget = findPlexWatchInjectionTarget(
    createFakeDoc(createFakeEl('body', { children: [signedInTop] })),
  );
  assert.ok(signedInTarget);
  assert.equal(signedInTarget.placement, 'before');
  assert.equal(signedInTarget.element as unknown, signedInRow);
});

test('findPlexAppInjectionTarget places links before "Отметить как просмотрено" action bar on app.plex.tv', () => {
  const playBtn = createFakeEl('button', {
    attrs: { 'data-testid': 'preplay-play' },
    text: 'Пауза',
  });
  const playedBtn = createFakeEl('button', {
    attrs: {
      'data-testid': 'preplay-togglePlayedState',
      'aria-label': 'Отметить как просмотрено',
    },
    text: 'Отметить как просмотрено',
  });
  const moreBtn = createFakeEl('button', {
    attrs: { 'data-testid': 'preplay-more', 'aria-label': 'Подробнее' },
  });
  const actionBar = createFakeEl('div', {
    children: [playBtn, playedBtn, moreBtn],
  });
  const topLevel = createFakeEl('div', {
    attrs: { 'data-testid': 'metadata-top-level-items' },
    children: [
      createFakeEl('h1', { attrs: { 'data-testid': 'metadata-title' }, text: 'Ганнибал' }),
      actionBar,
    ],
  });
  const doc = createFakeDoc(createFakeEl('body', { children: [topLevel] }));

  const target = findPlexAppInjectionTarget(doc);
  assert.ok(target);
  assert.equal(target.surface, 'app');
  assert.equal(target.placement, 'before');
  assert.equal(target.variant, 'block');
  assert.equal(target.element as unknown, actionBar);

  // Full context on app.plex.tv season page includes both season plexId and parent show plexParentId
  const seasonTitle = createFakeEl('h1', {
    attrs: { 'data-testid': 'metadata-title' },
    children: [
      createFakeEl('a', {
        attrs: {
          href: 'https://app.plex.tv/desktop/#!/provider/tv.plex.provider.metadata/details?key=%2Flibrary%2Fmetadata%2F5d9c08544eefaa001f5daa50',
        },
        text: 'Ганнибал',
      }),
    ],
  });
  const seasonBar = createFakeEl('div', {
    children: [
      createFakeEl('button', {
        attrs: { 'data-testid': 'preplay-togglePlayedState' },
        text: 'Отметить как просмотрено',
      }),
    ],
  });
  const seasonDoc = createFakeDoc(
    createFakeEl('body', {
      children: [
        createFakeEl('div', {
          attrs: { 'data-testid': 'metadata-top-level-items' },
          children: [
            seasonTitle,
            createFakeEl('h2', { attrs: { 'data-testid': 'metadata-subtitle' }, text: 'Season 1' }),
            seasonBar,
          ],
        }),
      ],
    }),
  );
  const seasonCtx = extractPlexPageContext(
    seasonDoc,
    new URL(
      'https://app.plex.tv/desktop/#!/provider/tv.plex.provider.metadata/details?key=/library/metadata/5d9c09bd3c3f87001f361344',
    ),
  );
  assert.ok(seasonCtx);
  assert.equal(seasonCtx.surface, 'app');
  assert.equal(seasonCtx.kind, 'season');
  assert.deepEqual(seasonCtx.ids, {
    plexId: '5d9c09bd3c3f87001f361344',
    plexParentId: '5d9c08544eefaa001f5daa50',
  });
  assert.equal(seasonCtx.searchTitle, 'Ганнибал');
});

test('Plex movie watch tracking supports watch.plex.tv and app.plex.tv playback URLs, guards shows/trailers, and logs history', () => {
  resetPlexWatchState();

  const watchPlayUrl = new URL(
    'https://watch.plex.tv/watch/movie/fist-of-fury-1972?uri=provider%3A%2F%2Ftv.plex.provider.vod%2Flibrary%2Fmetadata%2F5d9f3dc106d220001febeec0',
  );
  assert.deepEqual(parsePlexWatchPlaybackUrl(watchPlayUrl), {
    surface: 'watch',
    kind: 'movie',
    slug: 'fist-of-fury-1972',
    plexId: '5d9f3dc106d220001febeec0',
  });

  const appPlayUrl = new URL(
    'https://app.plex.tv/desktop/#!/provider/tv.plex.provider.vod/details?key=%2Flibrary%2Fmetadata%2F5d9f3dc106d220001febeec0',
  );
  assert.deepEqual(parsePlexWatchPlaybackUrl(appPlayUrl), {
    surface: 'app',
    provider: 'tv.plex.provider.vod',
    plexId: '5d9f3dc106d220001febeec0',
  });

  // Step 1: Remember movie details on watch.plex.tv/movie/fist-of-fury-1972
  const detailsDoc = createFakeDoc(
    createFakeEl('body', {
      children: [
        createFakeEl('div', {
          attrs: { 'data-testid': 'metadata-top-level-items' },
          children: [
            createFakeEl('h1', { attrs: { 'data-testid': 'metadata-title' }, text: 'Fist of Fury' }),
            createFakeEl('span', { attrs: { 'data-testid': 'duration' }, text: '1h 45m' }),
          ],
        }),
        createFakeEl('script', {
          attrs: { type: 'application/ld+json' },
          text: JSON.stringify({
            '@type': 'Movie',
            name: 'Fist of Fury',
            duration: 'P0Y0M0DT0H0M6348S',
            datePublished: '1972-03-22',
          }),
        }),
      ],
    }),
  );
  rememberPlexMovieContext(
    detailsDoc,
    new URL('https://watch.plex.tv/movie/fist-of-fury-1972'),
    { plexId: '5d9f3dc106d220001febeec0', slug: 'fist-of-fury-1972', isMovie: true },
    1_700_000_000_000,
  );

  // Step 2: Playback on watch.plex.tv/watch/movie/... resolves cached movie metadata
  const playerDoc = createFakeDoc(createFakeEl('body'), { title: 'Plex' });
  const watchEpisode = extractCurrentWatchEpisode(playerDoc, watchPlayUrl);
  assert.ok(watchEpisode);
  assert.equal(watchEpisode.cinema, 'plex');
  assert.equal(watchEpisode.episodeKey, 'plex:movie:5d9f3dc106d220001febeec0');
  assert.deepEqual(watchEpisode.seriesIds, { plexId: '5d9f3dc106d220001febeec0' });
  assert.equal(watchEpisode.title, 'Fist of Fury');
  assert.equal(watchEpisode.expectedDurationSeconds, 6348);
  assert.equal(watchEpisode.airDate, '1972-03-22');
  assert.equal(
    watchEpisode.url,
    'https://app.plex.tv/desktop/#!/provider/tv.plex.provider.metadata/details?key=/library/metadata/5d9f3dc106d220001febeec0',
  );

  // Rejects short trailer/ad (< 3 min) when movie is 105 min
  assert.equal(isValidPlaybackCompletionForEpisode(watchEpisode, 90, 95, 0.95, true), false);
  // Accepts actual movie completion (>= 90%)
  assert.equal(isValidPlaybackCompletionForEpisode(watchEpisode, 5900, 6348, 0.93, false), true);

  // Step 3: Playback on app.plex.tv movie VOD URL resolves movie context
  const appMovieDoc = createFakeDoc(
    createFakeEl('body', {
      children: [
        createFakeEl('div', {
          attrs: { 'data-testid': 'metadata-top-level-items' },
          children: [
            createFakeEl('h1', { attrs: { 'data-testid': 'metadata-title' }, text: 'Кулак ярости' }),
            createFakeEl('span', {
              attrs: { 'data-testid': 'metadata-line1' },
              text: 'R 1972 1час. 45мин.',
            }),
          ],
        }),
      ],
    }),
  );
  const appEpisode = extractPlexWatchEpisode(appMovieDoc, appPlayUrl, 1_700_000_010_000);
  assert.ok(appEpisode);
  assert.equal(appEpisode.cinema, 'plex');
  assert.equal(appEpisode.episodeKey, 'plex:movie:5d9f3dc106d220001febeec0');
  assert.equal(appEpisode.title, 'Кулак ярости');
  assert.equal(appEpisode.expectedDurationSeconds, 6300);

  // Step 4: app.plex.tv TV show page is NOT tracked as a movie
  const appShowDoc = createFakeDoc(
    createFakeEl('body', {
      children: [
        createFakeEl('div', {
          attrs: { 'data-testid': 'metadata-top-level-items' },
          children: [
            createFakeEl('h1', { attrs: { 'data-testid': 'metadata-title' }, text: 'Ганнибал' }),
            createFakeEl('span', { attrs: { 'data-testid': 'metadata-line1' }, text: 'TV-MA 2013 Drama' }),
          ],
        }),
        createFakeEl('div', {
          attrs: { 'data-testid': 'metadata-children' },
          children: [
            createFakeEl('div', { attrs: { 'data-testid': 'hubTitle' }, text: 'Seasons' }),
          ],
        }),
      ],
    }),
  );
  const appShowUrl = new URL(
    'https://app.plex.tv/desktop/#!/provider/tv.plex.provider.metadata/details?key=/library/metadata/5d9c08544eefaa001f5daa50',
  );
  assert.equal(extractPlexWatchEpisode(appShowDoc, appShowUrl), null);

  // Step 5: Watch history entry uses Plex cinema label
  const historyEntry = buildWatchHistoryEntry(watchEpisode, [], 1_700_000_020_000);
  assert.equal(historyEntry.cinema, 'plex');
  assert.equal(historyEntry.cinemaLabel, 'Plex');
  assert.equal(historyEntry.episodeTitle, 'Fist of Fury');
  assert.equal(historyEntry.episodeLabel, null);
});

test('Plex bridge extracts metadata from RSC flight payloads and provider JSON and feeds page lookup', () => {
  resetPlexWatchState();

  const rscItems = extractPlexBridgeMetadataFromText(
    '1:{"ratingKey":"5d9c08544eefaa001f5daa50","slug":"hannibal","type":"show"}',
    'https://watch.plex.tv/show/hannibal?_rsc=abc',
  );
  assert.equal(rscItems.length, 1);
  assert.equal(rscItems[0]?.plexId, '5d9c08544eefaa001f5daa50');
  assert.equal(rscItems[0]?.slug, 'hannibal');

  recordPlexBridgeMetadata(rscItems, 1_700_000_000_000);
  const cached = getPlexBridgeMetadataForPage('/show/hannibal', 'hannibal');
  assert.equal(cached?.plexId, '5d9c08544eefaa001f5daa50');

  const vodItems = extractPlexBridgeMetadataFromText(
    JSON.stringify({
      MediaContainer: {
        Metadata: [
          {
            ratingKey: '5d9f3dc106d220001febeec0',
            slug: 'fist-of-fury-1972',
            type: 'movie',
            title: 'Fist of Fury',
            duration: 6348000,
            originallyAvailableAt: '1972-03-22',
          },
        ],
      },
    }),
    'https://vod.provider.plex.tv/playQueues',
  );
  assert.equal(vodItems.length, 1);
  assert.equal(vodItems[0]?.plexId, '5d9f3dc106d220001febeec0');
  assert.equal(vodItems[0]?.durationSeconds, 6348);
  assert.equal(vodItems[0]?.airDate, '1972-03-22');
});

test('renderPlexWatchCompanionLinks mounts surface-adapted buttons inside closed Shadow DOM', () => {
  const originalDocument = globalThis.document;
  const originalRaf = globalThis.requestAnimationFrame;

  try {
    interface MockNode {
      tagName: string;
      className: string;
      href?: string;
      title?: string;
      textContent?: string;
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

    const insertedBefore: Array<{ pos: string; el: MockNode }> = [];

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
          insertedBefore.push({ pos, el });
        },
      };
      node.ownerDocument = mockDoc;
      return node;
    };

    const mockDoc = {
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
    const lookupResult = {
      ...EMPTY_LOOKUP_RESULT,
      wikidataId: 'Q2714946',
      wikidataUrl: 'https://www.wikidata.org/wiki/Q2714946',
      myshowsId: '30963',
      myshowsUrl: 'https://myshows.me/view/30963/',
      plexId: '5d9c08544eefaa001f5daa50',
      plexUrl: buildPlexUrl('5d9c08544eefaa001f5daa50'),
      matchedBy: 'plex' as const,
    };

    // 1. watch.plex.tv surface -> circular --watch buttons placed before target
    renderPlexWatchCompanionLinks(
      { element: anchor, placement: 'before', variant: 'block', surface: 'watch' },
      lookupResult,
      {
        searchTitle: 'Hannibal',
        signature: 'plex-watch',
        enabledSites: ['wikidata', 'myshows', 'plex'],
        currentId: '5d9c08544eefaa001f5daa50',
      },
    );

    assert.equal(insertedBefore.length, 1);
    assert.equal(insertedBefore[0]?.pos, 'beforebegin');
    const watchHost = insertedBefore[0]!.el;
    assert.equal(watchHost.shadowMode, 'closed');
    assert.match(watchHost.className, /watchcompanion-plex-links--watch/);
    const watchInner = watchHost.shadowChildren?.find((c) => c.tagName === 'DIV');
    assert.equal(watchInner?.children.length, 2);
    assert.match(watchInner?.children[0]?.className ?? '', /watchcompanion-plex-provider--watch/);

    // 2. app.plex.tv surface -> rounded-square --app buttons placed before target
    renderPlexWatchCompanionLinks(
      { element: anchor, placement: 'before', variant: 'block', surface: 'app' },
      lookupResult,
      {
        searchTitle: 'Ганнибал',
        signature: 'plex-app',
        enabledSites: ['wikidata', 'myshows', 'plex'],
        currentId: '5d9c08544eefaa001f5daa50',
      },
    );

    assert.equal(insertedBefore.length, 2);
    assert.equal(insertedBefore[1]?.pos, 'beforebegin');
    const appHost = insertedBefore[1]!.el;
    assert.match(appHost.className, /watchcompanion-plex-links--app/);
    const appInner = appHost.shadowChildren?.find((c) => c.tagName === 'DIV');
    assert.match(appInner?.children[0]?.className ?? '', /watchcompanion-plex-provider--app/);
  } finally {
    (globalThis as unknown as { document: unknown }).document = originalDocument;
    (globalThis as unknown as { requestAnimationFrame: unknown }).requestAnimationFrame = originalRaf;
  }
});
