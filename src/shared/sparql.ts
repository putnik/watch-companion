import {
  formatFilmSiteUrl,
  getExtraFilmSite,
  isExtraFilmSiteId,
  type ExtraFilmSiteId,
} from './film-sites.ts';
import type {
  EntityKind,
  ExternalIds,
  ExtraSiteLink,
  MatchSource,
  WikidataLookupResult,
} from './types.ts';
import {
  buildCrunchyrollLegacyUrl,
  buildCrunchyrollSeriesUrl,
  buildDisneyPlusBrowseUrl,
  buildDisneyPlusMovieUrl,
  buildDisneyPlusSeriesUrl,
  buildImdbUrl,
  buildKinopoiskUrl,
  buildLetterboxdUrl,
  buildMalUrl,
  buildMetacriticUrl,
  buildMyShowsUrl,
  buildOkkoMovieUrl,
  buildPlexUrl,
  buildRottenTomatoesUrl,
  buildTmdbEpisodeUrl,
  buildTmdbMovieUrl,
  buildTmdbSeasonUrl,
  buildTmdbTvUrl,
  buildTraktMovieUrl,
  buildTraktUrl,
  buildTvGuideMovieUrl,
  buildTvGuideUrl,
  buildTvmazeEpisodeUrl,
  buildTvmazeSeasonUrl,
  buildTvmazeShowUrl,
  buildWikidataEntityUrl,
} from './urls.ts';

export const QLEVER_SPARQL_ENDPOINT = 'https://query-next.wikidata.org/sparql';

interface ScopedOutputProperty {
  varName: string;
  property: string;
}

const SEASON_OUTPUT_PROPERTIES: readonly ScopedOutputProperty[] = [
  { varName: 'tvmazeSeasonId', property: 'wdt:P10669' },
  { varName: 'plexId', property: 'wdt:P11460' },
  { varName: 'tmdbSeasonId', property: 'wdt:P12558' },
  { varName: 'traktId', property: 'wdt:P8013' },
  { varName: 'rottenTomatoesId', property: 'wdt:P1258' },
  { varName: 'metacriticId', property: 'wdt:P1712' },
];

const EPISODE_OUTPUT_PROPERTIES: readonly ScopedOutputProperty[] = [
  { varName: 'tvmazeEpisodeId', property: 'wdt:P11294' },
  { varName: 'imdbId', property: 'wdt:P345' },
  { varName: 'plexId', property: 'wdt:P11460' },
  { varName: 'tmdbEpisodeId', property: 'wdt:P12559' },
  { varName: 'traktId', property: 'wdt:P8013' },
  { varName: 'rottenTomatoesId', property: 'wdt:P1258' },
  { varName: 'metacriticId', property: 'wdt:P1712' },
];

const PRIORITY: Record<MatchSource, number> = {
  myshows: 1,
  crunchyroll: 1,
  disneyPlus: 1,
  okkoMovie: 1,
  plex: 1,
  trakt: 1,
  traktMovie: 1,
  imdb: 2,
  tmdbMovie: 2,
  tmdbTv: 2,
  tmdbSeason: 2,
  tmdbEpisode: 2,
  metacritic: 2,
  tvmazeShow: 2,
  tvmazeSeason: 2,
  tvmazeEpisode: 2,
  kinopoisk: 3,
  rottenTomatoes: 3,
  letterboxd: 3,
  tvGuide: 3,
  tvGuideMovie: 3,
  crunchyrollLegacy: 4,
  disneyPlusSeries: 4,
  disneyPlusMovie: 4,
  plexParent: 4,
};

function formatMatchKey(source: MatchSource): string {
  return `${PRIORITY[source]}:${source}`;
}

interface SparqlBindingValue {
  type: string;
  value: string;
}

export interface SparqlJsonResponse {
  head?: { vars?: string[] };
  results?: {
    bindings?: Array<Record<string, SparqlBindingValue | undefined>>;
  };
}

export const EMPTY_LOOKUP_RESULT: WikidataLookupResult = {
  entityKind: 'title',
  wikidataId: null,
  wikidataUrl: null,
  myshowsId: null,
  myshowsUrl: null,
  crunchyrollId: null,
  crunchyrollUrl: null,
  disneyPlusId: null,
  disneyPlusUrl: null,
  okkoId: null,
  okkoUrl: null,
  plexId: null,
  plexUrl: null,
  imdbId: null,
  imdbUrl: null,
  kinopoiskId: null,
  kinopoiskUrl: null,
  tmdbId: null,
  tmdbUrl: null,
  traktId: null,
  traktMovieId: null,
  traktUrl: null,
  letterboxdId: null,
  letterboxdUrl: null,
  rottenTomatoesId: null,
  rottenTomatoesUrl: null,
  metacriticId: null,
  metacriticUrl: null,
  tvGuideId: null,
  tvGuideMovieId: null,
  tvGuideUrl: null,
  tvmazeId: null,
  tvmazeUrl: null,
  malId: null,
  malUrl: null,
  matchedBy: null,
};

export function resolveEntityKind(ids: ExternalIds): EntityKind {
  if (ids.entityKind === 'season' || ids.entityKind === 'episode' || ids.entityKind === 'title') {
    return ids.entityKind;
  }
  if (ids.tvmazeEpisodeId || ids.tmdbEpisodeId) return 'episode';
  if (ids.tvmazeSeasonId || ids.tmdbSeasonId) return 'season';
  return 'title';
}

export function normalizeExternalIds(ids: ExternalIds): ExternalIds {
  const normalized: ExternalIds = {};
  if (ids.entityKind === 'season' || ids.entityKind === 'episode') {
    normalized.entityKind = ids.entityKind;
  }

  if (ids.myshowsId && /^\d+$/.test(ids.myshowsId.trim())) {
    normalized.myshowsId = ids.myshowsId.trim();
  }
  if (ids.imdbId && /^tt\d+$/i.test(ids.imdbId.trim())) {
    normalized.imdbId = ids.imdbId.trim().toLowerCase();
  }
  if (ids.kinopoiskId && /^\d+$/.test(ids.kinopoiskId.trim())) {
    normalized.kinopoiskId = ids.kinopoiskId.trim();
  }
  if (ids.tmdbMovieId && /^\d+$/.test(ids.tmdbMovieId.trim())) {
    normalized.tmdbMovieId = ids.tmdbMovieId.trim();
  }
  if (ids.tmdbTvId && /^\d+$/.test(ids.tmdbTvId.trim())) {
    normalized.tmdbTvId = ids.tmdbTvId.trim();
  }
  if (ids.tmdbSeasonId) {
    const normalizedTmdbSeason = normalizePositiveIntegerId(ids.tmdbSeasonId);
    if (normalizedTmdbSeason) {
      normalized.tmdbSeasonId = normalizedTmdbSeason;
    }
  }
  if (ids.tmdbEpisodeId) {
    const normalizedTmdbEpisode = normalizePositiveIntegerId(ids.tmdbEpisodeId);
    if (normalizedTmdbEpisode) {
      normalized.tmdbEpisodeId = normalizedTmdbEpisode;
    }
  }
  if (ids.crunchyrollId && /^[A-Za-z0-9]+$/.test(ids.crunchyrollId.trim())) {
    normalized.crunchyrollId = ids.crunchyrollId.trim().toUpperCase();
  }
  if (ids.crunchyrollLegacyId && /^[a-z0-9][a-z0-9-]*$/i.test(ids.crunchyrollLegacyId.trim())) {
    normalized.crunchyrollLegacyId = ids.crunchyrollLegacyId.trim().toLowerCase();
  }
  if (ids.disneyPlusId && /^(?:entity|page)-[a-z0-9-]+$/i.test(ids.disneyPlusId.trim())) {
    normalized.disneyPlusId = ids.disneyPlusId.trim().toLowerCase();
  }
  if (ids.disneyPlusSeriesId && /^[A-Za-z0-9_-]+$/.test(ids.disneyPlusSeriesId.trim())) {
    normalized.disneyPlusSeriesId = ids.disneyPlusSeriesId.trim();
  }
  if (ids.disneyPlusMovieId && /^[A-Za-z0-9_-]+$/.test(ids.disneyPlusMovieId.trim())) {
    normalized.disneyPlusMovieId = ids.disneyPlusMovieId.trim();
  }
  if (ids.okkoMovieId && /^[a-z0-9][a-z0-9_-]*$/i.test(ids.okkoMovieId.trim())) {
    normalized.okkoMovieId = ids.okkoMovieId.trim().toLowerCase();
  }
  if (ids.plexId && /^[0-9a-f]{24}$/i.test(ids.plexId.trim())) {
    normalized.plexId = ids.plexId.trim().toLowerCase();
  }
  if (ids.plexParentId && /^[0-9a-f]{24}$/i.test(ids.plexParentId.trim())) {
    const parentId = ids.plexParentId.trim().toLowerCase();
    if (parentId !== normalized.plexId) {
      normalized.plexParentId = parentId;
    }
  }
  if (ids.traktId) {
    const normalizedTrakt = normalizeTraktId(ids.traktId);
    if (normalizedTrakt) {
      normalized.traktId = normalizedTrakt.toLowerCase();
    }
  }
  if (ids.traktMovieId && /^\d+$/.test(ids.traktMovieId.trim())) {
    normalized.traktMovieId = ids.traktMovieId.trim();
  }
  if (ids.rottenTomatoesId) {
    const normalizedRt = normalizeRottenTomatoesId(ids.rottenTomatoesId);
    if (normalizedRt) {
      normalized.rottenTomatoesId = normalizedRt;
    }
  }
  if (ids.letterboxdId) {
    const normalizedLb = normalizeLetterboxdId(ids.letterboxdId);
    if (normalizedLb) {
      normalized.letterboxdId = normalizedLb;
    }
  }
  if (ids.metacriticId) {
    const normalizedMc = normalizeMetacriticId(ids.metacriticId);
    if (normalizedMc) {
      normalized.metacriticId = normalizedMc;
    }
  }
  if (ids.tvGuideId) {
    const normalizedTvg = normalizeTvGuideId(ids.tvGuideId);
    if (normalizedTvg) {
      normalized.tvGuideId = normalizedTvg;
    }
  }
  if (ids.tvGuideMovieId) {
    const normalizedTvgMovie = normalizeTvGuideId(ids.tvGuideMovieId);
    if (normalizedTvgMovie) {
      normalized.tvGuideMovieId = normalizedTvgMovie;
    }
  }
  if (ids.tvmazeShowId) {
    const normalizedShow = normalizePositiveIntegerId(ids.tvmazeShowId);
    if (normalizedShow) {
      normalized.tvmazeShowId = normalizedShow;
    }
  }
  if (ids.tvmazeSeasonId) {
    const normalizedSeason = normalizePositiveIntegerId(ids.tvmazeSeasonId);
    if (normalizedSeason) {
      normalized.tvmazeSeasonId = normalizedSeason;
    }
  }
  if (ids.tvmazeEpisodeId) {
    const normalizedEpisode = normalizePositiveIntegerId(ids.tvmazeEpisodeId);
    if (normalizedEpisode) {
      normalized.tvmazeEpisodeId = normalizedEpisode;
    }
  }

  return normalized;
}

