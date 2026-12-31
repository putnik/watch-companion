import assert from 'node:assert/strict';
import test from 'node:test';
import {
  cleanTvmazeDocumentTitle,
  detectTvmazeAnime,
  extractTvmazeEpisodePosition,
  extractTvmazePageContext,
  extractTvmazeParentShowId,
  extractTvmazeSearchTitle,
  extractTvmazeSeasonNumber,
  findTvmazeInjectionTarget,
  humanizeTvmazeSlug,
  isTvmazeDarkSurface,
  isTvmazeHostname,
  parseTvmazePath,
} from '../src/content/tvmaze.ts';
import {
  buildLinkDescriptors,
  buildTvmazeLinkDescriptors,
  renderTvmazeWatchCompanionLinks,
} from '../src/content/ui.ts';
import { getSitesForHost, isSiteSupportedForEntityKind } from '../src/shared/settings.ts';
import {
  EMPTY_LOOKUP_RESULT,
  buildLookupCacheKey,
  buildSparqlQuery,
  normalizeExternalIds,
  parseSparqlResponse,
  resolveEntityKind,
} from '../src/shared/sparql.ts';
import {
  buildKinopoiskEpisodeUrl,
  buildMetacriticSeasonUrl,
  buildRottenTomatoesEpisodeUrl,
  buildRottenTomatoesSeasonUrl,
  buildTmdbEpisodeUrl,
  buildTmdbSeasonUrl,
  buildTmdbTvEpisodeByNumberUrl,
  buildTmdbTvSeasonByNumberUrl,
  buildTraktEpisodeUrl,
  buildTraktSeasonUrl,
  buildTvmazeEpisodeUrl,
  buildTvmazeSearchUrl,
  buildTvmazeSeasonUrl,
  buildTvmazeShowUrl,
} from '../src/shared/urls.ts';

interface FakeElement {
  tagName: string;
  id?: string;
  href?: string;
  className: string;
  textContent: string;
  attrs: Record<string, string>;
  dataset: Record<string, string>;
  children: FakeElement[];
  parentElement: FakeElement | null;
  firstElementChild: FakeElement | null;
  ownerDocument?: Document;
  isConnected: boolean;
  shadowRoot: FakeElement | null;
  insertedBefore: FakeElement[];
  insertedAfter: FakeElement[];
  appended: FakeElement[];
  classList: { contains(cls: string): boolean };
  getAttribute(name: string): string | null;
  setAttribute(name: string, value: string): void;
  hasAttribute(name: string): boolean;
  closest(selector: string): FakeElement | null;
  querySelector(selector: string): FakeElement | null;
  querySelectorAll(selector: string): FakeElement[];
  appendChild(child: FakeElement): FakeElement;
  insertAdjacentElement(position: string, el: FakeElement): FakeElement;
  attachShadow(init: { mode: 'open' | 'closed' }): FakeElement;
  remove(): void;
}

