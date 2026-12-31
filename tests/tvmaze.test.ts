import assert from 'node:assert/strict';
import test from 'node:test';
import {
  cleanTvmazeDocumentTitle,
  detectTvmazeAnime,
  extractTvmazePageContext,
  extractTvmazeSearchTitle,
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

  // Season query uses P10669 only, with NO parent/child P361/P179 traversal or show-level properties
  const seasonQuery = buildSparqlQuery({ entityKind: 'season', tvmazeSeasonId: '134145' });
  assert.ok(seasonQuery);
  assert.match(seasonQuery, /wdt:P10669 "134145"/);
  assert.match(seasonQuery, /OPTIONAL \{ \?item wdt:P10669 \?tvmazeSeasonIdRaw \. \}/);
  assert.doesNotMatch(seasonQuery, /wdt:P361|wdt:P179|wdt:P12035|wdt:P8600|wdt:P345/);

  const parsedSeason = parseSparqlResponse(
    {
      results: {
        bindings: [
          {
            item: { type: 'uri', value: 'http://www.wikidata.org/entity/Q113584587' },
            matchedBy: { type: 'literal', value: '2:tvmazeSeason' },
            tvmazeSeasonId: { type: 'literal', value: '134145' },
            // Even if a show-level property were present, season result ignores it
            imdbId: { type: 'literal', value: 'tt3581920' },
          },
        ],
      },
    },
    'season',
  );
  assert.equal(parsedSeason.entityKind, 'season');
  assert.equal(parsedSeason.wikidataId, 'Q113584587');
  assert.equal(parsedSeason.tvmazeId, '134145');
  assert.equal(parsedSeason.tvmazeUrl, 'https://www.tvmaze.com/seasons/134145/-');
  assert.equal(parsedSeason.imdbId, null);
  assert.equal(parsedSeason.imdbUrl, null);

  // Episode query uses P11294 + IMDb P345, with NO parent/child traversal or show-level properties
  const episodeQuery = buildSparqlQuery({ entityKind: 'episode', tvmazeEpisodeId: '3153912' });
  assert.ok(episodeQuery);
  assert.match(episodeQuery, /wdt:P11294 "3153912"/);
  assert.match(episodeQuery, /OPTIONAL \{ \?item wdt:P11294 \?tvmazeEpisodeIdRaw \. \}/);
  assert.match(episodeQuery, /OPTIONAL \{ \?item wdt:P345 \?imdbIdRaw \. \}/);
  assert.doesNotMatch(episodeQuery, /wdt:P361|wdt:P179|wdt:P12035|wdt:P8600/);

  const parsedEpisode = parseSparqlResponse(
    {
      results: {
        bindings: [
          {
            item: { type: 'uri', value: 'http://www.wikidata.org/entity/Q134000001' },
            matchedBy: { type: 'literal', value: '2:tvmazeEpisode' },
            tvmazeEpisodeId: { type: 'literal', value: '3153912' },
            imdbId: { type: 'literal', value: 'tt29611654' },
            myshowsId: { type: 'literal', value: '66778' },
          },
        ],
      },
    },
    'episode',
  );
  assert.equal(parsedEpisode.entityKind, 'episode');
  assert.equal(parsedEpisode.wikidataId, 'Q134000001');
  assert.equal(parsedEpisode.tvmazeId, '3153912');
  assert.equal(parsedEpisode.tvmazeUrl, 'https://www.tvmaze.com/episodes/3153912');
  assert.equal(parsedEpisode.imdbId, 'tt29611654');
  assert.equal(parsedEpisode.imdbUrl, 'https://www.imdb.com/title/tt29611654/');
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
  assert.equal(seasonCtx.kind, 'season');
  assert.equal(seasonCtx.entityKind, 'season');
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

  // 3. Episode page
  const epH1 = createFakeEl('h1', { text: 'Convergence' });
  const epNav = createFakeEl('nav', { className: 'tvm-episode-navigation' });
  const epArticle = createFakeEl('article', { text: 'As the Wolves and the Scars prepare...' });
  const epWatchCard = createFakeEl('section', { className: 'tvm-card tvm-show-watch-card' });
  const epSummary = createFakeEl('article', {
    className: 'tvm-episode-summary',
    children: [epH1, epNav, epArticle, epWatchCard],
  });
  const epDoc = createFakeDoc(createFakeEl('div', { children: [breadcrumbNav, epSummary] }), {
    title: 'Convergence - The Last of Us 2x07 | TVmaze',
    theme: 'dark',
  });

  assert.equal(extractTvmazeSearchTitle(epDoc, 'episode', 'the-last-of-us-2x07-convergence'), 'Convergence The Last of Us');
  const epCtx = extractTvmazePageContext(epDoc, '/episodes/3153912/the-last-of-us-2x07-convergence', [
    'wikidata',
    'tvmaze',
    'imdb',
  ]);
  assert.ok(epCtx);
  assert.equal(epCtx.kind, 'episode');
  assert.equal(epCtx.entityKind, 'episode');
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
  assert.equal(isSiteSupportedForEntityKind('imdb', 'episode'), true);
  assert.equal(isSiteSupportedForEntityKind('myshows', 'episode'), false);

  // Season page: only Wikidata (no show-level sites even when showMissingLinks=true)
  const seasonResult = {
    ...EMPTY_LOOKUP_RESULT,
    entityKind: 'season' as const,
    wikidataId: 'Q113584587',
    wikidataUrl: 'https://www.wikidata.org/wiki/Q113584587',
    tvmazeId: '134145',
    tvmazeUrl: 'https://www.tvmaze.com/seasons/134145/-',
    matchedBy: 'tvmazeSeason' as const,
  };
  const seasonLinks = buildTvmazeLinkDescriptors(seasonResult, {
    entityKind: 'season',
    searchTitle: 'The Last of Us Season 1',
    currentId: '134145',
    enabledSites: ['wikidata', 'myshows', 'imdb', 'tmdb', 'tvmaze'],
    showMissingLinks: true,
  });
  assert.deepEqual(
    seasonLinks.map((l) => ({ kind: l.kind, href: l.href, isMissing: l.isMissing })),
    [{ kind: 'wikidata', href: 'https://www.wikidata.org/wiki/Q113584587', isMissing: false }],
  );

  // Episode page: Wikidata + IMDb only (no show-level sites even when showMissingLinks=true)
  const episodeResult = {
    ...EMPTY_LOOKUP_RESULT,
    entityKind: 'episode' as const,
    wikidataId: 'Q134000001',
    wikidataUrl: 'https://www.wikidata.org/wiki/Q134000001',
    imdbId: 'tt29611654',
    imdbUrl: 'https://www.imdb.com/title/tt29611654/',
    tvmazeId: '3153912',
    tvmazeUrl: 'https://www.tvmaze.com/episodes/3153912',
    matchedBy: 'tvmazeEpisode' as const,
  };
  const episodeLinks = buildTvmazeLinkDescriptors(episodeResult, {
    entityKind: 'episode',
    searchTitle: 'Convergence The Last of Us',
    currentId: '3153912',
    enabledSites: ['wikidata', 'myshows', 'imdb', 'tmdb', 'tvmaze'],
    showMissingLinks: true,
  });
  assert.deepEqual(
    episodeLinks.map((l) => ({ kind: l.kind, href: l.href, isMissing: l.isMissing })),
    [
      { kind: 'wikidata', href: 'https://www.wikidata.org/wiki/Q134000001', isMissing: false },
      { kind: 'imdb', href: 'https://www.imdb.com/title/tt29611654/', isMissing: false },
    ],
  );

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
