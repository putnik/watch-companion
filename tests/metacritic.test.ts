import assert from 'node:assert/strict';
import test from 'node:test';
import {
  cleanMetacriticDocumentTitle,
  detectMetacriticAnime,
  extractMetacriticExternalIds,
  extractMetacriticPageContext,
  extractMetacriticSearchTitle,
  extractTvGuideMovieIdFromHref,
  extractTvGuideShowIdFromHref,
  findMetacriticInjectionTarget,
  humanizeMetacriticSlug,
  isMetacriticHostname,
  parseMetacriticPath,
} from '../src/content/metacritic.ts';
import {
  buildLinkDescriptors,
  buildMetacriticLinkDescriptors,
  renderMetacriticWatchCompanionLinks,
} from '../src/content/ui.ts';
import { getSitesForHost } from '../src/shared/settings.ts';
import {
  EMPTY_LOOKUP_RESULT,
  buildLookupCacheKey,
  buildSparqlQuery,
  normalizeExternalIds,
  parseSparqlResponse,
} from '../src/shared/sparql.ts';
import { buildMetacriticSearchUrl, buildMetacriticUrl } from '../src/shared/urls.ts';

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
  if (s === 'script[type="application/ld+json"]') {
    return el.tagName === 'SCRIPT' && el.getAttribute('type') === 'application/ld+json';
  }

  const attrEq = s.match(/^([a-z0-9-]*)?\[([a-z0-9-]+)="([^"]+)"\]$/i);
  if (attrEq) {
    const [, tag, attr, val] = attrEq;
    if (tag && el.tagName !== tag.toUpperCase()) return false;
    return el.getAttribute(attr!) === val;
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

function createFakeDoc(root: FakeElement, title = ''): Document {
  return {
    title,
    body: root as unknown as HTMLElement,
    querySelector: (selector: string) => root.querySelector(selector) as unknown as Element | null,
    querySelectorAll: (selector: string) =>
      root.querySelectorAll(selector) as unknown as NodeListOf<Element>,
    createElement: (tag: string) => createFakeEl(tag) as unknown as HTMLElement,
    createElementNS: (_ns: string, tag: string) => createFakeEl(tag) as unknown as Element,
  } as unknown as Document;
}

test('Metacritic hostnames, movie/tv paths, title cleaning, TV Guide ID parsing, and URL builders', () => {
  assert.equal(isMetacriticHostname('www.metacritic.com'), true);
  assert.equal(isMetacriticHostname('metacritic.com'), true);
  assert.equal(isMetacriticHostname('api.metacritic.com'), false);

  assert.deepEqual(parseMetacriticPath('/movie/jumanji-open-world/'), {
    metacriticId: 'movie/jumanji-open-world',
    kind: 'movie',
    slug: 'jumanji-open-world',
  });
  assert.deepEqual(parseMetacriticPath('/tv/harry-potter'), {
    metacriticId: 'tv/harry-potter',
    kind: 'tv',
    slug: 'harry-potter',
  });
  assert.equal(parseMetacriticPath('/tv/harry-potter/critic-reviews/'), null);
  assert.equal(parseMetacriticPath('/game/elden-ring/'), null);
  assert.equal(parseMetacriticPath('/person/jake-kasdan/'), null);

  assert.equal(
    cleanMetacriticDocumentTitle('Jumanji: Open World Reviews - Metacritic'),
    'Jumanji: Open World',
  );
  assert.equal(
    cleanMetacriticDocumentTitle('Harry Potter Reviews - Metacritic'),
    'Harry Potter',
  );
  assert.equal(humanizeMetacriticSlug('jumanji-open-world'), 'jumanji open world');

  assert.equal(
    extractTvGuideShowIdFromHref('https://www.tvguide.com/tvshows/harry-potter/1060525200/'),
    '1060525200',
  );
  assert.equal(
    extractTvGuideShowIdFromHref('https://www.tvguide.com/tvshows/wd/1000000911'),
    '1000000911',
  );
  assert.equal(extractTvGuideShowIdFromHref('https://www.tvguide.com/tvshows/wd/911601'), null);
  assert.equal(extractTvGuideShowIdFromHref('https://www.tvguide.com/'), null);

  assert.equal(
    extractTvGuideMovieIdFromHref('https://www.tvguide.com/movies/bohemian-rhapsody/2030240668/'),
    '2030240668',
  );
  assert.equal(
    extractTvGuideMovieIdFromHref('https://www.tvguide.com/movies/wd/2000122828'),
    '2000122828',
  );
  assert.equal(extractTvGuideMovieIdFromHref('https://www.tvguide.com/movies/wd/135975'), null);
  assert.equal(
    extractTvGuideMovieIdFromHref('https://www.tvguide.com/tvshows/harry-potter/1060525200/'),
    null,
  );

  assert.equal(
    buildMetacriticUrl('movie/jumanji-open-world'),
    'https://www.metacritic.com/movie/jumanji-open-world/',
  );
  assert.equal(
    buildMetacriticUrl('tv/harry-potter'),
    'https://www.metacritic.com/tv/harry-potter/',
  );
  assert.equal(
    buildMetacriticSearchUrl('Jumanji: Open World'),
    'https://www.metacritic.com/search/Jumanji%3A%20Open%20World/',
  );
  assert.equal(buildMetacriticSearchUrl('   '), 'https://www.metacritic.com/search/');
});

test('SPARQL supports Metacritic P1712 lookup, output extraction, and TV Guide P3804 fallback', () => {
  assert.deepEqual(
    normalizeExternalIds({
      metacriticId: '/TV/Harry-Potter/',
      tvGuideId: '1060525200',
    }),
    {
      metacriticId: 'tv/harry-potter',
      tvGuideId: '1060525200',
    },
  );
  assert.deepEqual(normalizeExternalIds({ metacriticId: 'game/elden-ring', tvGuideId: 'abc' }), {});

  assert.equal(
    buildLookupCacheKey({
      metacriticId: 'tv/harry-potter',
      tvGuideId: '1060525200',
    }),
    'mc=tv/harry-potter&tvg=1060525200',
  );

  const query = buildSparqlQuery({
    metacriticId: 'tv/harry-potter',
    tvGuideId: '1060525200',
  });
  assert.ok(query);
  assert.match(query, /wdt:P1712 "tv\/harry-potter"/);
  assert.match(query, /wdt:P3804 "1060525200"/);
  assert.match(query, /OPTIONAL \{ \?item wdt:P1712 \?metacriticIdRaw \. \}/);

  const parsed = parseSparqlResponse({
    results: {
      bindings: [
        {
          item: { type: 'uri', value: 'http://www.wikidata.org/entity/Q117661858' },
          matchedBy: { type: 'literal', value: '3:tvGuide' },
          metacriticId: { type: 'literal', value: 'tv/harry-potter' },
          imdbId: { type: 'literal', value: 'tt27497448' },
        },
      ],
    },
  });
  assert.equal(parsed.wikidataId, 'Q117661858');
  assert.equal(parsed.metacriticId, 'tv/harry-potter');
  assert.equal(parsed.metacriticUrl, 'https://www.metacritic.com/tv/harry-potter/');
  assert.equal(parsed.imdbId, 'tt27497448');
  assert.equal(parsed.matchedBy, 'tvGuide');
});

test('extractMetacriticPageContext extracts title, TV Guide fallback for TV shows, anime genre, and injection target', () => {
  const h1 = createFakeEl('h1', { className: 'text-4xl font-bold', text: 'Harry Potter' });
  const genreAdventure = createFakeEl('a', {
    attrs: { href: 'https://www.metacritic.com/browse/tv/all/adventure/' },
    text: 'Adventure',
  });
  const genreLi = createFakeEl('li', { children: [genreAdventure] });
  const genreList = createFakeEl('ul', {
    className: 'c-genreList flex flex-row',
    children: [genreLi],
  });
  const tvGuideLink = createFakeEl('a', {
    attrs: { href: 'https://www.tvguide.com/tvshows/harry-potter/1060525200/' },
    text: 'TV Guide',
  });
  const networkLinks = createFakeEl('div', {
    attrs: { 'data-testid': 'network-links' },
    children: [tvGuideLink],
  });
  const leftCol = createFakeEl('div', {
    className: 'flex flex-col items-start',
    children: [genreList, networkLinks],
  });
  const heroSummary = createFakeEl('div', {
    attrs: { 'data-testid': 'hero-summary' },
    children: [leftCol],
  });
  const root = createFakeEl('div', { children: [h1, heroSummary] });
  const doc = createFakeDoc(root, 'Harry Potter Reviews - Metacritic');

  assert.equal(extractMetacriticSearchTitle(doc, 'harry-potter'), 'Harry Potter');
  assert.deepEqual(extractMetacriticExternalIds(doc, 'tv/harry-potter', 'tv'), {
    metacriticId: 'tv/harry-potter',
    tvGuideId: '1060525200',
  });
  // Movies do not use TV Guide P3804 show ID fallback
  assert.deepEqual(extractMetacriticExternalIds(doc, 'movie/jumanji-open-world', 'movie'), {
    metacriticId: 'movie/jumanji-open-world',
  });
  // Movies use TV Guide P14552 movie ID fallback when a movie link is present
  const movieTvGuideLink = createFakeEl('a', {
    attrs: { href: 'https://www.tvguide.com/movies/bohemian-rhapsody/2030240668/' },
    text: 'TV Guide',
  });
  const movieDoc = createFakeDoc(createFakeEl('div', { children: [movieTvGuideLink] }));
  assert.deepEqual(extractMetacriticExternalIds(movieDoc, 'movie/bohemian-rhapsody', 'movie'), {
    metacriticId: 'movie/bohemian-rhapsody',
    tvGuideMovieId: '2030240668',
  });
  assert.equal(detectMetacriticAnime(doc), false);

  const target = findMetacriticInjectionTarget(doc);
  assert.ok(target);
  assert.equal(target.element, genreList);
  assert.equal(target.placement, 'after');

  const context = extractMetacriticPageContext(doc, '/tv/harry-potter/', [
    'wikidata',
    'metacritic',
    'imdb',
  ]);
  assert.ok(context);
  assert.equal(context.metacriticId, 'tv/harry-potter');
  assert.equal(context.ids.tvGuideId, '1060525200');
  assert.equal(context.target.element, genreList);

  // Fallback when genre list is absent -> before network-links
  const noGenresCol = createFakeEl('div', { children: [networkLinks] });
  const noGenresHero = createFakeEl('div', {
    attrs: { 'data-testid': 'hero-summary' },
    children: [noGenresCol],
  });
  const target2 = findMetacriticInjectionTarget(
    createFakeDoc(createFakeEl('div', { children: [noGenresHero] })),
  );
  assert.ok(target2);
  assert.equal(target2.element, networkLinks);
  assert.equal(target2.placement, 'before');

  // Anime genre detection
  const animeLink = createFakeEl('a', {
    attrs: { href: 'https://www.metacritic.com/browse/tv/all/anime/' },
    text: 'Anime',
  });
  const animeList = createFakeEl('ul', { className: 'c-genreList', children: [animeLink] });
  assert.equal(
    detectMetacriticAnime(createFakeDoc(createFakeEl('div', { children: [animeList] }))),
    true,
  );
});

test('buildMetacriticLinkDescriptors and renderMetacriticWatchCompanionLinks handle P1712 / P3804 state and Shadow DOM mount', () => {
  assert.deepEqual(
    getSitesForHost(['wikidata', 'metacritic', 'imdb', 'rottentomatoes'], 'metacritic'),
    ['wikidata', 'imdb', 'rottentomatoes'],
  );

  const result = {
    ...EMPTY_LOOKUP_RESULT,
    wikidataId: 'Q117661858',
    wikidataUrl: 'https://www.wikidata.org/wiki/Q117661858',
    imdbId: 'tt27497448',
    imdbUrl: 'https://www.imdb.com/title/tt27497448/',
    metacriticId: 'tv/harry-potter',
    metacriticUrl: 'https://www.metacritic.com/tv/harry-potter/',
    matchedBy: 'metacritic' as const,
  };

  const links = buildMetacriticLinkDescriptors(result, {
    searchTitle: 'Harry Potter',
    currentId: 'tv/harry-potter',
    enabledSites: ['wikidata', 'metacritic', 'imdb', 'myshows'],
  });
  assert.deepEqual(
    links.map((l) => ({ kind: l.kind, href: l.href, isMissing: l.isMissing })),
    [
      { kind: 'wikidata', href: 'https://www.wikidata.org/wiki/Q117661858', isMissing: false },
      { kind: 'imdb', href: 'https://www.imdb.com/title/tt27497448/', isMissing: false },
    ],
  );

  // Found via TV Guide P3804 fallback without P1712 -> gray direct Wikidata link with TV Guide & P1712 hint
  const fallbackOnly = buildMetacriticLinkDescriptors(
    {
      ...EMPTY_LOOKUP_RESULT,
      wikidataId: 'Q117661858',
      wikidataUrl: 'https://www.wikidata.org/wiki/Q117661858',
      matchedBy: 'tvGuide',
    },
    {
      searchTitle: 'Harry Potter',
      currentId: 'tv/harry-potter',
      enabledSites: ['wikidata'],
    },
  );
  assert.equal(fallbackOnly.length, 1);
  assert.equal(fallbackOnly[0]?.isMissing, true);
  assert.match(fallbackOnly[0]?.title ?? '', /TV Guide \(P3804\).*P1712/);

  // Found via TV Guide P14552 movie fallback without P1712 -> gray direct Wikidata link with P14552 & P1712 hint
  const movieFallbackOnly = buildMetacriticLinkDescriptors(
    {
      ...EMPTY_LOOKUP_RESULT,
      wikidataId: 'Q32979504',
      wikidataUrl: 'https://www.wikidata.org/wiki/Q32979504',
      matchedBy: 'tvGuideMovie',
    },
    {
      searchTitle: 'Bohemian Rhapsody',
      currentId: 'movie/bohemian-rhapsody',
      enabledSites: ['wikidata'],
    },
  );
  assert.equal(movieFallbackOnly.length, 1);
  assert.equal(movieFallbackOnly[0]?.isMissing, true);
  assert.match(movieFallbackOnly[0]?.title ?? '', /TV Guide \(P14552\).*P1712/);

  // On other hosts (e.g. MyShows), Metacritic renders direct link when found and search link when showMissingLinks=true
  const onMyShowsFound = buildLinkDescriptors(result, {
    isAnime: false,
    searchTitle: 'Harry Potter',
    enabledSites: ['metacritic'],
  });
  assert.deepEqual(onMyShowsFound, [
    {
      kind: 'metacritic',
      href: 'https://www.metacritic.com/tv/harry-potter/',
      title: 'Metacritic',
      ariaLabel: 'Open on Metacritic',
      isMissing: false,
    },
  ]);

  const onMyShowsMissing = buildLinkDescriptors(
    { ...EMPTY_LOOKUP_RESULT },
    {
      isAnime: false,
      searchTitle: 'Harry Potter',
      enabledSites: ['metacritic'],
      showMissingLinks: true,
    },
  );
  assert.equal(onMyShowsMissing[0]?.kind, 'metacritic');
  assert.equal(onMyShowsMissing[0]?.isMissing, true);
  assert.equal(
    onMyShowsMissing[0]?.href,
    'https://www.metacritic.com/search/Harry%20Potter/',
  );

  // Render mounts inside closed Shadow DOM right after ul.c-genreList
  const prevDocument = globalThis.document;
  const prevRaf = globalThis.requestAnimationFrame;
  const genreList = createFakeEl('ul', { className: 'c-genreList' });
  const container = createFakeEl('div', { children: [genreList] });
  const doc = createFakeDoc(container);

  (globalThis as unknown as { document: Document }).document = doc;
  (globalThis as unknown as { requestAnimationFrame: (cb: FrameRequestCallback) => number }).requestAnimationFrame =
    (cb) => {
      cb(0);
      return 1;
    };

  try {
    renderMetacriticWatchCompanionLinks(
      { element: genreList as unknown as HTMLElement, placement: 'after', variant: 'block' },
      result,
      {
        searchTitle: 'Harry Potter',
        signature: 'mc=tv/harry-potter',
        enabledSites: ['wikidata', 'imdb'],
        currentId: 'tv/harry-potter',
      },
    );

    assert.equal(genreList.insertedAfter.length, 1);
    const wrapper = genreList.insertedAfter[0]!;
    assert.equal(wrapper.dataset.watchcompanion, 'container');
    assert.ok(wrapper.shadowRoot);
    const renderedLinks = wrapper.shadowRoot!.querySelectorAll('a[href]');
    assert.equal(renderedLinks.length, 2);
    assert.match(renderedLinks[0]!.className, /watchcompanion-mc-provider/);
  } finally {
    (globalThis as unknown as { document: typeof prevDocument }).document = prevDocument;
    (globalThis as unknown as { requestAnimationFrame: typeof prevRaf }).requestAnimationFrame = prevRaf;
  }
});