function matchesSimpleSelector(el: FakeElement, selector: string): boolean {
  const s = selector.trim();
  if (!s) return false;
  if (s === '[data-watchcompanion]') return el.hasAttribute('data-watchcompanion');
  if (s === '[data-watchcompanion]:not([data-watchcompanion="toast"])') {
    return el.hasAttribute('data-watchcompanion') && el.getAttribute('data-watchcompanion') !== 'toast';
  }
  if (s === 'a[href]') return el.tagName === 'A' && Boolean(el.getAttribute('href'));
  if (s === 'meta[property="og:title"]') {
    return el.tagName === 'META' && el.getAttribute('property') === 'og:title';
  }

  const parts = s.match(/^([a-z0-9-]*)?(#[a-z0-9_-]+)?((?:\.[a-z0-9_-]+)*)$/i);
  if (!parts) return false;
  const [, tag, idPart, classPart] = parts;
  if (tag && el.tagName !== tag.toUpperCase()) return false;
  if (idPart && el.id !== idPart.slice(1)) return false;
  if (classPart) {
    const classes = new Set(el.className.split(/\s+/).filter(Boolean));
    for (const cls of classPart.split('.').filter(Boolean)) {
      if (!classes.has(cls)) return false;
    }
  }
  return Boolean(tag || idPart || classPart);
}

function matchesSelectorChain(el: FakeElement, chain: string): boolean {
  const tokens = chain.trim().split(/\s+/);
  let idx = tokens.length - 1;
  let current: FakeElement | null = el;

  if (!current || !matchesSimpleSelector(current, tokens[idx]!)) {
    return false;
  }
  idx--;

  while (idx >= 0) {
    const token = tokens[idx]!;
    let ancestor = current?.parentElement ?? null;
    let matched: FakeElement | null = null;
    while (ancestor) {
      if (matchesSimpleSelector(ancestor, token)) {
        matched = ancestor;
        break;
      }
      ancestor = ancestor.parentElement;
    }
    if (!matched) return false;
    current = matched;
    idx--;
  }

  return true;
}

function matchesSelector(el: FakeElement, selector: string): boolean {
  return selector.split(',').some((part) => matchesSelectorChain(el, part.trim()));
}

function createFakeEl(
  tagName: string,
  options: {
    id?: string;
    className?: string;
    text?: string;
    attrs?: Record<string, string>;
    children?: FakeElement[];
  } = {},
): FakeElement {
  const attrs: Record<string, string> = { ...(options.attrs ?? {}) };
  if (options.id) attrs.id = options.id;
  const dataset: Record<string, string> = {};

  const el: FakeElement = {
    tagName: tagName.toUpperCase(),
    id: options.id,
    className: options.className ?? '',
    textContent: options.text ?? '',
    attrs,
    dataset,
    children: [],
    parentElement: null,
    get firstElementChild() {
      return el.children[0] ?? null;
    },
    isConnected: true,
    shadowRoot: null,
    insertedBefore: [],
    insertedAfter: [],
    appended: [],
    classList: {
      contains(cls: string) {
        return el.className.split(/\s+/).includes(cls);
      },
    },
    getAttribute(name: string) {
      if (name === 'id') return el.id ?? attrs.id ?? null;
      if (name === 'href') return el.href ?? attrs.href ?? null;
      if (name.startsWith('data-')) {
        const camel = name
          .slice(5)
          .replace(/-([a-z])/g, (_, ch: string) => ch.toUpperCase());
        if (camel in dataset) return dataset[camel]!;
      }
      return name in attrs ? attrs[name]! : null;
    },
    setAttribute(name: string, value: string) {
      attrs[name] = value;
      if (name === 'id') el.id = value;
      if (name === 'class') el.className = value;
      if (name.startsWith('data-')) {
        const camel = name
          .slice(5)
          .replace(/-([a-z])/g, (_, ch: string) => ch.toUpperCase());
        dataset[camel] = value;
      }
    },
    hasAttribute(name: string) {
      return el.getAttribute(name) !== null;
    },
    closest(selector: string) {
      let cur: FakeElement | null = el;
      while (cur) {
        if (matchesSelector(cur, selector)) return cur;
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
          if (matchesSelector(child, selector)) {
            results.push(child);
          }
          visit(child);
        }
      };
      visit(el);
      return results;
    },
    appendChild(child: FakeElement) {
      child.parentElement = el;
      el.children.push(child);
      el.appended.push(child);
      return child;
    },
    insertAdjacentElement(position: string, node: FakeElement) {
      node.parentElement = el.parentElement;
      if (position === 'beforebegin') {
        el.insertedBefore.push(node);
      } else if (position === 'afterend') {
        el.insertedAfter.push(node);
      }
      return node;
    },
    attachShadow() {
      const shadow = createFakeEl('shadow-root');
      shadow.ownerDocument = el.ownerDocument ?? globalThis.document;
      el.shadowRoot = shadow;
      return shadow;
    },
    remove() {
      el.isConnected = false;
    },
  };

  for (const child of options.children ?? []) {
    child.parentElement = el;
    el.children.push(child);
  }

  return el;
}

function createFakeDoc(
  root: FakeElement,
  options: { title?: string; theme?: 'dark' | 'light' } = {},
): Document {
  const htmlEl = createFakeEl('html', {
    className: options.theme === 'light' ? 'no-js' : 'no-js tw-dark',
    attrs: options.theme ? { 'data-tvm-theme': options.theme } : {},
  });
  return {
    title: options.title ?? '',
    documentElement: htmlEl as unknown as HTMLElement,
    body: root as unknown as HTMLElement,
    querySelector: (selector: string) => root.querySelector(selector) as unknown as Element | null,
    querySelectorAll: (selector: string) =>
      root.querySelectorAll(selector) as unknown as NodeListOf<Element>,
    createElement: (tag: string) => createFakeEl(tag) as unknown as HTMLElement,
    createElementNS: (_ns: string, tag: string) => createFakeEl(tag) as unknown as Element,
  } as unknown as Document;
}

test('TVmaze hostnames, show/season/episode paths, title cleaning, theme detection, and URL builders', () => {
  assert.equal(isTvmazeHostname('www.tvmaze.com'), true);
  assert.equal(isTvmazeHostname('tvmaze.com'), true);
  assert.equal(isTvmazeHostname('api.tvmaze.com'), false);

  assert.deepEqual(parseTvmazePath('/shows/46562/the-last-of-us'), {
    kind: 'show',
    entityKind: 'title',
    tvmazeId: '46562',
    slug: 'the-last-of-us',
  });
  assert.deepEqual(parseTvmazePath('/shows/46562/'), {
    kind: 'show',
    entityKind: 'title',
    tvmazeId: '46562',
    slug: '',
  });
  assert.deepEqual(parseTvmazePath('/seasons/134145/the-last-of-us-season-1'), {
    kind: 'season',
    entityKind: 'season',
    tvmazeId: '134145',
    slug: 'the-last-of-us-season-1',
  });
  assert.deepEqual(parseTvmazePath('/seasons/134145/-'), {
    kind: 'season',
    entityKind: 'season',
    tvmazeId: '134145',
    slug: '-',
  });
  assert.deepEqual(parseTvmazePath('/episodes/3153912/the-last-of-us-2x07-convergence'), {
    kind: 'episode',
    entityKind: 'episode',
    tvmazeId: '3153912',
    slug: 'the-last-of-us-2x07-convergence',
  });
  assert.deepEqual(parseTvmazePath('/episodes/3153912'), {
    kind: 'episode',
    entityKind: 'episode',
    tvmazeId: '3153912',
    slug: '',
  });

  // Subpages and invalid IDs must not match
  assert.equal(parseTvmazePath('/shows/46562/the-last-of-us/episodes'), null);
  assert.equal(parseTvmazePath('/seasons/134145/the-last-of-us-season-1/gallery'), null);
  assert.equal(parseTvmazePath('/episodes/3153912/the-last-of-us-2x07-convergence/cast'), null);
  assert.equal(parseTvmazePath('/shows/0/bad'), null);
  assert.equal(parseTvmazePath('/people/123/pedro-pascal'), null);

  assert.equal(cleanTvmazeDocumentTitle('The Last of Us | TVmaze'), 'The Last of Us');
  assert.equal(
    cleanTvmazeDocumentTitle('Convergence - The Last of Us 2x07 | TVmaze'),
    'Convergence - The Last of Us 2x07',
  );
  assert.equal(humanizeTvmazeSlug('the-last-of-us'), 'the last of us');
  assert.equal(humanizeTvmazeSlug('-'), '');

  assert.equal(buildTvmazeShowUrl('46562'), 'https://www.tvmaze.com/shows/46562');
  assert.equal(buildTvmazeSeasonUrl('134145'), 'https://www.tvmaze.com/seasons/134145/-');
  assert.equal(buildTvmazeEpisodeUrl('3153912'), 'https://www.tvmaze.com/episodes/3153912');
  assert.equal(buildTmdbSeasonUrl('144593'), 'https://www.themoviedb.org/tv/season/144593');
  assert.equal(buildTmdbEpisodeUrl('2181581'), 'https://www.themoviedb.org/tv/episode/2181581');
  assert.equal(
    buildTmdbTvSeasonByNumberUrl('100088', 2),
    'https://www.themoviedb.org/tv/100088/season/2',
  );
  assert.equal(buildTmdbTvSeasonByNumberUrl('100088', 0), null);
  assert.equal(
    buildTmdbTvEpisodeByNumberUrl('100088', 2, 1),
    'https://www.themoviedb.org/tv/100088/season/2/episode/1',
  );
  assert.equal(buildTmdbTvEpisodeByNumberUrl('100088', 0, 1), null);
  assert.equal(
    buildTraktSeasonUrl('shows/the-last-of-us', 1),
    'https://trakt.tv/shows/the-last-of-us/seasons/1',
  );
  assert.equal(
    buildTraktEpisodeUrl('shows/the-last-of-us', 1, 1),
    'https://trakt.tv/shows/the-last-of-us/seasons/1/episodes/1',
  );
  assert.equal(buildTraktEpisodeUrl('movies/inception-2010', 1, 1), null);
  assert.equal(
    buildRottenTomatoesSeasonUrl('tv/the_last_of_us', 1),
    'https://www.rottentomatoes.com/tv/the_last_of_us/s01',
  );
  assert.equal(
    buildRottenTomatoesEpisodeUrl('tv/the_last_of_us', 1, 1),
    'https://www.rottentomatoes.com/tv/the_last_of_us/s01/e01',
  );
  assert.equal(
    buildRottenTomatoesEpisodeUrl('tv/the_last_of_us', 12, 14),
    'https://www.rottentomatoes.com/tv/the_last_of_us/s12/e14',
  );
  assert.equal(buildRottenTomatoesEpisodeUrl('m/dune_2021', 1, 1), null);
  assert.equal(
    buildKinopoiskEpisodeUrl('839458', 1, 1),
    'https://www.kinopoisk.ru/series/839458/season-1/episode-1/',
  );
  assert.equal(buildKinopoiskEpisodeUrl('839458', 0, 1), null);
  assert.equal(buildKinopoiskEpisodeUrl('abc', 1, 1), null);
  assert.equal(
    buildMetacriticSeasonUrl('tv/the-last-of-us', 1),
    'https://www.metacritic.com/tv/the-last-of-us/season-1/',
  );
  assert.equal(buildMetacriticSeasonUrl('movie/dune', 1), null);
  assert.equal(buildTvmazeSearchUrl('The Last of Us'), 'https://www.tvmaze.com/search?q=The+Last+of+Us');
  assert.equal(buildTvmazeSearchUrl('   '), 'https://www.tvmaze.com/search');

  assert.equal(isTvmazeDarkSurface(createFakeDoc(createFakeEl('div'), { theme: 'dark' })), true);
  assert.equal(isTvmazeDarkSurface(createFakeDoc(createFakeEl('div'), { theme: 'light' })), false);
});

test('SPARQL scopes show (P8600), season (P10669), and episode (P11294 + IMDb P345) queries and results', () => {
  assert.equal(resolveEntityKind({ tvmazeShowId: '46562' }), 'title');
  assert.equal(resolveEntityKind({ tvmazeSeasonId: '134145' }), 'season');
  assert.equal(resolveEntityKind({ tvmazeEpisodeId: '3153912' }), 'episode');

  assert.deepEqual(normalizeExternalIds({ tvmazeShowId: '0', tvmazeSeasonId: 'abc' }), {});
  assert.equal(buildLookupCacheKey({ tvmazeShowId: '46562' }), 'tvm=46562');
  assert.equal(
    buildLookupCacheKey({ entityKind: 'season', tvmazeSeasonId: '134145' }),
    'kind=season&tvms=134145',
  );
  assert.equal(
    buildLookupCacheKey({ entityKind: 'episode', tvmazeEpisodeId: '3153912' }),
    'kind=episode&tvme=3153912',
  );

  // Show (title) query uses P8600 and full title properties
  const showQuery = buildSparqlQuery({ tvmazeShowId: '46562' });
  assert.ok(showQuery);
  assert.match(showQuery, /wdt:P8600 "46562"/);
  assert.match(showQuery, /OPTIONAL \{ \?item wdt:P8600 \?tvmazeShowIdRaw \. \}/);
  assert.match(showQuery, /wdt:P12035 \?myshowsIdRaw/);

  const parsedShow = parseSparqlResponse({
    results: {
      bindings: [
        {
          item: { type: 'uri', value: 'http://www.wikidata.org/entity/Q107584210' },
          matchedBy: { type: 'literal', value: '2:tvmazeShow' },
          tvmazeShowId: { type: 'literal', value: '46562' },
          imdbId: { type: 'literal', value: 'tt3581920' },
          myshowsId: { type: 'literal', value: '66778' },
        },
      ],
    },
  });
  assert.equal(parsedShow.entityKind, 'title');
  assert.equal(parsedShow.tvmazeId, '46562');
  assert.equal(parsedShow.tvmazeUrl, 'https://www.tvmaze.com/shows/46562');
  assert.equal(parsedShow.imdbId, 'tt3581920');
  assert.equal(parsedShow.myshowsId, '66778');

  // Season query uses P10669 + Plex P11460 + TMDB P12558 + Trakt P8013 + RT P1258 + Metacritic P1712 (like Q107549810)
  const seasonQuery = buildSparqlQuery({ entityKind: 'season', tvmazeSeasonId: '134145' });
  assert.ok(seasonQuery);
  assert.match(seasonQuery, /wdt:P10669 "134145"/);
  assert.match(seasonQuery, /OPTIONAL \{ \?item wdt:P10669 \?tvmazeSeasonIdRaw \. \}/);
  assert.match(seasonQuery, /OPTIONAL \{ \?item wdt:P11460 \?plexIdRaw \. \}/);
  assert.match(seasonQuery, /OPTIONAL \{ \?item wdt:P12558 \?tmdbSeasonIdRaw \. \}/);
  assert.match(seasonQuery, /OPTIONAL \{ \?item wdt:P8013 \?traktIdRaw \. \}/);
  assert.match(seasonQuery, /OPTIONAL \{ \?item wdt:P1258 \?rottenTomatoesIdRaw \. \}/);
  assert.match(seasonQuery, /OPTIONAL \{ \?item wdt:P1712 \?metacriticIdRaw \. \}/);
  assert.doesNotMatch(seasonQuery, /wdt:P361|wdt:P179|wdt:P12035|wdt:P8600|wdt:P345/);

  const parsedSeason = parseSparqlResponse(
    {
      results: {
        bindings: [
          {
            item: { type: 'uri', value: 'http://www.wikidata.org/entity/Q107549810' },
            matchedBy: { type: 'literal', value: '2:tvmazeSeason' },
            tvmazeSeasonId: { type: 'literal', value: '134145' },
            plexId: { type: 'literal', value: '5d9c08544eefaa001f5daa50' },
            tmdbSeasonId: { type: 'literal', value: '144593' },
            traktId: { type: 'literal', value: 'shows/the-last-of-us/seasons/1' },
            rottenTomatoesId: { type: 'literal', value: 'tv/the_last_of_us/s01' },
            metacriticId: { type: 'literal', value: 'tv/the-last-of-us/season-1' },
            // Even if a show-level property were present, season result ignores it
            imdbId: { type: 'literal', value: 'tt3581920' },
          },
        ],
      },
    },
    'season',
  );
  assert.equal(parsedSeason.entityKind, 'season');
  assert.equal(parsedSeason.wikidataId, 'Q107549810');
  assert.equal(parsedSeason.tvmazeId, '134145');
  assert.equal(parsedSeason.tvmazeUrl, 'https://www.tvmaze.com/seasons/134145/-');
  assert.equal(parsedSeason.plexId, '5d9c08544eefaa001f5daa50');
  assert.equal(
    parsedSeason.plexUrl,
    'https://app.plex.tv/desktop/#!/provider/tv.plex.provider.metadata/details?key=/library/metadata/5d9c08544eefaa001f5daa50',
  );
  assert.equal(parsedSeason.tmdbId, '144593');
  assert.equal(parsedSeason.tmdbUrl, 'https://www.themoviedb.org/tv/season/144593');
  assert.equal(parsedSeason.traktId, 'shows/the-last-of-us/seasons/1');
  assert.equal(parsedSeason.traktUrl, 'https://trakt.tv/shows/the-last-of-us/seasons/1');
  assert.equal(parsedSeason.rottenTomatoesId, 'tv/the_last_of_us/s01');
  assert.equal(parsedSeason.rottenTomatoesUrl, 'https://www.rottentomatoes.com/tv/the_last_of_us/s01');
  assert.equal(parsedSeason.metacriticId, 'tv/the-last-of-us/season-1');
  assert.equal(parsedSeason.metacriticUrl, 'https://www.metacritic.com/tv/the-last-of-us/season-1/');
  assert.equal(parsedSeason.imdbId, null);
  assert.equal(parsedSeason.imdbUrl, null);

  // Episode query uses P11294 + IMDb P345 + Plex P11460 + TMDB P12559 + Trakt P8013 + RT P1258 + Metacritic P1712 (like Q116169494)
  const episodeQuery = buildSparqlQuery({ entityKind: 'episode', tvmazeEpisodeId: '3153912' });
  assert.ok(episodeQuery);
  assert.match(episodeQuery, /wdt:P11294 "3153912"/);
  assert.match(episodeQuery, /OPTIONAL \{ \?item wdt:P11294 \?tvmazeEpisodeIdRaw \. \}/);
  assert.match(episodeQuery, /OPTIONAL \{ \?item wdt:P345 \?imdbIdRaw \. \}/);
  assert.match(episodeQuery, /OPTIONAL \{ \?item wdt:P11460 \?plexIdRaw \. \}/);
  assert.match(episodeQuery, /OPTIONAL \{ \?item wdt:P12559 \?tmdbEpisodeIdRaw \. \}/);
  assert.match(episodeQuery, /OPTIONAL \{ \?item wdt:P8013 \?traktIdRaw \. \}/);
  assert.match(episodeQuery, /OPTIONAL \{ \?item wdt:P1258 \?rottenTomatoesIdRaw \. \}/);
  assert.match(episodeQuery, /OPTIONAL \{ \?item wdt:P1712 \?metacriticIdRaw \. \}/);
  assert.doesNotMatch(episodeQuery, /wdt:P361|wdt:P179|wdt:P12035|wdt:P8600/);

  const parsedEpisode = parseSparqlResponse(
    {
      results: {
        bindings: [
          {
            item: { type: 'uri', value: 'http://www.wikidata.org/entity/Q116169494' },
            matchedBy: { type: 'literal', value: '2:tvmazeEpisode' },
            tvmazeEpisodeId: { type: 'literal', value: '3153912' },
            imdbId: { type: 'literal', value: 'tt11957006' },
            plexId: { type: 'literal', value: '5e7218eb388dc2003e4495ac' },
            tmdbEpisodeId: { type: 'literal', value: '2181581' },
            traktId: { type: 'literal', value: 'shows/the-last-of-us/seasons/1/episodes/1' },
            rottenTomatoesId: { type: 'literal', value: 'tv/the_last_of_us/s01/e01' },
            metacriticId: {
              type: 'literal',
              value: 'tv/the-last-of-us/season-1/episode-1-when-youre-lost-in-the-darkness',
            },
            myshowsId: { type: 'literal', value: '66778' },
          },
        ],
      },
    },
    'episode',
  );
  assert.equal(parsedEpisode.entityKind, 'episode');
  assert.equal(parsedEpisode.wikidataId, 'Q116169494');
  assert.equal(parsedEpisode.tvmazeId, '3153912');
  assert.equal(parsedEpisode.tvmazeUrl, 'https://www.tvmaze.com/episodes/3153912');
  assert.equal(parsedEpisode.imdbId, 'tt11957006');
  assert.equal(parsedEpisode.imdbUrl, 'https://www.imdb.com/title/tt11957006/');
  assert.equal(parsedEpisode.plexId, '5e7218eb388dc2003e4495ac');
  assert.equal(
    parsedEpisode.plexUrl,
    'https://app.plex.tv/desktop/#!/provider/tv.plex.provider.metadata/details?key=/library/metadata/5e7218eb388dc2003e4495ac',
  );
  assert.equal(parsedEpisode.tmdbId, '2181581');
  assert.equal(parsedEpisode.tmdbUrl, 'https://www.themoviedb.org/tv/episode/2181581');
  assert.equal(parsedEpisode.traktId, 'shows/the-last-of-us/seasons/1/episodes/1');
  assert.equal(
    parsedEpisode.traktUrl,
    'https://trakt.tv/shows/the-last-of-us/seasons/1/episodes/1',
  );
  assert.equal(parsedEpisode.rottenTomatoesId, 'tv/the_last_of_us/s01/e01');
  assert.equal(
    parsedEpisode.rottenTomatoesUrl,
    'https://www.rottentomatoes.com/tv/the_last_of_us/s01/e01',
  );
  assert.equal(
    parsedEpisode.metacriticUrl,
    'https://www.metacritic.com/tv/the-last-of-us/season-1/episode-1-when-youre-lost-in-the-darkness/',
  );
  assert.equal(parsedEpisode.myshowsId, null);
});

test('extractTvmazePageContext finds injection targets after description and before JustWatch for shows, seasons, and episodes', () => {
  // 1. Show page
  const showH1 = createFakeEl('h1', { text: 'The Last of Us' });
  const genreRow = createFakeEl('span', { className: 'tvm-show-genre-row', text: 'Drama · Action' });
  const showHeader = createFakeEl('header', { className: 'tvm-show-header', children: [showH1, genreRow] });
  const showArticle = createFakeEl('article', { text: 'After a global pandemic...' });
  const showSummary = createFakeEl('section', { className: 'tvm-show-summary', children: [showArticle] });
  const watchCard = createFakeEl('section', { id: 'watch-show', className: 'tvm-card tvm-show-watch-card' });
  const showMainCol = createFakeEl('div', {
    className: 'tvm-show-main-column',
    children: [showHeader, showSummary, watchCard],
  });
  const showDoc = createFakeDoc(showMainCol, { title: 'The Last of Us | TVmaze', theme: 'dark' });

  const showCtx = extractTvmazePageContext(showDoc, '/shows/46562/the-last-of-us', [
    'wikidata',
    'tvmaze',
    'imdb',
  ]);
  assert.ok(showCtx);
  assert.equal(showCtx.kind, 'show');
  assert.equal(showCtx.entityKind, 'title');
  assert.deepEqual(showCtx.ids, { entityKind: 'title', tvmazeShowId: '46562' });
  assert.equal(showCtx.searchTitle, 'The Last of Us');
  assert.equal(showCtx.isAnime, false);
  assert.equal(showCtx.isDark, true);
  assert.equal(showCtx.target.element, showSummary);
  assert.equal(showCtx.target.placement, 'after');

  // Anime genre detection
  const animeGenre = createFakeEl('span', { className: 'tvm-show-genre-row', text: 'Anime · Fantasy' });
  assert.equal(detectTvmazeAnime(createFakeDoc(createFakeEl('div', { children: [animeGenre] }))), true);

  // 2. Season page
  const showCrumb = createFakeEl('a', {
    attrs: { href: 'https://www.tvmaze.com/shows/46562/the-last-of-us' },
    text: 'The Last of Us',
  });
  const breadcrumbNav = createFakeEl('nav', { className: 'tvm-breadcrumb-nav', children: [showCrumb] });
  const seasonH1 = createFakeEl('h1', { text: 'Season 1' });
  const seasonNav = createFakeEl('nav', { className: 'tvm-season-navigation' });
  const seasonArticle = createFakeEl('article', { text: 'The Last of Us takes place 20 years after...' });
  const seasonWatchCard = createFakeEl('section', { className: 'tvm-card tvm-show-watch-card' });
  const seasonSummary = createFakeEl('article', {
    className: 'tvm-season-summary',
    children: [seasonH1, seasonNav, seasonArticle, seasonWatchCard],
  });
  const seasonDoc = createFakeDoc(createFakeEl('div', { children: [breadcrumbNav, seasonSummary] }), {
    title: 'Season 1 - The Last of Us | TVmaze',
    theme: 'light',
  });

  const seasonCtx = extractTvmazePageContext(seasonDoc, '/seasons/134145/the-last-of-us-season-1', [
    'wikidata',
    'tvmaze',
    'imdb',
  ]);
  assert.ok(seasonCtx);
  assert.equal(extractTvmazeSeasonNumber(seasonDoc, 'the-last-of-us-season-1'), 1);
  assert.equal(extractTvmazeSeasonNumber(createFakeDoc(createFakeEl('div')), 'the-last-of-us-season-2'), 2);
  assert.equal(seasonCtx.kind, 'season');
  assert.equal(seasonCtx.entityKind, 'season');
  assert.equal(seasonCtx.parentShowId, '46562');
  assert.equal(seasonCtx.seasonNumber, 1);
  assert.deepEqual(seasonCtx.ids, { entityKind: 'season', tvmazeSeasonId: '134145' });
  assert.equal(seasonCtx.searchTitle, 'The Last of Us Season 1');
  assert.equal(seasonCtx.isDark, false);
  assert.equal(seasonCtx.target.element, seasonArticle);
  assert.equal(seasonCtx.target.placement, 'after');

  // Season page without description article falls back to before JustWatch watch card
  const seasonNoArticle = createFakeEl('article', {
    className: 'tvm-season-summary',
    children: [seasonH1, seasonNav, seasonWatchCard],
  });
  const seasonFallbackTarget = findTvmazeInjectionTarget(
    createFakeDoc(createFakeEl('div', { children: [seasonNoArticle] })),
    'season',
  );
  assert.ok(seasonFallbackTarget);
  assert.equal(seasonFallbackTarget.element, seasonWatchCard);
  assert.equal(seasonFallbackTarget.placement, 'before');

  // 3. Episode page (with Episode Info panel Number: Season 2, Episode 7 + breadcrumb show ID)
  const epH1 = createFakeEl('h1', { text: 'Convergence' });
  const epNav = createFakeEl('nav', { className: 'tvm-episode-navigation' });
  const epArticle = createFakeEl('article', { text: 'As the Wolves and the Scars prepare...' });
  const epWatchCard = createFakeEl('section', { className: 'tvm-card tvm-show-watch-card' });
  const epSummary = createFakeEl('article', {
    className: 'tvm-episode-summary',
    children: [epH1, epNav, epArticle, epWatchCard],
  });
  const epNumDt = createFakeEl('dt', { text: 'Number' });
  const epNumDd = createFakeEl('dd', { text: 'Season 2, Episode 7' });
  const epNumFact = createFakeEl('div', { className: 'tvm-show-fact', children: [epNumDt, epNumDd] });
  const epInfoPanel = createFakeEl('aside', { id: 'general-info-panel', children: [epNumFact] });
  const epDoc = createFakeDoc(createFakeEl('div', { children: [breadcrumbNav, epSummary, epInfoPanel] }), {
    title: 'Convergence - The Last of Us 2x07 | TVmaze',
    theme: 'dark',
  });

  assert.equal(extractTvmazeParentShowId(epDoc), '46562');
  assert.deepEqual(extractTvmazeEpisodePosition(epDoc, 'the-last-of-us-2x07-convergence'), {
    seasonNumber: 2,
    episodeNumber: 7,
  });
  // Slug fallback when info panel is absent
  assert.deepEqual(
    extractTvmazeEpisodePosition(createFakeDoc(createFakeEl('div')), 'the-last-of-us-1x01-when-youre-lost'),
    { seasonNumber: 1, episodeNumber: 1 },
  );
  // Specials are excluded from numbered episode links
  const specialDd = createFakeEl('dd', { text: 'Season 2, Special' });
  const specialFact = createFakeEl('div', {
    className: 'tvm-show-fact',
    children: [createFakeEl('dt', { text: 'Number' }), specialDd],
  });
  const specialDoc = createFakeDoc(
    createFakeEl('div', { children: [createFakeEl('aside', { id: 'general-info-panel', children: [specialFact] })] }),
  );
  assert.equal(extractTvmazeEpisodePosition(specialDoc, 'the-last-of-us-special'), null);

  assert.equal(extractTvmazeSearchTitle(epDoc, 'episode', 'the-last-of-us-2x07-convergence'), 'Convergence The Last of Us');
  const epCtx = extractTvmazePageContext(epDoc, '/episodes/3153912/the-last-of-us-2x07-convergence', [
    'wikidata',
    'tvmaze',
    'imdb',
    'trakt',
    'rottentomatoes',
    'tmdb',
  ]);
  assert.ok(epCtx);
  assert.equal(epCtx.kind, 'episode');
  assert.equal(epCtx.entityKind, 'episode');
  assert.equal(epCtx.parentShowId, '46562');
  assert.deepEqual(epCtx.episodePosition, { seasonNumber: 2, episodeNumber: 7 });
  assert.deepEqual(epCtx.ids, { entityKind: 'episode', tvmazeEpisodeId: '3153912' });
  assert.equal(epCtx.target.element, epArticle);
  assert.equal(epCtx.target.placement, 'after');
});

test('buildTvmazeLinkDescriptors respects entityKind site scoping and renderTvmazeWatchCompanionLinks mounts theme-aware Shadow DOM', () => {
  assert.deepEqual(
    getSitesForHost(['wikidata', 'tvmaze', 'imdb', 'myshows'], 'tvmaze'),
    ['wikidata', 'imdb', 'myshows'],
  );
  assert.equal(isSiteSupportedForEntityKind('myshows', 'title'), true);
  assert.equal(isSiteSupportedForEntityKind('myshows', 'season'), false);
  assert.equal(isSiteSupportedForEntityKind('imdb', 'season'), false);
  assert.equal(isSiteSupportedForEntityKind('wikidata', 'season'), true);
  assert.equal(isSiteSupportedForEntityKind('plex', 'season'), true);
  assert.equal(isSiteSupportedForEntityKind('tmdb', 'season'), true);
  assert.equal(isSiteSupportedForEntityKind('imdb', 'episode'), true);
  assert.equal(isSiteSupportedForEntityKind('plex', 'episode'), true);
  assert.equal(isSiteSupportedForEntityKind('tmdb', 'episode'), true);
  assert.equal(isSiteSupportedForEntityKind('myshows', 'episode'), false);

  // Season page: Wikidata + Plex + TMDB only (no show-level sites even when showMissingLinks=true)
  const seasonResult = {
    ...EMPTY_LOOKUP_RESULT,
    entityKind: 'season' as const,
    wikidataId: 'Q113584587',
    wikidataUrl: 'https://www.wikidata.org/wiki/Q113584587',
    plexId: '5d9c08544eefaa001f5daa50',
    plexUrl:
      'https://app.plex.tv/desktop/#!/provider/tv.plex.provider.metadata/details?key=/library/metadata/5d9c08544eefaa001f5daa50',
    tmdbId: '144593',
    tmdbUrl: 'https://www.themoviedb.org/tv/season/144593',
    tvmazeId: '134145',
    tvmazeUrl: 'https://www.tvmaze.com/seasons/134145/-',
    matchedBy: 'tvmazeSeason' as const,
  };
  const seasonLinks = buildTvmazeLinkDescriptors(seasonResult, {
    entityKind: 'season',
    searchTitle: 'The Last of Us Season 1',
    currentId: '134145',
    enabledSites: ['wikidata', 'plex', 'myshows', 'imdb', 'tmdb', 'tvmaze'],
    showMissingLinks: true,
  });
  assert.deepEqual(
    seasonLinks.map((l) => ({ kind: l.kind, href: l.href, isMissing: l.isMissing })),
    [
      { kind: 'wikidata', href: 'https://www.wikidata.org/wiki/Q113584587', isMissing: false },
      {
        kind: 'plex',
        href: 'https://app.plex.tv/desktop/#!/provider/tv.plex.provider.metadata/details?key=/library/metadata/5d9c08544eefaa001f5daa50',
        isMissing: false,
      },
      { kind: 'tmdb', href: 'https://www.themoviedb.org/tv/season/144593', isMissing: false },
    ],
  );

  // Episode page: Wikidata + Plex + IMDb + TMDB only (no show-level sites even when showMissingLinks=true)
  const episodeResult = {
    ...EMPTY_LOOKUP_RESULT,
    entityKind: 'episode' as const,
    wikidataId: 'Q134000001',
    wikidataUrl: 'https://www.wikidata.org/wiki/Q134000001',
    plexId: '5d9c08544eefaa001f5daa51',
    plexUrl:
      'https://app.plex.tv/desktop/#!/provider/tv.plex.provider.metadata/details?key=/library/metadata/5d9c08544eefaa001f5daa51',
    imdbId: 'tt29611654',
    imdbUrl: 'https://www.imdb.com/title/tt29611654/',
    tmdbId: '2181581',
    tmdbUrl: 'https://www.themoviedb.org/tv/episode/2181581',
    tvmazeId: '3153912',
    tvmazeUrl: 'https://www.tvmaze.com/episodes/3153912',
    matchedBy: 'tvmazeEpisode' as const,
  };
  const episodeLinks = buildTvmazeLinkDescriptors(episodeResult, {
    entityKind: 'episode',
    searchTitle: 'Convergence The Last of Us',
    currentId: '3153912',
    enabledSites: ['wikidata', 'plex', 'myshows', 'imdb', 'tmdb', 'tvmaze'],
    showMissingLinks: true,
  });
  assert.deepEqual(
    episodeLinks.map((l) => ({ kind: l.kind, href: l.href, isMissing: l.isMissing })),
    [
      { kind: 'wikidata', href: 'https://www.wikidata.org/wiki/Q134000001', isMissing: false },
      {
        kind: 'plex',
        href: 'https://app.plex.tv/desktop/#!/provider/tv.plex.provider.metadata/details?key=/library/metadata/5d9c08544eefaa001f5daa51',
        isMissing: false,
      },
      { kind: 'imdb', href: 'https://www.imdb.com/title/tt29611654/', isMissing: false },
      { kind: 'tmdb', href: 'https://www.themoviedb.org/tv/episode/2181581', isMissing: false },
    ],
  );

  // Season & episode inferred gray links (and direct P8013 / P1258 / P1712 / P12558 / P12559 precedence)
  const parentShowResult = {
    ...EMPTY_LOOKUP_RESULT,
    wikidataId: 'Q107584210',
    wikidataUrl: 'https://www.wikidata.org/wiki/Q107584210',
    kinopoiskId: '839458',
    kinopoiskUrl: 'https://www.kinopoisk.ru/film/839458/',
    tmdbId: '100088',
    tmdbUrl: 'https://www.themoviedb.org/tv/100088',
    traktId: 'shows/the-last-of-us',
    traktUrl: 'https://trakt.tv/shows/the-last-of-us',
    rottenTomatoesId: 'tv/the_last_of_us',
    rottenTomatoesUrl: 'https://www.rottentomatoes.com/tv/the_last_of_us',
    metacriticId: 'tv/the-last-of-us',
    metacriticUrl: 'https://www.metacritic.com/tv/the-last-of-us/',
  };

  // Season page with no Wikidata season entity -> inferred gray links for TMDB, Trakt, Rotten Tomatoes, Metacritic
  const inferredSeasonOnly = buildTvmazeLinkDescriptors(
    { ...EMPTY_LOOKUP_RESULT, entityKind: 'season' },
    {
      entityKind: 'season',
      seasonNumber: 2,
      parentSeriesResult: parentShowResult,
      searchTitle: 'The Last of Us Season 2',
      currentId: '148200',
      enabledSites: ['wikidata', 'tmdb', 'trakt', 'rottentomatoes', 'metacritic', 'myshows'],
      showMissingLinks: false,
      language: 'ru',
    },
  );
  assert.deepEqual(
    inferredSeasonOnly.map((l) => ({ kind: l.kind, href: l.href, isMissing: l.isMissing })),
    [
      { kind: 'tmdb', href: 'https://www.themoviedb.org/tv/100088/season/2', isMissing: true },
      { kind: 'trakt', href: 'https://trakt.tv/shows/the-last-of-us/seasons/2', isMissing: true },
      {
        kind: 'rottentomatoes',
        href: 'https://www.rottentomatoes.com/tv/the_last_of_us/s02',
        isMissing: true,
      },
      {
        kind: 'metacritic',
        href: 'https://www.metacritic.com/tv/the-last-of-us/season-2/',
        isMissing: true,
      },
    ],
  );
  assert.match(inferredSeasonOnly[0]?.title ?? '', /S2/);

  // Direct season properties (P8013 / P1258 / P12558 / P1712) override inferred gray links as colored links
  const seasonWithDirectProps = buildTvmazeLinkDescriptors(
    {
      ...seasonResult,
      traktId: 'shows/the-last-of-us/seasons/1',
      traktUrl: 'https://trakt.tv/shows/the-last-of-us/seasons/1',
      rottenTomatoesId: 'tv/the_last_of_us/s01',
      rottenTomatoesUrl: 'https://www.rottentomatoes.com/tv/the_last_of_us/s01',
    },
    {
      entityKind: 'season',
      seasonNumber: 1,
      parentSeriesResult: parentShowResult,
      searchTitle: 'The Last of Us Season 1',
      currentId: '134145',
      enabledSites: ['tmdb', 'trakt', 'rottentomatoes', 'metacritic'],
      showMissingLinks: false,
    },
  );
  assert.deepEqual(
    seasonWithDirectProps.map((l) => ({ kind: l.kind, href: l.href, isMissing: l.isMissing })),
    [
      { kind: 'tmdb', href: 'https://www.themoviedb.org/tv/season/144593', isMissing: false },
      { kind: 'trakt', href: 'https://trakt.tv/shows/the-last-of-us/seasons/1', isMissing: false },
      {
        kind: 'rottentomatoes',
        href: 'https://www.rottentomatoes.com/tv/the_last_of_us/s01',
        isMissing: false,
      },
      {
        kind: 'metacritic',
        href: 'https://www.metacritic.com/tv/the-last-of-us/season-1/',
        isMissing: true,
      },
    ],
  );

  // Even with showMissingLinks=false and no Wikidata episode entity, inferred episode links are shown as gray
  const inferredOnly = buildTvmazeLinkDescriptors(
    { ...EMPTY_LOOKUP_RESULT, entityKind: 'episode' },
    {
      entityKind: 'episode',
      episodePosition: { seasonNumber: 2, episodeNumber: 1 },
      parentSeriesResult: parentShowResult,
      searchTitle: 'Future Days The Last of Us',
      currentId: '3153906',
      enabledSites: ['wikidata', 'kinopoisk', 'tmdb', 'trakt', 'rottentomatoes', 'myshows'],
      showMissingLinks: false,
      language: 'ru',
    },
  );
  assert.deepEqual(
    inferredOnly.map((l) => ({ kind: l.kind, href: l.href, isMissing: l.isMissing })),
    [
      {
        kind: 'kinopoisk',
        href: 'https://www.kinopoisk.ru/series/839458/season-2/episode-1/',
        isMissing: true,
      },
      {
        kind: 'tmdb',
        href: 'https://www.themoviedb.org/tv/100088/season/2/episode/1',
        isMissing: true,
      },
      {
        kind: 'trakt',
        href: 'https://trakt.tv/shows/the-last-of-us/seasons/2/episodes/1',
        isMissing: true,
      },
      {
        kind: 'rottentomatoes',
        href: 'https://www.rottentomatoes.com/tv/the_last_of_us/s02/e01',
        isMissing: true,
      },
    ],
  );
  assert.match(inferredOnly[0]?.title ?? '', /Кинопоиск.*S2E1/);

  // Direct episode properties (P12559 / P8013 / P1258) take precedence over inferred gray links
  const episodeWithDirectProps = buildTvmazeLinkDescriptors(
    {
      ...episodeResult,
      traktId: 'shows/the-last-of-us/seasons/2/episodes/7',
      traktUrl: 'https://trakt.tv/shows/the-last-of-us/seasons/2/episodes/7',
      rottenTomatoesId: 'tv/the_last_of_us/s02/e07',
      rottenTomatoesUrl: 'https://www.rottentomatoes.com/tv/the_last_of_us/s02/e07',
    },
    {
      entityKind: 'episode',
      episodePosition: { seasonNumber: 2, episodeNumber: 7 },
      parentSeriesResult: parentShowResult,
      searchTitle: 'Convergence The Last of Us',
      currentId: '3153912',
      enabledSites: ['tmdb', 'trakt', 'rottentomatoes'],
      showMissingLinks: false,
    },
  );
  assert.deepEqual(
    episodeWithDirectProps.map((l) => ({ kind: l.kind, href: l.href, isMissing: l.isMissing })),
    [
      { kind: 'tmdb', href: 'https://www.themoviedb.org/tv/episode/2181581', isMissing: false },
      {
        kind: 'trakt',
        href: 'https://trakt.tv/shows/the-last-of-us/seasons/2/episodes/7',
        isMissing: false,
      },
      {
        kind: 'rottentomatoes',
        href: 'https://www.rottentomatoes.com/tv/the_last_of_us/s02/e07',
        isMissing: false,
      },
    ],
  );

  // Without episodePosition and with showMissingLinks=false, Trakt & Rotten Tomatoes do not emit broken links
  const withoutPosition = buildTvmazeLinkDescriptors(
    { ...EMPTY_LOOKUP_RESULT, entityKind: 'episode' },
    {
      entityKind: 'episode',
      episodePosition: null,
      parentSeriesResult: parentShowResult,
      searchTitle: 'Special The Last of Us',
      currentId: '999999',
      enabledSites: ['trakt', 'rottentomatoes'],
      showMissingLinks: false,
    },
  );
  assert.deepEqual(withoutPosition, []);

  // On another host (e.g. MyShows), TVmaze renders direct link when found and search link when showMissingLinks=true
  const showResult = {
    ...EMPTY_LOOKUP_RESULT,
    wikidataId: 'Q107584210',
    wikidataUrl: 'https://www.wikidata.org/wiki/Q107584210',
    tvmazeId: '46562',
    tvmazeUrl: 'https://www.tvmaze.com/shows/46562',
    imdbId: 'tt3581920',
    imdbUrl: 'https://www.imdb.com/title/tt3581920/',
    matchedBy: 'tvmazeShow' as const,
  };
  assert.deepEqual(
    buildLinkDescriptors(showResult, {
      isAnime: false,
      searchTitle: 'The Last of Us',
      enabledSites: ['tvmaze'],
    }),
    [
      {
        kind: 'tvmaze',
        href: 'https://www.tvmaze.com/shows/46562',
        title: 'TVmaze',
        ariaLabel: 'Open on TVmaze',
        isMissing: false,
      },
    ],
  );

  const missingOnMyShows = buildLinkDescriptors(
    { ...EMPTY_LOOKUP_RESULT },
    {
      isAnime: false,
      searchTitle: 'The Last of Us',
      enabledSites: ['tvmaze'],
      showMissingLinks: true,
    },
  );
  assert.equal(missingOnMyShows[0]?.kind, 'tvmaze');
  assert.equal(missingOnMyShows[0]?.isMissing, true);
  assert.equal(missingOnMyShows[0]?.href, 'https://www.tvmaze.com/search?q=The+Last+of+Us');

  // Render mounts inside closed Shadow DOM with dark/light class right after summary
  const prevDocument = globalThis.document;
  const prevRaf = globalThis.requestAnimationFrame;
  const summarySection = createFakeEl('section', { className: 'tvm-show-summary' });
  const container = createFakeEl('div', { children: [summarySection] });
  const doc = createFakeDoc(container, { theme: 'dark' });

  (globalThis as unknown as { document: Document }).document = doc;
  (globalThis as unknown as { requestAnimationFrame: (cb: FrameRequestCallback) => number }).requestAnimationFrame =
    (cb) => {
      cb(0);
      return 1;
    };

  try {
    renderTvmazeWatchCompanionLinks(
      { element: summarySection as unknown as HTMLElement, placement: 'after', variant: 'block' },
      showResult,
      {
        entityKind: 'title',
        isDark: true,
        searchTitle: 'The Last of Us',
        signature: 'tvmKind=show|tvmId=46562',
        enabledSites: ['wikidata', 'imdb'],
        currentId: '46562',
      },
    );

    assert.equal(summarySection.insertedAfter.length, 1);
    const wrapper = summarySection.insertedAfter[0]!;
    assert.equal(wrapper.dataset.watchcompanion, 'container');
    assert.match(wrapper.className, /watchcompanion-tvm-links--dark/);
    assert.ok(wrapper.shadowRoot);
    const renderedLinks = wrapper.shadowRoot!.querySelectorAll('a[href]');
    assert.equal(renderedLinks.length, 2);
    assert.match(renderedLinks[0]!.className, /watchcompanion-tvm-provider/);
  } finally {
    (globalThis as unknown as { document: typeof prevDocument }).document = prevDocument;
    (globalThis as unknown as { requestAnimationFrame: typeof prevRaf }).requestAnimationFrame = prevRaf;
  }
});
