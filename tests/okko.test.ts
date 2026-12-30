import test from 'node:test';
import assert from 'node:assert/strict';
import { extractCurrentWatchEpisode } from '../src/content/cinemas/index.ts';
import {
  extractOkkoWatchEpisode,
  parseOkkoWatchPath,
  rememberOkkoMovieContext,
  resetOkkoWatchState,
} from '../src/content/cinemas/okko-watch.ts';
import {
  cleanOkkoDocumentTitle,
  detectOkkoAnime,
  extractOkkoMovieDurationSeconds,
  extractOkkoPageContext,
  extractOkkoSearchTitle,
  findOkkoInjectionTarget,
  findOkkoSecondaryActionButton,
  humanizeOkkoSlug,
  isOkkoHostname,
  parseIso8601DurationSeconds,
  parseOkkoPath,
  parseRussianDurationTextSeconds,
} from '../src/content/okko.ts';
import {
  buildOkkoLinkDescriptors,
  hasRenderedOkkoSignature,
  renderKinopoiskWatchCompanionLinks,
  replaceHiddenLinksWithButtons,
} from '../src/content/ui.ts';
import { SHADOW_LINKS_CSS, applyShadowLinksStyles } from '../src/content/shadow-styles.ts';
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
import { buildOkkoMovieUrl, buildOkkoSearchUrl } from '../src/shared/urls.ts';

test('Okko hostname, movie/watch paths, title cleaning, slug humanization, and URL builders', () => {
  assert.equal(isOkkoHostname('okko.tv'), true);
  assert.equal(isOkkoHostname('www.okko.tv'), true);
  assert.equal(isOkkoHostname('player.okko.tv'), true);
  assert.equal(isOkkoHostname('evilokko.tv'), false);
  assert.equal(isOkkoHostname('kinopoisk.ru'), false);

  assert.deepEqual(parseOkkoPath('/movie/sadko-258186216'), {
    kind: 'movie',
    movieId: 'sadko-258186216',
  });
  assert.deepEqual(parseOkkoPath('/movie/Sadko-258186216/'), {
    kind: 'movie',
    movieId: 'sadko-258186216',
  });
  assert.deepEqual(parseOkkoPath('/movie/na-solnce-vdol-rjadov-kukuruzy'), {
    kind: 'movie',
    movieId: 'na-solnce-vdol-rjadov-kukuruzy',
  });

  // Non-movie pages and subpages must not match parseOkkoPath
  assert.equal(parseOkkoPath('/movie/sadko-258186216/reviews'), null);
  assert.equal(parseOkkoPath('/serial/chjornyjj-pjos'), null);
  assert.equal(parseOkkoPath('/collection/movies-setout'), null);
  assert.equal(parseOkkoPath('/search/sadko'), null);
  assert.equal(parseOkkoPath('/'), null);

  // Watch paths match movie pages and explicit player subpaths/routes
  assert.deepEqual(parseOkkoWatchPath('/movie/sadko-258186216'), {
    kind: 'movie',
    movieId: 'sadko-258186216',
  });
  assert.deepEqual(parseOkkoWatchPath('/movie/sadko-258186216/player'), {
    kind: 'movie',
    movieId: 'sadko-258186216',
  });
  assert.deepEqual(parseOkkoWatchPath('/movie/sadko-258186216/watch/'), {
    kind: 'movie',
    movieId: 'sadko-258186216',
  });
  assert.deepEqual(parseOkkoWatchPath('/player/258186216'), {
    kind: 'player',
    playerId: '258186216',
  });
  assert.equal(parseOkkoWatchPath('/collection/movies-setout'), null);

  assert.equal(
    cleanOkkoDocumentTitle('Садко (1952) смотреть онлайн в хорошем качестве — Okko'),
    'Садко',
  );
  assert.equal(
    cleanOkkoDocumentTitle('Фильм «Садко» смотреть онлайн — Okko'),
    'Садко',
  );
  assert.equal(
    cleanOkkoDocumentTitle('Смотреть фильм Садко (1952) онлайн бесплатно — Okko'),
    'Садко',
  );
  assert.equal(
    cleanOkkoDocumentTitle('На солнце, вдоль рядов кукурузы (2023) — онлайн-кинотеатр Okko'),
    'На солнце, вдоль рядов кукурузы',
  );
  assert.equal(cleanOkkoDocumentTitle('Okko'), '');

  assert.equal(humanizeOkkoSlug('sadko-258186216'), 'sadko');
  assert.equal(humanizeOkkoSlug('black-box-300001340980'), 'black box');
  assert.equal(
    humanizeOkkoSlug('na-solnce-vdol-rjadov-kukuruzy'),
    'na solnce vdol rjadov kukuruzy',
  );

  assert.equal(
    buildOkkoMovieUrl('sadko-258186216'),
    'https://okko.tv/movie/sadko-258186216',
  );
  assert.equal(buildOkkoSearchUrl('Садко'), 'https://okko.tv/search/%D0%A1%D0%B0%D0%B4%D0%BA%D0%BE');
  assert.equal(buildOkkoSearchUrl('   '), 'https://okko.tv/search');
});

