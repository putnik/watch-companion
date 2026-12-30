import test from 'node:test';
import assert from 'node:assert/strict';
import {
  cleanImdbDocumentTitle,
  detectImdbAnime,
  extractImdbPageContext,
  extractImdbSearchTitle,
  findImdbInjectionTarget,
  isImdbHostname,
  parseImdbPath,
} from '../src/content/imdb.ts';
import { buildImdbLinkDescriptors, hasRenderedImdbSignature } from '../src/content/ui.ts';
import { getSitesForHost } from '../src/shared/settings.ts';
import { EMPTY_LOOKUP_RESULT } from '../src/shared/sparql.ts';

test('IMDb hostname, title paths, and document title cleaning', () => {
  assert.equal(isImdbHostname('www.imdb.com'), true);
  assert.equal(isImdbHostname('imdb.com'), true);
  assert.equal(isImdbHostname('m.imdb.com'), true);
  assert.equal(isImdbHostname('evilimdb.com'), false);
  assert.equal(isImdbHostname('myshows.me'), false);

  assert.deepEqual(parseImdbPath('/title/tt0903747/'), {
    imdbId: 'tt0903747',
  });
  assert.deepEqual(parseImdbPath('/title/TT22248376'), {
    imdbId: 'tt22248376',
  });
  assert.deepEqual(parseImdbPath('/ru/title/tt0903747/'), {
    locale: 'ru',
    imdbId: 'tt0903747',
  });
  assert.deepEqual(parseImdbPath('/fr-ca/title/tt0133093'), {
    locale: 'fr-ca',
    imdbId: 'tt0133093',
  });

  // Non-main title subpages and other sections must be ignored
  assert.equal(parseImdbPath('/title/tt0903747/episodes/'), null);
  assert.equal(parseImdbPath('/title/tt0903747/fullcredits'), null);
  assert.equal(parseImdbPath('/title/tt0903747/reviews'), null);
  assert.equal(parseImdbPath('/title/tt0903747/mediaviewer/rm123456'), null);
  assert.equal(parseImdbPath('/name/nm0000138/'), null);
  assert.equal(parseImdbPath('/find/'), null);
  assert.equal(parseImdbPath('/'), null);

  assert.equal(cleanImdbDocumentTitle('Breaking Bad (TV Series 2008–2013) - IMDb'), 'Breaking Bad');
  assert.equal(cleanImdbDocumentTitle('The Matrix (1999) - IMDb'), 'The Matrix');
  assert.equal(
    cleanImdbDocumentTitle("Frieren: Beyond Journey's End (TV Series 2023– ) ⭐ 8.9 | Animation, Adventure, Drama"),
    "Frieren: Beyond Journey's End",
  );
  assert.equal(cleanImdbDocumentTitle('Chernobyl (TV Mini Series 2019) - IMDb'), 'Chernobyl');
  assert.equal(cleanImdbDocumentTitle('Во все тяжкие (Сериал 2008–2013) - IMDb'), 'Во все тяжкие');
  assert.equal(cleanImdbDocumentTitle('IMDb'), '');
});

test('extractImdbSearchTitle prefers hero primary title and falls back to og:title and document.title', () => {
  const heroTextEl = {
    textContent: '  Breaking Bad  ',
    closest: () => null,
  };
  const docWithHero = {
    title: 'Breaking Bad (TV Series 2008–2013) - IMDb',
    querySelector(selector: string) {
      if (selector === '[data-testid="hero__primary-text"]') return heroTextEl;
      return null;
    },
  } as unknown as Document;
  assert.equal(extractImdbSearchTitle(docWithHero), 'Breaking Bad');

  const ogMeta = {
    getAttribute: (k: string) =>
      k === 'content' ? "Frieren: Beyond Journey's End (TV Series 2023– ) ⭐ 8.9 | Animation" : null,
  };
  const docWithOg = {
    title: 'IMDb',
    querySelector(selector: string) {
      if (selector === 'meta[property="og:title"]') return ogMeta;
      return null;
    },
  } as unknown as Document;
  assert.equal(extractImdbSearchTitle(docWithOg), "Frieren: Beyond Journey's End");

  const docTitleOnly = {
    title: 'The Matrix (1999) - IMDb',
    querySelector: () => null,
  } as unknown as Document;
  assert.equal(extractImdbSearchTitle(docTitleOnly), 'The Matrix');
});