export function hasAnyExternalId(ids: ExternalIds): boolean {
  return Boolean(
    ids.myshowsId ||
      ids.imdbId ||
      ids.kinopoiskId ||
      ids.tmdbMovieId ||
      ids.tmdbTvId ||
      ids.tmdbSeasonId ||
      ids.tmdbEpisodeId ||
      ids.crunchyrollId ||
      ids.crunchyrollLegacyId ||
      ids.disneyPlusId ||
      ids.disneyPlusSeriesId ||
      ids.disneyPlusMovieId ||
      ids.okkoMovieId ||
      ids.plexId ||
      ids.plexParentId ||
      ids.traktId ||
      ids.traktMovieId ||
      ids.rottenTomatoesId ||
      ids.letterboxdId ||
      ids.metacriticId ||
      ids.tvGuideId ||
      ids.tvGuideMovieId ||
      ids.tvmazeShowId ||
      ids.tvmazeSeasonId ||
      ids.tvmazeEpisodeId,
  );
}

export function normalizeExtraSiteIds(extraSiteIds?: readonly string[]): ExtraFilmSiteId[] {
  if (!extraSiteIds || extraSiteIds.length === 0) return [];
  const seen = new Set<ExtraFilmSiteId>();
  for (const id of extraSiteIds) {
    if (isExtraFilmSiteId(id)) {
      seen.add(id);
    }
  }
  return [...seen].sort();
}

export function buildLookupCacheKey(
  rawIds: ExternalIds,
  extraSiteIds?: readonly string[],
): string {
  const ids = normalizeExternalIds(rawIds);
  const entityKind = resolveEntityKind(ids);
  const parts: string[] = [];
  if (entityKind !== 'title') parts.push(`kind=${entityKind}`);
  if (ids.myshowsId) parts.push(`ms=${ids.myshowsId}`);
  if (ids.imdbId) parts.push(`imdb=${ids.imdbId}`);
  if (ids.kinopoiskId) parts.push(`kp=${ids.kinopoiskId}`);
  if (ids.tmdbMovieId) parts.push(`tmdbm=${ids.tmdbMovieId}`);
  if (ids.tmdbTvId) parts.push(`tmdbtv=${ids.tmdbTvId}`);
  if (ids.tmdbSeasonId) parts.push(`tmdbs=${ids.tmdbSeasonId}`);
  if (ids.tmdbEpisodeId) parts.push(`tmdbe=${ids.tmdbEpisodeId}`);
  if (ids.crunchyrollId) parts.push(`cr=${ids.crunchyrollId}`);
  if (ids.crunchyrollLegacyId) parts.push(`crl=${ids.crunchyrollLegacyId}`);
  if (ids.disneyPlusId) parts.push(`dp=${ids.disneyPlusId}`);
  if (ids.disneyPlusSeriesId) parts.push(`dps=${ids.disneyPlusSeriesId}`);
  if (ids.disneyPlusMovieId) parts.push(`dpm=${ids.disneyPlusMovieId}`);
  if (ids.okkoMovieId) parts.push(`okkom=${ids.okkoMovieId}`);
  if (ids.plexId) parts.push(`plex=${ids.plexId}`);
  if (ids.plexParentId) parts.push(`plexp=${ids.plexParentId}`);
  if (ids.traktId) parts.push(`trakt=${ids.traktId}`);
  if (ids.traktMovieId) parts.push(`traktm=${ids.traktMovieId}`);
  if (ids.rottenTomatoesId) parts.push(`rt=${ids.rottenTomatoesId}`);
  if (ids.letterboxdId) parts.push(`lb=${ids.letterboxdId}`);
  if (ids.metacriticId) parts.push(`mc=${ids.metacriticId}`);
  if (ids.tvGuideId) parts.push(`tvg=${ids.tvGuideId}`);
  if (ids.tvGuideMovieId) parts.push(`tvgm=${ids.tvGuideMovieId}`);
  if (ids.tvmazeShowId) parts.push(`tvm=${ids.tvmazeShowId}`);
  if (ids.tvmazeSeasonId) parts.push(`tvms=${ids.tvmazeSeasonId}`);
  if (ids.tvmazeEpisodeId) parts.push(`tvme=${ids.tvmazeEpisodeId}`);
  if (entityKind === 'title') {
    const normalizedExtra = normalizeExtraSiteIds(extraSiteIds);
    if (normalizedExtra.length > 0) {
      parts.push(`extra=${normalizedExtra.join(',')}`);
    }
  }
  return parts.join('&');
}

function buildScopedSparqlQuery(
  branches: string[],
  outputProperties: readonly ScopedOutputProperty[],
): string | null {
  if (branches.length === 0) {
    return null;
  }

  const matchPattern =
    branches.length === 1
      ? branches[0]!.replace(/^      \{\n|\n      \}$/g, '').replace(/^  /gm, '')
      : branches.join('\n      UNION\n');

  const selectExprs = [
    '?item',
    '?matchedBy',
    ...outputProperties.map(({ varName }) => `(MAX(?${varName}Raw) AS ?${varName})`),
  ];

  const matchSubquery = [
    '  {',
    '    SELECT ?item (MIN(?matchKey) AS ?matchedBy) WHERE {',
    matchPattern,
    '    }',
    '    GROUP BY ?item',
    '  }',
  ];

  const optionals = outputProperties.map(
    ({ varName, property }) => `  OPTIONAL { ?item ${property} ?${varName}Raw . }`,
  );

  return [
    'PREFIX wdt: <http://www.wikidata.org/prop/direct/>',
    `SELECT ${selectExprs.join(' ')} WHERE {`,
    ...matchSubquery,
    ...optionals,
    '}',
    'GROUP BY ?item ?matchedBy',
    'ORDER BY ?matchedBy',
    'LIMIT 50',
  ].join('\n');
}