test('SPARQL supports Okko P14727 lookup, normalization, cache key, parent/child fallback, and injection filtering', () => {
  const normalized = normalizeExternalIds({
    okkoMovieId: ' Sadko-258186216 ',
  });
  assert.deepEqual(normalized, { okkoMovieId: 'sadko-258186216' });

  const rejected = normalizeExternalIds({
    okkoMovieId: 'sadko" } ; DROP ALL',
  });
  assert.deepEqual(rejected, {});

  assert.equal(
    buildLookupCacheKey({ okkoMovieId: 'sadko-258186216' }),
    'okkom=sadko-258186216',
  );

  const query = buildSparqlQuery({ okkoMovieId: 'sadko-258186216' });
  assert.ok(query);
  assert.match(query, /wdt:P14727 "sadko-258186216"/);
  assert.match(query, /BIND\("1:okkoMovie" AS \?matchKey\)/);
  assert.match(query, /wdt:P14727 \?okkoMovieRaw/);
  assert.match(query, /wdt:P14727 \?parentOkkoMovieRaw/);
  assert.match(query, /wdt:P14727 \?childOkkoMovieRaw/);

  // Real Q74568 (Sadko) lookup shape
  const parsed = parseSparqlResponse({
    results: {
      bindings: [
        {
          item: { type: 'uri', value: 'http://www.wikidata.org/entity/Q74568' },
          matchedBy: { type: 'literal', value: '1:okkoMovie' },
          okkoMovie: { type: 'literal', value: 'sadko-258186216' },
          imdbId: { type: 'literal', value: 'tt0046264' },
          kinopoiskId: { type: 'literal', value: '7345' },
          tmdbMovieId: { type: 'literal', value: '46997' },
          traktId: { type: 'literal', value: 'movies/the-magic-voyage-of-sinbad-1953' },
        },
      ],
    },
  });
  assert.equal(parsed.wikidataId, 'Q74568');
  assert.equal(parsed.matchedBy, 'okkoMovie');
  assert.equal(parsed.okkoId, 'sadko-258186216');
  assert.equal(parsed.okkoUrl, 'https://okko.tv/movie/sadko-258186216');
  assert.equal(parsed.imdbUrl, 'https://www.imdb.com/title/tt0046264/');
  assert.equal(parsed.kinopoiskUrl, 'https://www.kinopoisk.ru/film/7345/');
  assert.equal(parsed.tmdbUrl, 'https://www.themoviedb.org/movie/46997');
  assert.equal(parsed.traktUrl, 'https://trakt.tv/movies/the-magic-voyage-of-sinbad-1953');

  // Parent fallback & malformed P14727 value filtering
  const fromParent = parseSparqlResponse({
    results: {
      bindings: [
        {
          item: { type: 'uri', value: 'http://www.wikidata.org/entity/Q100' },
          matchedBy: { type: 'literal', value: 'imdb' },
          okkoMovie: { type: 'literal', value: 'okko.tv/serial/chjornyjj-pjos' },
          parentOkkoMovie: { type: 'literal', value: 'stepnye-bogi' },
        },
      ],
    },
  });
  assert.equal(fromParent.okkoId, 'stepnye-bogi');
  assert.equal(fromParent.okkoUrl, 'https://okko.tv/movie/stepnye-bogi');
});

