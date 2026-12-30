import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractExternalIdsFromHrefs,
  isAnimeGenreHref,
  isAnimeGenreText,
  isMyShowsTabLabel,
  normalizeMyShowsTabLabel,
  parseMyShowsPath,
} from '../src/content/myshows.ts';
import { buildLinkDescriptors } from '../src/content/ui.ts';
import { EMPTY_LOOKUP_RESULT } from '../src/shared/sparql.ts';

test('parseMyShowsPath identifies show and movie pages only', () => {
  assert.deepEqual(parseMyShowsPath('/view/198/'), { kind: 'show', myshowsId: '198' });
  assert.deepEqual(parseMyShowsPath('/view/75541'), { kind: 'show', myshowsId: '75541' });
  assert.deepEqual(parseMyShowsPath('/movie/42/'), { kind: 'movie' });
  assert.equal(parseMyShowsPath('/view/episode/12345/'), null);
  assert.equal(parseMyShowsPath('/search/all/g-anime/'), null);
  assert.equal(parseMyShowsPath('/'), null);
});

test('extractExternalIdsFromHrefs parses IMDb and Kinopoisk links and ignores MAL', () => {
  const hrefs = [
    'https://www.imdb.com/title/tt0465353/',
    'https://www.kinopoisk.ru/series/277541/',
    'https://myanimelist.net/anime/52991/Sousou_no_Frieren',
  ];
  assert.deepEqual(extractExternalIdsFromHrefs(hrefs), {
    imdbId: 'tt0465353',
    kinopoiskId: '277541',
  });
});

test('isMyShowsTabLabel recognizes MyShows show tabs with or without counters', () => {
  assert.equal(normalizeMyShowsTabLabel('  Актёры  24 '), 'Актёры');
  assert.equal(normalizeMyShowsTabLabel('Новости 3'), 'Новости');
  assert.equal(isMyShowsTabLabel('Описание'), true);
  assert.equal(isMyShowsTabLabel('Актёры'), true);
  assert.equal(isMyShowsTabLabel('Актёры 24'), true);
  assert.equal(isMyShowsTabLabel('Актеры 12'), true);
  assert.equal(isMyShowsTabLabel('Новости'), true);
  assert.equal(isMyShowsTabLabel('Новости 5'), true);
  assert.equal(isMyShowsTabLabel('Лучшие серии'), true);
  assert.equal(isMyShowsTabLabel('Description'), true);
  assert.equal(isMyShowsTabLabel('Actors 10'), true);
  assert.equal(isMyShowsTabLabel('News 2'), true);
  assert.equal(isMyShowsTabLabel('Best episodes'), true);
  assert.equal(isMyShowsTabLabel('Комментарии 42'), false);
  assert.equal(isMyShowsTabLabel('1 друг смотрит'), false);
});

test('anime genre helpers detect RU and EN anime markers accurately', () => {
  assert.equal(isAnimeGenreText('Аниме'), true);
  assert.equal(isAnimeGenreText(' anime '), true);
  assert.equal(isAnimeGenreText('Драма'), false);
  assert.equal(isAnimeGenreHref('/search/all/g-anime/'), true);
  assert.equal(isAnimeGenreHref('/movies/catalog/?genres=anime'), true);
  assert.equal(isAnimeGenreHref('/search/all/g-drama/'), false);
});