export function buildSparqlQuery(rawIds: ExternalIds): string | null {
  const ids = normalizeExternalIds(rawIds);
  const entityKind = resolveEntityKind(ids);
  const branches: string[] = [];

  if (entityKind === 'season') {
    if (ids.tvmazeSeasonId) {
      branches.push(
        `      {\n        ?item wdt:P10669 "${ids.tvmazeSeasonId}" .\n        BIND("${formatMatchKey('tvmazeSeason')}" AS ?matchKey)\n      }`,
      );
    }
    if (ids.plexId) {
      branches.push(
        `      {\n        ?item wdt:P11460 "${ids.plexId}" .\n        BIND("${formatMatchKey('plex')}" AS ?matchKey)\n      }`,
      );
    }
    if (ids.tmdbSeasonId) {
      branches.push(
        `      {\n        ?item wdt:P12558 "${ids.tmdbSeasonId}" .\n        BIND("${formatMatchKey('tmdbSeason')}" AS ?matchKey)\n      }`,
      );
    }
    if (ids.traktId) {
      branches.push(
        `      {\n        ?item wdt:P8013 "${ids.traktId}" .\n        BIND("${formatMatchKey('trakt')}" AS ?matchKey)\n      }`,
      );
    }
    if (ids.rottenTomatoesId) {
      branches.push(
        `      {\n        ?item wdt:P1258 "${ids.rottenTomatoesId}" .\n        BIND("${formatMatchKey('rottenTomatoes')}" AS ?matchKey)\n      }`,
      );
    }
    if (ids.metacriticId) {
      branches.push(
        `      {\n        ?item wdt:P1712 "${ids.metacriticId}" .\n        BIND("${formatMatchKey('metacritic')}" AS ?matchKey)\n      }`,
      );
    }
    return buildScopedSparqlQuery(branches, SEASON_OUTPUT_PROPERTIES);
  }

  if (entityKind === 'episode') {
    if (ids.tvmazeEpisodeId) {
      branches.push(
        `      {\n        ?item wdt:P11294 "${ids.tvmazeEpisodeId}" .\n        BIND("${formatMatchKey('tvmazeEpisode')}" AS ?matchKey)\n      }`,
      );
    }
    if (ids.imdbId) {
      branches.push(
        `      {\n        ?item wdt:P345 "${ids.imdbId}" .\n        BIND("${formatMatchKey('imdb')}" AS ?matchKey)\n      }`,
      );
    }
    if (ids.plexId) {
      branches.push(
        `      {\n        ?item wdt:P11460 "${ids.plexId}" .\n        BIND("${formatMatchKey('plex')}" AS ?matchKey)\n      }`,
      );
    }
    if (ids.tmdbEpisodeId) {
      branches.push(
        `      {\n        ?item wdt:P12559 "${ids.tmdbEpisodeId}" .\n        BIND("${formatMatchKey('tmdbEpisode')}" AS ?matchKey)\n      }`,
      );
    }
    if (ids.traktId) {
      branches.push(
        `      {\n        ?item wdt:P8013 "${ids.traktId}" .\n        BIND("${formatMatchKey('trakt')}" AS ?matchKey)\n      }`,
      );
    }
    if (ids.rottenTomatoesId) {
      branches.push(
        `      {\n        ?item wdt:P1258 "${ids.rottenTomatoesId}" .\n        BIND("${formatMatchKey('rottenTomatoes')}" AS ?matchKey)\n      }`,
      );
    }
    if (ids.metacriticId) {
      branches.push(
        `      {\n        ?item wdt:P1712 "${ids.metacriticId}" .\n        BIND("${formatMatchKey('metacritic')}" AS ?matchKey)\n      }`,
      );
    }
    return buildScopedSparqlQuery(branches, EPISODE_OUTPUT_PROPERTIES);
  }

  if (ids.myshowsId) {
    branches.push(
      `      {\n        ?item wdt:P12035 "${ids.myshowsId}" .\n        BIND("${formatMatchKey('myshows')}" AS ?matchKey)\n      }`,
    );
  }
  if (ids.imdbId) {
    branches.push(
      `      {\n        ?item wdt:P345 "${ids.imdbId}" .\n        BIND("${formatMatchKey('imdb')}" AS ?matchKey)\n      }`,
    );
  }
  if (ids.kinopoiskId) {
    branches.push(
      `      {\n        ?item wdt:P2603 "${ids.kinopoiskId}" .\n        BIND("${formatMatchKey('kinopoisk')}" AS ?matchKey)\n      }`,
    );
  }
  if (ids.tmdbMovieId) {
    branches.push(
      `      {\n        ?item wdt:P4947 "${ids.tmdbMovieId}" .\n        BIND("${formatMatchKey('tmdbMovie')}" AS ?matchKey)\n      }`,
    );
  }
  if (ids.tmdbTvId) {
    branches.push(
      `      {\n        ?item wdt:P4983 "${ids.tmdbTvId}" .\n        BIND("${formatMatchKey('tmdbTv')}" AS ?matchKey)\n      }`,
    );
  }
  if (ids.crunchyrollId) {
    branches.push(
      `      {\n        ?item wdt:P11330 "${ids.crunchyrollId}" .\n        BIND("${formatMatchKey('crunchyroll')}" AS ?matchKey)\n      }`,
    );
  }
  if (ids.crunchyrollLegacyId) {
    branches.push(
      `      {\n        ?item wdt:P4110 "${ids.crunchyrollLegacyId}" .\n        BIND("${formatMatchKey('crunchyrollLegacy')}" AS ?matchKey)\n      }`,
    );
  }
  if (ids.disneyPlusId) {
    branches.push(
      `      {\n        ?item wdt:P13902 "${ids.disneyPlusId}" .\n        BIND("${formatMatchKey('disneyPlus')}" AS ?matchKey)\n      }`,
    );
  }
  if (ids.disneyPlusSeriesId) {
    branches.push(
      `      {\n        ?item wdt:P7596 "${ids.disneyPlusSeriesId}" .\n        BIND("${formatMatchKey('disneyPlusSeries')}" AS ?matchKey)\n      }`,
    );
  }
  if (ids.disneyPlusMovieId) {
    branches.push(
      `      {\n        ?item wdt:P7595 "${ids.disneyPlusMovieId}" .\n        BIND("${formatMatchKey('disneyPlusMovie')}" AS ?matchKey)\n      }`,
    );
  }
  if (ids.okkoMovieId) {
    branches.push(
      `      {\n        ?item wdt:P14727 "${ids.okkoMovieId}" .\n        BIND("${formatMatchKey('okkoMovie')}" AS ?matchKey)\n      }`,
    );
  }
  if (ids.plexId) {
    branches.push(
      `      {\n        ?item wdt:P11460 "${ids.plexId}" .\n        BIND("${formatMatchKey('plex')}" AS ?matchKey)\n      }`,
    );
  }
  if (ids.plexParentId) {
    branches.push(
      `      {\n        ?item wdt:P11460 "${ids.plexParentId}" .\n        BIND("${formatMatchKey('plexParent')}" AS ?matchKey)\n      }`,
    );
  }
  if (ids.traktId) {
    branches.push(
      `      {\n        ?item wdt:P8013 "${ids.traktId}" .\n        BIND("${formatMatchKey('trakt')}" AS ?matchKey)\n      }`,
    );
  }
  if (ids.traktMovieId) {
    branches.push(
      `      {\n        ?item wdt:P12492 "${ids.traktMovieId}" .\n        BIND("${formatMatchKey('traktMovie')}" AS ?matchKey)\n      }`,
    );
  }
  if (ids.rottenTomatoesId) {
    branches.push(
      `      {\n        ?item wdt:P1258 "${ids.rottenTomatoesId}" .\n        BIND("${formatMatchKey('rottenTomatoes')}" AS ?matchKey)\n      }`,
    );
  }
  if (ids.letterboxdId) {
    branches.push(
      `      {\n        ?item wdt:P6127 "${ids.letterboxdId}" .\n        BIND("${formatMatchKey('letterboxd')}" AS ?matchKey)\n      }`,
    );
  }
  if (ids.metacriticId) {
    branches.push(
      `      {\n        ?item wdt:P1712 "${ids.metacriticId}" .\n        BIND("${formatMatchKey('metacritic')}" AS ?matchKey)\n      }`,
    );
  }
  if (ids.tvGuideId) {
    branches.push(
      `      {\n        ?item wdt:P3804 "${ids.tvGuideId}" .\n        BIND("${formatMatchKey('tvGuide')}" AS ?matchKey)\n      }`,
    );
  }
  if (ids.tvGuideMovieId) {
    branches.push(
      `      {\n        ?item wdt:P14552 "${ids.tvGuideMovieId}" .\n        BIND("${formatMatchKey('tvGuideMovie')}" AS ?matchKey)\n      }`,
    );
  }
  if (ids.tvmazeShowId) {
    branches.push(
      `      {\n        ?item wdt:P8600 "${ids.tvmazeShowId}" .\n        BIND("${formatMatchKey('tvmazeShow')}" AS ?matchKey)\n      }`,
    );
  }

  if (branches.length === 0) {
    return null;
  }

  const matchPattern =
    branches.length === 1
      ? branches[0]!.replace(/^      \{\n|\n      \}$/g, '').replace(/^  /gm, '')
      : branches.join('\n      UNION\n');

  const aggregatedVars = [
    'myshowsId',
    'crunchyrollSeries',
    'crunchyrollLegacy',
    'disneyPlusBrowse',
    'disneyPlusSeries',
    'disneyPlusMovie',
    'okkoMovie',
    'plexId',
    'imdbId',
    'kinopoiskId',
    'tmdbTvId',
    'tmdbMovieId',
    'traktId',
    'traktMovieId',
    'letterboxdId',
    'rottenTomatoesId',
    'metacriticId',
    'tvGuideId',
    'tvGuideMovieId',
    'tvmazeShowId',
    'malId',
    'parentCrunchyroll',
    'parentDisneyPlus',
    'parentDisneyPlusSeries',
    'parentDisneyPlusMovie',
    'parentOkkoMovie',
    'parentPlex',
    'parentMyshows',
    'parentImdb',
    'parentKinopoisk',
    'parentTmdbTv',
    'parentTmdbMovie',
    'parentTrakt',
    'parentTraktMovie',
    'parentLetterboxd',
    'parentRottenTomatoes',
    'parentMetacritic',
    'parentTvGuide',
    'parentTvGuideMovie',
    'parentTvmazeShow',
    'parentMal',
    'childDisneyPlus',
    'childOkkoMovie',
    'childPlex',
    'childMyshows',
    'childImdb',
    'childKinopoisk',
    'childTmdbTv',
    'childTmdbMovie',
    'childTrakt',
    'childTraktMovie',
    'childLetterboxd',
    'childRottenTomatoes',
    'childMetacritic',
    'childTvGuide',
    'childTvGuideMovie',
    'childTvmazeShow',
    'childMal',
  ];

  // Use MAX() instead of MIN()/SAMPLE() because QLever orders UNDEF before bound values,
  // so MAX() reliably returns a bound value whenever any row in the group has one.
  const selectExprs = [
    '?item',
    '?matchedBy',
    ...aggregatedVars.map((v) => `(MAX(?${v}Raw) AS ?${v})`),
  ];

  const matchSubquery = [
    '  {',
    '    SELECT ?item (MIN(?matchKey) AS ?matchedBy) WHERE {',
    matchPattern,
    '    }',
    '    GROUP BY ?item',
    '  }',
  ];

  const optionals = [
    '  OPTIONAL { ?item wdt:P12035 ?myshowsIdRaw . }',
    '  OPTIONAL { ?item wdt:P11330 ?crunchyrollSeriesRaw . }',
    '  OPTIONAL { ?item wdt:P4110 ?crunchyrollLegacyRaw . }',
    '  OPTIONAL { ?item wdt:P13902 ?disneyPlusBrowseRaw . }',
    '  OPTIONAL { ?item wdt:P7596 ?disneyPlusSeriesRaw . }',
    '  OPTIONAL { ?item wdt:P7595 ?disneyPlusMovieRaw . }',
    '  OPTIONAL { ?item wdt:P14727 ?okkoMovieRaw . }',
    '  OPTIONAL { ?item wdt:P11460 ?plexIdRaw . }',
    '  OPTIONAL { ?item wdt:P345 ?imdbIdRaw . }',
    '  OPTIONAL { ?item wdt:P2603 ?kinopoiskIdRaw . }',
    '  OPTIONAL { ?item wdt:P4983 ?tmdbTvIdRaw . }',
    '  OPTIONAL { ?item wdt:P4947 ?tmdbMovieIdRaw . }',
    '  OPTIONAL { ?item wdt:P8013 ?traktIdRaw . }',
    '  OPTIONAL { ?item wdt:P12492 ?traktMovieIdRaw . }',
    '  OPTIONAL { ?item wdt:P6127 ?letterboxdIdRaw . }',
    '  OPTIONAL { ?item wdt:P1258 ?rottenTomatoesIdRaw . }',
    '  OPTIONAL { ?item wdt:P1712 ?metacriticIdRaw . }',
    '  OPTIONAL { ?item wdt:P3804 ?tvGuideIdRaw . FILTER(REGEX(?tvGuideIdRaw, "^[0-9]{10}$")) }',
    '  OPTIONAL { ?item wdt:P14552 ?tvGuideMovieIdRaw . FILTER(REGEX(?tvGuideMovieIdRaw, "^[0-9]{10}$")) }',
    '  OPTIONAL { ?item wdt:P8600 ?tvmazeShowIdRaw . }',
    '  OPTIONAL { ?item wdt:P4086 ?malIdRaw . }',
    '  OPTIONAL {',
    '    {',
    '      { ?item wdt:P361 ?parent . } UNION { ?item wdt:P179 ?parent . }',
    '      { ?parent wdt:P11330 ?parentCrunchyrollRaw . }',
    '      UNION { ?parent wdt:P13902 ?parentDisneyPlusRaw . }',
    '      UNION { ?parent wdt:P7596 ?parentDisneyPlusSeriesRaw . }',
    '      UNION { ?parent wdt:P7595 ?parentDisneyPlusMovieRaw . }',
    '      UNION { ?parent wdt:P14727 ?parentOkkoMovieRaw . }',
    '      UNION { ?parent wdt:P11460 ?parentPlexRaw . }',
    '      UNION { ?parent wdt:P12035 ?parentMyshowsRaw . }',
    '      UNION { ?parent wdt:P345 ?parentImdbRaw . }',
    '      UNION { ?parent wdt:P2603 ?parentKinopoiskRaw . }',
    '      UNION { ?parent wdt:P4983 ?parentTmdbTvRaw . }',
    '      UNION { ?parent wdt:P4947 ?parentTmdbMovieRaw . }',
    '      UNION { ?parent wdt:P8013 ?parentTraktRaw . }',
    '      UNION { ?parent wdt:P12492 ?parentTraktMovieRaw . }',
    '      UNION { ?parent wdt:P6127 ?parentLetterboxdRaw . }',
    '      UNION { ?parent wdt:P1258 ?parentRottenTomatoesRaw . }',
    '      UNION { ?parent wdt:P1712 ?parentMetacriticRaw . }',
    '      UNION { ?parent wdt:P3804 ?parentTvGuideRaw . FILTER(REGEX(?parentTvGuideRaw, "^[0-9]{10}$")) }',
    '      UNION { ?parent wdt:P14552 ?parentTvGuideMovieRaw . FILTER(REGEX(?parentTvGuideMovieRaw, "^[0-9]{10}$")) }',
    '      UNION { ?parent wdt:P8600 ?parentTvmazeShowRaw . }',
    '      UNION { ?parent wdt:P4086 ?parentMalRaw . }',
    '    }',
    '    UNION',
    '    {',
    '      { ?part wdt:P361 ?item . } UNION { ?part wdt:P179 ?item . }',
    '      { ?part wdt:P13902 ?childDisneyPlusRaw . }',
    '      UNION { ?part wdt:P14727 ?childOkkoMovieRaw . }',
    '      UNION { ?part wdt:P11460 ?childPlexRaw . }',
    '      UNION { ?part wdt:P12035 ?childMyshowsRaw . }',
    '      UNION { ?part wdt:P345 ?childImdbRaw . }',
    '      UNION { ?part wdt:P2603 ?childKinopoiskRaw . }',
    '      UNION { ?part wdt:P4983 ?childTmdbTvRaw . }',
    '      UNION { ?part wdt:P4947 ?childTmdbMovieRaw . }',
    '      UNION { ?part wdt:P8013 ?childTraktRaw . }',
    '      UNION { ?part wdt:P12492 ?childTraktMovieRaw . }',
    '      UNION { ?part wdt:P6127 ?childLetterboxdRaw . }',
    '      UNION { ?part wdt:P1258 ?childRottenTomatoesRaw . }',
    '      UNION { ?part wdt:P1712 ?childMetacriticRaw . }',
    '      UNION { ?part wdt:P3804 ?childTvGuideRaw . FILTER(REGEX(?childTvGuideRaw, "^[0-9]{10}$")) }',
    '      UNION { ?part wdt:P14552 ?childTvGuideMovieRaw . FILTER(REGEX(?childTvGuideMovieRaw, "^[0-9]{10}$")) }',
    '      UNION { ?part wdt:P8600 ?childTvmazeShowRaw . }',
    '      UNION { ?part wdt:P4086 ?childMalRaw . }',
    '    }',
    '  }',
  ];

  return [
    'PREFIX wdt: <http://www.wikidata.org/prop/direct/>',
    `SELECT ${selectExprs.join(' ')} WHERE {`,
    ...matchSubquery,
    ...optionals,
    '}',
    'GROUP BY ?item ?matchedBy',
    'ORDER BY ?matchedBy',
    'LIMIT 50',
  ].join('\n');
}