test('Okko title, anime, and duration parsers extract movie metadata accurately', () => {
  assert.equal(parseIso8601DurationSeconds('PT1H25M'), 5100);
  assert.equal(parseIso8601DurationSeconds('PT85M'), 5100);
  assert.equal(parseIso8601DurationSeconds('PT1H25M30S'), 5130);
  assert.equal(parseIso8601DurationSeconds('PT30S'), null);
  assert.equal(parseIso8601DurationSeconds('invalid'), null);

  assert.equal(parseRussianDurationTextSeconds('1 ч 25 мин'), 5100);
  assert.equal(parseRussianDurationTextSeconds('1ч 25м'), 5100);
  assert.equal(parseRussianDurationTextSeconds('85 мин'), 5100);
  assert.equal(parseRussianDurationTextSeconds('1 h 25 min'), 5100);
  assert.equal(parseRussianDurationTextSeconds('2 ч'), 7200);
  assert.equal(parseRussianDurationTextSeconds('1952'), null);

  const h1El = {
    textContent: 'Садко',
    closest: () => null,
  };
  const movieJsonLd = {
    textContent: JSON.stringify({
      '@type': 'Movie',
      url: 'https://okko.tv/movie/sadko-258186216',
      name: 'Садко',
      duration: 'PT1H25M',
      datePublished: '1953-01-05',
      genre: ['Сказка', 'Приключения', 'Фэнтези'],
    }),
  };

  const sadkoDoc = {
    title: 'Садко (1952) смотреть онлайн в хорошем качестве — Okko',
    querySelector(selector: string) {
      if (selector === 'h1') return h1El;
      return null;
    },
    querySelectorAll(selector: string) {
      if (selector === 'script[type="application/ld+json"]') return [movieJsonLd];
      return [];
    },
  } as unknown as Document;

  assert.equal(extractOkkoSearchTitle(sadkoDoc, 'sadko-258186216'), 'Садко');
  assert.equal(detectOkkoAnime(sadkoDoc, 'sadko-258186216'), false);
  assert.equal(extractOkkoMovieDurationSeconds(sadkoDoc, 'sadko-258186216'), 5100);

  // Stale JSON-LD for a different movie must be ignored
  assert.equal(extractOkkoMovieDurationSeconds(sadkoDoc, 'other-movie-123'), null);

  // Anime genre detection via JSON-LD without matching generic cartoons
  const animeJsonLd = {
    textContent: JSON.stringify({
      '@type': 'Movie',
      url: 'https://okko.tv/movie/spirited-away',
      name: 'Унесённые призраками',
      genre: ['Аниме', 'Мультфильм', 'Фэнтези'],
    }),
  };
  const animeDoc = {
    title: 'Унесённые призраками — Okko',
    querySelector: () => null,
    querySelectorAll(selector: string) {
      if (selector === 'script[type="application/ld+json"]') return [animeJsonLd];
      return [];
    },
  } as unknown as Document;
  assert.equal(detectOkkoAnime(animeDoc, 'spirited-away'), true);
});

