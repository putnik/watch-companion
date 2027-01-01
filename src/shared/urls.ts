export function buildWikidataEntityUrl(qid: string): string {
  return `https://www.wikidata.org/wiki/${encodeURIComponent(qid)}`;
}

export function buildWikidataSearchUrl(query: string): string {
  const url = new URL('https://www.wikidata.org/w/index.php');
  const trimmed = query.trim();
  if (trimmed) {
    url.searchParams.set('search', trimmed);
  }
  return url.toString();
}

export function buildMyShowsUrl(showId: string): string {
  return `https://myshows.me/view/${encodeURIComponent(showId)}/`;
}

export function buildMyShowsEpisodeUrl(episodeId: string | number): string {
  return `https://myshows.me/view/episode/${encodeURIComponent(String(episodeId))}/`;
}

export function buildMyShowsSearchUrl(query: string): string {
  const url = new URL('https://myshows.me/search/');
  const trimmed = query.trim();
  if (trimmed) {
    url.searchParams.set('q', trimmed);
  }
  return url.toString();
}

export function buildCrunchyrollSeriesUrl(seriesId: string): string {
  return `https://www.crunchyroll.com/series/${encodeURIComponent(seriesId)}`;
}

export function buildCrunchyrollLegacyUrl(legacyId: string): string {
  return `https://www.crunchyroll.com/${encodeURIComponent(legacyId)}`;
}

export const CRUNCHYROLL_SEARCH_MAX_LENGTH = 32;

export function truncateCrunchyrollSearchQuery(
  query: string,
  maxLength = CRUNCHYROLL_SEARCH_MAX_LENGTH,
): string {
  if (maxLength <= 0) {
    return '';
  }
  const normalized = query.trim().replace(/\s+/g, ' ');
  if (normalized.length <= maxLength) {
    return normalized;
  }

  const boundaryIndex = normalized.slice(0, maxLength + 1).lastIndexOf(' ');
  if (boundaryIndex > 0) {
    return normalized.slice(0, boundaryIndex);
  }

  return normalized.slice(0, maxLength);
}

export function buildCrunchyrollSearchUrl(query: string): string {
  const url = new URL('https://www.crunchyroll.com/search');
  const trimmed = truncateCrunchyrollSearchQuery(query);
  if (trimmed) {
    url.searchParams.set('q', trimmed);
  }
  return url.toString();
}

export function buildDisneyPlusBrowseUrl(browseId: string): string {
  return `https://www.disneyplus.com/browse/${encodeURIComponent(browseId)}`;
}

export function buildDisneyPlusSeriesUrl(seriesId: string): string {
  return `https://www.disneyplus.com/series/wd/${encodeURIComponent(seriesId)}`;
}

export function buildDisneyPlusMovieUrl(movieId: string): string {
  return `https://www.disneyplus.com/movies/wd/${encodeURIComponent(movieId)}`;
}

export function buildDisneyPlusSearchUrl(): string {
  return 'https://www.disneyplus.com/browse/search';
}

export function buildOkkoMovieUrl(movieId: string): string {
  return `https://okko.tv/movie/${encodeURIComponent(movieId)}`;
}

export function buildOkkoSearchUrl(query: string): string {
  const trimmed = query.trim();
  if (!trimmed) {
    return 'https://okko.tv/search';
  }
  return `https://okko.tv/search/${encodeURIComponent(trimmed)}`;
}

export function buildPlexUrl(plexId: string): string {
  return `https://app.plex.tv/desktop/#!/provider/tv.plex.provider.metadata/details?key=/library/metadata/${encodeURIComponent(plexId)}`;
}

export function buildPlexSearchUrl(query: string): string {
  const url = new URL('https://watch.plex.tv/search');
  const trimmed = query.trim();
  if (trimmed) {
    url.searchParams.set('query', trimmed);
  }
  return url.toString();
}

export function buildImdbUrl(imdbId: string): string {
  return `https://www.imdb.com/title/${encodeURIComponent(imdbId)}/`;
}

export function buildImdbSearchUrl(query: string): string {
  const url = new URL('https://www.imdb.com/find/');
  const trimmed = query.trim();
  if (trimmed) {
    url.searchParams.set('q', trimmed);
  }
  return url.toString();
}

export function buildKinopoiskUrl(kinopoiskId: string): string {
  return `https://www.kinopoisk.ru/film/${encodeURIComponent(kinopoiskId)}/`;
}

export function buildKinopoiskEpisodeUrl(
  kinopoiskId: string,
  seasonNumber: number,
  episodeNumber: number,
): string | null {
  const cleaned = kinopoiskId.trim();
  if (!/^\d+$/.test(cleaned)) return null;
  if (!isPositiveInteger(seasonNumber) || !isPositiveInteger(episodeNumber)) return null;
  return `https://www.kinopoisk.ru/series/${encodeURIComponent(cleaned)}/season-${seasonNumber}/episode-${episodeNumber}/`;
}