function extractQid(entityUri: string | undefined): string | null {
  if (!entityUri) return null;
  const match = entityUri.match(/\/(Q\d+)$/);
  return match?.[1] ?? null;
}

function isMatchSource(value: string | undefined): value is MatchSource {
  return (
    value === 'myshows' ||
    value === 'imdb' ||
    value === 'kinopoisk' ||
    value === 'tmdbMovie' ||
    value === 'tmdbTv' ||
    value === 'tmdbSeason' ||
    value === 'tmdbEpisode' ||
    value === 'crunchyroll' ||
    value === 'crunchyrollLegacy' ||
    value === 'disneyPlus' ||
    value === 'disneyPlusSeries' ||
    value === 'disneyPlusMovie' ||
    value === 'okkoMovie' ||
    value === 'plex' ||
    value === 'plexParent' ||
    value === 'trakt' ||
    value === 'traktMovie' ||
    value === 'rottenTomatoes' ||
    value === 'letterboxd' ||
    value === 'metacritic' ||
    value === 'tvGuide' ||
    value === 'tvGuideMovie' ||
    value === 'tvmazeShow' ||
    value === 'tvmazeSeason' ||
    value === 'tvmazeEpisode'
  );
}

function parseMatchSource(value: string | undefined): MatchSource | null {
  if (!value) return null;
  const stripped = value.trim().replace(/^\d+:/, '');
  return isMatchSource(stripped) ? stripped : null;
}

function normalizeNumericId(value: string | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed && /^\d+$/.test(trimmed) ? trimmed : null;
}

function normalizeImdbId(value: string | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed && /^tt\d+$/i.test(trimmed) ? trimmed.toLowerCase() : null;
}

function normalizeTraktId(value: string | undefined): string | null {
  const trimmed = value?.trim().replace(/^\/+|\/+$/g, '');
  if (!trimmed || trimmed.includes('..')) return null;
  return /^[A-Za-z0-9][A-Za-z0-9/_-]*$/.test(trimmed) ? trimmed : null;
}

function normalizeRottenTomatoesId(value: string | undefined): string | null {
  const trimmed = value?.trim().replace(/^\/+|\/+$/g, '');
  if (!trimmed || trimmed.includes('..')) return null;
  return /^(?:m|tv)\/[a-z0-9][a-z0-9_-]*(?:\/s\d+(?:\/e\d+)?)?$/i.test(trimmed)
    ? trimmed.toLowerCase()
    : null;
}

function normalizeLetterboxdId(value: string | undefined): string | null {
  const trimmed = value?.trim().replace(/^\/+|\/+$/g, '');
  if (!trimmed) return null;
  return /^[a-z0-9][a-z0-9_-]*$/i.test(trimmed) ? trimmed.toLowerCase() : null;
}

function normalizeMetacriticId(value: string | undefined): string | null {
  const trimmed = value?.trim().replace(/^\/+|\/+$/g, '');
  if (!trimmed || trimmed.includes('..')) return null;
  return /^(?:movie|tv)\/[a-z0-9][a-z0-9/_-]*$/i.test(trimmed) ? trimmed.toLowerCase() : null;
}

function normalizeTvGuideId(value: string | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed && /^\d{10}$/.test(trimmed) ? trimmed : null;
}

function normalizePositiveIntegerId(value: string | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed && /^[1-9]\d*$/.test(trimmed) ? trimmed : null;
}

function normalizeDisneyPlusBrowseId(value: string | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed && /^(?:entity|page)-[a-z0-9-]+$/i.test(trimmed) ? trimmed.toLowerCase() : null;
}

function normalizeDisneyPlusLegacyId(value: string | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed && /^[A-Za-z0-9_-]+$/.test(trimmed) ? trimmed : null;
}

function normalizeOkkoMovieId(value: string | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed && /^[a-z0-9][a-z0-9_-]*$/i.test(trimmed) ? trimmed.toLowerCase() : null;
}

function normalizePlexId(value: string | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed && /^[0-9a-f]{24}$/i.test(trimmed) ? trimmed.toLowerCase() : null;
}

interface CandidateItem {
  qid: string;
  matchedBy: MatchSource;
  priority: number;
  myshowsId: string | null;
  parentMyshowsId: string | null;
  childMyshowsId: string | null;
  crunchyrollSeries: string | null;
  parentCrunchyrollSeries: string | null;
  crunchyrollLegacy: string | null;
  disneyPlusBrowse: string | null;
  parentDisneyPlusBrowse: string | null;
  childDisneyPlusBrowse: string | null;
  disneyPlusSeries: string | null;
  parentDisneyPlusSeries: string | null;
  disneyPlusMovie: string | null;
  parentDisneyPlusMovie: string | null;
  okkoMovie: string | null;
  parentOkkoMovie: string | null;
  childOkkoMovie: string | null;
  plexId: string | null;
  parentPlexId: string | null;
  childPlexId: string | null;
  imdbId: string | null;
  parentImdbId: string | null;
  childImdbId: string | null;
  kinopoiskId: string | null;
  parentKinopoiskId: string | null;
  childKinopoiskId: string | null;
  tmdbTvId: string | null;
  tmdbMovieId: string | null;
  tmdbSeasonId: string | null;
  tmdbEpisodeId: string | null;
  parentTmdbTvId: string | null;
  parentTmdbMovieId: string | null;
  childTmdbTvId: string | null;
  childTmdbMovieId: string | null;
  traktId: string | null;
  parentTraktId: string | null;
  childTraktId: string | null;
  traktMovieId: string | null;
  parentTraktMovieId: string | null;
  childTraktMovieId: string | null;
  letterboxdId: string | null;
  parentLetterboxdId: string | null;
  childLetterboxdId: string | null;
  rottenTomatoesId: string | null;
  parentRottenTomatoesId: string | null;
  childRottenTomatoesId: string | null;
  metacriticId: string | null;
  parentMetacriticId: string | null;
  childMetacriticId: string | null;
  tvGuideId: string | null;
  parentTvGuideId: string | null;
  childTvGuideId: string | null;
  tvGuideMovieId: string | null;
  parentTvGuideMovieId: string | null;
  childTvGuideMovieId: string | null;
  tvmazeShowId: string | null;
  parentTvmazeShowId: string | null;
  childTvmazeShowId: string | null;
  tvmazeSeasonId: string | null;
  tvmazeEpisodeId: string | null;
  malId: string | null;
  parentMalId: string | null;
  childMalId: string | null;
}