test('buildLinkDescriptors covers all Wikidata (P12035 / fallback / missing) and Crunchyroll states', () => {
  // 1a. Default (showMissingLinks=false): only found links (Wikidata & Crunchyroll) are returned
  const bothDirectFoundOnly = buildLinkDescriptors(
    {
      ...EMPTY_LOOKUP_RESULT,
      wikidataId: 'Q111',
      wikidataUrl: 'https://www.wikidata.org/wiki/Q111',
      myshowsId: '75541',
      myshowsUrl: 'https://myshows.me/view/75541/',
      crunchyrollId: 'GG5H5XQX4',
      crunchyrollUrl: 'https://www.crunchyroll.com/series/GG5H5XQX4',
      matchedBy: 'myshows',
    },
    { isAnime: true, searchTitle: 'Frieren' },
  );
  assert.deepEqual(
    bothDirectFoundOnly.map((l) => ({ kind: l.kind, href: l.href, isMissing: l.isMissing })),
    [
      { kind: 'wikidata', href: 'https://www.wikidata.org/wiki/Q111', isMissing: false },
      { kind: 'crunchyroll', href: 'https://www.crunchyroll.com/series/GG5H5XQX4', isMissing: false },
    ],
  );

  // 1b. With showMissingLinks=true: Wikidata & Crunchyroll colored, Disney+/Okko/Plex missing search
  const bothDirect = buildLinkDescriptors(
    {
      ...EMPTY_LOOKUP_RESULT,
      wikidataId: 'Q111',
      wikidataUrl: 'https://www.wikidata.org/wiki/Q111',
      myshowsId: '75541',
      myshowsUrl: 'https://myshows.me/view/75541/',
      crunchyrollId: 'GG5H5XQX4',
      crunchyrollUrl: 'https://www.crunchyroll.com/series/GG5H5XQX4',
      matchedBy: 'myshows',
    },
    { isAnime: true, searchTitle: 'Frieren', showMissingLinks: true },
  );
  assert.equal(bothDirect.length, 5);
  assert.equal(bothDirect[0]?.isMissing, false);
  assert.equal(bothDirect[0]?.href, 'https://www.wikidata.org/wiki/Q111');
  assert.equal(bothDirect[1]?.isMissing, false);
  assert.equal(bothDirect[1]?.href, 'https://www.crunchyroll.com/series/GG5H5XQX4');
  assert.equal(bothDirect[2]?.kind, 'disneyplus');
  assert.equal(bothDirect[2]?.isMissing, true);
  assert.equal(bothDirect[2]?.href, 'https://www.disneyplus.com/browse/search');
  assert.equal(bothDirect[3]?.kind, 'okko');
  assert.equal(bothDirect[3]?.isMissing, true);
  assert.equal(bothDirect[3]?.href, 'https://okko.tv/search/Frieren');
  assert.equal(bothDirect[4]?.kind, 'plex');
  assert.equal(bothDirect[4]?.isMissing, true);
  assert.equal(bothDirect[4]?.href, 'https://watch.plex.tv/search?query=Frieren');

  // 2. Found via IMDb (no P12035) -> GRAY Wikidata icon with DIRECT link to Q-item (shown even by default!)
  const foundByImdbDefault = buildLinkDescriptors(
    {
      ...EMPTY_LOOKUP_RESULT,
      wikidataId: 'Q1079',
      wikidataUrl: 'https://www.wikidata.org/wiki/Q1079',
      matchedBy: 'imdb',
    },
    { isAnime: false, searchTitle: 'Breaking Bad', currentId: '198' },
  );
  assert.equal(foundByImdbDefault.length, 1);
  assert.equal(foundByImdbDefault[0]?.kind, 'wikidata');
  assert.equal(foundByImdbDefault[0]?.isMissing, true);
  assert.equal(foundByImdbDefault[0]?.href, 'https://www.wikidata.org/wiki/Q1079');
  assert.match(foundByImdbDefault[0]?.title ?? '', /IMDb.*P12035/);

  const foundByImdb = buildLinkDescriptors(
    {
      ...EMPTY_LOOKUP_RESULT,
      wikidataId: 'Q1079',
      wikidataUrl: 'https://www.wikidata.org/wiki/Q1079',
      matchedBy: 'imdb',
    },
    { isAnime: false, searchTitle: 'Breaking Bad', currentId: '198', showMissingLinks: true },
  );
  assert.equal(foundByImdb.length, 4);
  assert.equal(foundByImdb[0]?.kind, 'wikidata');
  assert.equal(foundByImdb[0]?.isMissing, true);
  assert.equal(foundByImdb[0]?.href, 'https://www.wikidata.org/wiki/Q1079');
  assert.match(foundByImdb[0]?.title ?? '', /IMDb.*P12035/);
  assert.equal(foundByImdb[1]?.kind, 'disneyplus');
  assert.equal(foundByImdb[1]?.isMissing, true);
  assert.equal(foundByImdb[2]?.kind, 'okko');
  assert.equal(foundByImdb[2]?.isMissing, true);
  assert.equal(foundByImdb[3]?.kind, 'plex');
  assert.equal(foundByImdb[3]?.isMissing, true);

  // 2b. Matched via IMDb but Wikidata item has matching P12035 for current page -> colored Wikidata icon
  const matchedByImdbWithSameMyshowsId = buildLinkDescriptors(
    {
      ...EMPTY_LOOKUP_RESULT,
      wikidataId: 'Q105751950',
      wikidataUrl: 'https://www.wikidata.org/wiki/Q105751950',
      myshowsId: '79947',
      myshowsUrl: 'https://myshows.me/view/79947/',
      matchedBy: 'imdb',
    },
    { isAnime: true, searchTitle: 'The Eminence in Shadow', currentId: '79947' },
  );
  assert.equal(matchedByImdbWithSameMyshowsId[0]?.kind, 'wikidata');
  assert.equal(matchedByImdbWithSameMyshowsId[0]?.isMissing, false);

  // 2c. Matched via IMDb with a DIFFERENT P12035 than current page -> still GRAY
  const matchedByImdbWithDifferentMyshowsId = buildLinkDescriptors(
    {
      ...EMPTY_LOOKUP_RESULT,
      wikidataId: 'Q105751950',
      wikidataUrl: 'https://www.wikidata.org/wiki/Q105751950',
      myshowsId: '99999',
      myshowsUrl: 'https://myshows.me/view/99999/',
      matchedBy: 'imdb',
    },
    { isAnime: true, searchTitle: 'The Eminence in Shadow', currentId: '79947' },
  );
  assert.equal(matchedByImdbWithDifferentMyshowsId[0]?.kind, 'wikidata');
  assert.equal(matchedByImdbWithDifferentMyshowsId[0]?.isMissing, true);

  // 3. Found via Kinopoisk (no P12035), Anime without Crunchyroll -> gray direct Wikidata + gray search links when enabled
  const foundByKpAnime = buildLinkDescriptors(
    {
      ...EMPTY_LOOKUP_RESULT,
      wikidataId: 'Q222',
      wikidataUrl: 'https://www.wikidata.org/wiki/Q222',
      matchedBy: 'kinopoisk',
    },
    { isAnime: true, searchTitle: 'Sousou no Frieren', showMissingLinks: true },
  );
  assert.equal(foundByKpAnime.length, 5);
  assert.equal(foundByKpAnime[0]?.isMissing, true);
  assert.equal(foundByKpAnime[0]?.href, 'https://www.wikidata.org/wiki/Q222');
  assert.match(foundByKpAnime[0]?.title ?? '', /Кинопоиску.*P12035/);
  assert.equal(foundByKpAnime[1]?.isMissing, true);
  assert.equal(
    foundByKpAnime[1]?.href,
    'https://www.crunchyroll.com/search?q=Sousou+no+Frieren',
  );
  assert.equal(foundByKpAnime[2]?.kind, 'disneyplus');
  assert.equal(foundByKpAnime[2]?.isMissing, true);
  assert.equal(foundByKpAnime[3]?.kind, 'okko');
  assert.equal(foundByKpAnime[3]?.isMissing, true);
  assert.equal(foundByKpAnime[4]?.kind, 'plex');
  assert.equal(foundByKpAnime[4]?.isMissing, true);

  // 4. Linked by MyShows P12035, non-Anime without Crunchyroll -> colored Wikidata + gray Disney+/Okko/Plex (when enabled)
  const directNonAnime = buildLinkDescriptors(
    {
      ...EMPTY_LOOKUP_RESULT,
      wikidataId: 'Q1079',
      wikidataUrl: 'https://www.wikidata.org/wiki/Q1079',
      myshowsId: '198',
      myshowsUrl: 'https://myshows.me/view/198/',
      matchedBy: 'myshows',
    },
    { isAnime: false, searchTitle: 'Breaking Bad', showMissingLinks: true },
  );
  assert.equal(directNonAnime.length, 4);
  assert.equal(directNonAnime[0]?.isMissing, false);
  assert.equal(directNonAnime[0]?.href, 'https://www.wikidata.org/wiki/Q1079');
  assert.equal(directNonAnime[1]?.kind, 'disneyplus');
  assert.equal(directNonAnime[1]?.isMissing, true);
  assert.equal(directNonAnime[2]?.kind, 'okko');
  assert.equal(directNonAnime[2]?.isMissing, true);
  assert.equal(directNonAnime[3]?.kind, 'plex');
  assert.equal(directNonAnime[3]?.isMissing, true);

  // 5. Wikidata missing completely -> empty by default; gray search links when showMissingLinks=true
  assert.deepEqual(
    buildLinkDescriptors({ ...EMPTY_LOOKUP_RESULT }, { isAnime: true, searchTitle: 'Unknown Anime' }),
    [],
  );

  const noneAnime = buildLinkDescriptors(
    { ...EMPTY_LOOKUP_RESULT },
    { isAnime: true, searchTitle: 'Unknown Anime', showMissingLinks: true },
  );
  assert.equal(noneAnime.length, 5);
  assert.equal(noneAnime[0]?.isMissing, true);
  assert.equal(
    noneAnime[0]?.href,
    'https://www.wikidata.org/w/index.php?search=Unknown+Anime',
  );
  assert.equal(noneAnime[1]?.isMissing, true);
  assert.equal(
    noneAnime[1]?.href,
    'https://www.crunchyroll.com/search?q=Unknown+Anime',
  );
  assert.equal(noneAnime[2]?.kind, 'disneyplus');
  assert.equal(noneAnime[2]?.isMissing, true);
  assert.equal(noneAnime[3]?.kind, 'okko');
  assert.equal(noneAnime[3]?.isMissing, true);
  assert.equal(noneAnime[4]?.kind, 'plex');
  assert.equal(noneAnime[4]?.isMissing, true);

  // 6. Wikidata missing completely, non-Anime (showMissingLinks=true) -> gray Wikidata + Disney+ + Okko + Plex (Crunchyroll omitted)
  const noneNonAnime = buildLinkDescriptors(
    { ...EMPTY_LOOKUP_RESULT },
    { isAnime: false, searchTitle: 'Sleeper Cell', showMissingLinks: true },
  );
  assert.equal(noneNonAnime.length, 4);
  assert.equal(noneNonAnime[0]?.kind, 'wikidata');
  assert.equal(noneNonAnime[0]?.isMissing, true);
  assert.equal(
    noneNonAnime[0]?.href,
    'https://www.wikidata.org/w/index.php?search=Sleeper+Cell',
  );
  assert.equal(noneNonAnime[1]?.kind, 'disneyplus');
  assert.equal(noneNonAnime[1]?.isMissing, true);
  assert.equal(noneNonAnime[2]?.kind, 'okko');
  assert.equal(noneNonAnime[2]?.isMissing, true);
  assert.equal(noneNonAnime[3]?.kind, 'plex');
  assert.equal(noneNonAnime[3]?.isMissing, true);

  // 7. Long anime title -> Crunchyroll search link is truncated at space boundary (<= 32 chars)
  const longTitleAnime = buildLinkDescriptors(
    { ...EMPTY_LOOKUP_RESULT },
    {
      isAnime: true,
      searchTitle: 'Cultural Exchange with a Game Centre Girl',
      showMissingLinks: true,
    },
  );
  assert.equal(longTitleAnime.length, 5);
  assert.equal(
    longTitleAnime[0]?.href,
    'https://www.wikidata.org/w/index.php?search=Cultural+Exchange+with+a+Game+Centre+Girl',
  );
  assert.equal(
    longTitleAnime[1]?.href,
    'https://www.crunchyroll.com/search?q=Cultural+Exchange+with+a+Game',
  );
});

