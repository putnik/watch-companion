import assert from 'node:assert/strict';
import test from 'node:test';
import {
  cleanTvGuideDocumentTitle,
  detectTvGuideAnime,
  extractMetacriticIdFromHref,
  extractTvGuideExternalIds,
  extractTvGuidePageContext,
  extractTvGuideSearchTitle,
  findTvGuideInjectionTarget,
  humanizeTvGuideSlug,
  isTvGuideHostname,
  parseTvGuidePath,
} from '../src/content/tvguide.ts';
import {
  buildLinkDescriptors,
  buildTvGuideLinkDescriptors,
  renderTvGuideWatchCompanionLinks,
} from '../src/content/ui.ts';
import { getSitesForHost } from '../src/shared/settings.ts';
import {
  EMPTY_LOOKUP_RESULT,
  buildLookupCacheKey,
  buildSparqlQuery,
  normalizeExternalIds,
  parseSparqlResponse,
} from '../src/shared/sparql.ts';
import { buildTvGuideSearchUrl, buildTvGuideUrl } from '../src/shared/urls.ts';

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

test('TV Guide hostnames, show paths, title cleaning, Metacritic ID parsing, and URL builders', () => {
  assert.equal(isTvGuideHostname('www.tvguide.com'), true);
  assert.equal(isTvGuideHostname('tvguide.com'), true);
  assert.equal(isTvGuideHostname('api.tvguide.com'), false);

  assert.deepEqual(parseTvGuidePath('/tvshows/harry-potter/1060525200/'), {
    slug: 'harry-potter',
    tvGuideId: '1060525200',
  });
  assert.deepEqual(parseTvGuidePath('/tvshows/-/1060525200/'), {
    slug: '-',
    tvGuideId: '1060525200',
  });
  assert.deepEqual(parseTvGuidePath('/tvshows/wd/1000000911'), {
    slug: 'wd',
    tvGuideId: '1000000911',
  });
  assert.equal(parseTvGuidePath('/tvshows/1060525200/'), null);
  // Legacy non-10-digit TV Guide IDs are rejected
  assert.equal(parseTvGuidePath('/tvshows/wd/911601'), null);
  assert.equal(parseTvGuidePath('/tvshows/harry-potter/10605252001/'), null);
  assert.equal(parseTvGuidePath('/tvshows/harry-potter/1060525200/episodes/'), null);
  assert.equal(parseTvGuidePath('/movies/dune/12345/'), null);
  assert.equal(parseTvGuidePath('/listings/'), null);

  assert.equal(
    cleanTvGuideDocumentTitle('Harry Potter - Where to Watch and Stream - TV Guide'),
    'Harry Potter',
  );
  assert.equal(cleanTvGuideDocumentTitle('The Bear (2022) - TV Guide'), 'The Bear');
  assert.equal(humanizeTvGuideSlug('harry-potter'), 'harry potter');
  assert.equal(humanizeTvGuideSlug('wd'), '');
  assert.equal(humanizeTvGuideSlug('-'), '');

  assert.equal(
    extractMetacriticIdFromHref('https://www.metacritic.com/tv/harry-potter?ftag=MCD-06-10aaa0f'),
    'tv/harry-potter',
  );
  assert.equal(
    extractMetacriticIdFromHref('https://www.metacritic.com/tv/harry-potter/'),
    'tv/harry-potter',
  );
  assert.equal(extractMetacriticIdFromHref('https://www.metacritic.com/'), null);

  assert.equal(
    buildTvGuideUrl('1060525200'),
    'https://www.tvguide.com/tvshows/wd/1060525200/',
  );
  assert.equal(buildTvGuideUrl('911601'), null);
  assert.equal(buildTvGuideUrl('10605252001'), null);
  assert.equal(buildTvGuideUrl('the-office'), null);
  assert.equal(
    buildTvGuideSearchUrl('Harry Potter'),
    'https://www.tvguide.com/search/?q=Harry+Potter',
  );
  assert.equal(buildTvGuideSearchUrl('   '), 'https://www.tvguide.com/search/');
});