function pickFirst<T>(
  primary: CandidateItem,
  sorted: CandidateItem[],
  getters: Array<(c: CandidateItem) => T | null>,
): T | null {
  for (const getter of getters) {
    const fromPrimary = getter(primary);
    if (fromPrimary !== null) return fromPrimary;
    for (const candidate of sorted) {
      const value = getter(candidate);
      if (value !== null) return value;
    }
  }
  return null;
}

export function parseSparqlResponse(
  response: SparqlJsonResponse,
  entityKind: EntityKind = 'title',
): WikidataLookupResult {
  const bindings = response?.results?.bindings;
  if (!Array.isArray(bindings)) {
    throw new Error('Malformed SPARQL response: missing results.bindings');
  }

  const candidates = new Map<string, CandidateItem>();

  for (const row of bindings) {
    const qid = extractQid(row.item?.value);
    const source = parseMatchSource(row.matchedBy?.value) ?? 'kinopoisk';
    if (!qid) continue;

    const existing = candidates.get(qid);
    const myshowsId = normalizeNumericId(row.myshowsId?.value);
    const parentMyshowsId =
      normalizeNumericId(row.parentMyshows?.value) ||
      normalizeNumericId(row.partOfMyshows?.value) ||
      normalizeNumericId(row.seriesMyshows?.value);
    const childMyshowsId =
      normalizeNumericId(row.childMyshows?.value) ||
      normalizeNumericId(row.childSeriesMyshows?.value);

    const crunchyrollSeries = row.crunchyrollSeries?.value?.trim() || null;
    const parentCrunchyrollSeries =
      row.parentCrunchyroll?.value?.trim() ||
      row.partOfCrunchyroll?.value?.trim() ||
      row.seriesCrunchyroll?.value?.trim() ||
      null;
    const crunchyrollLegacy = row.crunchyrollLegacy?.value?.trim() || null;

    const disneyPlusBrowse = normalizeDisneyPlusBrowseId(row.disneyPlusBrowse?.value);
    const parentDisneyPlusBrowse = normalizeDisneyPlusBrowseId(row.parentDisneyPlus?.value);
    const childDisneyPlusBrowse = normalizeDisneyPlusBrowseId(row.childDisneyPlus?.value);
    const disneyPlusSeries = normalizeDisneyPlusLegacyId(row.disneyPlusSeries?.value);
    const parentDisneyPlusSeries = normalizeDisneyPlusLegacyId(row.parentDisneyPlusSeries?.value);
    const disneyPlusMovie = normalizeDisneyPlusLegacyId(row.disneyPlusMovie?.value);
    const parentDisneyPlusMovie = normalizeDisneyPlusLegacyId(row.parentDisneyPlusMovie?.value);

    const okkoMovie = normalizeOkkoMovieId(row.okkoMovie?.value);
    const parentOkkoMovie = normalizeOkkoMovieId(row.parentOkkoMovie?.value);
    const childOkkoMovie = normalizeOkkoMovieId(row.childOkkoMovie?.value);

    const plexId = normalizePlexId(row.plexId?.value);
    const parentPlexId = normalizePlexId(row.parentPlex?.value);
    const childPlexId = normalizePlexId(row.childPlex?.value);

    const imdbId = normalizeImdbId(row.imdbId?.value);
    const parentImdbId = normalizeImdbId(row.parentImdb?.value);
    const childImdbId = normalizeImdbId(row.childImdb?.value);

    const kinopoiskId = normalizeNumericId(row.kinopoiskId?.value);
    const parentKinopoiskId = normalizeNumericId(row.parentKinopoisk?.value);
    const childKinopoiskId = normalizeNumericId(row.childKinopoisk?.value);

    const tmdbTvId = normalizeNumericId(row.tmdbTvId?.value);
    const tmdbMovieId = normalizeNumericId(row.tmdbMovieId?.value);
    const tmdbSeasonId = normalizePositiveIntegerId(row.tmdbSeasonId?.value);
    const tmdbEpisodeId = normalizePositiveIntegerId(row.tmdbEpisodeId?.value);
    const parentTmdbTvId = normalizeNumericId(row.parentTmdbTv?.value);
    const parentTmdbMovieId = normalizeNumericId(row.parentTmdbMovie?.value);
    const childTmdbTvId = normalizeNumericId(row.childTmdbTv?.value);
    const childTmdbMovieId = normalizeNumericId(row.childTmdbMovie?.value);

    const traktId = normalizeTraktId(row.traktId?.value);
    const parentTraktId = normalizeTraktId(row.parentTrakt?.value);
    const childTraktId = normalizeTraktId(row.childTrakt?.value);

    const traktMovieId = normalizeNumericId(row.traktMovieId?.value);
    const parentTraktMovieId = normalizeNumericId(row.parentTraktMovie?.value);
    const childTraktMovieId = normalizeNumericId(row.childTraktMovie?.value);

    const letterboxdId = normalizeLetterboxdId(row.letterboxdId?.value);
    const parentLetterboxdId = normalizeLetterboxdId(row.parentLetterboxd?.value);
    const childLetterboxdId = normalizeLetterboxdId(row.childLetterboxd?.value);

    const rottenTomatoesId = normalizeRottenTomatoesId(row.rottenTomatoesId?.value);
    const parentRottenTomatoesId = normalizeRottenTomatoesId(row.parentRottenTomatoes?.value);
    const childRottenTomatoesId = normalizeRottenTomatoesId(row.childRottenTomatoes?.value);

    const metacriticId = normalizeMetacriticId(row.metacriticId?.value);
    const parentMetacriticId = normalizeMetacriticId(row.parentMetacritic?.value);
    const childMetacriticId = normalizeMetacriticId(row.childMetacritic?.value);

    const tvGuideId = normalizeTvGuideId(row.tvGuideId?.value);
    const parentTvGuideId = normalizeTvGuideId(row.parentTvGuide?.value);
    const childTvGuideId = normalizeTvGuideId(row.childTvGuide?.value);

    const tvGuideMovieId = normalizeTvGuideId(row.tvGuideMovieId?.value);
    const parentTvGuideMovieId = normalizeTvGuideId(row.parentTvGuideMovie?.value);
    const childTvGuideMovieId = normalizeTvGuideId(row.childTvGuideMovie?.value);

    const tvmazeShowId = normalizePositiveIntegerId(row.tvmazeShowId?.value);
    const parentTvmazeShowId = normalizePositiveIntegerId(row.parentTvmazeShow?.value);
    const childTvmazeShowId = normalizePositiveIntegerId(row.childTvmazeShow?.value);
    const tvmazeSeasonId = normalizePositiveIntegerId(row.tvmazeSeasonId?.value);
    const tvmazeEpisodeId = normalizePositiveIntegerId(row.tvmazeEpisodeId?.value);

    const malId = normalizeNumericId(row.malId?.value);
    const parentMalId = normalizeNumericId(row.parentMal?.value);
    const childMalId = normalizeNumericId(row.childMal?.value);

    if (!existing) {
      candidates.set(qid, {
        qid,
        matchedBy: source,
        priority: PRIORITY[source],
        myshowsId,
        parentMyshowsId,
        childMyshowsId,
        crunchyrollSeries,
        parentCrunchyrollSeries,
        crunchyrollLegacy,
        disneyPlusBrowse,
        parentDisneyPlusBrowse,
        childDisneyPlusBrowse,
        disneyPlusSeries,
        parentDisneyPlusSeries,
        disneyPlusMovie,
        parentDisneyPlusMovie,
        okkoMovie,
        parentOkkoMovie,
        childOkkoMovie,
        plexId,
        parentPlexId,
        childPlexId,
        imdbId,
        parentImdbId,
        childImdbId,
        kinopoiskId,
        parentKinopoiskId,
        childKinopoiskId,
        tmdbTvId,
        tmdbMovieId,
        tmdbSeasonId,
        tmdbEpisodeId,
        parentTmdbTvId,
        parentTmdbMovieId,
        childTmdbTvId,
        childTmdbMovieId,
        traktId,
        parentTraktId,
        childTraktId,
        traktMovieId,
        parentTraktMovieId,
        childTraktMovieId,
        letterboxdId,
        parentLetterboxdId,
        childLetterboxdId,
        rottenTomatoesId,
        parentRottenTomatoesId,
        childRottenTomatoesId,
        metacriticId,
        parentMetacriticId,
        childMetacriticId,
        tvGuideId,
        parentTvGuideId,
        childTvGuideId,
        tvGuideMovieId,
        parentTvGuideMovieId,
        childTvGuideMovieId,
        tvmazeShowId,
        parentTvmazeShowId,
        childTvmazeShowId,
        tvmazeSeasonId,
        tvmazeEpisodeId,
        malId,
        parentMalId,
        childMalId,
      });
    } else {
      if (PRIORITY[source] < existing.priority) {
        existing.matchedBy = source;
        existing.priority = PRIORITY[source];
      }
      if (!existing.myshowsId && myshowsId) existing.myshowsId = myshowsId;
      if (!existing.parentMyshowsId && parentMyshowsId) existing.parentMyshowsId = parentMyshowsId;
      if (!existing.childMyshowsId && childMyshowsId) existing.childMyshowsId = childMyshowsId;
      if (!existing.crunchyrollSeries && crunchyrollSeries) existing.crunchyrollSeries = crunchyrollSeries;
      if (!existing.parentCrunchyrollSeries && parentCrunchyrollSeries) {
        existing.parentCrunchyrollSeries = parentCrunchyrollSeries;
      }
      if (!existing.crunchyrollLegacy && crunchyrollLegacy) existing.crunchyrollLegacy = crunchyrollLegacy;
      if (!existing.disneyPlusBrowse && disneyPlusBrowse) existing.disneyPlusBrowse = disneyPlusBrowse;
      if (!existing.parentDisneyPlusBrowse && parentDisneyPlusBrowse) {
        existing.parentDisneyPlusBrowse = parentDisneyPlusBrowse;
      }
      if (!existing.childDisneyPlusBrowse && childDisneyPlusBrowse) {
        existing.childDisneyPlusBrowse = childDisneyPlusBrowse;
      }
      if (!existing.disneyPlusSeries && disneyPlusSeries) existing.disneyPlusSeries = disneyPlusSeries;
      if (!existing.parentDisneyPlusSeries && parentDisneyPlusSeries) {
        existing.parentDisneyPlusSeries = parentDisneyPlusSeries;
      }
      if (!existing.disneyPlusMovie && disneyPlusMovie) existing.disneyPlusMovie = disneyPlusMovie;
      if (!existing.parentDisneyPlusMovie && parentDisneyPlusMovie) {
        existing.parentDisneyPlusMovie = parentDisneyPlusMovie;
      }
      if (!existing.okkoMovie && okkoMovie) existing.okkoMovie = okkoMovie;
      if (!existing.parentOkkoMovie && parentOkkoMovie) {
        existing.parentOkkoMovie = parentOkkoMovie;
      }
      if (!existing.childOkkoMovie && childOkkoMovie) {
        existing.childOkkoMovie = childOkkoMovie;
      }
      if (!existing.plexId && plexId) existing.plexId = plexId;
      if (!existing.parentPlexId && parentPlexId) {
        existing.parentPlexId = parentPlexId;
      }
      if (!existing.childPlexId && childPlexId) {
        existing.childPlexId = childPlexId;
      }
      if (!existing.imdbId && imdbId) existing.imdbId = imdbId;
      if (!existing.parentImdbId && parentImdbId) existing.parentImdbId = parentImdbId;
      if (!existing.childImdbId && childImdbId) existing.childImdbId = childImdbId;
      if (!existing.kinopoiskId && kinopoiskId) existing.kinopoiskId = kinopoiskId;
      if (!existing.parentKinopoiskId && parentKinopoiskId) existing.parentKinopoiskId = parentKinopoiskId;
      if (!existing.childKinopoiskId && childKinopoiskId) existing.childKinopoiskId = childKinopoiskId;
      if (!existing.tmdbTvId && tmdbTvId) existing.tmdbTvId = tmdbTvId;
      if (!existing.tmdbMovieId && tmdbMovieId) existing.tmdbMovieId = tmdbMovieId;
      if (!existing.tmdbSeasonId && tmdbSeasonId) existing.tmdbSeasonId = tmdbSeasonId;
      if (!existing.tmdbEpisodeId && tmdbEpisodeId) existing.tmdbEpisodeId = tmdbEpisodeId;
      if (!existing.parentTmdbTvId && parentTmdbTvId) existing.parentTmdbTvId = parentTmdbTvId;
      if (!existing.parentTmdbMovieId && parentTmdbMovieId) existing.parentTmdbMovieId = parentTmdbMovieId;
      if (!existing.childTmdbTvId && childTmdbTvId) existing.childTmdbTvId = childTmdbTvId;
      if (!existing.childTmdbMovieId && childTmdbMovieId) existing.childTmdbMovieId = childTmdbMovieId;
      if (!existing.traktId && traktId) existing.traktId = traktId;
      if (!existing.parentTraktId && parentTraktId) existing.parentTraktId = parentTraktId;
      if (!existing.childTraktId && childTraktId) existing.childTraktId = childTraktId;
      if (!existing.traktMovieId && traktMovieId) existing.traktMovieId = traktMovieId;
      if (!existing.parentTraktMovieId && parentTraktMovieId) {
        existing.parentTraktMovieId = parentTraktMovieId;
      }
      if (!existing.childTraktMovieId && childTraktMovieId) {
        existing.childTraktMovieId = childTraktMovieId;
      }
      if (!existing.letterboxdId && letterboxdId) existing.letterboxdId = letterboxdId;
      if (!existing.parentLetterboxdId && parentLetterboxdId) {
        existing.parentLetterboxdId = parentLetterboxdId;
      }
      if (!existing.childLetterboxdId && childLetterboxdId) {
        existing.childLetterboxdId = childLetterboxdId;
      }
      if (!existing.rottenTomatoesId && rottenTomatoesId) {
        existing.rottenTomatoesId = rottenTomatoesId;
      }
      if (!existing.parentRottenTomatoesId && parentRottenTomatoesId) {
        existing.parentRottenTomatoesId = parentRottenTomatoesId;
      }
      if (!existing.childRottenTomatoesId && childRottenTomatoesId) {
        existing.childRottenTomatoesId = childRottenTomatoesId;
      }
      if (!existing.metacriticId && metacriticId) {
        existing.metacriticId = metacriticId;
      }
      if (!existing.parentMetacriticId && parentMetacriticId) {
        existing.parentMetacriticId = parentMetacriticId;
      }
      if (!existing.childMetacriticId && childMetacriticId) {
        existing.childMetacriticId = childMetacriticId;
      }
      if (!existing.tvGuideId && tvGuideId) existing.tvGuideId = tvGuideId;
      if (!existing.parentTvGuideId && parentTvGuideId) {
        existing.parentTvGuideId = parentTvGuideId;
      }
      if (!existing.childTvGuideId && childTvGuideId) {
        existing.childTvGuideId = childTvGuideId;
      }
      if (!existing.tvGuideMovieId && tvGuideMovieId) existing.tvGuideMovieId = tvGuideMovieId;
      if (!existing.parentTvGuideMovieId && parentTvGuideMovieId) {
        existing.parentTvGuideMovieId = parentTvGuideMovieId;
      }
      if (!existing.childTvGuideMovieId && childTvGuideMovieId) {
        existing.childTvGuideMovieId = childTvGuideMovieId;
      }
      if (!existing.tvmazeShowId && tvmazeShowId) existing.tvmazeShowId = tvmazeShowId;
      if (!existing.parentTvmazeShowId && parentTvmazeShowId) {
        existing.parentTvmazeShowId = parentTvmazeShowId;
      }
      if (!existing.childTvmazeShowId && childTvmazeShowId) {
        existing.childTvmazeShowId = childTvmazeShowId;
      }
      if (!existing.tvmazeSeasonId && tvmazeSeasonId) existing.tvmazeSeasonId = tvmazeSeasonId;
      if (!existing.tvmazeEpisodeId && tvmazeEpisodeId) existing.tvmazeEpisodeId = tvmazeEpisodeId;
      if (!existing.malId && malId) existing.malId = malId;
      if (!existing.parentMalId && parentMalId) existing.parentMalId = parentMalId;
      if (!existing.childMalId && childMalId) existing.childMalId = childMalId;
    }
  }

  if (candidates.size === 0) {
    return { ...EMPTY_LOOKUP_RESULT, entityKind };
  }

  const scoreCandidate = (c: CandidateItem): number =>
    (c.myshowsId ? 4 : 0) +
    (c.parentMyshowsId ? 2 : 0) +
    (c.childMyshowsId ? 1 : 0) +
    (c.crunchyrollSeries ? 4 : 0) +
    (c.parentCrunchyrollSeries ? 2 : 0) +
    (c.crunchyrollLegacy ? 1 : 0) +
    (c.disneyPlusBrowse ? 4 : 0) +
    (c.parentDisneyPlusBrowse ? 2 : 0) +
    (c.childDisneyPlusBrowse ? 1 : 0) +
    (c.disneyPlusSeries || c.disneyPlusMovie ? 1 : 0) +
    (c.okkoMovie ? 4 : 0) +
    (c.parentOkkoMovie ? 2 : 0) +
    (c.childOkkoMovie ? 1 : 0) +
    (c.plexId ? 4 : 0) +
    (c.parentPlexId ? 2 : 0) +
    (c.childPlexId ? 1 : 0) +
    (c.imdbId ? 2 : 0) +
    (c.kinopoiskId ? 2 : 0) +
    (c.tmdbTvId || c.tmdbMovieId || c.tmdbSeasonId || c.tmdbEpisodeId ? 2 : 0) +
    (c.traktId || c.traktMovieId ? 2 : 0) +
    (c.letterboxdId ? 2 : 0) +
    (c.rottenTomatoesId ? 2 : 0) +
    (c.metacriticId ? 2 : 0) +
    (c.tvGuideId || c.tvGuideMovieId ? 2 : 0) +
    (c.tvmazeShowId || c.tvmazeSeasonId || c.tvmazeEpisodeId ? 2 : 0) +
    (c.malId ? 2 : 0);

  const sorted = [...candidates.values()].sort((a, b) => {
    if (a.priority !== b.priority) return a.priority - b.priority;
    return scoreCandidate(b) - scoreCandidate(a);
  });

  const primary = sorted[0]!;

  if (entityKind === 'season') {
    const resolvedSeasonPlexId = pickFirst(primary, sorted, [(c) => c.plexId]);
    const resolvedTmdbSeasonId = pickFirst(primary, sorted, [(c) => c.tmdbSeasonId]);
    const resolvedSeasonTraktId = pickFirst(primary, sorted, [(c) => c.traktId]);
    const resolvedSeasonRtId = pickFirst(primary, sorted, [(c) => c.rottenTomatoesId]);
    const resolvedSeasonMcId = pickFirst(primary, sorted, [(c) => c.metacriticId]);
    const resolvedTvmazeSeasonId = pickFirst(primary, sorted, [(c) => c.tvmazeSeasonId]);
    return {
      ...EMPTY_LOOKUP_RESULT,
      entityKind: 'season',
      wikidataId: primary.qid,
      wikidataUrl: buildWikidataEntityUrl(primary.qid),
      plexId: resolvedSeasonPlexId,
      plexUrl: resolvedSeasonPlexId ? buildPlexUrl(resolvedSeasonPlexId) : null,
      tmdbId: resolvedTmdbSeasonId,
      tmdbUrl: resolvedTmdbSeasonId ? buildTmdbSeasonUrl(resolvedTmdbSeasonId) : null,
      traktId: resolvedSeasonTraktId,
      traktUrl: resolvedSeasonTraktId ? buildTraktUrl(resolvedSeasonTraktId) : null,
      rottenTomatoesId: resolvedSeasonRtId,
      rottenTomatoesUrl: resolvedSeasonRtId ? buildRottenTomatoesUrl(resolvedSeasonRtId) : null,
      metacriticId: resolvedSeasonMcId,
      metacriticUrl: resolvedSeasonMcId ? buildMetacriticUrl(resolvedSeasonMcId) : null,
      tvmazeId: resolvedTvmazeSeasonId,
      tvmazeUrl: resolvedTvmazeSeasonId ? buildTvmazeSeasonUrl(resolvedTvmazeSeasonId) : null,
      matchedBy: primary.matchedBy,
    };
  }

  if (entityKind === 'episode') {
    const resolvedEpisodePlexId = pickFirst(primary, sorted, [(c) => c.plexId]);
    const resolvedEpisodeImdbId = pickFirst(primary, sorted, [(c) => c.imdbId]);
    const resolvedTmdbEpisodeId = pickFirst(primary, sorted, [(c) => c.tmdbEpisodeId]);
    const resolvedEpisodeTraktId = pickFirst(primary, sorted, [(c) => c.traktId]);
    const resolvedEpisodeRtId = pickFirst(primary, sorted, [(c) => c.rottenTomatoesId]);
    const resolvedEpisodeMcId = pickFirst(primary, sorted, [(c) => c.metacriticId]);
    const resolvedTvmazeEpisodeId = pickFirst(primary, sorted, [(c) => c.tvmazeEpisodeId]);
    return {
      ...EMPTY_LOOKUP_RESULT,
      entityKind: 'episode',
      wikidataId: primary.qid,
      wikidataUrl: buildWikidataEntityUrl(primary.qid),
      plexId: resolvedEpisodePlexId,
      plexUrl: resolvedEpisodePlexId ? buildPlexUrl(resolvedEpisodePlexId) : null,
      imdbId: resolvedEpisodeImdbId,
      imdbUrl: resolvedEpisodeImdbId ? buildImdbUrl(resolvedEpisodeImdbId) : null,
      tmdbId: resolvedTmdbEpisodeId,
      tmdbUrl: resolvedTmdbEpisodeId ? buildTmdbEpisodeUrl(resolvedTmdbEpisodeId) : null,
      traktId: resolvedEpisodeTraktId,
      traktUrl: resolvedEpisodeTraktId ? buildTraktUrl(resolvedEpisodeTraktId) : null,
      rottenTomatoesId: resolvedEpisodeRtId,
      rottenTomatoesUrl: resolvedEpisodeRtId ? buildRottenTomatoesUrl(resolvedEpisodeRtId) : null,
      metacriticId: resolvedEpisodeMcId,
      metacriticUrl: resolvedEpisodeMcId ? buildMetacriticUrl(resolvedEpisodeMcId) : null,
      tvmazeId: resolvedTvmazeEpisodeId,
      tvmazeUrl: resolvedTvmazeEpisodeId ? buildTvmazeEpisodeUrl(resolvedTvmazeEpisodeId) : null,
      matchedBy: primary.matchedBy,
    };
  }

  const resolvedMyshowsId = pickFirst(primary, sorted, [
    (c) => c.myshowsId,
    (c) => c.parentMyshowsId,
    (c) => c.childMyshowsId,
  ]);

  let crunchyrollId: string | null = null;
  let crunchyrollUrl: string | null = null;
  const directSeriesId = pickFirst(primary, sorted, [
    (c) => c.crunchyrollSeries,
    (c) => c.parentCrunchyrollSeries,
  ]);
  if (directSeriesId) {
    crunchyrollId = directSeriesId;
    crunchyrollUrl = buildCrunchyrollSeriesUrl(directSeriesId);
  } else {
    const legacyId = pickFirst(primary, sorted, [(c) => c.crunchyrollLegacy]);
    if (legacyId) {
      crunchyrollId = legacyId;
      crunchyrollUrl = buildCrunchyrollLegacyUrl(legacyId);
    }
  }

  let disneyPlusId: string | null = null;
  let disneyPlusUrl: string | null = null;
  const resolvedDisneyPlusBrowse = pickFirst(primary, sorted, [
    (c) => c.disneyPlusBrowse,
    (c) => c.parentDisneyPlusBrowse,
    (c) => c.childDisneyPlusBrowse,
  ]);
  if (resolvedDisneyPlusBrowse) {
    disneyPlusId = resolvedDisneyPlusBrowse;
    disneyPlusUrl = buildDisneyPlusBrowseUrl(resolvedDisneyPlusBrowse);
  } else {
    const resolvedDisneyPlusSeries = pickFirst(primary, sorted, [
      (c) => c.disneyPlusSeries,
      (c) => c.parentDisneyPlusSeries,
    ]);
    if (resolvedDisneyPlusSeries) {
      disneyPlusId = resolvedDisneyPlusSeries;
      disneyPlusUrl = buildDisneyPlusSeriesUrl(resolvedDisneyPlusSeries);
    } else {
      const resolvedDisneyPlusMovie = pickFirst(primary, sorted, [
        (c) => c.disneyPlusMovie,
        (c) => c.parentDisneyPlusMovie,
      ]);
      if (resolvedDisneyPlusMovie) {
        disneyPlusId = resolvedDisneyPlusMovie;
        disneyPlusUrl = buildDisneyPlusMovieUrl(resolvedDisneyPlusMovie);
      }
    }
  }

  const resolvedOkkoMovieId = pickFirst(primary, sorted, [
    (c) => c.okkoMovie,
    (c) => c.parentOkkoMovie,
    (c) => c.childOkkoMovie,
  ]);

  const resolvedPlexId = pickFirst(primary, sorted, [
    (c) => c.plexId,
    (c) => c.parentPlexId,
    (c) => c.childPlexId,
  ]);

  const resolvedImdbId = pickFirst(primary, sorted, [
    (c) => c.imdbId,
    (c) => c.parentImdbId,
    (c) => c.childImdbId,
  ]);

  const resolvedKinopoiskId = pickFirst(primary, sorted, [
    (c) => c.kinopoiskId,
    (c) => c.parentKinopoiskId,
    (c) => c.childKinopoiskId,
  ]);

  let tmdbId: string | null = null;
  let tmdbUrl: string | null = null;
  const tmdbMatch = pickFirst<{ id: string; kind: 'tv' | 'movie' }>(primary, sorted, [
    (c) => (c.tmdbTvId ? { id: c.tmdbTvId, kind: 'tv' } : null),
    (c) => (c.tmdbMovieId ? { id: c.tmdbMovieId, kind: 'movie' } : null),
    (c) => (c.parentTmdbTvId ? { id: c.parentTmdbTvId, kind: 'tv' } : null),
    (c) => (c.parentTmdbMovieId ? { id: c.parentTmdbMovieId, kind: 'movie' } : null),
    (c) => (c.childTmdbTvId ? { id: c.childTmdbTvId, kind: 'tv' } : null),
    (c) => (c.childTmdbMovieId ? { id: c.childTmdbMovieId, kind: 'movie' } : null),
  ]);
  if (tmdbMatch) {
    tmdbId = tmdbMatch.id;
    tmdbUrl =
      tmdbMatch.kind === 'tv' ? buildTmdbTvUrl(tmdbMatch.id) : buildTmdbMovieUrl(tmdbMatch.id);
  }

  const resolvedTraktId = pickFirst(primary, sorted, [
    (c) => c.traktId,
    (c) => c.parentTraktId,
    (c) => c.childTraktId,
  ]);

  const resolvedTraktMovieId = pickFirst(primary, sorted, [
    (c) => c.traktMovieId,
    (c) => c.parentTraktMovieId,
    (c) => c.childTraktMovieId,
  ]);

  const resolvedTraktUrl = resolvedTraktId
    ? buildTraktUrl(resolvedTraktId)
    : resolvedTraktMovieId
      ? buildTraktMovieUrl(resolvedTraktMovieId)
      : null;

  const resolvedLetterboxdId = pickFirst(primary, sorted, [
    (c) => c.letterboxdId,
    (c) => c.parentLetterboxdId,
    (c) => c.childLetterboxdId,
  ]);

  const resolvedRottenTomatoesId = pickFirst(primary, sorted, [
    (c) => c.rottenTomatoesId,
    (c) => c.parentRottenTomatoesId,
    (c) => c.childRottenTomatoesId,
  ]);

  const resolvedMetacriticId = pickFirst(primary, sorted, [
    (c) => c.metacriticId,
    (c) => c.parentMetacriticId,
    (c) => c.childMetacriticId,
  ]);

  const resolvedTvGuideId = pickFirst(primary, sorted, [
    (c) => c.tvGuideId,
    (c) => c.parentTvGuideId,
    (c) => c.childTvGuideId,
  ]);

  const resolvedTvGuideMovieId = pickFirst(primary, sorted, [
    (c) => c.tvGuideMovieId,
    (c) => c.parentTvGuideMovieId,
    (c) => c.childTvGuideMovieId,
  ]);

  const tvGuideMatch = pickFirst<{ id: string; kind: 'tv' | 'movie' }>(primary, sorted, [
    (c) => (c.tvGuideId ? { id: c.tvGuideId, kind: 'tv' } : null),
    (c) => (c.tvGuideMovieId ? { id: c.tvGuideMovieId, kind: 'movie' } : null),
    (c) => (c.parentTvGuideId ? { id: c.parentTvGuideId, kind: 'tv' } : null),
    (c) => (c.parentTvGuideMovieId ? { id: c.parentTvGuideMovieId, kind: 'movie' } : null),
    (c) => (c.childTvGuideId ? { id: c.childTvGuideId, kind: 'tv' } : null),
    (c) => (c.childTvGuideMovieId ? { id: c.childTvGuideMovieId, kind: 'movie' } : null),
  ]);
  const resolvedTvGuideUrl = tvGuideMatch
    ? tvGuideMatch.kind === 'tv'
      ? buildTvGuideUrl(tvGuideMatch.id)
      : buildTvGuideMovieUrl(tvGuideMatch.id)
    : null;

  const resolvedTvmazeShowId = pickFirst(primary, sorted, [
    (c) => c.tvmazeShowId,
    (c) => c.parentTvmazeShowId,
    (c) => c.childTvmazeShowId,
  ]);

  const resolvedMalId = pickFirst(primary, sorted, [
    (c) => c.malId,
    (c) => c.parentMalId,
    (c) => c.childMalId,
  ]);

  return {
    entityKind: 'title',
    wikidataId: primary.qid,
    wikidataUrl: buildWikidataEntityUrl(primary.qid),
    myshowsId: resolvedMyshowsId,
    myshowsUrl: resolvedMyshowsId ? buildMyShowsUrl(resolvedMyshowsId) : null,
    crunchyrollId,
    crunchyrollUrl,
    disneyPlusId,
    disneyPlusUrl,
    okkoId: resolvedOkkoMovieId,
    okkoUrl: resolvedOkkoMovieId ? buildOkkoMovieUrl(resolvedOkkoMovieId) : null,
    plexId: resolvedPlexId,
    plexUrl: resolvedPlexId ? buildPlexUrl(resolvedPlexId) : null,
    imdbId: resolvedImdbId,
    imdbUrl: resolvedImdbId ? buildImdbUrl(resolvedImdbId) : null,
    kinopoiskId: resolvedKinopoiskId,
    kinopoiskUrl: resolvedKinopoiskId ? buildKinopoiskUrl(resolvedKinopoiskId) : null,
    tmdbId,
    tmdbUrl,
    traktId: resolvedTraktId,
    traktMovieId: resolvedTraktMovieId,
    traktUrl: resolvedTraktUrl,
    letterboxdId: resolvedLetterboxdId,
    letterboxdUrl: resolvedLetterboxdId ? buildLetterboxdUrl(resolvedLetterboxdId) : null,
    rottenTomatoesId: resolvedRottenTomatoesId,
    rottenTomatoesUrl: resolvedRottenTomatoesId
      ? buildRottenTomatoesUrl(resolvedRottenTomatoesId)
      : null,
    metacriticId: resolvedMetacriticId,
    metacriticUrl: resolvedMetacriticId ? buildMetacriticUrl(resolvedMetacriticId) : null,
    tvGuideId: resolvedTvGuideId,
    tvGuideMovieId: resolvedTvGuideMovieId,
    tvGuideUrl: resolvedTvGuideUrl,
    tvmazeId: resolvedTvmazeShowId,
    tvmazeUrl: resolvedTvmazeShowId ? buildTvmazeShowUrl(resolvedTvmazeShowId) : null,
    malId: resolvedMalId,
    malUrl: resolvedMalId ? buildMalUrl(resolvedMalId) : null,
    matchedBy: primary.matchedBy,
  };
}