export function buildKinopoiskSearchUrl(query: string): string {
  const trimmed = query.trim();
  if (!trimmed) {
    return 'https://www.kinopoisk.ru/s/';
  }
  const url = new URL('https://www.kinopoisk.ru/index.php');
  url.searchParams.set('kp_query', trimmed);
  return url.toString();
}

export function buildTmdbTvUrl(tmdbId: string): string {
  return `https://www.themoviedb.org/tv/${encodeURIComponent(tmdbId)}`;
}

export function buildTmdbMovieUrl(tmdbId: string): string {
  return `https://www.themoviedb.org/movie/${encodeURIComponent(tmdbId)}`;
}

function isPositiveInteger(value: number): boolean {
  return Number.isInteger(value) && value >= 1;
}

export function buildTmdbSeasonUrl(seasonId: string): string {
  return `https://www.themoviedb.org/tv/season/${encodeURIComponent(seasonId.trim())}`;
}

export function buildTmdbEpisodeUrl(episodeId: string): string {
  return `https://www.themoviedb.org/tv/episode/${encodeURIComponent(episodeId.trim())}`;
}

export function buildTmdbTvSeasonByNumberUrl(
  tmdbTvId: string,
  seasonNumber: number,
): string | null {
  const cleaned = tmdbTvId.trim();
  if (!/^\d+$/.test(cleaned)) return null;
  if (!isPositiveInteger(seasonNumber)) return null;
  return `https://www.themoviedb.org/tv/${encodeURIComponent(cleaned)}/season/${seasonNumber}`;
}

export function buildTmdbTvEpisodeByNumberUrl(
  tmdbTvId: string,
  seasonNumber: number,
  episodeNumber: number,
): string | null {
  const cleaned = tmdbTvId.trim();
  if (!/^\d+$/.test(cleaned)) return null;
  if (!isPositiveInteger(seasonNumber) || !isPositiveInteger(episodeNumber)) return null;
  return `https://www.themoviedb.org/tv/${encodeURIComponent(cleaned)}/season/${seasonNumber}/episode/${episodeNumber}`;
}

export function buildTmdbSearchUrl(query: string): string {
  const url = new URL('https://www.themoviedb.org/search');
  const trimmed = query.trim();
  if (trimmed) {
    url.searchParams.set('query', trimmed);
  }
  return url.toString();
}

export function buildTraktUrl(traktId: string): string {
  const encodedPath = traktId
    .replace(/^\/+|\/+$/g, '')
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/');
  return `https://trakt.tv/${encodedPath}`;
}

export function buildTraktMovieUrl(traktMovieId: string): string {
  return `https://trakt.tv/movies/${encodeURIComponent(traktMovieId)}`;
}

export function buildTraktSeasonUrl(
  traktShowId: string,
  seasonNumber: number,
): string | null {
  const cleaned = traktShowId.trim().replace(/^\/+|\/+$/g, '');
  if (!/^shows\/[^/]+$/i.test(cleaned)) return null;
  if (!isPositiveInteger(seasonNumber)) return null;
  const slug = cleaned.slice('shows/'.length);
  return `https://trakt.tv/shows/${encodeURIComponent(slug)}/seasons/${seasonNumber}`;
}

export function buildTraktEpisodeUrl(
  traktShowId: string,
  seasonNumber: number,
  episodeNumber: number,
): string | null {
  const cleaned = traktShowId.trim().replace(/^\/+|\/+$/g, '');
  if (!/^shows\/[^/]+$/i.test(cleaned)) return null;
  if (!isPositiveInteger(seasonNumber) || !isPositiveInteger(episodeNumber)) return null;
  const slug = cleaned.slice('shows/'.length);
  return `https://trakt.tv/shows/${encodeURIComponent(slug)}/seasons/${seasonNumber}/episodes/${episodeNumber}`;
}

export function buildTraktSearchUrl(query: string): string {
  const url = new URL('https://trakt.tv/search');
  const trimmed = query.trim();
  if (trimmed) {
    url.searchParams.set('query', trimmed);
  }
  return url.toString();
}

export function buildLetterboxdUrl(filmSlug: string): string {
  const cleaned = filmSlug.trim().replace(/^\/+|\/+$/g, '');
  return `https://letterboxd.com/film/${encodeURIComponent(cleaned)}/`;
}

export function buildLetterboxdSearchUrl(query: string): string {
  const trimmed = query.trim();
  if (!trimmed) {
    return 'https://letterboxd.com/search/';
  }
  return `https://letterboxd.com/search/films/${encodeURIComponent(trimmed)}/`;
}

export function buildRottenTomatoesUrl(rottenTomatoesId: string): string {
  const encodedPath = rottenTomatoesId
    .trim()
    .replace(/^\/+|\/+$/g, '')
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/');
  return `https://www.rottentomatoes.com/${encodedPath}`;
}

