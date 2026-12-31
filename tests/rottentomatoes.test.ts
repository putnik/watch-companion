import assert from 'node:assert/strict';
import test from 'node:test';
import {
  cleanRottenTomatoesDocumentTitle,
  detectRottenTomatoesAnime,
  extractRottenTomatoesPageContext,
  extractRottenTomatoesSearchTitle,
  findRottenTomatoesInjectionTarget,
  humanizeRottenTomatoesSlug,
  isRottenTomatoesHostname,
  parseRottenTomatoesPath,
} from '../src/content/rottentomatoes.ts';
import {
  buildLinkDescriptors,
  buildRottenTomatoesLinkDescriptors,
  renderRottenTomatoesWatchCompanionLinks,
} from '../src/content/ui.ts';
import { getSitesForHost } from '../src/shared/settings.ts';
import {
  EMPTY_LOOKUP_RESULT,
  buildLookupCacheKey,
  buildSparqlQuery,
  normalizeExternalIds,
  parseSparqlResponse,
} from '../src/shared/sparql.ts';
import { buildRottenTomatoesSearchUrl, buildRottenTomatoesUrl } from '../src/shared/urls.ts';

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
  ownerDocument?: Document;
  isConnected: boolean;
  shadowRoot: FakeElement | null;
  rootNode?: FakeElement;
  insertedBefore: FakeElement[];
  insertedAfter: FakeElement[];
  appended: FakeElement[];
  getAttribute(name: string): string | null;
  setAttribute(name: string, value: string): void;
  hasAttribute(name: string): boolean;
  closest(selector: string): FakeElement | null;
  getRootNode(): FakeElement | Document;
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
  if (s === 'h1[slot="title"]') {
    return el.tagName === 'H1' && el.getAttribute('slot') === 'title';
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

function matchesSelector(el: FakeElement, selector: string): boolean {
  return selector.split(',').some((part) => matchesSimpleSelector(el, part.trim()));
}

function createFakeEl(
  tagName: string,
  options: {
    id?: string;
    className?: string;
    text?: string;
    attrs?: Record<string, string>;
    children?: FakeElement[];
    shadowRoot?: FakeElement | null;
    rootNode?: FakeElement;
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
    isConnected: true,
    shadowRoot: options.shadowRoot ?? null,
    rootNode: options.rootNode,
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
    getRootNode() {
      if (el.rootNode) return el.rootNode;
      let cur: FakeElement = el;
      while (cur.parentElement) {
        cur = cur.parentElement;
        if (cur.rootNode) return cur.rootNode;
      }
      return cur.tagName === 'SHADOW-ROOT' ? cur : globalThis.document;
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
      if (el.parentElement) {
        const idx = el.parentElement.children.indexOf(el);
        if (idx >= 0) el.parentElement.children.splice(idx, 1);
      }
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

test('Rotten Tomatoes hostnames, paths, title cleaning, and URL builders', () => {
  assert.equal(isRottenTomatoesHostname('www.rottentomatoes.com'), true);
  assert.equal(isRottenTomatoesHostname('rottentomatoes.com'), true);
  assert.equal(isRottenTomatoesHostname('editorial.rottentomatoes.com'), false);

  assert.deepEqual(parseRottenTomatoesPath('/m/dune_part_three'), {
    rottenTomatoesId: 'm/dune_part_three',
    kind: 'm',
    slug: 'dune_part_three',
  });
  assert.deepEqual(parseRottenTomatoesPath('/tv/breaking_bad/'), {
    rottenTomatoesId: 'tv/breaking_bad',
    kind: 'tv',
    slug: 'breaking_bad',
  });
  assert.equal(parseRottenTomatoesPath('/m/dune_part_three/reviews'), null);
  assert.equal(parseRottenTomatoesPath('/celebrity/timothee_chalamet'), null);
  assert.equal(parseRottenTomatoesPath('/browse/movies_in_theaters'), null);

  assert.equal(
    cleanRottenTomatoesDocumentTitle('Dune: Part Three | Rotten Tomatoes'),
    'Dune: Part Three',
  );
  assert.equal(
    cleanRottenTomatoesDocumentTitle('The Shining (1980) - Rotten Tomatoes'),
    'The Shining',
  );
  assert.equal(humanizeRottenTomatoesSlug('dune_part_three'), 'dune part three');

  assert.equal(
    buildRottenTomatoesUrl('m/dune_part_three'),
    'https://www.rottentomatoes.com/m/dune_part_three',
  );
  assert.equal(
    buildRottenTomatoesUrl('tv/breaking_bad'),
    'https://www.rottentomatoes.com/tv/breaking_bad',
  );
  assert.equal(
    buildRottenTomatoesSearchUrl('Dune: Part Three'),
    'https://www.rottentomatoes.com/search?search=Dune%3A+Part+Three',
  );
  assert.equal(buildRottenTomatoesSearchUrl('  '), 'https://www.rottentomatoes.com/search');
});

test('SPARQL supports Rotten Tomatoes P1258 lookup and output extraction', () => {
  assert.deepEqual(normalizeExternalIds({ rottenTomatoesId: '/M/Dune_Part_Three/' }), {
    rottenTomatoesId: 'm/dune_part_three',
  });
  assert.deepEqual(normalizeExternalIds({ rottenTomatoesId: 'celebrity/bad' }), {});

  assert.equal(
    buildLookupCacheKey({ rottenTomatoesId: 'm/dune_part_three' }),
    'rt=m/dune_part_three',
  );

  const query = buildSparqlQuery({ rottenTomatoesId: 'm/dune_part_three' });
  assert.ok(query);
  assert.match(query, /wdt:P1258 "m\/dune_part_three"/);
  assert.match(query, /OPTIONAL \{ \?item wdt:P1258 \?rottenTomatoesIdRaw \. \}/);

  const parsed = parseSparqlResponse({
    results: {
      bindings: [
        {
          item: { type: 'uri', value: 'http://www.wikidata.org/entity/Q124653780' },
          matchedBy: { type: 'literal', value: '3:rottenTomatoes' },
          rottenTomatoesId: { type: 'literal', value: 'm/dune_part_three' },
          imdbId: { type: 'literal', value: 'tt31378509' },
          letterboxdId: { type: 'literal', value: 'dune-part-three' },
        },
      ],
    },
  });
  assert.equal(parsed.wikidataId, 'Q124653780');
  assert.equal(parsed.rottenTomatoesId, 'm/dune_part_three');
  assert.equal(parsed.rottenTomatoesUrl, 'https://www.rottentomatoes.com/m/dune_part_three');
  assert.equal(parsed.imdbId, 'tt31378509');
  assert.equal(parsed.letterboxdId, 'dune-part-three');
  assert.equal(parsed.matchedBy, 'rottenTomatoes');
});

test('extractRottenTomatoesPageContext parses media-hero Shadow DOM .cta-row, direct title slot, and anime genre', () => {
  const ctaRow = createFakeEl('div', { className: 'cta-row' });
  const collapsedRow = createFakeEl('div', { className: 'collapsed-cta-row' });
  const metadata = createFakeEl('div', {
    className: 'metadata',
    children: [ctaRow, collapsedRow],
  });
  const heroShadow = createFakeEl('shadow-root', { children: [metadata] });

  const heroTitle = createFakeEl('rt-text', {
    attrs: { slot: 'title' },
    text: 'Dune: Part Three',
  });
  const videoTitle = createFakeEl('rt-text', {
    attrs: { slot: 'title', 'data-qa': 'video-item-title' },
    text: 'Featurette - Zendaya & Rob',
  });
  const genreSciFi = createFakeEl('rt-text', {
    attrs: { slot: 'metadata-genre' },
    text: 'Sci-Fi/',
  });
  const mediaHero = createFakeEl('media-hero', {
    shadowRoot: heroShadow,
    children: [heroTitle, genreSciFi, videoTitle],
  });
  const root = createFakeEl('div', { children: [mediaHero] });
  const doc = createFakeDoc(root, 'Dune: Part Three | Rotten Tomatoes');

  assert.equal(extractRottenTomatoesSearchTitle(doc, 'dune_part_three'), 'Dune: Part Three');
  assert.equal(detectRottenTomatoesAnime(doc), false);

  const target = findRottenTomatoesInjectionTarget(doc);
  assert.ok(target);
  assert.equal(target.element, ctaRow);
  assert.equal(target.placement, 'after');
  assert.equal(target.inShadowRoot, true);

  const context = extractRottenTomatoesPageContext(doc, '/m/dune_part_three', [
    'wikidata',
    'rottentomatoes',
    'imdb',
  ]);
  assert.ok(context);
  assert.equal(context.rottenTomatoesId, 'm/dune_part_three');
  assert.deepEqual(context.ids, { rottenTomatoesId: 'm/dune_part_three' });
  assert.equal(context.searchTitle, 'Dune: Part Three');
  assert.equal(context.isAnime, false);

  // Anime genre detection via metadata-genre slot
  const animeGenre = createFakeEl('rt-text', {
    attrs: { slot: 'metadata-genre' },
    text: 'Anime/',
  });
  const animeHero = createFakeEl('media-hero', { children: [animeGenre] });
  assert.equal(detectRottenTomatoesAnime(createFakeDoc(createFakeEl('div', { children: [animeHero] }))), true);
});

test('buildRottenTomatoesLinkDescriptors and renderRottenTomatoesWatchCompanionLinks mount after .cta-row in Shadow DOM', () => {
  assert.deepEqual(
    getSitesForHost(['wikidata', 'rottentomatoes', 'imdb', 'letterboxd'], 'rottentomatoes'),
    ['wikidata', 'imdb', 'letterboxd'],
  );

  const result = {
    ...EMPTY_LOOKUP_RESULT,
    wikidataId: 'Q124653780',
    wikidataUrl: 'https://www.wikidata.org/wiki/Q124653780',
    imdbId: 'tt31378509',
    imdbUrl: 'https://www.imdb.com/title/tt31378509/',
    letterboxdId: 'dune-part-three',
    letterboxdUrl: 'https://letterboxd.com/film/dune-part-three/',
    rottenTomatoesId: 'm/dune_part_three',
    rottenTomatoesUrl: 'https://www.rottentomatoes.com/m/dune_part_three',
    matchedBy: 'rottenTomatoes' as const,
  };

  const links = buildRottenTomatoesLinkDescriptors(result, {
    searchTitle: 'Dune: Part Three',
    currentId: 'm/dune_part_three',
    enabledSites: ['wikidata', 'rottentomatoes', 'imdb', 'letterboxd', 'myshows'],
  });
  assert.deepEqual(
    links.map((l) => ({ kind: l.kind, href: l.href, isMissing: l.isMissing })),
    [
      { kind: 'wikidata', href: 'https://www.wikidata.org/wiki/Q124653780', isMissing: false },
      { kind: 'imdb', href: 'https://www.imdb.com/title/tt31378509/', isMissing: false },
      {
        kind: 'letterboxd',
        href: 'https://letterboxd.com/film/dune-part-three/',
        isMissing: false,
      },
    ],
  );

  // On other hosts (e.g. MyShows), Rotten Tomatoes renders direct link when found and search link when showMissingLinks=true
  const onMyShowsFound = buildLinkDescriptors(result, {
    isAnime: false,
    searchTitle: 'Dune: Part Three',
    enabledSites: ['rottentomatoes'],
  });
  assert.deepEqual(onMyShowsFound, [
    {
      kind: 'rottentomatoes',
      href: 'https://www.rottentomatoes.com/m/dune_part_three',
      title: 'Rotten Tomatoes',
      ariaLabel: 'Открыть на Rotten Tomatoes',
      isMissing: false,
    },
  ]);

  const onMyShowsMissing = buildLinkDescriptors(
    { ...EMPTY_LOOKUP_RESULT },
    {
      isAnime: false,
      searchTitle: 'Dune: Part Three',
      enabledSites: ['rottentomatoes'],
      showMissingLinks: true,
    },
  );
  assert.equal(onMyShowsMissing[0]?.kind, 'rottentomatoes');
  assert.equal(onMyShowsMissing[0]?.isMissing, true);
  assert.equal(
    onMyShowsMissing[0]?.href,
    'https://www.rottentomatoes.com/search?search=Dune%3A+Part+Three',
  );

  // Render mounts inside media-hero's open shadowRoot right after .cta-row with host style and closed inner Shadow DOM
  const prevDocument = globalThis.document;
  const prevRaf = globalThis.requestAnimationFrame;

  const ctaRow = createFakeEl('div', { className: 'cta-row' });
  const metadata = createFakeEl('div', { className: 'metadata', children: [ctaRow] });
  const heroShadow = createFakeEl('shadow-root', { children: [metadata] });
  const mediaHero = createFakeEl('media-hero', { shadowRoot: heroShadow });
  const root = createFakeEl('div', { children: [mediaHero] });
  const doc = createFakeDoc(root);
  ctaRow.ownerDocument = doc;

  (globalThis as unknown as { document: Document }).document = doc;
  (globalThis as unknown as { requestAnimationFrame: (cb: FrameRequestCallback) => number }).requestAnimationFrame =
    (cb) => {
      cb(0);
      return 1;
    };

  try {
    renderRottenTomatoesWatchCompanionLinks(
      {
        element: ctaRow as unknown as HTMLElement,
        placement: 'after',
        variant: 'block',
        inShadowRoot: true,
      },
      result,
      {
        searchTitle: 'Dune: Part Three',
        signature: 'rt=m/dune_part_three',
        enabledSites: ['wikidata', 'imdb', 'letterboxd'],
        currentId: 'm/dune_part_three',
      },
    );

    assert.equal(ctaRow.insertedAfter.length, 1);
    const wrapper = ctaRow.insertedAfter[0]!;
    assert.equal(wrapper.dataset.watchcompanion, 'container');
    assert.ok(wrapper.shadowRoot);
    const renderedLinks = wrapper.shadowRoot!.querySelectorAll('a[href]');
    assert.equal(renderedLinks.length, 3);
    assert.match(renderedLinks[0]!.className, /watchcompanion-rt-provider/);

    const hostStyle = heroShadow.querySelector('[data-watchcompanion]');
    assert.ok(hostStyle);
    assert.equal(hostStyle.tagName, 'STYLE');
  } finally {
    (globalThis as unknown as { document: typeof prevDocument }).document = prevDocument;
    (globalThis as unknown as { requestAnimationFrame: typeof prevRaf }).requestAnimationFrame = prevRaf;
  }
});