export function buildExtraFilmSitesSparqlQuery(
  wikidataId: string,
  extraSiteIds: readonly string[],
): string | null {
  const qid = wikidataId.trim().toUpperCase();
  if (!/^Q\d+$/.test(qid)) return null;

  const normalizedExtra = normalizeExtraSiteIds(extraSiteIds);
  if (normalizedExtra.length === 0) return null;

  const propSet = new Set<string>();
  for (const siteId of normalizedExtra) {
    const site = getExtraFilmSite(siteId);
    if (!site) continue;
    for (const propDef of site.properties) {
      if (/^P\d+$/.test(propDef.property)) {
        propSet.add(`wdt:${propDef.property}`);
      }
    }
  }
  if (propSet.size === 0) return null;

  const valuesList = [...propSet].join(' ');
  return [
    'PREFIX wd: <http://www.wikidata.org/entity/>',
    'PREFIX wdt: <http://www.wikidata.org/prop/direct/>',
    'SELECT ?level ?prop ?val WHERE {',
    `  VALUES ?prop { ${valuesList} }`,
    '  {',
    `    wd:${qid} ?prop ?val .`,
    '    BIND("0:direct" AS ?level)',
    '  }',
    '  UNION',
    '  {',
    `    { wd:${qid} wdt:P361 ?parent . } UNION { wd:${qid} wdt:P179 ?parent . }`,
    '    ?parent ?prop ?val .',
    '    BIND("1:parent" AS ?level)',
    '  }',
    '  UNION',
    '  {',
    `    { ?part wdt:P361 wd:${qid} . } UNION { ?part wdt:P179 wd:${qid} . }`,
    '    ?part ?prop ?val .',
    '    BIND("2:child" AS ?level)',
    '  }',
    '}',
    'ORDER BY ?level',
    'LIMIT 500',
  ].join('\n');
}

