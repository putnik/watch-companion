import test from 'node:test';
import assert from 'node:assert/strict';
import {
  cleanKinopoiskDocumentTitle,
  detectKinopoiskAnime,
  extractKinopoiskPageContext,
  extractKinopoiskSearchTitle,
  findKinopoiskInjectionTarget,
  isKinopoiskDarkSurface,
  isKinopoiskHostname,
  parseKinopoiskPath,
} from '../src/content/kinopoisk.ts';
import {
  buildKinopoiskLinkDescriptors,
  hasRenderedKinopoiskSignature,
} from '../src/content/ui.ts';
import { getSitesForHost } from '../src/shared/settings.ts';
import { EMPTY_LOOKUP_RESULT } from '../src/shared/sparql.ts';

test('Kinopoisk hostname, film/series paths, and document title cleaning', () => {
  assert.equal(isKinopoiskHostname('www.kinopoisk.ru'), true);
  assert.equal(isKinopoiskHostname('kinopoisk.ru'), true);
  assert.equal(isKinopoiskHostname('m.kinopoisk.ru'), true);
  assert.equal(isKinopoiskHostname('evilkinopoisk.ru'), false);
  assert.equal(isKinopoiskHostname('imdb.com'), false);

  assert.deepEqual(parseKinopoiskPath('/film/404900/'), {
    kind: 'film',
    kinopoiskId: '404900',
  });
  assert.deepEqual(parseKinopoiskPath('/film/301'), {
    kind: 'film',
    kinopoiskId: '301',
  });
  assert.deepEqual(parseKinopoiskPath('/series/5260016/'), {
    kind: 'series',
    kinopoiskId: '5260016',
  });
  assert.deepEqual(parseKinopoiskPath('/series/404900'), {
    kind: 'series',
    kinopoiskId: '404900',
  });

  // Subpages and non-numeric IDs (e.g. HD hex UUIDs) must be ignored
  assert.equal(parseKinopoiskPath('/film/404900/cast/'), null);
  assert.equal(parseKinopoiskPath('/film/404900/reviews/'), null);
  assert.equal(parseKinopoiskPath('/series/404900/episodes/'), null);
  assert.equal(parseKinopoiskPath('/film/4a1b2c3d4e5f/'), null);
  assert.equal(parseKinopoiskPath('/name/12345/'), null);
  assert.equal(parseKinopoiskPath('/lists/movies/genre--anime/'), null);
  assert.equal(parseKinopoiskPath('/'), null);

  assert.equal(
    cleanKinopoiskDocumentTitle('Во все тяжкие (сериал 2008 – 2013) — Кинопоиск'),
    'Во все тяжкие',
  );
  assert.equal(cleanKinopoiskDocumentTitle('Матрица (1999) — Кинопоиск'), 'Матрица');
  assert.equal(
    cleanKinopoiskDocumentTitle('Во все тяжкие (сериал 2008 – 2013)'),
    'Во все тяжкие',
  );
  assert.equal(
    cleanKinopoiskDocumentTitle('Матрица смотреть онлайн в хорошем качестве — Кинопоиск'),
    'Матрица',
  );
  assert.equal(cleanKinopoiskDocumentTitle('Кинопоиск'), '');
});

test('extractKinopoiskSearchTitle prefers original title and falls back to h1, og:title, and document.title', () => {
  const originalTitleEl = {
    textContent: '  Breaking Bad  ',
    closest: () => null,
  };
  const h1El = {
    textContent: 'Во все тяжкие (сериал 2008 – 2013)',
    closest: () => null,
  };

  const docWithOriginal = {
    title: 'Во все тяжкие (сериал 2008 – 2013) — Кинопоиск',
    querySelector(selector: string) {
      if (selector === '[class*="styles_originalTitle"]') return originalTitleEl;
      if (selector === 'h1[itemprop="name"]') return h1El;
      return null;
    },
  } as unknown as Document;
  assert.equal(extractKinopoiskSearchTitle(docWithOriginal), 'Breaking Bad');

  const docWithoutOriginal = {
    title: 'Брат (1997) — Кинопоиск',
    querySelector(selector: string) {
      if (selector === 'h1[itemprop="name"]') {
        return { textContent: 'Брат (1997)', closest: () => null };
      }
      return null;
    },
  } as unknown as Document;
  assert.equal(extractKinopoiskSearchTitle(docWithoutOriginal), 'Брат');

  const docTitleOnly = {
    title: 'Слово пацана (сериал 2023) — Кинопоиск',
    querySelector: () => null,
  } as unknown as Document;
  assert.equal(extractKinopoiskSearchTitle(docTitleOnly), 'Слово пацана');
});