test('buildOkkoLinkDescriptors excludes Okko, handles P14727 state, and omits missing cross-cinema links', () => {
  assert.deepEqual(
    getSitesForHost(['wikidata', 'okko', 'myshows', 'kinopoisk'], 'okko'),
    ['wikidata', 'myshows', 'kinopoisk'],
  );

  const sadkoResult = {
    ...EMPTY_LOOKUP_RESULT,
    wikidataId: 'Q74568',
    wikidataUrl: 'https://www.wikidata.org/wiki/Q74568',
    okkoId: 'sadko-258186216',
    okkoUrl: 'https://okko.tv/movie/sadko-258186216',
    imdbId: 'tt0046264',
    imdbUrl: 'https://www.imdb.com/title/tt0046264/',
    kinopoiskId: '7345',
    kinopoiskUrl: 'https://www.kinopoisk.ru/film/7345/',
    tmdbId: '46997',
    tmdbUrl: 'https://www.themoviedb.org/movie/46997',
    traktId: 'movies/the-magic-voyage-of-sinbad-1953',
    traktUrl: 'https://trakt.tv/movies/the-magic-voyage-of-sinbad-1953',
    matchedBy: 'okkoMovie' as const,
  };

  // Default sites on Okko: only found Wikidata link by default (missing search links hidden)
  const defaults = buildOkkoLinkDescriptors(sadkoResult, {
    isAnime: false,
    searchTitle: 'Садко',
    currentId: 'sadko-258186216',
  });
  assert.deepEqual(
    defaults.map((l) => ({ kind: l.kind, isMissing: l.isMissing })),
    [{ kind: 'wikidata', isMissing: false }],
  );

  // With showMissingLinks enabled: Wikidata (colored) + MyShows (gray search); missing Crunchyroll & Disney+ still omitted (cinema-to-cinema)
  const defaultsWithMissing = buildOkkoLinkDescriptors(sadkoResult, {
    isAnime: false,
    searchTitle: 'Садко',
    currentId: 'sadko-258186216',
    showMissingLinks: true,
  });
  assert.deepEqual(
    defaultsWithMissing.map((l) => ({ kind: l.kind, isMissing: l.isMissing })),
    [
      { kind: 'wikidata', isMissing: false },
      { kind: 'myshows', isMissing: true },
    ],
  );

  // If Disney+ IS linked in Wikidata, show direct link on Okko
  const withLinkedDisney = buildOkkoLinkDescriptors(
    {
      ...sadkoResult,
      disneyPlusId: 'entity-abc',
      disneyPlusUrl: 'https://www.disneyplus.com/browse/entity-abc',
    },
    {
      isAnime: false,
      searchTitle: 'Садко',
      currentId: 'sadko-258186216',
    },
  );
  assert.deepEqual(
    withLinkedDisney.map((l) => ({ kind: l.kind, isMissing: l.isMissing })),
    [
      { kind: 'wikidata', isMissing: false },
      { kind: 'disneyplus', isMissing: false },
    ],
  );

  // All database/tracker sites enabled in custom order (Okko excluded)
  const custom = buildOkkoLinkDescriptors(sadkoResult, {
    isAnime: false,
    searchTitle: 'Садко',
    currentId: 'sadko-258186216',
    enabledSites: ['kinopoisk', 'imdb', 'okko', 'tmdb', 'trakt', 'mal', 'wikidata'],
  });
  assert.deepEqual(
    custom.map((l) => ({ kind: l.kind, href: l.href, isMissing: l.isMissing })),
    [
      { kind: 'kinopoisk', href: 'https://www.kinopoisk.ru/film/7345/', isMissing: false },
      { kind: 'imdb', href: 'https://www.imdb.com/title/tt0046264/', isMissing: false },
      { kind: 'tmdb', href: 'https://www.themoviedb.org/movie/46997', isMissing: false },
      {
        kind: 'trakt',
        href: 'https://trakt.tv/movies/the-magic-voyage-of-sinbad-1953',
        isMissing: false,
      },
      { kind: 'wikidata', href: 'https://www.wikidata.org/wiki/Q74568', isMissing: false },
    ],
  );

  // Unlinked P14727 -> gray direct Wikidata link with P14727 hint
  const unlinked = buildOkkoLinkDescriptors(
    {
      ...EMPTY_LOOKUP_RESULT,
      wikidataId: 'Q74568',
      wikidataUrl: 'https://www.wikidata.org/wiki/Q74568',
      matchedBy: 'kinopoisk',
    },
    {
      searchTitle: 'Садко',
      currentId: 'sadko-258186216',
      enabledSites: ['wikidata'],
    },
  );
  assert.equal(unlinked[0]?.isMissing, true);
  assert.match(unlinked[0]?.title ?? '', /P14727/);
});