test('detectImdbAnime detects anime chips, interest URLs, and JSON-LD keywords without matching generic Animation', () => {
  const animeChipLink = {
    getAttribute: (k: string) => (k === 'href' ? '/interest/in0000027/?ref_=tt_ov_in_1' : null),
    textContent: 'Anime',
  };
  const interestsWithAnime = {
    closest: () => null,
    querySelectorAll(selector: string) {
      if (selector === 'a[href]') return [animeChipLink];
      return [];
    },
  };
  const animeDoc = {
    querySelectorAll(selector: string) {
      if (selector.includes('interests')) return [interestsWithAnime];
      return [];
    },
  } as unknown as Document;
  assert.equal(detectImdbAnime(animeDoc), true);

  // Non-anime Animation (e.g., Arcane or The Simpsons) must NOT trigger anime detection
  const animationChipLink = {
    getAttribute: (k: string) => (k === 'href' ? '/interest/in0000026/' : null),
    textContent: 'Animation',
  };
  const dramaChipLink = {
    getAttribute: (k: string) => (k === 'href' ? '/interest/in0000076/' : null),
    textContent: 'Drama',
  };
  const interestsNonAnime = {
    closest: () => null,
    querySelectorAll(selector: string) {
      if (selector === 'a[href]') return [animationChipLink, dramaChipLink];
      return [];
    },
  };
  const nonAnimeDoc = {
    querySelectorAll(selector: string) {
      if (selector.includes('interests')) return [interestsNonAnime];
      if (selector === 'script[type="application/ld+json"]') {
        return [{ textContent: JSON.stringify({ genre: ['Animation', 'Drama'], keywords: 'steampunk,magic' }) }];
      }
      return [];
    },
  } as unknown as Document;
  assert.equal(detectImdbAnime(nonAnimeDoc), false);

  // JSON-LD keywords fallback detects anime
  const jsonLdAnimeDoc = {
    querySelectorAll(selector: string) {
      if (selector === 'script[type="application/ld+json"]') {
        return [{ textContent: JSON.stringify({ genre: ['Animation'], keywords: 'fantasy,anime,elf' }) }];
      }
      return [];
    },
  } as unknown as Document;
  assert.equal(detectImdbAnime(jsonLdAnimeDoc), true);
});