test('SPARQL supports TV Guide P3804 lookup, output extraction, and Metacritic P1712 fallback', () => {
  assert.deepEqual(
    normalizeExternalIds({
      tvGuideId: '1060525200',
      metacriticId: '/TV/Harry-Potter/',
    }),
    {
      tvGuideId: '1060525200',
      metacriticId: 'tv/harry-potter',
    },
  );
  assert.deepEqual(normalizeExternalIds({ tvGuideId: '911601' }), {});
  assert.deepEqual(normalizeExternalIds({ tvGuideId: '10605252001' }), {});
  assert.deepEqual(normalizeExternalIds({ tvGuideId: 'harry-potter' }), {});

  assert.equal(
    buildLookupCacheKey({
      tvGuideId: '1060525200',
      metacriticId: 'tv/harry-potter',
    }),
    'mc=tv/harry-potter&tvg=1060525200',
  );

  const query = buildSparqlQuery({
    tvGuideId: '1060525200',
    metacriticId: 'tv/harry-potter',
  });
  assert.ok(query);
  assert.match(query, /wdt:P3804 "1060525200"/);
  assert.match(query, /wdt:P1712 "tv\/harry-potter"/);
  assert.match(
    query,
    /OPTIONAL \{ \?item wdt:P3804 \?tvGuideIdRaw \. FILTER\(REGEX\(\?tvGuideIdRaw, "\^\[0-9\]\{10\}\$"\)\) \}/,
  );

  const parsed = parseSparqlResponse({
    results: {
      bindings: [
        {
          item: { type: 'uri', value: 'http://www.wikidata.org/entity/Q117661858' },
          matchedBy: { type: 'literal', value: '2:metacritic' },
          tvGuideId: { type: 'literal', value: '1060525200' },
          metacriticId: { type: 'literal', value: 'tv/harry-potter' },
          imdbId: { type: 'literal', value: 'tt27497448' },
        },
      ],
    },
  });
  assert.equal(parsed.wikidataId, 'Q117661858');
  assert.equal(parsed.tvGuideId, '1060525200');
  assert.equal(parsed.tvGuideUrl, 'https://www.tvguide.com/tvshows/wd/1060525200/');
  assert.equal(parsed.metacriticId, 'tv/harry-potter');
  assert.equal(parsed.imdbId, 'tt27497448');
  assert.equal(parsed.matchedBy, 'metacritic');

  // Legacy/non-10-digit P3804 values must not produce a TV Guide URL
  const parsedLegacy = parseSparqlResponse({
    results: {
      bindings: [
        {
          item: { type: 'uri', value: 'http://www.wikidata.org/entity/Q23572' },
          matchedBy: { type: 'literal', value: '2:imdb' },
          tvGuideId: { type: 'literal', value: '911601' },
          imdbId: { type: 'literal', value: 'tt0944947' },
        },
      ],
    },
  });
  assert.equal(parsedLegacy.tvGuideId, null);
  assert.equal(parsedLegacy.tvGuideUrl, null);
});