test('buildLinkDescriptors on MyShows respects enabledSites, excludes MyShows itself, and uses Wikidata-only state for IMDb/Kinopoisk/MAL', () => {
  const fullResult = {
    ...EMPTY_LOOKUP_RESULT,
    wikidataId: 'Q111',
    wikidataUrl: 'https://www.wikidata.org/wiki/Q111',
    myshowsId: '75541',
    myshowsUrl: 'https://myshows.me/view/75541/',
    crunchyrollId: 'GG5H5XQX4',
    crunchyrollUrl: 'https://www.crunchyroll.com/series/GG5H5XQX4',
    imdbId: 'tt22248376',
    imdbUrl: 'https://www.imdb.com/title/tt22248376/',
    kinopoiskId: '5260016',
    kinopoiskUrl: 'https://www.kinopoisk.ru/film/5260016/',
    tmdbId: '209867',
    tmdbUrl: 'https://www.themoviedb.org/tv/209867',
    traktId: 'shows/frieren-beyond-journey-s-end',
    traktUrl: 'https://trakt.tv/shows/frieren-beyond-journey-s-end',
    malId: '52991',
    malUrl: 'https://myanimelist.net/anime/52991',
    matchedBy: 'myshows' as const,
  };

  // All 8 sites enabled -> 7 links (MyShows itself excluded), including IMDb, Kinopoisk, and MAL from Wikidata
  const allOnMyShows = buildLinkDescriptors(fullResult, {
    isAnime: true,
    searchTitle: 'Frieren',
    enabledSites: [
      'wikidata',
      'myshows',
      'crunchyroll',
      'imdb',
      'kinopoisk',
      'tmdb',
      'trakt',
      'mal',
    ],
  });
  assert.deepEqual(
    allOnMyShows.map((l) => ({ kind: l.kind, href: l.href, isMissing: l.isMissing })),
    [
      { kind: 'wikidata', href: 'https://www.wikidata.org/wiki/Q111', isMissing: false },
      { kind: 'crunchyroll', href: 'https://www.crunchyroll.com/series/GG5H5XQX4', isMissing: false },
      { kind: 'imdb', href: 'https://www.imdb.com/title/tt22248376/', isMissing: false },
      { kind: 'kinopoisk', href: 'https://www.kinopoisk.ru/film/5260016/', isMissing: false },
      { kind: 'tmdb', href: 'https://www.themoviedb.org/tv/209867', isMissing: false },
      { kind: 'trakt', href: 'https://trakt.tv/shows/frieren-beyond-journey-s-end', isMissing: false },
      { kind: 'mal', href: 'https://myanimelist.net/anime/52991', isMissing: false },
    ],
  );

  // IMDb, Kinopoisk, and MAL absent in Wikidata -> hidden by default, shown gray as search links when showMissingLinks=true
  const missingRatingSitesInWikidata = buildLinkDescriptors(
    {
      ...EMPTY_LOOKUP_RESULT,
      wikidataId: 'Q111',
      wikidataUrl: 'https://www.wikidata.org/wiki/Q111',
      myshowsId: '75541',
      myshowsUrl: 'https://myshows.me/view/75541/',
      matchedBy: 'myshows',
    },
    {
      isAnime: true,
      searchTitle: 'Frieren',
      enabledSites: ['wikidata', 'imdb', 'kinopoisk', 'mal'],
      showMissingLinks: true,
    },
  );
  assert.deepEqual(
    missingRatingSitesInWikidata.map((l) => ({ kind: l.kind, href: l.href, isMissing: l.isMissing })),
    [
      { kind: 'wikidata', href: 'https://www.wikidata.org/wiki/Q111', isMissing: false },
      { kind: 'imdb', href: 'https://www.imdb.com/find/?q=Frieren', isMissing: true },
      {
        kind: 'kinopoisk',
        href: 'https://www.kinopoisk.ru/index.php?kp_query=Frieren',
        isMissing: true,
      },
      { kind: 'mal', href: 'https://myanimelist.net/anime.php?q=Frieren', isMissing: true },
    ],
  );

  // Missing MAL on non-anime show on MyShows -> omitted (like Crunchyroll), shown on anime when showMissingLinks=true
  const missingNonAnimeMal = buildLinkDescriptors(
    { ...EMPTY_LOOKUP_RESULT },
    {
      isAnime: false,
      searchTitle: 'Breaking Bad',
      enabledSites: ['tmdb', 'trakt', 'mal'],
      showMissingLinks: true,
    },
  );
  assert.deepEqual(
    missingNonAnimeMal.map((l) => ({ kind: l.kind, href: l.href, isMissing: l.isMissing })),
    [
      {
        kind: 'tmdb',
        href: 'https://www.themoviedb.org/search?query=Breaking+Bad',
        isMissing: true,
      },
      {
        kind: 'trakt',
        href: 'https://trakt.tv/search?query=Breaking+Bad',
        isMissing: true,
      },
    ],
  );

  const missingAnimeMal = buildLinkDescriptors(
    { ...EMPTY_LOOKUP_RESULT },
    {
      isAnime: true,
      searchTitle: 'Frieren',
      enabledSites: ['mal'],
      showMissingLinks: true,
    },
  );
  assert.deepEqual(missingAnimeMal.map((l) => ({ kind: l.kind, href: l.href, isMissing: l.isMissing })), [
    {
      kind: 'mal',
      href: 'https://myanimelist.net/anime.php?q=Frieren',
      isMissing: true,
    },
  ]);

  // Custom order is preserved on MyShows
  const customOrderedOnMyShows = buildLinkDescriptors(fullResult, {
    isAnime: true,
    searchTitle: 'Frieren',
    enabledSites: ['trakt', 'mal', 'crunchyroll', 'tmdb', 'myshows', 'wikidata', 'imdb'],
  });
  assert.deepEqual(
    customOrderedOnMyShows.map((l) => l.kind),
    ['trakt', 'mal', 'crunchyroll', 'tmdb', 'wikidata', 'imdb'],
  );

  // Only MyShows enabled -> nothing shown on MyShows itself
  const onlySelf = buildLinkDescriptors(fullResult, {
    isAnime: true,
    searchTitle: 'Frieren',
    enabledSites: ['myshows'],
  });
  assert.deepEqual(onlySelf, []);
});
