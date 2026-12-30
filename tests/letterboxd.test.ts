import assert from 'node:assert/strict';
import test from 'node:test';
import {
  cleanLetterboxdDocumentTitle,
  detectLetterboxdAnime,
  extractLetterboxdExternalIds,
  extractLetterboxdPageContext,
  extractLetterboxdSearchTitle,
  findLetterboxdInjectionTarget,
  humanizeLetterboxdSlug,
  isLetterboxdHostname,
  parseLetterboxdPath,
} from '../src/content/letterboxd.ts';
import {
  buildLetterboxdLinkDescriptors,
  buildLinkDescriptors,
  renderLetterboxdWatchCompanionLinks,
} from '../src/content/ui.ts';
import { getSitesForHost } from '../src/shared/settings.ts';
import {
  EMPTY_LOOKUP_RESULT,
  buildLookupCacheKey,
  buildSparqlQuery,
  normalizeExternalIds,
  parseSparqlResponse,
} from '../src/shared/sparql.ts';
import { buildLetterboxdSearchUrl, buildLetterboxdUrl } from '../src/shared/urls.ts';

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
  shadowRoot?: FakeElement | null;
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

  const attrContains = s.match(/^([a-z0-9]*)\[([a-z0-9-]+)\*="([^"]+)"\]$/i);
  if (attrContains) {
    const [, tag, attr, needle] = attrContains;
    if (tag && el.tagName !== tag.toUpperCase()) return false;
    return (el.getAttribute(attr!) ?? '').includes(needle!);
  }

  // Handle tag#id.cls1.cls2
  const parts = s.match(/^([a-z0-9]*)?(#[a-z0-9_-]+)?((?:\.[a-z0-9_-]+)*)$/i);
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
    if (token === '>') {
      idx--;
      const parentSel = tokens[idx]!;
      current = current?.parentElement ?? null;
      if (!current || !matchesSimpleSelector(current, parentSel)) {
        return false;
      }
      idx--;
    } else {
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
  }

  return true;
}

function matchesSelector(el: FakeElement, selector: string): boolean {
  return selector
    .split(',')
    .some((part) => matchesSelectorChain(el, part.trim()));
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

function createFakeDoc(
  root: FakeElement,
  options: { title?: string; body?: FakeElement } = {},
): Document {
  return {
    title: options.title ?? '',
    body: (options.body ?? root) as unknown as HTMLElement,
    querySelector: (selector: string) => root.querySelector(selector) as unknown as Element | null,
    querySelectorAll: (selector: string) =>
      root.querySelectorAll(selector) as unknown as NodeListOf<Element>,
    createElement: (tag: string) => createFakeEl(tag) as unknown as HTMLElement,
    createElementNS: (_ns: string, tag: string) => createFakeEl(tag) as unknown as Element,
  } as unknown as Document;
}

test('Letterboxd hostnames, film paths, title cleaning, and URL builders', () => {
  assert.equal(isLetterboxdHostname('letterboxd.com'), true);
  assert.equal(isLetterboxdHostname('www.letterboxd.com'), true);
  assert.equal(isLetterboxdHostname('boxd.it'), false);

  assert.deepEqual(parseLetterboxdPath('/film/dune-part-three/'), {
    filmSlug: 'dune-part-three',
  });
  assert.deepEqual(parseLetterboxdPath('/film/the-shining'), {
    filmSlug: 'the-shining',
  });
  assert.deepEqual(parseLetterboxdPath('/film/the-shining/genres/'), {
    filmSlug: 'the-shining',
  });
  assert.equal(parseLetterboxdPath('/film/the-shining/reviews/'), null);
  assert.equal(parseLetterboxdPath('/film/the-shining/members/'), null);
  assert.equal(parseLetterboxdPath('/films/popular/'), null);
  assert.equal(parseLetterboxdPath('/director/denis-villeneuve/'), null);

  assert.equal(
    cleanLetterboxdDocumentTitle(
      '\u200eDune: Part Three (2026) directed by Denis Villeneuve • Reviews, film + cast • Letterboxd',
    ),
    'Dune: Part Three',
  );
  assert.equal(
    cleanLetterboxdDocumentTitle('The Shining (1980) • Letterboxd'),
    'The Shining',
  );
  assert.equal(humanizeLetterboxdSlug('dune-part-three'), 'dune part three');
  assert.equal(humanizeLetterboxdSlug('the-shining-1980'), 'the shining');

  assert.equal(buildLetterboxdUrl('dune-part-three'), 'https://letterboxd.com/film/dune-part-three/');
  assert.equal(
    buildLetterboxdSearchUrl('Dune: Part Three'),
    'https://letterboxd.com/search/films/Dune%3A%20Part%20Three/',
  );
  assert.equal(buildLetterboxdSearchUrl('   '), 'https://letterboxd.com/search/');
});

test('SPARQL supports Letterboxd P6127 lookup, output extraction, and IMDb/TMDB fallbacks', () => {
  assert.deepEqual(
    normalizeExternalIds({
      letterboxdId: 'Dune-Part-Three',
      imdbId: 'TT31378509',
      tmdbMovieId: '1170608',
    }),
    {
      letterboxdId: 'dune-part-three',
      imdbId: 'tt31378509',
      tmdbMovieId: '1170608',
    },
  );
  assert.deepEqual(normalizeExternalIds({ letterboxdId: 'bad"injection' }), {});

  assert.equal(
    buildLookupCacheKey({
      letterboxdId: 'dune-part-three',
      imdbId: 'tt31378509',
      tmdbMovieId: '1170608',
    }),
    'imdb=tt31378509&tmdbm=1170608&lb=dune-part-three',
  );

  const query = buildSparqlQuery({
    letterboxdId: 'dune-part-three',
    imdbId: 'tt31378509',
    tmdbMovieId: '1170608',
  });
  assert.ok(query);
  assert.match(query, /wdt:P6127 "dune-part-three"/);
  assert.match(query, /wdt:P345 "tt31378509"/);
  assert.match(query, /wdt:P4947 "1170608"/);
  assert.match(query, /OPTIONAL \{ \?item wdt:P6127 \?letterboxdIdRaw \. \}/);

  const parsed = parseSparqlResponse({
    results: {
      bindings: [
        {
          item: { type: 'uri', value: 'http://www.wikidata.org/entity/Q124653780' },
          matchedBy: { type: 'literal', value: '3:letterboxd' },
          letterboxdId: { type: 'literal', value: 'dune-part-three' },
          imdbId: { type: 'literal', value: 'tt31378509' },
          tmdbMovieId: { type: 'literal', value: '1170608' },
        },
      ],
    },
  });
  assert.equal(parsed.wikidataId, 'Q124653780');
  assert.equal(parsed.letterboxdId, 'dune-part-three');
  assert.equal(parsed.letterboxdUrl, 'https://letterboxd.com/film/dune-part-three/');
  assert.equal(parsed.imdbId, 'tt31378509');
  assert.equal(parsed.tmdbId, '1170608');
  assert.equal(parsed.matchedBy, 'letterboxd');
});

test('extractLetterboxdSearchTitle, extractLetterboxdExternalIds, and detectLetterboxdAnime parse Letterboxd DOM', () => {
  const titleSpan = createFakeEl('span', {
    className: 'name js-widont prettify',
    text: 'The\u00a0Shining',
  });
  const h1 = createFakeEl('h1', { className: 'headline-1 primaryname', children: [titleSpan] });
  const masthead = createFakeEl('section', {
    className: 'production-masthead -shadowed -productionscreen -film',
    children: [h1],
  });

  const synopsisBody = createFakeEl('div', {
    className: 'review body-text -prose -hero prettify',
    text: 'Jack Torrance accepts a caretaker job...',
  });
  const adDiv = createFakeEl('div', {
    id: 'med_rect_atf',
    className: 'pw-div -tile300x250 -alignleft pw-tag',
  });
  const synopsisSection = createFakeEl('section', {
    className: 'production-synopsis',
    children: [synopsisBody, adDiv],
  });

  const imdbLink = createFakeEl('a', {
    className: 'micro-button track-event',
    attrs: {
      href: 'http://www.imdb.com/title/tt0081505/maindetails',
      'data-track-action': 'IMDb',
    },
    text: 'IMDb',
  });
  const tmdbLink = createFakeEl('a', {
    className: 'micro-button track-event',
    attrs: {
      href: 'https://www.themoviedb.org/movie/694/',
      'data-track-action': 'TMDB',
    },
    text: 'TMDB',
  });

  const genreHorror = createFakeEl('a', {
    className: 'text-slug',
    attrs: { href: 'https://letterboxd.com/films/genre/horror/' },
    text: 'Horror',
  });
  const genreAnimation = createFakeEl('a', {
    className: 'text-slug',
    attrs: { href: 'https://letterboxd.com/films/genre/animation/' },
    text: 'Animation',
  });
  const genresPanel = createFakeEl('div', {
    id: 'tab-panel-genres',
    children: [genreHorror, genreAnimation],
  });

  const body = createFakeEl('body', {
    className: 'film backdropped',
    attrs: {
      'data-type': 'film',
      'data-tmdb-type': 'movie',
      'data-tmdb-id': '694',
    },
    children: [masthead, synopsisSection, genresPanel, imdbLink, tmdbLink],
  });
  const doc = createFakeDoc(body, {
    body,
    title: '\u200eThe Shining (1980) directed by Stanley Kubrick • Reviews, film + cast • Letterboxd',
  });

  assert.equal(extractLetterboxdSearchTitle(doc, 'the-shining'), 'The Shining');
  assert.deepEqual(extractLetterboxdExternalIds(doc, 'the-shining'), {
    letterboxdId: 'the-shining',
    tmdbMovieId: '694',
    imdbId: 'tt0081505',
  });
  assert.equal(detectLetterboxdAnime(doc), false);

  const context = extractLetterboxdPageContext(doc, '/film/the-shining/', ['wikidata', 'imdb', 'letterboxd']);
  assert.ok(context);
  assert.equal(context.filmSlug, 'the-shining');
  assert.equal(context.target.element, synopsisBody);
  assert.equal(context.target.placement, 'after');
  assert.equal(context.ids.imdbId, 'tt0081505');
  assert.equal(context.ids.tmdbMovieId, '694');

  // Fallback TMDB extraction from footer link when body has no data-tmdb-id (including tv miniseries)
  const tvLink = createFakeEl('a', {
    attrs: { href: 'https://www.themoviedb.org/tv/1396/' },
    text: 'TMDB',
  });
  const animeGenre = createFakeEl('a', {
    className: 'text-slug',
    attrs: { href: 'https://letterboxd.com/films/theme/anime-classics/' },
    text: 'Anime classics',
  });
  const animePanel = createFakeEl('div', {
    id: 'tab-panel-genres',
    children: [animeGenre],
  });
  const tvRoot = createFakeEl('body', { children: [tvLink, animePanel] });
  const tvDoc = createFakeDoc(tvRoot, { body: tvRoot });
  assert.deepEqual(extractLetterboxdExternalIds(tvDoc, 'breaking-bad'), {
    letterboxdId: 'breaking-bad',
    tmdbTvId: '1396',
  });
  assert.equal(detectLetterboxdAnime(tvDoc), true);
});

test('findLetterboxdInjectionTarget places links after description block before ad and handles fallbacks', () => {
  const synopsisBody = createFakeEl('div', { className: 'review body-text -prose -hero prettify' });
  const adDiv = createFakeEl('div', { id: 'med_rect_atf', className: 'pw-div -tile300x250' });
  const synopsisSection = createFakeEl('section', {
    className: 'production-synopsis',
    children: [synopsisBody, adDiv],
  });
  const root1 = createFakeEl('div', { children: [synopsisSection] });

  const target1 = findLetterboxdInjectionTarget(createFakeDoc(root1));
  assert.ok(target1);
  assert.equal(target1.element, synopsisBody);
  assert.equal(target1.placement, 'after');
  assert.equal(target1.variant, 'block');

  // Fallback when description block is absent -> before the ad block
  const adOnly = createFakeEl('div', { id: 'med_rect_atf', className: 'pw-div' });
  const synopsisNoText = createFakeEl('section', {
    className: 'production-synopsis',
    children: [adOnly],
  });
  const root2 = createFakeEl('div', { children: [synopsisNoText] });

  const target2 = findLetterboxdInjectionTarget(createFakeDoc(root2));
  assert.ok(target2);
  assert.equal(target2.element, adOnly);
  assert.equal(target2.placement, 'before');

  // Fallback when production-synopsis is empty -> append to production-synopsis
  const emptySynopsis = createFakeEl('section', { className: 'production-synopsis' });
  const root3 = createFakeEl('div', { children: [emptySynopsis] });
  const target3 = findLetterboxdInjectionTarget(createFakeDoc(root3));
  assert.ok(target3);
  assert.equal(target3.element, emptySynopsis);
  assert.equal(target3.placement, 'append');
});

test('buildLetterboxdLinkDescriptors and renderLetterboxdWatchCompanionLinks handle P6127 state and Shadow DOM mount', () => {
  assert.deepEqual(
    getSitesForHost(['wikidata', 'letterboxd', 'imdb', 'tmdb'], 'letterboxd'),
    ['wikidata', 'imdb', 'tmdb'],
  );

  const result = {
    ...EMPTY_LOOKUP_RESULT,
    wikidataId: 'Q124653780',
    wikidataUrl: 'https://www.wikidata.org/wiki/Q124653780',
    imdbId: 'tt31378509',
    imdbUrl: 'https://www.imdb.com/title/tt31378509/',
    tmdbId: '1170608',
    tmdbUrl: 'https://www.themoviedb.org/movie/1170608',
    letterboxdId: 'dune-part-three',
    letterboxdUrl: 'https://letterboxd.com/film/dune-part-three/',
    matchedBy: 'imdb' as const,
  };

  // Even if matchedBy is 'imdb', matching letterboxdId means colored Wikidata link; Letterboxd itself excluded
  const links = buildLetterboxdLinkDescriptors(result, {
    searchTitle: 'Dune: Part Three',
    currentId: 'dune-part-three',
    enabledSites: ['wikidata', 'letterboxd', 'imdb', 'tmdb', 'myshows'],
  });
  assert.deepEqual(
    links.map((l) => ({ kind: l.kind, href: l.href, isMissing: l.isMissing })),
    [
      { kind: 'wikidata', href: 'https://www.wikidata.org/wiki/Q124653780', isMissing: false },
      { kind: 'imdb', href: 'https://www.imdb.com/title/tt31378509/', isMissing: false },
      { kind: 'tmdb', href: 'https://www.themoviedb.org/movie/1170608', isMissing: false },
    ],
  );

  // When P6127 is missing on the matched Wikidata item -> gray direct Wikidata link with P6127 hint
  const unlinked = buildLetterboxdLinkDescriptors(
    {
      ...EMPTY_LOOKUP_RESULT,
      wikidataId: 'Q124653780',
      wikidataUrl: 'https://www.wikidata.org/wiki/Q124653780',
      imdbId: 'tt31378509',
      imdbUrl: 'https://www.imdb.com/title/tt31378509/',
      matchedBy: 'tmdbMovie',
    },
    {
      searchTitle: 'Dune: Part Three',
      currentId: 'dune-part-three',
      enabledSites: ['wikidata', 'imdb'],
    },
  );
  assert.equal(unlinked[0]?.kind, 'wikidata');
  assert.equal(unlinked[0]?.isMissing, true);
  assert.match(unlinked[0]?.title ?? '', /TMDB \(P4947\).*P6127/);

  // On other hosts (e.g. MyShows), Letterboxd link renders directly when found and as search link when showMissingLinks=true
  const onMyShowsFound = buildLinkDescriptors(result, {
    isAnime: false,
    searchTitle: 'Dune: Part Three',
    enabledSites: ['letterboxd'],
  });
  assert.deepEqual(onMyShowsFound, [
    {
      kind: 'letterboxd',
      href: 'https://letterboxd.com/film/dune-part-three/',
      title: 'Letterboxd',
      ariaLabel: 'Открыть на Letterboxd',
      isMissing: false,
    },
  ]);

  const onMyShowsMissing = buildLinkDescriptors(
    { ...EMPTY_LOOKUP_RESULT },
    {
      isAnime: false,
      searchTitle: 'Dune: Part Three',
      enabledSites: ['letterboxd'],
      showMissingLinks: true,
    },
  );
  assert.equal(onMyShowsMissing[0]?.kind, 'letterboxd');
  assert.equal(onMyShowsMissing[0]?.isMissing, true);
  assert.equal(
    onMyShowsMissing[0]?.href,
    'https://letterboxd.com/search/films/Dune%3A%20Part%20Three/',
  );

  // Render mounts inside closed Shadow DOM right after synopsis body
  const prevDocument = globalThis.document;
  const prevRaf = globalThis.requestAnimationFrame;
  const synopsisBody = createFakeEl('div', { className: 'review body-text' });
  const section = createFakeEl('section', {
    className: 'production-synopsis',
    children: [synopsisBody],
  });
  const doc = createFakeDoc(section);

  (globalThis as unknown as { document: Document }).document = doc;
  (globalThis as unknown as { requestAnimationFrame: (cb: FrameRequestCallback) => number }).requestAnimationFrame =
    (cb) => {
      cb(0);
      return 1;
    };

  try {
    renderLetterboxdWatchCompanionLinks(
      { element: synopsisBody as unknown as HTMLElement, placement: 'after', variant: 'block' },
      result,
      {
        searchTitle: 'Dune: Part Three',
        signature: 'lb=dune-part-three',
        enabledSites: ['wikidata', 'imdb', 'tmdb'],
        currentId: 'dune-part-three',
      },
    );

    assert.equal(synopsisBody.insertedAfter.length, 1);
    const wrapper = synopsisBody.insertedAfter[0]!;
    assert.equal(wrapper.dataset.watchcompanion, 'container');
    assert.ok(wrapper.shadowRoot);
    const renderedLinks = wrapper.shadowRoot!.querySelectorAll('a[href]');
    assert.equal(renderedLinks.length, 3);
    assert.match(renderedLinks[0]!.className, /watchcompanion-lb-provider/);
  } finally {
    (globalThis as unknown as { document: typeof prevDocument }).document = prevDocument;
    (globalThis as unknown as { requestAnimationFrame: typeof prevRaf }).requestAnimationFrame = prevRaf;
  }
});