test('extractTvGuidePageContext extracts title, hero-scoped Metacritic fallback, anime genre, and injection target', () => {
  const h1 = createFakeEl('h1', {
    attrs: { 'data-testid': 'tv-object-hero-title' },
    text: 'Harry Potter',
  });
  const genreItem = createFakeEl('li', {
    attrs: { 'data-testid': 'metadata-item' },
    text: 'Fantasy',
  });
  const heroMetadata = createFakeEl('ul', {
    attrs: { 'data-testid': 'tv-object-hero-metadata' },
    children: [genreItem],
  });
  const description = createFakeEl('p', {
    attrs: { 'data-testid': 'tv-object-hero-description' },
    text: 'A faithful adaptation of the Harry Potter books.',
  });
  const watchlistBtn = createFakeEl('button', {
    attrs: { 'data-testid': 'watchlist-button' },
    text: 'Watchlist',
  });
  const mcLink = createFakeEl('a', {
    attrs: { href: 'https://www.metacritic.com/tv/harry-potter/' },
    text: 'Metacritic',
  });
  const networkLinks = createFakeEl('div', {
    attrs: { 'data-testid': 'network-links' },
    children: [mcLink],
  });
  const actionRow = createFakeEl('div', {
    className: 'hidden md:flex flex-wrap gap-3 mb-4 mt-4',
    children: [watchlistBtn, networkLinks],
  });
  const heroColumn = createFakeEl('div', {
    className: 'row-start-1 col-start-2',
    children: [h1, heroMetadata, description, actionRow],
  });

  // Sidebar card with an unrelated show's Metacritic link must NOT pollute hero extraction
  const sidebarMcLink = createFakeEl('a', {
    attrs: { href: 'https://www.metacritic.com/tv/band-of-brothers/' },
    text: 'Band of Brothers',
  });
  const sidebar = createFakeEl('aside', { children: [sidebarMcLink] });

  const root = createFakeEl('div', { children: [sidebar, heroColumn] });
  const doc = createFakeDoc(root, 'Harry Potter - Where to Watch and Stream - TV Guide');

  assert.equal(extractTvGuideSearchTitle(doc, 'harry-potter'), 'Harry Potter');
  assert.deepEqual(extractTvGuideExternalIds(doc, '1060525200'), {
    tvGuideId: '1060525200',
    metacriticId: 'tv/harry-potter',
  });
  assert.equal(detectTvGuideAnime(doc), false);

  const target = findTvGuideInjectionTarget(doc);
  assert.ok(target);
  assert.equal(target.element, actionRow);
  assert.equal(target.placement, 'after');

  const context = extractTvGuidePageContext(doc, '/tvshows/harry-potter/1060525200/', [
    'wikidata',
    'tvguide',
    'imdb',
  ]);
  assert.ok(context);
  assert.equal(context.tvGuideId, '1060525200');
  assert.equal(context.ids.metacriticId, 'tv/harry-potter');
  assert.equal(context.target.element, actionRow);

  // When hero has no Metacritic link, sidebar's Metacritic link is ignored
  const heroOnlyTitle = createFakeEl('h1', {
    attrs: { 'data-testid': 'tv-object-hero-title' },
    text: 'Some Show',
  });
  const heroOnlyDesc = createFakeEl('p', {
    attrs: { 'data-testid': 'tv-object-hero-description' },
    text: 'Description',
  });
  const heroWithoutMc = createFakeEl('div', { children: [heroOnlyTitle, heroOnlyDesc] });
  const docWithoutMc = createFakeDoc(createFakeEl('div', { children: [sidebar, heroWithoutMc] }));
  assert.deepEqual(extractTvGuideExternalIds(docWithoutMc, '999999'), {
    tvGuideId: '999999',
  });

  // Fallback target when Watchlist row is absent -> after hero description
  const fallbackTarget = findTvGuideInjectionTarget(docWithoutMc);
  assert.ok(fallbackTarget);
  assert.equal(fallbackTarget.element, heroOnlyDesc);
  assert.equal(fallbackTarget.placement, 'after');

  // Anime metadata detection
  const animeItem = createFakeEl('li', {
    attrs: { 'data-testid': 'metadata-item' },
    text: 'Anime',
  });
  const animeMeta = createFakeEl('ul', {
    attrs: { 'data-testid': 'tv-object-hero-metadata' },
    children: [animeItem],
  });
  assert.equal(
    detectTvGuideAnime(createFakeDoc(createFakeEl('div', { children: [animeMeta] }))),
    true,
  );
});