test('findOkkoInjectionTarget places links after hero action bar and falls back cleanly', () => {
  const actionBar = {
    tagName: 'DIV',
    hidden: false,
    className: 'movie-hero-buttons',
    getAttribute: () => null,
    closest: () => null,
    parentElement: null,
    querySelector: () => null,
    querySelectorAll: () => [{}, {}],
    getBoundingClientRect: () => ({ width: 380, height: 48 }),
  };

  const navBookmarkBtn = {
    tagName: 'BUTTON',
    hidden: false,
    className: 'nav-btn',
    textContent: 'Буду смотреть',
    getAttribute: () => null,
    closest: (sel: string) => (sel.includes('nav') ? {} : null),
    parentElement: null,
    getBoundingClientRect: () => ({ width: 120, height: 36 }),
  };

  const bookmarkBtn = {
    tagName: 'BUTTON',
    hidden: false,
    className: 'okko-bookmark-btn',
    textContent: 'Буду смотреть',
    getAttribute: (k: string) => (k === 'test-id' ? 'movie-bookmark-button' : null),
    closest: () => null,
    parentElement: actionBar,
    getBoundingClientRect: () => ({ width: 150, height: 44 }),
  };

  const docWithButtons = {
    title: 'Садко (1952) смотреть онлайн — Okko',
    querySelector(selector: string) {
      if (selector === 'h1') return { textContent: 'Садко', closest: () => null };
      return null;
    },
    querySelectorAll(selector: string) {
      if (selector === 'button[test-id*="bookmark" i]') return [navBookmarkBtn, bookmarkBtn];
      return [];
    },
  } as unknown as Document;

  const target = findOkkoInjectionTarget(docWithButtons);
  assert.ok(target);
  assert.equal(target.element, actionBar as unknown as HTMLElement);
  assert.equal(target.placement, 'after');
  assert.equal(target.variant, 'block');

  const ctx = extractOkkoPageContext(docWithButtons, '/movie/sadko-258186216', [
    'wikidata',
    'kinopoisk',
    'okko',
  ]);
  assert.ok(ctx);
  assert.equal(ctx.kind, 'movie');
  assert.equal(ctx.movieId, 'sadko-258186216');
  assert.deepEqual(ctx.ids, { okkoMovieId: 'sadko-258186216' });
  assert.equal(ctx.searchTitle, 'Садко');
  assert.equal(ctx.isAnime, false);

  const renderedNextSibling = {
    dataset: { watchcompanion: 'container', watchcompanionSignature: 'okko-sig-1' },
  };
  assert.equal(
    hasRenderedOkkoSignature(
      {
        element: { nextElementSibling: renderedNextSibling } as unknown as HTMLElement,
        placement: 'after',
        variant: 'block',
      },
      'okko-sig-1',
    ),
    true,
  );
  assert.equal(
    hasRenderedOkkoSignature(
      {
        element: { nextElementSibling: renderedNextSibling } as unknown as HTMLElement,
        placement: 'after',
        variant: 'block',
      },
      'okko-sig-other',
    ),
    false,
  );

  // Fallback to hero h1 when no action buttons are present
  const h1El = {
    tagName: 'H1',
    hidden: false,
    className: '',
    getAttribute: () => null,
    closest: () => null,
    parentElement: null,
    getBoundingClientRect: () => ({ width: 260, height: 40 }),
  };
  const docFallbackH1 = {
    querySelector(selector: string) {
      if (selector === 'h1') return h1El;
      return null;
    },
    querySelectorAll: () => [],
  } as unknown as Document;

  const h1Target = findOkkoInjectionTarget(docFallbackH1);
  assert.ok(h1Target);
  assert.equal(h1Target.element, h1El as unknown as HTMLElement);
  assert.equal(h1Target.placement, 'after');
  assert.equal(h1Target.variant, 'block');
});

test('findOkkoSecondaryActionButton locates "Просмотрено" / "Неинтересно" / "Поделиться" action buttons', () => {
  const actionsRow = {
    tagName: 'DIV',
    hidden: false,
    className: 'secondary-actions-row',
    getAttribute: () => null,
    closest: () => null,
    parentElement: null,
    querySelector: () => null,
    querySelectorAll: () => [{}, {}, {}],
    getBoundingClientRect: () => ({ width: 220, height: 48 }),
  };

  const watchedBtn = {
    tagName: 'BUTTON',
    hidden: false,
    className: 'okko-secondary-btn',
    textContent: '',
    getAttribute: (k: string) => (k === 'aria-label' ? 'Просмотрено' : null),
    closest: () => null,
    parentElement: actionsRow,
    querySelectorAll: () => [],
    getBoundingClientRect: () => ({ width: 48, height: 48 }),
  };

  const docWithWatched = {
    querySelector: () => null,
    querySelectorAll(selector: string) {
      if (selector === 'button[aria-label*="просмотрено" i]') return [watchedBtn];
      return [];
    },
  } as unknown as Document;

  assert.equal(
    findOkkoSecondaryActionButton(docWithWatched),
    watchedBtn as unknown as HTMLElement,
  );

  const target = findOkkoInjectionTarget(docWithWatched);
  assert.ok(target);
  assert.equal(target.element, actionsRow as unknown as HTMLElement);
  assert.equal(target.placement, 'after');
});