test('detectKinopoiskAnime detects anime genre links and JSON-LD without matching generic cartoons', () => {
  const animeGenreLink = {
    getAttribute: (k: string) => (k === 'href' ? '/lists/movies/genre--anime/' : null),
    textContent: 'аниме',
  };
  const genresBox = {
    closest: () => null,
    querySelectorAll(selector: string) {
      if (selector === 'a[href]') return [animeGenreLink];
      return [];
    },
  };
  const animeDoc = {
    querySelectorAll(selector: string) {
      if (selector.includes('genres')) return [genresBox];
      return [];
    },
  } as unknown as Document;
  assert.equal(detectKinopoiskAnime(animeDoc), true);

  // Generic animation ("мультфильм") must NOT trigger anime detection
  const cartoonLink = {
    getAttribute: (k: string) => (k === 'href' ? '/lists/movies/genre--animation/' : null),
    textContent: 'мультфильм',
  };
  const cartoonBox = {
    closest: () => null,
    querySelectorAll(selector: string) {
      if (selector === 'a[href]') return [cartoonLink];
      return [];
    },
  };
  const cartoonDoc = {
    querySelectorAll(selector: string) {
      if (selector.includes('data-test-id="genres"')) return [cartoonBox];
      if (selector === 'script[type="application/ld+json"]') {
        return [{ textContent: JSON.stringify({ genre: ['мультфильм', 'фэнтези'] }) }];
      }
      return [];
    },
  } as unknown as Document;
  assert.equal(detectKinopoiskAnime(cartoonDoc), false);

  // JSON-LD fallback detects anime
  const jsonLdAnimeDoc = {
    querySelectorAll(selector: string) {
      if (selector === 'script[type="application/ld+json"]') {
        return [{ textContent: JSON.stringify({ genre: ['аниме', 'мультфильм', 'приключения'] }) }];
      }
      return [];
    },
  } as unknown as Document;
  assert.equal(detectKinopoiskAnime(jsonLdAnimeDoc), true);
});