test('buildTvGuideLinkDescriptors and renderTvGuideWatchCompanionLinks handle P3804 / P1712 state and Shadow DOM mount', () => {
  assert.deepEqual(
    getSitesForHost(['wikidata', 'tvguide', 'imdb', 'metacritic'], 'tvguide'),
    ['wikidata', 'imdb', 'metacritic'],
  );

  const result = {
    ...EMPTY_LOOKUP_RESULT,
    wikidataId: 'Q117661858',
    wikidataUrl: 'https://www.wikidata.org/wiki/Q117661858',
    imdbId: 'tt27497448',
    imdbUrl: 'https://www.imdb.com/title/tt27497448/',
    metacriticId: 'tv/harry-potter',
    metacriticUrl: 'https://www.metacritic.com/tv/harry-potter/',
    tvGuideId: '1060525200',
    tvGuideUrl: 'https://www.tvguide.com/tvshows/wd/1060525200/',
    matchedBy: 'tvGuide' as const,
  };

  const links = buildTvGuideLinkDescriptors(result, {
    searchTitle: 'Harry Potter',
    currentId: '1060525200',
    enabledSites: ['wikidata', 'tvguide', 'imdb', 'metacritic', 'myshows'],
  });
  assert.deepEqual(
    links.map((l) => ({ kind: l.kind, href: l.href, isMissing: l.isMissing })),
    [
      { kind: 'wikidata', href: 'https://www.wikidata.org/wiki/Q117661858', isMissing: false },
      { kind: 'imdb', href: 'https://www.imdb.com/title/tt27497448/', isMissing: false },
      { kind: 'metacritic', href: 'https://www.metacritic.com/tv/harry-potter/', isMissing: false },
    ],
  );

  // Found via Metacritic P1712 fallback without P3804 -> gray direct Wikidata link with Metacritic & P3804 hint
  const fallbackOnlyEn = buildTvGuideLinkDescriptors(
    {
      ...EMPTY_LOOKUP_RESULT,
      wikidataId: 'Q117661858',
      wikidataUrl: 'https://www.wikidata.org/wiki/Q117661858',
      matchedBy: 'metacritic',
    },
    {
      searchTitle: 'Harry Potter',
      currentId: '1060525200',
      enabledSites: ['wikidata'],
      language: 'en',
    },
  );
  assert.equal(fallbackOnlyEn.length, 1);
  assert.equal(fallbackOnlyEn[0]?.isMissing, true);
  assert.match(fallbackOnlyEn[0]?.title ?? '', /Metacritic \(P1712\).*TV Guide \(P3804\)/);

  const fallbackOnlyRu = buildTvGuideLinkDescriptors(
    {
      ...EMPTY_LOOKUP_RESULT,
      wikidataId: 'Q117661858',
      wikidataUrl: 'https://www.wikidata.org/wiki/Q117661858',
      matchedBy: 'metacritic',
    },
    {
      searchTitle: 'Harry Potter',
      currentId: '1060525200',
      enabledSites: ['wikidata'],
      language: 'ru',
    },
  );
  assert.equal(fallbackOnlyRu[0]?.isMissing, true);
  assert.match(fallbackOnlyRu[0]?.title ?? '', /Metacritic \(P1712\).*TV Guide \(P3804\)/);

  // On other hosts (e.g. MyShows), TV Guide renders direct link when found and search link when showMissingLinks=true
  const onMyShowsFound = buildLinkDescriptors(result, {
    isAnime: false,
    searchTitle: 'Harry Potter',
    enabledSites: ['tvguide'],
  });
  assert.deepEqual(onMyShowsFound, [
    {
      kind: 'tvguide',
      href: 'https://www.tvguide.com/tvshows/wd/1060525200/',
      title: 'TV Guide',
      ariaLabel: 'Open on TV Guide',
      isMissing: false,
    },
  ]);

  const onMyShowsMissing = buildLinkDescriptors(
    { ...EMPTY_LOOKUP_RESULT },
    {
      isAnime: false,
      searchTitle: 'Harry Potter',
      enabledSites: ['tvguide'],
      showMissingLinks: true,
    },
  );
  assert.equal(onMyShowsMissing[0]?.kind, 'tvguide');
  assert.equal(onMyShowsMissing[0]?.isMissing, true);
  assert.equal(
    onMyShowsMissing[0]?.href,
    'https://www.tvguide.com/search/?q=Harry+Potter',
  );

  // Render mounts inside closed Shadow DOM right after the Watchlist/network-links row
  const prevDocument = globalThis.document;
  const prevRaf = globalThis.requestAnimationFrame;
  const actionRow = createFakeEl('div', { className: 'hidden md:flex flex-wrap gap-3 mb-4 mt-4' });
  const container = createFakeEl('div', { children: [actionRow] });
  const doc = createFakeDoc(container);

  (globalThis as unknown as { document: Document }).document = doc;
  (globalThis as unknown as { requestAnimationFrame: (cb: FrameRequestCallback) => number }).requestAnimationFrame =
    (cb) => {
      cb(0);
      return 1;
    };

  try {
    renderTvGuideWatchCompanionLinks(
      { element: actionRow as unknown as HTMLElement, placement: 'after', variant: 'block' },
      result,
      {
        searchTitle: 'Harry Potter',
        signature: 'tvg=1060525200',
        enabledSites: ['wikidata', 'imdb', 'metacritic'],
        currentId: '1060525200',
      },
    );

    assert.equal(actionRow.insertedAfter.length, 1);
    const wrapper = actionRow.insertedAfter[0]!;
    assert.equal(wrapper.dataset.watchcompanion, 'container');
    assert.ok(wrapper.shadowRoot);
    const renderedLinks = wrapper.shadowRoot!.querySelectorAll('a[href]');
    assert.equal(renderedLinks.length, 3);
    assert.match(renderedLinks[0]!.className, /watchcompanion-tvg-provider/);
  } finally {
    (globalThis as unknown as { document: typeof prevDocument }).document = prevDocument;
    (globalThis as unknown as { requestAnimationFrame: typeof prevRaf }).requestAnimationFrame = prevRaf;
  }
});
