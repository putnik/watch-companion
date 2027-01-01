export type EntityKind = 'title' | 'season' | 'episode';

export interface EpisodePosition {
  seasonNumber: number;
  episodeNumber: number;
}

export type MatchSource =
  | 'myshows'
  | 'imdb'
  | 'kinopoisk'
  | 'tmdbMovie'
  | 'tmdbTv'
  | 'tmdbSeason'
  | 'tmdbEpisode'
  | 'crunchyroll'
  | 'crunchyrollLegacy'
  | 'disneyPlus'
  | 'disneyPlusSeries'
  | 'disneyPlusMovie'
  | 'okkoMovie'
  | 'plex'
  | 'plexParent'
  | 'trakt'
  | 'traktMovie'
  | 'rottenTomatoes'
  | 'letterboxd'
  | 'metacritic'
  | 'tvGuide'
  | 'tvGuideMovie'
  | 'tvmazeShow'
  | 'tvmazeSeason'
  | 'tvmazeEpisode';

export type SiteRole = 'cinema' | 'tracker' | 'database';

export type SiteCountry =
  | 'global'
  | 'AR'
  | 'AU'
  | 'BD'
  | 'BE'
  | 'BR'
  | 'CA'
  | 'CH'
  | 'CN'
  | 'CZ'
  | 'DE'
  | 'DK'
  | 'EE'
  | 'EG'
  | 'ES'
  | 'FI'
  | 'FR'
  | 'GB'
  | 'GE'
  | 'HK'
  | 'HU'
  | 'ID'
  | 'IL'
  | 'IN'
  | 'IR'
  | 'IS'
  | 'IT'
  | 'JP'
  | 'KR'
  | 'LK'
  | 'LT'
  | 'LV'
  | 'NL'
  | 'NO'
  | 'NZ'
  | 'PL'
  | 'PT'
  | 'RO'
  | 'RU'
  | 'SE'
  | 'TH'
  | 'TR'
  | 'TW'
  | 'UA'
  | 'US';

export type CinemaId = 'crunchyroll' | 'disneyplus' | 'okko' | 'plex';

export type TrackerId = 'myshows';

export interface ExternalIds {
  entityKind?: EntityKind;
  myshowsId?: string;
  imdbId?: string;
  kinopoiskId?: string;
  tmdbMovieId?: string;
  tmdbTvId?: string;
  tmdbSeasonId?: string;
  tmdbEpisodeId?: string;
  crunchyrollId?: string;
  crunchyrollLegacyId?: string;
  disneyPlusId?: string;
  disneyPlusSeriesId?: string;
  disneyPlusMovieId?: string;
  okkoMovieId?: string;
  plexId?: string;
  plexParentId?: string;
  traktId?: string;
  traktMovieId?: string;
  rottenTomatoesId?: string;
  letterboxdId?: string;
  metacriticId?: string;
  tvGuideId?: string;
  tvGuideMovieId?: string;
  tvmazeShowId?: string;
  tvmazeSeasonId?: string;
  tvmazeEpisodeId?: string;
}

export interface ExtraSiteLink {
  id: string;
  url: string;
  property: string;
}

export interface WikidataLookupResult {
  entityKind: EntityKind;
  wikidataId: string | null;
  wikidataUrl: string | null;
  myshowsId: string | null;
  myshowsUrl: string | null;
  crunchyrollId: string | null;
  crunchyrollUrl: string | null;
  disneyPlusId: string | null;
  disneyPlusUrl: string | null;
  okkoId: string | null;
  okkoUrl: string | null;
  plexId: string | null;
  plexUrl: string | null;
  imdbId: string | null;
  imdbUrl: string | null;
  kinopoiskId: string | null;
  kinopoiskUrl: string | null;
  tmdbId: string | null;
  tmdbUrl: string | null;
  traktId: string | null;
  traktMovieId: string | null;
  traktUrl: string | null;
  letterboxdId: string | null;
  letterboxdUrl: string | null;
  rottenTomatoesId: string | null;
  rottenTomatoesUrl: string | null;
  metacriticId: string | null;
  metacriticUrl: string | null;
  tvGuideId: string | null;
  tvGuideMovieId: string | null;
  tvGuideUrl: string | null;
  tvmazeId: string | null;
  tvmazeUrl: string | null;
  malId: string | null;
  malUrl: string | null;
  extraLinks?: Record<string, ExtraSiteLink>;
  matchedBy: MatchSource | null;
}