test('buildImdbLinkDescriptors excludes IMDb, handles P345 Wikidata state, anime-only sites, and custom order', () => {
  assert.deepEqual(getSitesForHost(['wikidata', 'imdb', 'myshows'], 'imdb'), ['wikidata', 'myshows']);

  const fullResult = {
    ...EMPTY_LOOKUP_RESULT,
    wikidataId: 'Q1079',
    wikidataUrl: 'https://www.wikidata.org/wiki/Q1079',
    myshowsId: '198',
    myshowsUrl: 'https://myshows.me/view/198/',
    imdbId: 'tt0903747',
    imdbUrl: 'https://www.imdb.com/title/tt0903747/',
    kinopoiskId: '404900',
    kinopoiskUrl: 'https://www.kinopoisk.ru/film/404900/',
    tmdbId: '1396',
    tmdbUrl: 'https://www.themoviedb.org/tv/1396',
    traktId: 'shows/breaking-bad',
    traktUrl: 'https://trakt.tv/shows/breaking-bad',
    matchedBy: 'imdb' as const,
  };

  // Default sites on non-anime IMDb show -> Wikidata, MyShows, Disney+, Okko (gray search); Crunchyroll omitted
  const nonAnimeDefaults = buildImdbLinkDescriptors(fullResult, {
    isAnime: false,
    searchTitle: 'Breaking Bad',
    currentId: 'tt0903747',
  });
  assert.deepEqual(
    nonAnimeDefaults.map((l) => ({ kind: l.kind, isMissing: l.isMissing })),
    [
      { kind: 'wikidata', isMissing: false },
      { kind: 'myshows', isMissing: false },
    ],
  );

  const nonAnimeWithMissing = buildImdbLinkDescriptors(fullResult, {
    isAnime: false,
    searchTitle: 'Breaking Bad',
    currentId: 'tt0903747',
    showMissingLinks: true,
  });
  assert.deepEqual(
    nonAnimeWithMissing.map((l) => ({ kind: l.kind, isMissing: l.isMissing })),
    [
      { kind: 'wikidata', isMissing: false },
      { kind: 'myshows', isMissing: false },
      { kind: 'disneyplus', isMissing: true },
      { kind: 'okko', isMissing: true },
      { kind: 'plex', isMissing: true },
    ],
  );

  // Anime IMDb show without Crunchyroll/MAL in Wikidata -> includes gray search links when showMissingLinks is enabled
  const animeMissing = buildImdbLinkDescriptors(
    {
      ...EMPTY_LOOKUP_RESULT,
      wikidataId: 'Q111',
      wikidataUrl: 'https://www.wikidata.org/wiki/Q111',
      imdbId: 'tt22248376',
      imdbUrl: 'https://www.imdb.com/title/tt22248376/',
      matchedBy: 'imdb',
    },
    {
      isAnime: true,
      searchTitle: 'Frieren',
      currentId: 'tt22248376',
      enabledSites: ['wikidata', 'imdb', 'myshows', 'crunchyroll', 'mal'],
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

  // Non-anime IMDb show with MAL enabled -> omits missing MAL, keeps Kinopoisk/TMDB/Trakt
  const nonAnimeAll = buildImdbLinkDescriptors(fullResult, {
    isAnime: false,
    searchTitle: 'Breaking Bad',
    currentId: 'tt0903747',
    enabledSites: ['trakt', 'tmdb', 'imdb', 'kinopoisk', 'mal', 'myshows', 'wikidata'],
  });
  assert.deepEqual(
    nonAnimeAll.map((l) => ({ kind: l.kind, href: l.href, isMissing: l.isMissing })),
    [
      { kind: 'trakt', href: 'https://trakt.tv/shows/breaking-bad', isMissing: false },
      { kind: 'tmdb', href: 'https://www.themoviedb.org/tv/1396', isMissing: false },
      { kind: 'kinopoisk', href: 'https://www.kinopoisk.ru/film/404900/', isMissing: false },
      { kind: 'myshows', href: 'https://myshows.me/view/198/', isMissing: false },
      { kind: 'wikidata', href: 'https://www.wikidata.org/wiki/Q1079', isMissing: false },
    ],
  );

  // When Wikidata item is missing completely -> empty by default, gray search links when enabled
  assert.deepEqual(
    buildImdbLinkDescriptors(
      { ...EMPTY_LOOKUP_RESULT },
      {
        isAnime: false,
        searchTitle: 'Unknown Title',
        currentId: 'tt9999999',
        enabledSites: ['wikidata', 'myshows'],
      },
    ),
    [],
  );

  const notFound = buildImdbLinkDescriptors(
    { ...EMPTY_LOOKUP_RESULT },
    {
      isAnime: false,
      searchTitle: 'Unknown Title',
      currentId: 'tt9999999',
      enabledSites: ['wikidata', 'myshows'],
      showMissingLinks: true,
    },
  );
  assert.deepEqual(
    notFound.map((l) => ({ kind: l.kind, href: l.href, isMissing: l.isMissing })),
    [
      {
        kind: 'wikidata',
        href: 'https://www.wikidata.org/w/index.php?search=Unknown+Title',
        isMissing: true,
      },
      {
        kind: 'myshows',
        href: 'https://myshows.me/search/?q=Unknown+Title',
        isMissing: true,
      },
    ],
  );

  // If matched via another ID without matching P345 -> gray direct Wikidata link with P345 hint
  const unlinkedP345 = buildImdbLinkDescriptors(
    {
      ...EMPTY_LOOKUP_RESULT,
      wikidataId: 'Q1079',
      wikidataUrl: 'https://www.wikidata.org/wiki/Q1079',
      matchedBy: 'kinopoisk',
    },
    {
      searchTitle: 'Breaking Bad',
      currentId: 'tt0903747',
      enabledSites: ['wikidata'],
    },
  );
  assert.equal(unlinkedP345[0]?.isMissing, true);
  assert.match(unlinkedP345[0]?.title ?? '', /P345/);

  // Only IMDb enabled -> nothing shown on IMDb itself
  assert.deepEqual(
    buildImdbLinkDescriptors(fullResult, {
      searchTitle: 'Breaking Bad',
      currentId: 'tt0903747',
      enabledSites: ['imdb'],
    }),
    [],
  );
});

test('findImdbInjectionTarget places links above Watchlist split-button wrapper and falls back cleanly', () => {
  const rightRail = {
    tagName: 'DIV',
    hidden: false,
    className: 'right-rail',
    children: [{}, {}],
    getAttribute: () => null,
    closest: () => null,
    parentElement: null,
    querySelector: (sel: string) => (sel.includes('reviewContent-all-reviews') ? {} : null),
  };

  const wlWrapper = {
    tagName: 'DIV',
    hidden: false,
    className: 'wl-wrapper',
    children: [{}], // single child wrapper around .ipc-split-button
    getAttribute: () => null,
    closest: () => null,
    parentElement: rightRail,
    querySelector: () => null,
  };

  const splitButton = {
    tagName: 'DIV',
    hidden: false,
    className: 'ipc-split-button',
    children: [{}, {}],
    getAttribute: () => null,
    closest: () => null,
    parentElement: wlWrapper,
    querySelector: () => null,
  };

  const wlButton = {
    tagName: 'BUTTON',
    hidden: false,
    className: 'ipc-btn',
    textContent: 'Add to Watchlist',
    getAttribute: (k: string) => (k === 'data-testid' ? 'tm-box-wl-button' : null),
    closest: (sel: string) => (sel === '.ipc-split-button' ? splitButton : null),
    parentElement: splitButton,
    querySelector: () => null,
  };

  const ribbonButton = {
    tagName: 'DIV',
    hidden: false,
    className: 'ipc-watchlist-ribbon',
    textContent: '',
    getAttribute: (k: string) => (k === 'data-testid' ? 'poster-watchlist-ribbon-add' : null),
    closest: (sel: string) => (sel.includes('ribbon') ? {} : null),
    parentElement: null,
    querySelector: () => null,
  };

  const docWithWatchlist = {
    title: 'Breaking Bad (TV Series 2008–2013) - IMDb',
    querySelector(selector: string) {
      if (selector === '[data-testid="hero__primary-text"]') {
        return { textContent: 'Breaking Bad', closest: () => null };
      }
      return null;
    },
    querySelectorAll(selector: string) {
      if (selector === '[data-testid="hero-parent"] [data-testid="tm-box-wl-button"]') {
        return [ribbonButton, wlButton];
      }
      return [];
    },
  } as unknown as Document;

  const target = findImdbInjectionTarget(docWithWatchlist);
  assert.ok(target);
  assert.equal(target.element, wlWrapper as unknown as HTMLElement);
  assert.equal(target.placement, 'before');
  assert.equal(target.variant, 'block');

  // Verify hasRenderedImdbSignature checks previousElementSibling for placement === 'before'
  const renderedPrevSibling = {
    dataset: { watchcompanion: 'container', watchcompanionSignature: 'sig-1' },
  };
  const targetWithPrev = {
    element: { previousElementSibling: renderedPrevSibling } as unknown as HTMLElement,
    placement: 'before' as const,
    variant: 'block' as const,
  };
  assert.equal(hasRenderedImdbSignature(targetWithPrev, 'sig-1'), true);
  assert.equal(hasRenderedImdbSignature(targetWithPrev, 'sig-2'), false);

  const ctx = extractImdbPageContext(docWithWatchlist, '/title/tt0903747/', ['wikidata', 'myshows', 'imdb']);
  assert.ok(ctx);
  assert.equal(ctx.imdbId, 'tt0903747');
  assert.deepEqual(ctx.ids, { imdbId: 'tt0903747' });
  assert.equal(ctx.searchTitle, 'Breaking Bad');
  assert.equal(ctx.isAnime, false);
  assert.equal(ctx.target.element, wlWrapper as unknown as HTMLElement);

  // Fallback when Watchlist button is absent -> inserts after [data-testid="interests"]
  const interestsEl = {
    tagName: 'DIV',
    hidden: false,
    className: 'ipc-chip-list',
    getAttribute: () => null,
    closest: () => null,
    parentElement: null,
  };
  const docFallbackInterests = {
    querySelector(selector: string) {
      if (selector === '[data-testid="hero-parent"] [data-testid="interests"]') {
        return interestsEl;
      }
      return null;
    },
    querySelectorAll: () => [],
  } as unknown as Document;

  const interestsTarget = findImdbInjectionTarget(docFallbackInterests);
  assert.ok(interestsTarget);
  assert.equal(interestsTarget.element, interestsEl as unknown as HTMLElement);
  assert.equal(interestsTarget.placement, 'after');
  assert.equal(interestsTarget.variant, 'block');

  // Final fallback -> inserts after h1[data-testid="hero__pageTitle"]
  const h1El = {
    tagName: 'H1',
    hidden: false,
    className: '',
    getAttribute: () => null,
    closest: (sel: string) => (sel === 'h1' ? h1El : null),
    parentElement: null,
  };
  const docFallbackHeading = {
    querySelector(selector: string) {
      if (selector === 'h1[data-testid="hero__pageTitle"]') return h1El;
      return null;
    },
    querySelectorAll: () => [],
  } as unknown as Document;

  const headingTarget = findImdbInjectionTarget(docFallbackHeading);
  assert.ok(headingTarget);
  assert.equal(headingTarget.element, h1El as unknown as HTMLElement);
  assert.equal(headingTarget.placement, 'after');
  assert.equal(headingTarget.variant, 'block');
});