test('Okko watch completion tracking resolves movie metadata, rejects trailers, supports cached player route, and builds history entry', () => {
  resetOkkoWatchState();

  const movieJsonLd = {
    textContent: JSON.stringify({
      '@type': 'Movie',
      url: 'https://okko.tv/movie/sadko-258186216',
      name: 'Садко',
      duration: 'PT1H25M',
      datePublished: '1953-01-05',
    }),
  };

  const movieDoc = {
    title: 'Садко (1952) смотреть онлайн в хорошем качестве — Okko',
    querySelector(selector: string) {
      if (selector === 'h1') return { textContent: 'Садко', closest: () => null };
      return null;
    },
    querySelectorAll(selector: string) {
      if (selector === 'script[type="application/ld+json"]') return [movieJsonLd];
      return [];
    },
  } as unknown as Document;

  const movieUrl = new URL('https://okko.tv/movie/sadko-258186216');
  const watched = extractCurrentWatchEpisode(movieDoc, movieUrl);
  assert.deepEqual(watched, {
    cinema: 'okko',
    episodeKey: 'okko:movie:sadko-258186216',
    seriesIds: { okkoMovieId: 'sadko-258186216' },
    seriesTitle: null,
    seasonNumber: null,
    episodeNumber: null,
    title: 'Садко',
    slugTitle: 'sadko',
    airDate: '1953-01-05',
    expectedDurationSeconds: 5100,
    isSpecial: false,
    url: 'https://okko.tv/movie/sadko-258186216',
  });

  // Short 90-second trailer on the same movie page is rejected by expectedDurationSeconds guard
  assert.equal(isValidPlaybackCompletionForEpisode(watched, 88, 90, 0.97, false), false);
  // Full movie completion at 91% passes validation
  assert.equal(isValidPlaybackCompletionForEpisode(watched, 4641, 5100, 0.91, false), true);

  // History entry formats cleanly for Okko movies
  const historyEntry = buildWatchHistoryEntry(
    watched,
    [{ tracker: 'myshows', trackerLabel: 'MyShows', status: 'not_linked' }],
    1_700_000_000_000,
  );
  assert.equal(historyEntry.cinema, 'okko');
  assert.equal(historyEntry.cinemaLabel, 'Okko');
  assert.equal(historyEntry.episodeKey, 'okko:movie:sadko-258186216');
  assert.equal(historyEntry.seriesTitle, null);
  assert.equal(historyEntry.episodeLabel, null);
  assert.equal(historyEntry.episodeTitle, 'Садко');
  assert.equal(historyEntry.url, 'https://okko.tv/movie/sadko-258186216');
  assert.deepEqual(historyEntry.trackers, []);

  // Dedicated /player/<id> route falls back to remembered movie context when title matches
  rememberOkkoMovieContext(movieDoc, 'sadko-258186216', 'Садко', 1_000_000);
  const playerDocSame = {
    title: 'Садко — Okko',
    querySelector: () => null,
    querySelectorAll: () => [],
  } as unknown as Document;

  const fromPlayerRoute = extractOkkoWatchEpisode(
    playerDocSame,
    new URL('https://okko.tv/player/258186216'),
    1_005_000,
  );
  assert.ok(fromPlayerRoute);
  assert.equal(fromPlayerRoute.episodeKey, 'okko:movie:sadko-258186216');
  assert.equal(fromPlayerRoute.title, 'Садко');
  assert.equal(fromPlayerRoute.expectedDurationSeconds, 5100);

  // Title mismatch guard prevents attaching previous movie to a different movie in /player/
  const playerDocDifferent = {
    title: 'Брат — Okko',
    querySelector: () => null,
    querySelectorAll: () => [],
  } as unknown as Document;
  assert.equal(
    extractOkkoWatchEpisode(
      playerDocDifferent,
      new URL('https://okko.tv/player/999999'),
      1_006_000,
    ),
    null,
  );

  resetOkkoWatchState();
});