export interface CachedLookupEntry {
  data: WikidataLookupResult;
  cachedAt: number;
}

export interface CacheStats {
  total: number;
  valid: number;
  expired: number;
}

export interface WatchedEpisodeInfo {
  cinema: CinemaId;
  episodeKey: string;
  seriesIds: ExternalIds;
  seriesTitle?: string | null;
  seasonNumber?: number | null;
  episodeNumber?: number | null;
  title?: string | null;
  slugTitle?: string | null;
  airDate?: string | null;
  expectedDurationSeconds?: number | null;
  isSpecial?: boolean;
  url: string;
}

export interface TrackerEpisode {
  id: string;
  seasonNumber: number;
  episodeNumber: number;
  title: string;
  airDates: string[];
  isSpecial: boolean;
  url?: string;
}

export interface EpisodeMatchResult {
  episode: TrackerEpisode;
  score: number;
  margin: number;
}

export type TrackEpisodeStatus =
  | 'marked'
  | 'already_watched'
  | 'not_linked'
  | 'not_matched'
  | 'auth_required'
  | 'disabled'
  | 'error';

export interface TrackerSyncResult {
  tracker: TrackerId;
  trackerLabel: string;
  status: TrackEpisodeStatus;
  episodeId?: string;
  episodeTitle?: string;
  episodeLabel?: string;
  episodeUrl?: string;
  showUrl?: string;
  error?: string;
}

export interface WatchHistoryTrackerEntry {
  tracker: TrackerId;
  trackerLabel: string;
  status: TrackEpisodeStatus;
  episodeId?: string;
  episodeLabel?: string;
  episodeTitle?: string;
  url?: string;
  error?: string;
}

export interface WatchHistoryEntry {
  id: string;
  watchedAt: number;
  cinema: CinemaId;
  cinemaLabel: string;
  episodeKey: string;
  seriesTitle?: string | null;
  episodeLabel?: string | null;
  episodeTitle?: string | null;
  url: string;
  trackers: WatchHistoryTrackerEntry[];
}

export type ExtensionMessage =
  | { type: 'LOOKUP_SHOW'; ids: ExternalIds; forceRefresh?: boolean }
  | { type: 'GET_CACHE_STATS' }
  | { type: 'CLEAR_CACHE' }
  | {
      type: 'PLAYER_PROGRESS';
      currentTime: number;
      duration: number;
      progress: number;
      ended: boolean;
      mediaKey: string;
      sourceUrl?: string;
    }
  | { type: 'GET_WATCH_CONTEXT'; targetUrl?: string }
  | {
      type: 'TRACK_EPISODE_RESULT';
      episode: WatchedEpisodeInfo;
      results: TrackerSyncResult[];
    }
  | {
      type: 'DEBUG_LOG';
      source: 'player' | 'content' | 'sw';
      event: string;
      url?: string;
      data?: Record<string, unknown>;
      ts?: number;
    };

export type LookupResponse =
  | { ok: true; data: WikidataLookupResult; fromCache: boolean; cachedAt?: number }
  | { ok: false; error: string };

export type CacheStatsResponse =
  | { ok: true; stats: CacheStats }
  | { ok: false; error: string };

export type ClearCacheResponse =
  | { ok: true; removed: number }
  | { ok: false; error: string };

export type WatchContextResponse =
  | { ok: true; context: WatchedEpisodeInfo | null }
  | { ok: false; error: string };

export type PlayerProgressResponse =
  | { ok: true; handled: boolean; results?: TrackerSyncResult[] }
  | { ok: false; error: string };