function extractPid(propUri: string | undefined): string | null {
  if (!propUri) return null;
  const match = propUri.match(/\/(P\d+)$/);
  return match?.[1] ?? null;
}

function parseLevelPriority(level: string | undefined): number {
  if (!level) return 3;
  if (level.startsWith('0:')) return 0;
  if (level.startsWith('1:')) return 1;
  if (level.startsWith('2:')) return 2;
  return 3;
}

export function parseExtraFilmSitesSparqlResponse(
  response: SparqlJsonResponse,
  extraSiteIds: readonly string[],
): Record<string, ExtraSiteLink> {
  const bindings = response?.results?.bindings;
  if (!Array.isArray(bindings)) {
    throw new Error('Malformed SPARQL response: missing results.bindings');
  }

  const normalizedExtra = normalizeExtraSiteIds(extraSiteIds);
  if (normalizedExtra.length === 0 || bindings.length === 0) {
    return {};
  }

  // Group raw values by property ID and level (0=direct, 1=parent, 2=child)
  const valuesByProp = new Map<string, Array<{ level: number; val: string }>>();
  for (const row of bindings) {
    const pid = extractPid(row.prop?.value);
    const rawVal = row.val?.value?.trim();
    if (!pid || !rawVal) continue;
    const level = parseLevelPriority(row.level?.value);
    let bucket = valuesByProp.get(pid);
    if (!bucket) {
      bucket = [];
      valuesByProp.set(pid, bucket);
    }
    bucket.push({ level, val: rawVal });
  }

  const links: Record<string, ExtraSiteLink> = {};
  for (const siteId of normalizedExtra) {
    const site = getExtraFilmSite(siteId);
    if (!site) continue;

    // Pick best (level, propIndex) match so direct item properties always beat parent/child,
    // and primary property beats fallback property at the same level.
    let best: { level: number; propIndex: number; link: ExtraSiteLink } | null = null;
    for (let propIndex = 0; propIndex < site.properties.length; propIndex++) {
      const propDef = site.properties[propIndex]!;
      const candidates = valuesByProp.get(propDef.property);
      if (!candidates) continue;
      for (const candidate of candidates) {
        if (
          best &&
          (candidate.level > best.level ||
            (candidate.level === best.level && propIndex >= best.propIndex))
        ) {
          continue;
        }
        const url = formatFilmSiteUrl(propDef.urlTemplate, candidate.val);
        if (!url) continue;
        best = {
          level: candidate.level,
          propIndex,
          link: { id: candidate.val, url, property: propDef.property },
        };
      }
    }
    if (best) {
      links[siteId] = best.link;
    }
  }

  return links;
}