test('links block mounts inside closed Shadow DOM with stylesheet so document-level rules cannot hide Okko links', () => {
  const originalDocument = globalThis.document;
  const originalRaf = globalThis.requestAnimationFrame;

  try {
    interface MockNode {
      tagName: string;
      className: string;
      textContent: string | null;
      href?: string;
      target?: string;
      rel?: string;
      title?: string;
      dataset: Record<string, string>;
      attrs: Record<string, string>;
      children: MockNode[];
      shadowMode?: 'open' | 'closed';
      shadowChildren?: MockNode[];
      shadowAdopted?: unknown[];
      ownerDocument?: unknown;
      setAttribute(k: string, v: string): void;
      appendChild(child: MockNode): MockNode;
      attachShadow?(init: { mode: 'open' | 'closed' }): unknown;
    }

    const createMockEl = (tagName: string): MockNode => {
      const node: MockNode = {
        tagName: tagName.toUpperCase(),
        className: '',
        textContent: null,
        dataset: {},
        attrs: {},
        children: [],
        setAttribute(k: string, v: string) {
          this.attrs[k] = v;
        },
        appendChild(child: MockNode) {
          this.children.push(child);
          return child;
        },
        attachShadow(init: { mode: 'open' | 'closed' }) {
          this.shadowMode = init.mode;
          this.shadowChildren = [];
          this.shadowAdopted = [];
          const shadowRoot = {
            ownerDocument: mockDoc,
            get adoptedStyleSheets() {
              return node.shadowAdopted!;
            },
            set adoptedStyleSheets(v: unknown[]) {
              node.shadowAdopted = v;
            },
            appendChild(child: MockNode) {
              node.shadowChildren!.push(child);
              return child;
            },
          };
          return shadowRoot;
        },
      };
      node.ownerDocument = mockDoc;
      return node;
    };

    const insertedHosts: MockNode[] = [];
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

    const anchorTarget = {
      isConnected: true,
      closest: () => null,
      insertAdjacentElement(_pos: string, el: MockNode) {
        insertedHosts.push(el);
      },
    } as unknown as HTMLElement;

    renderKinopoiskWatchCompanionLinks(
      { element: anchorTarget, placement: 'after', variant: 'block' },
      {
        ...EMPTY_LOOKUP_RESULT,
        wikidataId: 'Q74568',
        wikidataUrl: 'https://www.wikidata.org/wiki/Q74568',
        kinopoiskId: '7345',
        kinopoiskUrl: 'https://www.kinopoisk.ru/film/7345/',
        okkoId: 'sadko-258186216',
        okkoUrl: 'https://okko.tv/movie/sadko-258186216',
        matchedBy: 'kinopoisk',
      },
      {
        isAnime: false,
        searchTitle: 'Садко',
        signature: 'kp-sadko',
        enabledSites: ['wikidata', 'okko'],
        currentId: '7345',
      },
    );

    assert.equal(insertedHosts.length, 1);
    const host = insertedHosts[0]!;
    assert.equal(host.shadowMode, 'closed');
    // Light DOM host has NO <a> children; all links live inside the closed shadow tree
    assert.equal(host.children.length, 0);
    assert.ok(host.shadowChildren && host.shadowChildren.length >= 1);

    const innerLinksContainer = host.shadowChildren.find((c) => c.tagName === 'DIV');
    assert.ok(innerLinksContainer);
    assert.equal(innerLinksContainer.children.length, 2);
    const okkoLink = innerLinksContainer.children.find((a) => a.dataset.watchcompanion === 'okko');
    assert.ok(okkoLink);
    assert.equal(okkoLink.href, 'https://okko.tv/movie/sadko-258186216');

    // Verify fallback <style> injection when constructible CSSStyleSheet is unavailable
    const styleChildren: MockNode[] = [];
    applyShadowLinksStyles({
      ownerDocument: mockDoc,
      appendChild(child: MockNode) {
        styleChildren.push(child);
        return child;
      },
    } as unknown as ShadowRoot);
    assert.equal(styleChildren.length, 1);
    assert.equal(styleChildren[0]?.tagName, 'STYLE');
    assert.equal(styleChildren[0]?.textContent, SHADOW_LINKS_CSS);
    assert.match(SHADOW_LINKS_CSS, /:host-context\(\.dark-mode\)/);
  } finally {
    (globalThis as unknown as { document: unknown }).document = originalDocument;
    (globalThis as unknown as { requestAnimationFrame: unknown }).requestAnimationFrame = originalRaf;
  }
});