export function buildRottenTomatoesSeasonUrl(
  rottenTomatoesShowId: string,
  seasonNumber: number,
): string | null {
  const cleaned = rottenTomatoesShowId.trim().replace(/^\/+|\/+$/g, '');
  if (!/^tv\/[^/]+$/i.test(cleaned)) return null;
  if (!isPositiveInteger(seasonNumber)) return null;
  const slug = cleaned.slice('tv/'.length);
  const seasonPart = String(seasonNumber).padStart(2, '0');
  return `https://www.rottentomatoes.com/tv/${encodeURIComponent(slug)}/s${seasonPart}`;
}

export function buildRottenTomatoesEpisodeUrl(
  rottenTomatoesShowId: string,
  seasonNumber: number,
  episodeNumber: number,
): string | null {
  const cleaned = rottenTomatoesShowId.trim().replace(/^\/+|\/+$/g, '');
  if (!/^tv\/[^/]+$/i.test(cleaned)) return null;
  if (!isPositiveInteger(seasonNumber) || !isPositiveInteger(episodeNumber)) return null;
  const slug = cleaned.slice('tv/'.length);
  const seasonPart = String(seasonNumber).padStart(2, '0');
  const episodePart = String(episodeNumber).padStart(2, '0');
  return `https://www.rottentomatoes.com/tv/${encodeURIComponent(slug)}/s${seasonPart}/e${episodePart}`;
}

export function buildRottenTomatoesSearchUrl(query: string): string {
  const url = new URL('https://www.rottentomatoes.com/search');
  const trimmed = query.trim();
  if (trimmed) {
    url.searchParams.set('search', trimmed);
  }
  return url.toString();
}

export function buildMetacriticUrl(metacriticId: string): string {
  const encodedPath = metacriticId
    .trim()
    .replace(/^\/+|\/+$/g, '')
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/');
  return `https://www.metacritic.com/${encodedPath}/`;
}

export function buildMetacriticSeasonUrl(
  metacriticShowId: string,
  seasonNumber: number,
): string | null {
  const cleaned = metacriticShowId.trim().replace(/^\/+|\/+$/g, '');
  if (!/^tv\/[^/]+$/i.test(cleaned)) return null;
  if (!isPositiveInteger(seasonNumber)) return null;
  const slug = cleaned.slice('tv/'.length);
  return `https://www.metacritic.com/tv/${encodeURIComponent(slug)}/season-${seasonNumber}/`;
}

export function buildMetacriticSearchUrl(query: string): string {
  const trimmed = query.trim();
  if (!trimmed) {
    return 'https://www.metacritic.com/search/';
  }
  return `https://www.metacritic.com/search/${encodeURIComponent(trimmed)}/`;
}

export function isValidTvGuideId(tvGuideId: string): boolean {
  return /^\d{10}$/.test(tvGuideId.trim());
}

export function buildTvGuideUrl(tvGuideId: string): string | null {
  const trimmed = tvGuideId.trim();
  if (!isValidTvGuideId(trimmed)) {
    return null;
  }
  return `https://www.tvguide.com/tvshows/wd/${encodeURIComponent(trimmed)}/`;
}

export function buildTvGuideMovieUrl(tvGuideMovieId: string): string | null {
  const trimmed = tvGuideMovieId.trim();
  if (!isValidTvGuideId(trimmed)) {
    return null;
  }
  return `https://www.tvguide.com/movies/wd/${encodeURIComponent(trimmed)}/`;
}

export function buildTvGuideSearchUrl(query: string): string {
  const url = new URL('https://www.tvguide.com/search/');
  const trimmed = query.trim();
  if (trimmed) {
    url.searchParams.set('q', trimmed);
  }
  return url.toString();
}

export function buildTvmazeShowUrl(showId: string): string {
  return `https://www.tvmaze.com/shows/${encodeURIComponent(showId.trim())}`;
}

export function buildTvmazeSeasonUrl(seasonId: string): string {
  return `https://www.tvmaze.com/seasons/${encodeURIComponent(seasonId.trim())}/-`;
}

export function buildTvmazeEpisodeUrl(episodeId: string): string {
  return `https://www.tvmaze.com/episodes/${encodeURIComponent(episodeId.trim())}`;
}

export function buildTvmazeSearchUrl(query: string): string {
  const url = new URL('https://www.tvmaze.com/search');
  const trimmed = query.trim();
  if (trimmed) {
    url.searchParams.set('q', trimmed);
  }
  return url.toString();
}

export function buildMalUrl(malId: string): string {
  return `https://myanimelist.net/anime/${encodeURIComponent(malId)}`;
}

export function buildMalSearchUrl(query: string): string {
  const url = new URL('https://myanimelist.net/anime.php');
  const trimmed = query.trim();
  if (trimmed) {
    url.searchParams.set('q', trimmed);
  }
  return url.toString();
}