async function executeQLeverSparql(
  query: string,
  fetchImpl: typeof fetch,
  signal: AbortSignal,
): Promise<SparqlJsonResponse> {
  const response = await fetchImpl(QLEVER_SPARQL_ENDPOINT, {
    method: 'POST',
    headers: {
      Accept: 'application/sparql-results+json',
      'Content-Type': 'application/sparql-query; charset=utf-8',
    },
    body: query,
    signal,
  });

  if (!response.ok) {
    throw new Error(`QLever HTTP ${response.status}: ${response.statusText}`);
  }

  return (await response.json()) as SparqlJsonResponse;
}

export async function queryWikidataQLever(
  ids: ExternalIds,
  fetchImpl: typeof fetch = fetch,
  timeoutMs = 15_000,
  extraSiteIds?: readonly string[],
): Promise<WikidataLookupResult> {
  const entityKind = resolveEntityKind(ids);
  const query = buildSparqlQuery(ids);
  if (!query) {
    return { ...EMPTY_LOOKUP_RESULT, entityKind };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const json = await executeQLeverSparql(query, fetchImpl, controller.signal);
    const result = parseSparqlResponse(json, entityKind);

    const normalizedExtra = entityKind === 'title' ? normalizeExtraSiteIds(extraSiteIds) : [];
    if (result.wikidataId && normalizedExtra.length > 0) {
      const extraQuery = buildExtraFilmSitesSparqlQuery(result.wikidataId, normalizedExtra);
      if (extraQuery) {
        const extraJson = await executeQLeverSparql(extraQuery, fetchImpl, controller.signal);
        const extraLinks = parseExtraFilmSitesSparqlResponse(extraJson, normalizedExtra);
        if (Object.keys(extraLinks).length > 0) {
          result.extraLinks = extraLinks;
        }
      }
    }

    return result;
  } finally {
    clearTimeout(timer);
  }
}