test('replaceHiddenLinksWithButtons converts AdBlock-hidden <a> into <button role="link"> while keeping visible <a> intact', () => {
  const originalWindow = globalThis.window;

  try {
    interface MockButtonLike {
      tagName: string;
      type?: string;
      className: string;
      title: string;
      href?: string;
      dataset: Record<string, string>;
      attrs: Record<string, string>;
      children: MockButtonLike[];
      listeners: Record<string, Array<(ev: { button?: number; preventDefault(): void }) => void>>;
      ownerDocument?: unknown;
      get firstChild(): MockButtonLike | null;
      getAttribute(k: string): string | null;
      setAttribute(k: string, v: string): void;
      appendChild(child: MockButtonLike): MockButtonLike;
      addEventListener(
        type: string,
        fn: (ev: { button?: number; preventDefault(): void }) => void,
      ): void;
      replaceWith(replacement: MockButtonLike): void;
    }

    const containerChildren: MockButtonLike[] = [];

    const makeNode = (tagName: string): MockButtonLike => {
      const node: MockButtonLike = {
        tagName: tagName.toUpperCase(),
        className: '',
        title: '',
        dataset: {},
        attrs: {},
        children: [],
        listeners: {},
        get firstChild() {
          return this.children[0] ?? null;
        },
        getAttribute(k: string) {
          if (k === 'href' && this.href !== undefined) return this.href;
          return this.attrs[k] ?? null;
        },
        setAttribute(k: string, v: string) {
          this.attrs[k] = v;
        },
        appendChild(child: MockButtonLike) {
          // Simulate DOM moving node from previous parent if present
          const fromOkkoIdx = okkoAnchor.children.indexOf(child);
          if (fromOkkoIdx !== -1) okkoAnchor.children.splice(fromOkkoIdx, 1);
          this.children.push(child);
          return child;
        },
        addEventListener(type, fn) {
          (this.listeners[type] ??= []).push(fn);
        },
        replaceWith(replacement: MockButtonLike) {
          const idx = containerChildren.indexOf(this);
          if (idx !== -1) {
            containerChildren[idx] = replacement;
          }
        },
      };
      node.ownerDocument = mockDoc;
      return node;
    };

    const mockDoc = {
      createElement: (tag: string) => makeNode(tag),
    };

    const wikidataAnchor = makeNode('a');
    wikidataAnchor.className = 'watchcompanion-provider watchcompanion-kp-provider';
    wikidataAnchor.href = 'https://www.wikidata.org/wiki/Q74568';
    wikidataAnchor.title = 'Викиданные (Q74568)';
    wikidataAnchor.dataset.watchcompanion = 'wikidata';

    const okkoIcon = makeNode('svg');
    const okkoAnchor = makeNode('a');
    okkoAnchor.className = 'watchcompanion-provider watchcompanion-kp-provider';
    okkoAnchor.href = 'https://okko.tv/movie/sadko-258186216';
    okkoAnchor.title = 'Okko';
    okkoAnchor.setAttribute('aria-label', 'Открыть на Okko');
    okkoAnchor.dataset.watchcompanion = 'okko';
    okkoAnchor.dataset.watchcompanionSignature = 'kp-sig';
    okkoAnchor.children.push(okkoIcon);

    containerChildren.push(wikidataAnchor, okkoAnchor);

    const container = {
      querySelectorAll(selector: string) {
        if (selector === 'a.watchcompanion-provider') {
          return containerChildren.filter((n) => n.tagName === 'A');
        }
        return [];
      },
    } as unknown as HTMLElement;

    const openedCalls: Array<[string, string, string]> = [];
    (globalThis as unknown as { window: unknown }).window = {
      getComputedStyle(el: unknown) {
        return {
          display: el === okkoAnchor ? 'none' : 'inline-flex',
        } as CSSStyleDeclaration;
      },
      open(url: string, target: string, features: string) {
        openedCalls.push([url, target, features]);
        return null;
      },
    };

    const count = replaceHiddenLinksWithButtons(container);
    assert.equal(count, 1);

    // Wikidata anchor untouched
    assert.equal(containerChildren[0], wikidataAnchor);

    // Okko anchor replaced by <button type="button" role="link"> with moved SVG icon
    const fallbackBtn = containerChildren[1]!;
    assert.equal(fallbackBtn.tagName, 'BUTTON');
    assert.equal(fallbackBtn.type, 'button');
    assert.equal(fallbackBtn.attrs.role, 'link');
    assert.equal(fallbackBtn.className, 'watchcompanion-provider watchcompanion-kp-provider');
    assert.equal(fallbackBtn.title, 'Okko');
    assert.equal(fallbackBtn.attrs['aria-label'], 'Открыть на Okko');
    assert.equal(fallbackBtn.dataset.watchcompanion, 'okko');
    assert.equal(fallbackBtn.dataset.watchcompanionSignature, 'kp-sig');
    assert.equal(fallbackBtn.dataset.watchcompanionFallback, 'button');
    assert.deepEqual(fallbackBtn.children, [okkoIcon]);

    // Left-click and middle-click open the Okko URL in a new tab
    let prevented = 0;
    fallbackBtn.listeners.click?.[0]?.({ preventDefault: () => prevented++ });
    fallbackBtn.listeners.auxclick?.[0]?.({ button: 1, preventDefault: () => prevented++ });
    fallbackBtn.listeners.auxclick?.[0]?.({ button: 2, preventDefault: () => prevented++ });
    assert.equal(prevented, 2);
    assert.deepEqual(openedCalls, [
      ['https://okko.tv/movie/sadko-258186216', '_blank', 'noopener,noreferrer'],
      ['https://okko.tv/movie/sadko-258186216', '_blank', 'noopener,noreferrer'],
    ]);

    // Second pass is idempotent
    assert.equal(replaceHiddenLinksWithButtons(container), 0);
  } finally {
    (globalThis as unknown as { window: unknown }).window = originalWindow;
  }
});