test('buildKinopoiskLinkDescriptors excludes Kinopoisk, handles P2603 Wikidata state, anime-only sites, and custom order', () => {
  assert.deepEqual(
    getSitesForHost(['wikidata', 'kinopoisk', 'myshows', 'imdb'], 'kinopoisk'),
    ['wikidata', 'myshows', 'imdb'],
  );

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
    matchedBy: 'kinopoisk' as const,
  };

  // Default sites on non-anime Kinopoisk show -> only found links (Wikidata, MyShows) by default
  const nonAnimeDefaults = buildKinopoiskLinkDescriptors(fullResult, {
    isAnime: false,
    searchTitle: 'Breaking Bad',
    currentId: '404900',
  });
  assert.deepEqual(
    nonAnimeDefaults.map((l) => ({ kind: l.kind, isMissing: l.isMissing })),
    [
      { kind: 'wikidata', isMissing: false },
      { kind: 'myshows', isMissing: false },
    ],
  );

  // With showMissingLinks enabled -> adds gray Disney+, Okko, Plex search links; Crunchyroll still omitted
  const nonAnimeWithMissing = buildKinopoiskLinkDescriptors(fullResult, {
    isAnime: false,
    searchTitle: 'Breaking Bad',
    currentId: '404900',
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

  // Anime Kinopoisk show without Crunchyroll/MAL -> includes gray search links for both when enabled
  const animeMissing = buildKinopoiskLinkDescriptors(
    {
      ...EMPTY_LOOKUP_RESULT,
      wikidataId: 'Q111',
      wikidataUrl: 'https://www.wikidata.org/wiki/Q111',
      kinopoiskId: '5260016',
      kinopoiskUrl: 'https://www.kinopoisk.ru/film/5260016/',
      matchedBy: 'kinopoisk',
    },
    {
      isAnime: true,
      searchTitle: 'Sousou no Frieren',
      currentId: '5260016',
      enabledSites: ['wikidata', 'kinopoisk', 'myshows', 'crunchyroll', 'mal'],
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

  // Custom order and excluding Kinopoisk itself
  const customOrdered = buildKinopoiskLinkDescriptors(fullResult, {
    isAnime: false,
    searchTitle: 'Breaking Bad',
    currentId: '404900',
    enabledSites: ['imdb', 'kinopoisk', 'trakt', 'tmdb', 'mal', 'myshows', 'wikidata'],
  });
  assert.deepEqual(
    customOrdered.map((l) => ({ kind: l.kind, href: l.href, isMissing: l.isMissing })),
    [
      { kind: 'imdb', href: 'https://www.imdb.com/title/tt0903747/', isMissing: false },
      { kind: 'trakt', href: 'https://trakt.tv/shows/breaking-bad', isMissing: false },
      { kind: 'tmdb', href: 'https://www.themoviedb.org/tv/1396', isMissing: false },
      { kind: 'myshows', href: 'https://myshows.me/view/198/', isMissing: false },
      { kind: 'wikidata', href: 'https://www.wikidata.org/wiki/Q1079', isMissing: false },
    ],
  );

  // Unlinked P2603 (found via another ID) -> gray direct Wikidata link with P2603 hint
  const unlinkedP2603 = buildKinopoiskLinkDescriptors(
    {
      ...EMPTY_LOOKUP_RESULT,
      wikidataId: 'Q1079',
      wikidataUrl: 'https://www.wikidata.org/wiki/Q1079',
      matchedBy: 'imdb',
    },
    {
      searchTitle: 'Breaking Bad',
      currentId: '404900',
      enabledSites: ['wikidata'],
    },
  );
  assert.equal(unlinkedP2603[0]?.isMissing, true);
  assert.match(unlinkedP2603[0]?.title ?? '', /P2603/);

  // Only Kinopoisk enabled -> nothing shown on Kinopoisk itself
  assert.deepEqual(
    buildKinopoiskLinkDescriptors(fullResult, {
      searchTitle: 'Breaking Bad',
      currentId: '404900',
      enabledSites: ['kinopoisk'],
    }),
    [],
  );
});

test('findKinopoiskInjectionTarget places links after action bar holding "Буду смотреть" and falls back cleanly', () => {
  const siteNavbarHeader = {
    closest: () => null,
    querySelector: (sel: string) => (sel.includes('kp_query') ? {} : null),
  };

  const filmHeroHeader = {
    closest: () => null,
    querySelector: (sel: string) => (sel === 'h1' ? {} : null),
  };

  const buttonsBar = {
    tagName: 'DIV',
    hidden: false,
    className: 'styles_buttonsContainer__abc12',
    getAttribute: () => null,
    closest: (sel: string) => (sel === 'header' ? filmHeroHeader : null),
    parentElement: null,
    querySelector: () => null,
    querySelectorAll: () => [{}, {}],
    getBoundingClientRect: () => ({ width: 420, height: 48 }),
  };

  const hiddenMobileBar = {
    tagName: 'DIV',
    hidden: false,
    className: 'styles_buttonsContainer__mobile',
    getAttribute: () => null,
    closest: () => null,
    parentElement: null,
    querySelector: () => null,
    querySelectorAll: () => [{}],
    getBoundingClientRect: () => ({ width: 0, height: 0 }),
  };

  const hiddenMobileBtn = {
    tagName: 'BUTTON',
    hidden: false,
    className: 'styles_button__mobile',
    textContent: 'Буду смотреть',
    getAttribute: () => null,
    closest: (sel: string) => (sel.includes('styles_buttonsContainer') ? hiddenMobileBar : null),
    parentElement: hiddenMobileBar,
    getBoundingClientRect: () => ({ width: 0, height: 0 }),
  };

  const headerBtn = {
    tagName: 'BUTTON',
    hidden: false,
    className: '',
    textContent: 'Буду смотреть',
    getAttribute: () => null,
    closest: (sel: string) => (sel === 'header' ? siteNavbarHeader : null),
    parentElement: null,
    getBoundingClientRect: () => ({ width: 140, height: 36 }),
  };

  const willWatchBtn = {
    tagName: 'BUTTON',
    hidden: false,
    className: 'styles_button__xyz',
    textContent: '',
    getAttribute: (k: string) => (k === 'aria-label' ? 'Добавить в «Буду смотреть»' : null),
    closest: (sel: string) => {
      if (sel === 'header') return filmHeroHeader;
      if (sel.includes('styles_buttonsContainer')) return buttonsBar;
      return null;
    },
    parentElement: buttonsBar,
    getBoundingClientRect: () => ({ width: 44, height: 44 }),
  };

  const docWithActionBar = {
    title: 'Во все тяжкие (сериал 2008 – 2013) — Кинопоиск',
    querySelector(selector: string) {
      if (selector === '[class*="styles_originalTitle"]') {
        return { textContent: 'Breaking Bad', closest: () => null };
      }
      return null;
    },
    querySelectorAll(selector: string) {
      if (selector === 'button, [role="button"]') {
        return [headerBtn, hiddenMobileBtn, willWatchBtn];
      }
      return [];
    },
  } as unknown as Document;

  const target = findKinopoiskInjectionTarget(docWithActionBar);
  assert.ok(target);
  assert.equal(target.element, buttonsBar as unknown as HTMLElement);
  assert.equal(target.placement, 'after');
  assert.equal(target.variant, 'block');

  const ctx = extractKinopoiskPageContext(docWithActionBar, '/series/404900/', [
    'wikidata',
    'myshows',
    'kinopoisk',
  ]);
  assert.ok(ctx);
  assert.equal(ctx.kind, 'series');
  assert.equal(ctx.kinopoiskId, '404900');
  assert.deepEqual(ctx.ids, { kinopoiskId: '404900' });
  assert.equal(ctx.searchTitle, 'Breaking Bad');
  assert.equal(ctx.isAnime, false);
  assert.equal(ctx.target.element, buttonsBar as unknown as HTMLElement);

  // Signature check works for 'after' placement
  const renderedNextSibling = {
    dataset: { watchcompanion: 'container', watchcompanionSignature: 'kp-sig-1' },
  };
  assert.equal(
    hasRenderedKinopoiskSignature(
      {
        element: { nextElementSibling: renderedNextSibling } as unknown as HTMLElement,
        placement: 'after',
        variant: 'block',
      },
      'kp-sig-1',
    ),
    true,
  );
  assert.equal(
    hasRenderedKinopoiskSignature(
      {
        element: { nextElementSibling: renderedNextSibling } as unknown as HTMLElement,
        placement: 'after',
        variant: 'block',
      },
      'kp-sig-other',
    ),
    false,
  );

  // Film header (styles_header__*) wrapping title + buttons root block (styles_root__*) holding «Буду смотреть» and «...»
  const filmHeaderBlock = {
    tagName: 'DIV',
    hidden: false,
    className: 'styles_header__iV3nv',
    getAttribute: () => null,
    closest: () => null,
    parentElement: null,
    querySelector: (sel: string) => (sel === 'h1' ? {} : null),
    querySelectorAll: () => [],
    getBoundingClientRect: () => ({ width: 520, height: 180 }),
  };
  const buttonsRootInHeader = {
    tagName: 'DIV',
    hidden: false,
    className: 'styles_root__T9rhg',
    getAttribute: (k: string) => (k === 'data-tid' ? 'bda26fa2' : null),
    closest: () => null,
    parentElement: filmHeaderBlock,
    querySelector: () => null,
    querySelectorAll: () => [{}, {}],
    getBoundingClientRect: () => ({ width: 320, height: 52 }),
  };
  const innerButtonsWrap = {
    tagName: 'DIV',
    hidden: false,
    className: 'styles_buttonsContainer__inner',
    getAttribute: () => null,
    closest: () => null,
    parentElement: buttonsRootInHeader,
    querySelector: () => null,
    querySelectorAll: () => [{}],
    getBoundingClientRect: () => ({ width: 200, height: 52 }),
  };
  const headerWillWatchBtn = {
    tagName: 'BUTTON',
    hidden: false,
    className: 'styles_button__kp',
    textContent: 'Буду смотреть',
    getAttribute: () => null,
    closest: () => null,
    parentElement: innerButtonsWrap,
    getBoundingClientRect: () => ({ width: 160, height: 44 }),
  };
  const docWithHeaderAndRoot = {
    title: 'Сумерки. Сага. Рассвет: Часть 1 (2011) — Кинопоиск',
    querySelector: () => null,
    querySelectorAll(selector: string) {
      if (selector === 'button, [role="button"]') return [headerWillWatchBtn];
      return [];
    },
  } as unknown as Document;

  const headerRootTarget = findKinopoiskInjectionTarget(docWithHeaderAndRoot);
  assert.ok(headerRootTarget);
  assert.equal(headerRootTarget.element, buttonsRootInHeader as unknown as HTMLElement);
  assert.equal(headerRootTarget.placement, 'after');
  assert.equal(headerRootTarget.variant, 'block');

  // Dark HD hero without styles_header__* climbs to outermost buttonsContainer
  const darkOuterBar = {
    tagName: 'DIV',
    hidden: false,
    className: 'styles_buttonsContainer__outer',
    getAttribute: () => null,
    closest: (sel: string) => (sel.includes('darkTheme') ? {} : null),
    parentElement: null,
    querySelector: () => null,
    querySelectorAll: () => [{}, {}],
    getBoundingClientRect: () => ({ width: 420, height: 48 }),
  };
  const darkInnerBar = {
    tagName: 'DIV',
    hidden: false,
    className: 'styles_buttons__inner',
    getAttribute: () => null,
    closest: (sel: string) => (sel.includes('darkTheme') ? {} : null),
    parentElement: darkOuterBar,
    querySelector: () => null,
    querySelectorAll: () => [{}],
    getBoundingClientRect: () => ({ width: 220, height: 48 }),
  };
  const darkWillWatchBtn = {
    tagName: 'BUTTON',
    hidden: false,
    className: 'styles_button__dark',
    textContent: 'Буду смотреть',
    getAttribute: () => null,
    closest: (sel: string) => (sel.includes('darkTheme') ? {} : null),
    parentElement: darkInnerBar,
    getBoundingClientRect: () => ({ width: 160, height: 44 }),
  };
  const docDarkHero = {
    title: 'Во все тяжкие — Кинопоиск',
    querySelector: () => null,
    querySelectorAll(selector: string) {
      if (selector === 'button, [role="button"]') return [darkWillWatchBtn];
      return [];
    },
  } as unknown as Document;

  const darkHeroTarget = findKinopoiskInjectionTarget(docDarkHero);
  assert.ok(darkHeroTarget);
  assert.equal(darkHeroTarget.element, darkOuterBar as unknown as HTMLElement);
  assert.equal(darkHeroTarget.placement, 'after');
  assert.equal(darkHeroTarget.variant, 'block');

  // Fallback to originalTitle when no action bar exists
  const originalTitleEl = {
    tagName: 'SPAN',
    hidden: false,
    className: 'styles_originalTitle__JaNKM',
    textContent: 'Breaking Bad',
    getAttribute: () => null,
    closest: () => null,
    parentElement: null,
  };
  const docFallbackOriginal = {
    querySelector(selector: string) {
      if (selector === '[class*="styles_originalTitle"]') return originalTitleEl;
      return null;
    },
    querySelectorAll: () => [],
  } as unknown as Document;

  const originalTarget = findKinopoiskInjectionTarget(docFallbackOriginal);
  assert.ok(originalTarget);
  assert.equal(originalTarget.element, originalTitleEl as unknown as HTMLElement);
  assert.equal(originalTarget.placement, 'after');
  assert.equal(originalTarget.variant, 'block');

  // Dark surface helper recognizes explicit dark theme ancestors
  const darkNode = {
    closest: (sel: string) => (sel.includes('darkTheme') ? {} : null),
  } as unknown as HTMLElement;
  const lightNode = {
    closest: () => null,
  } as unknown as HTMLElement;
  assert.equal(isKinopoiskDarkSurface(darkNode), true);
  assert.equal(isKinopoiskDarkSurface(lightNode), false);
});
