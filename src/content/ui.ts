import {
  DEFAULT_LANGUAGE,
  formatMatchSourceLabel,
  t,
  type Language,
} from '../shared/i18n.ts';
import {
  DEFAULT_ENABLED_SITES,
  DEFAULT_SHOW_MISSING_LINKS,
  getSiteLabel,
  getSitesForHost,
  isCinemaSite,
  isSiteSupportedForEntityKind,
  type HostSiteId,
  type SiteId,
} from '../shared/settings.ts';
import type { EntityKind, EpisodePosition, WikidataLookupResult } from '../shared/types.ts';
import {
  buildCrunchyrollSearchUrl,
  buildDisneyPlusSearchUrl,
  buildImdbSearchUrl,
  buildKinopoiskEpisodeUrl,
  buildKinopoiskSearchUrl,
  buildLetterboxdSearchUrl,
  buildMalSearchUrl,
  buildMetacriticSearchUrl,
  buildMetacriticSeasonUrl,
  buildMyShowsSearchUrl,
  buildOkkoSearchUrl,
  buildPlexSearchUrl,
  buildRottenTomatoesEpisodeUrl,
  buildRottenTomatoesSearchUrl,
  buildRottenTomatoesSeasonUrl,
  buildTmdbSearchUrl,
  buildTmdbTvEpisodeByNumberUrl,
  buildTmdbTvSeasonByNumberUrl,
  buildTraktEpisodeUrl,
  buildTraktSearchUrl,
  buildTraktSeasonUrl,
  buildTvGuideSearchUrl,
  buildTvmazeSearchUrl,
  buildWikidataSearchUrl,
} from '../shared/urls.ts';
import type { CrunchyrollInjectionTarget } from './crunchyroll.ts';
import type { DisneyPlusInjectionTarget } from './disneyplus.ts';
import type { ImdbInjectionTarget } from './imdb.ts';
import {
  isKinopoiskDarkSurface,
  type KinopoiskInjectionTarget,
} from './kinopoisk.ts';
import type { OkkoInjectionTarget } from './okko.ts';
import type { LetterboxdInjectionTarget } from './letterboxd.ts';
import type { MetacriticInjectionTarget } from './metacritic.ts';
import type { PlexInjectionTarget } from './plex.ts';
import type { RottenTomatoesInjectionTarget } from './rottentomatoes.ts';
import type { TmdbInjectionTarget } from './tmdb.ts';
import {
  isTraktDarkSurface,
  type TraktInjectionTarget,
} from './trakt.ts';
import type { TvGuideInjectionTarget, TvGuidePageKind } from './tvguide.ts';
import {
  isTvmazeDarkSurface,
  type TvmazeInjectionTarget,
} from './tvmaze.ts';
import {
  findNativeTabPanels,
  findNextNativeElementSibling,
  type MyShowsTabsTarget,
} from './myshows.ts';
import {
  createCrunchyrollIcon,
  createDisneyPlusIcon,
  createImdbIcon,
  createKinopoiskIcon,
  createLetterboxdIcon,
  createMalIcon,
  createMetacriticIcon,
  createMyShowsIcon,
  createOkkoIcon,
  createPlexIcon,
  createRottenTomatoesIcon,
  createTmdbIcon,
  createTraktIcon,
  createTvGuideIcon,
  createTvmazeIcon,
  createWikidataIcon,
} from './icons.ts';
import { applyShadowLinksStyles } from './shadow-styles.ts';

export interface LinkDescriptor {
  kind: SiteId;
  href: string;
  title: string;
  ariaLabel: string;
  isMissing: boolean;
}

function buildWikidataLinkedDescriptor(
  result: WikidataLookupResult,
  isLinked: boolean,
  hostLinkFull: string,
  hostLinkShort: string,
  language: Language,
): LinkDescriptor {
  const id = result.wikidataId!;
  return {
    kind: 'wikidata',
    href: result.wikidataUrl!,
    title: isLinked
      ? t('ui.wikidata.title', language, { id })
      : t('ui.wikidata.unlinkedTitle', language, {
          id,
          source: formatMatchSourceLabel(result.matchedBy, language),
          hostLink: hostLinkFull,
        }),
    ariaLabel: isLinked
      ? t('ui.wikidata.ariaLabel', language, { id })
      : t('ui.wikidata.unlinkedAriaLabel', language, {
          id,
          hostLinkShort,
        }),
    isMissing: !isLinked,
  };
}

function buildStandardSiteDescriptor(
  site: Exclude<SiteId, 'wikidata'>,
  directUrl: string | null,
  searchUrl: string,
  options: {
    searchTitle: string;
    showMissingLinks: boolean;
    allowMissingSearch?: boolean;
    language: Language;
  },
): LinkDescriptor | null {
  const { searchTitle, showMissingLinks, allowMissingSearch = true, language } = options;
  const siteName = getSiteLabel(site, language);
  const sitePrepositional =
    site === 'kinopoisk' ? t('site.kinopoisk.prepositional', language) : siteName;
  const siteDative = site === 'kinopoisk' ? t('site.kinopoisk.dative', language) : siteName;

  if (directUrl) {
    return {
      kind: site,
      href: directUrl,
      title: siteName,
      ariaLabel: t('ui.site.openOn', language, { site: sitePrepositional }),
      isMissing: false,
    };
  }

  if (!showMissingLinks || !allowMissingSearch) {
    return null;
  }

  return {
    kind: site,
    href: searchUrl,
    title: searchTitle
      ? t(
          site === 'disneyplus' ? 'ui.site.notLinkedOpenSearch' : 'ui.site.notLinkedSearch',
          language,
          { site: siteDative, query: searchTitle },
        )
      : t('ui.site.searchOn', language, { site: sitePrepositional }),
    ariaLabel: t('ui.site.searchOn', language, { site: sitePrepositional }),
    isMissing: true,
  };
}

function buildInferredSeasonDescriptor(
  site: Exclude<SiteId, 'wikidata'>,
  inferredUrl: string,
  seasonNumber: number,
  language: Language,
): LinkDescriptor {
  const siteName = getSiteLabel(site, language);
  const sitePrepositional =
    site === 'kinopoisk' ? t('site.kinopoisk.prepositional', language) : siteName;
  return {
    kind: site,
    href: inferredUrl,
    title: t('ui.site.inferredSeason', language, {
      site: siteName,
      season: seasonNumber,
    }),
    ariaLabel: t('ui.site.openOn', language, { site: sitePrepositional }),
    isMissing: true,
  };
}

function buildInferredEpisodeDescriptor(
  site: Exclude<SiteId, 'wikidata'>,
  inferredUrl: string,
  episodePosition: EpisodePosition,
  language: Language,
): LinkDescriptor {
  const siteName = getSiteLabel(site, language);
  const sitePrepositional =
    site === 'kinopoisk' ? t('site.kinopoisk.prepositional', language) : siteName;
  const episodeCode = `S${episodePosition.seasonNumber}E${episodePosition.episodeNumber}`;
  return {
    kind: site,
    href: inferredUrl,
    title: t('ui.site.inferredEpisode', language, {
      site: siteName,
      episode: episodeCode,
    }),
    ariaLabel: t('ui.site.openOn', language, { site: sitePrepositional }),
    isMissing: true,
  };
}

function buildDescriptorForSite(
  site: SiteId,
  result: WikidataLookupResult,
  options: {
    host: HostSiteId;
    entityKind?: EntityKind;
    seasonNumber?: number | null;
    episodePosition?: EpisodePosition | null;
    parentSeriesResult?: WikidataLookupResult | null;
    isAnime: boolean;
    searchTitle: string;
    currentId?: string;
    parentId?: string;
    tvGuideKind?: TvGuidePageKind;
    showMissingLinks: boolean;
    language: Language;
  },
): LinkDescriptor | null {
  const {
    host,
    seasonNumber,
    episodePosition,
    parentSeriesResult,
    isAnime,
    searchTitle,
    currentId,
    parentId,
    tvGuideKind,
    showMissingLinks,
    language,
  } = options;
  const entityKind = options.entityKind ?? result.entityKind ?? 'title';

  if (!isSiteSupportedForEntityKind(site, entityKind)) {
    return null;
  }

  switch (site) {
    case 'wikidata': {
      if (result.wikidataUrl && result.wikidataId) {
        if (host === 'myshows') {
          const isLinked =
            result.matchedBy === 'myshows' ||
            Boolean(currentId && result.myshowsId === currentId);
          return buildWikidataLinkedDescriptor(
            result,
            isLinked,
            'MyShows (P12035)',
            'P12035',
            language,
          );
        }

        if (host === 'disneyplus') {
          const isLinked =
            result.matchedBy === 'disneyPlus' ||
            Boolean(currentId && result.disneyPlusId?.toLowerCase() === currentId.toLowerCase());
          return buildWikidataLinkedDescriptor(
            result,
            isLinked,
            'Disney+ (P13902)',
            'P13902',
            language,
          );
        }

        if (host === 'okko') {
          const isLinked =
            result.matchedBy === 'okkoMovie' ||
            Boolean(currentId && result.okkoId?.toLowerCase() === currentId.toLowerCase());
          return buildWikidataLinkedDescriptor(
            result,
            isLinked,
            'Okko (P14727)',
            'P14727',
            language,
          );
        }

        if (host === 'plex') {
          const isLinked =
            result.matchedBy === 'plex' ||
            result.matchedBy === 'plexParent' ||
            Boolean(currentId && result.plexId?.toLowerCase() === currentId.toLowerCase()) ||
            Boolean(parentId && result.plexId?.toLowerCase() === parentId.toLowerCase());
          return buildWikidataLinkedDescriptor(
            result,
            isLinked,
            'Plex (P11460)',
            'P11460',
            language,
          );
        }

        if (host === 'imdb') {
          const isLinked =
            result.matchedBy === 'imdb' ||
            Boolean(currentId && result.imdbId?.toLowerCase() === currentId.toLowerCase());
          return buildWikidataLinkedDescriptor(result, isLinked, 'IMDb (P345)', 'P345', language);
        }

        if (host === 'kinopoisk') {
          const isLinked =
            result.matchedBy === 'kinopoisk' ||
            Boolean(currentId && result.kinopoiskId === currentId);
          return buildWikidataLinkedDescriptor(
            result,
            isLinked,
            `${t('site.kinopoisk.genitive', language)} (P2603)`,
            'P2603',
            language,
          );
        }

        if (host === 'tmdb') {
          const isLinked =
            result.matchedBy === 'tmdbMovie' ||
            result.matchedBy === 'tmdbTv' ||
            Boolean(currentId && result.tmdbId === currentId);
          return buildWikidataLinkedDescriptor(
            result,
            isLinked,
            'TMDB (P4947/P4983)',
            'TMDB',
            language,
          );
        }

        if (host === 'trakt') {
          const isLinked =
            result.matchedBy === 'trakt' ||
            result.matchedBy === 'traktMovie' ||
            Boolean(currentId && result.traktId?.toLowerCase() === currentId.toLowerCase()) ||
            Boolean(parentId && result.traktMovieId === parentId);
          return buildWikidataLinkedDescriptor(
            result,
            isLinked,
            'Trakt.tv (P8013/P12492)',
            'Trakt.tv',
            language,
          );
        }

        if (host === 'letterboxd') {
          const isLinked =
            result.matchedBy === 'letterboxd' ||
            Boolean(currentId && result.letterboxdId?.toLowerCase() === currentId.toLowerCase());
          return buildWikidataLinkedDescriptor(
            result,
            isLinked,
            'Letterboxd (P6127)',
            'Letterboxd (P6127)',
            language,
          );
        }

        if (host === 'rottentomatoes') {
          const isLinked =
            result.matchedBy === 'rottenTomatoes' ||
            Boolean(
              currentId && result.rottenTomatoesId?.toLowerCase() === currentId.toLowerCase(),
            );
          return buildWikidataLinkedDescriptor(
            result,
            isLinked,
            'Rotten Tomatoes (P1258)',
            'Rotten Tomatoes (P1258)',
            language,
          );
        }

        if (host === 'metacritic') {
          const isLinked =
            result.matchedBy === 'metacritic' ||
            Boolean(currentId && result.metacriticId?.toLowerCase() === currentId.toLowerCase());
          return buildWikidataLinkedDescriptor(
            result,
            isLinked,
            'Metacritic (P1712)',
            'Metacritic (P1712)',
            language,
          );
        }

        if (host === 'tvguide') {
          if (tvGuideKind === 'movie') {
            const isLinked =
              result.matchedBy === 'tvGuideMovie' ||
              Boolean(currentId && result.tvGuideMovieId === currentId);
            return buildWikidataLinkedDescriptor(
              result,
              isLinked,
              'TV Guide (P14552)',
              'TV Guide (P14552)',
              language,
            );
          }
          const isLinked =
            result.matchedBy === 'tvGuide' ||
            Boolean(currentId && result.tvGuideId === currentId);
          return buildWikidataLinkedDescriptor(
            result,
            isLinked,
            'TV Guide (P3804)',
            'TV Guide (P3804)',
            language,
          );
        }

        if (host === 'tvmaze') {
          const expectedSource =
            entityKind === 'season'
              ? 'tvmazeSeason'
              : entityKind === 'episode'
                ? 'tvmazeEpisode'
                : 'tvmazeShow';
          const propLabel =
            entityKind === 'season'
              ? 'TVmaze (P10669)'
              : entityKind === 'episode'
                ? 'TVmaze (P11294)'
                : 'TVmaze (P8600)';
          const isLinked =
            result.matchedBy === expectedSource ||
            Boolean(currentId && result.tvmazeId === currentId);
          return buildWikidataLinkedDescriptor(result, isLinked, propLabel, propLabel, language);
        }

        const isLinked =
          result.matchedBy === 'crunchyroll' ||
          Boolean(currentId && result.crunchyrollId?.toUpperCase() === currentId.toUpperCase());
        return buildWikidataLinkedDescriptor(
          result,
          isLinked,
          'Crunchyroll (P11330)',
          'P11330',
          language,
        );
      }

      if (!showMissingLinks) {
        return null;
      }

      return {
        kind: 'wikidata',
        href: buildWikidataSearchUrl(searchTitle),
        title: searchTitle
          ? t('ui.wikidata.missingTitle', language, { query: searchTitle })
          : t('ui.wikidata.searchLabel', language),
        ariaLabel: t('ui.wikidata.searchLabel', language),
        isMissing: true,
      };
    }

    case 'myshows':
      return buildStandardSiteDescriptor(
        'myshows',
        result.myshowsUrl,
        buildMyShowsSearchUrl(searchTitle),
        { searchTitle, showMissingLinks, language },
      );

    case 'crunchyroll':
      return buildStandardSiteDescriptor(
        'crunchyroll',
        result.crunchyrollUrl,
        buildCrunchyrollSearchUrl(searchTitle),
        {
          searchTitle,
          showMissingLinks,
          allowMissingSearch: !isCinemaSite(host) && isAnime,
          language,
        },
      );

    case 'disneyplus':
      return buildStandardSiteDescriptor(
        'disneyplus',
        result.disneyPlusUrl,
        buildDisneyPlusSearchUrl(),
        {
          searchTitle,
          showMissingLinks,
          allowMissingSearch: !isCinemaSite(host),
          language,
        },
      );

    case 'okko':
      return buildStandardSiteDescriptor(
        'okko',
        result.okkoUrl,
        buildOkkoSearchUrl(searchTitle),
        {
          searchTitle,
          showMissingLinks,
          allowMissingSearch: !isCinemaSite(host),
          language,
        },
      );

    case 'plex':
      return buildStandardSiteDescriptor(
        'plex',
        result.plexUrl,
        buildPlexSearchUrl(searchTitle),
        {
          searchTitle,
          showMissingLinks,
          allowMissingSearch: !isCinemaSite(host),
          language,
        },
      );

    case 'imdb':
      return buildStandardSiteDescriptor(
        'imdb',
        result.imdbUrl,
        buildImdbSearchUrl(searchTitle),
        { searchTitle, showMissingLinks, language },
      );

    case 'kinopoisk': {
      if (entityKind === 'episode') {
        if (episodePosition && parentSeriesResult?.kinopoiskId) {
          const inferredUrl = buildKinopoiskEpisodeUrl(
            parentSeriesResult.kinopoiskId,
            episodePosition.seasonNumber,
            episodePosition.episodeNumber,
          );
          if (inferredUrl) {
            return buildInferredEpisodeDescriptor('kinopoisk', inferredUrl, episodePosition, language);
          }
        }
        return null;
      }
      return buildStandardSiteDescriptor(
        'kinopoisk',
        result.kinopoiskUrl,
        buildKinopoiskSearchUrl(searchTitle),
        { searchTitle, showMissingLinks, language },
      );
    }

    case 'tmdb': {
      if (!result.tmdbUrl && parentSeriesResult?.tmdbId && parentSeriesResult.tmdbUrl?.includes('/tv/')) {
        if (entityKind === 'season' && seasonNumber) {
          const inferredUrl = buildTmdbTvSeasonByNumberUrl(parentSeriesResult.tmdbId, seasonNumber);
          if (inferredUrl) {
            return buildInferredSeasonDescriptor('tmdb', inferredUrl, seasonNumber, language);
          }
        }
        if (entityKind === 'episode' && episodePosition) {
          const inferredUrl = buildTmdbTvEpisodeByNumberUrl(
            parentSeriesResult.tmdbId,
            episodePosition.seasonNumber,
            episodePosition.episodeNumber,
          );
          if (inferredUrl) {
            return buildInferredEpisodeDescriptor('tmdb', inferredUrl, episodePosition, language);
          }
        }
      }
      return buildStandardSiteDescriptor(
        'tmdb',
        result.tmdbUrl,
        buildTmdbSearchUrl(searchTitle),
        { searchTitle, showMissingLinks, language },
      );
    }

    case 'trakt': {
      if (!result.traktUrl && parentSeriesResult?.traktId) {
        if (entityKind === 'season' && seasonNumber) {
          const inferredUrl = buildTraktSeasonUrl(parentSeriesResult.traktId, seasonNumber);
          if (inferredUrl) {
            return buildInferredSeasonDescriptor('trakt', inferredUrl, seasonNumber, language);
          }
        }
        if (entityKind === 'episode' && episodePosition) {
          const inferredUrl = buildTraktEpisodeUrl(
            parentSeriesResult.traktId,
            episodePosition.seasonNumber,
            episodePosition.episodeNumber,
          );
          if (inferredUrl) {
            return buildInferredEpisodeDescriptor('trakt', inferredUrl, episodePosition, language);
          }
        }
      }
      return buildStandardSiteDescriptor(
        'trakt',
        result.traktUrl,
        buildTraktSearchUrl(searchTitle),
        { searchTitle, showMissingLinks, language },
      );
    }

    case 'letterboxd':
      return buildStandardSiteDescriptor(
        'letterboxd',
        result.letterboxdUrl,
        buildLetterboxdSearchUrl(searchTitle),
        { searchTitle, showMissingLinks, language },
      );

    case 'rottentomatoes': {
      if (!result.rottenTomatoesUrl && parentSeriesResult?.rottenTomatoesId) {
        if (entityKind === 'season' && seasonNumber) {
          const inferredUrl = buildRottenTomatoesSeasonUrl(
            parentSeriesResult.rottenTomatoesId,
            seasonNumber,
          );
          if (inferredUrl) {
            return buildInferredSeasonDescriptor(
              'rottentomatoes',
              inferredUrl,
              seasonNumber,
              language,
            );
          }
        }
        if (entityKind === 'episode' && episodePosition) {
          const inferredUrl = buildRottenTomatoesEpisodeUrl(
            parentSeriesResult.rottenTomatoesId,
            episodePosition.seasonNumber,
            episodePosition.episodeNumber,
          );
          if (inferredUrl) {
            return buildInferredEpisodeDescriptor(
              'rottentomatoes',
              inferredUrl,
              episodePosition,
              language,
            );
          }
        }
      }
      return buildStandardSiteDescriptor(
        'rottentomatoes',
        result.rottenTomatoesUrl,
        buildRottenTomatoesSearchUrl(searchTitle),
        { searchTitle, showMissingLinks, language },
      );
    }

    case 'metacritic': {
      if (
        entityKind === 'season' &&
        !result.metacriticUrl &&
        seasonNumber &&
        parentSeriesResult?.metacriticId
      ) {
        const inferredUrl = buildMetacriticSeasonUrl(parentSeriesResult.metacriticId, seasonNumber);
        if (inferredUrl) {
          return buildInferredSeasonDescriptor('metacritic', inferredUrl, seasonNumber, language);
        }
      }
      return buildStandardSiteDescriptor(
        'metacritic',
        result.metacriticUrl,
        buildMetacriticSearchUrl(searchTitle),
        { searchTitle, showMissingLinks, language },
      );
    }

    case 'tvguide':
      return buildStandardSiteDescriptor(
        'tvguide',
        result.tvGuideUrl,
        buildTvGuideSearchUrl(searchTitle),
        { searchTitle, showMissingLinks, language },
      );

    case 'tvmaze':
      return buildStandardSiteDescriptor(
        'tvmaze',
        result.tvmazeUrl,
        buildTvmazeSearchUrl(searchTitle),
        { searchTitle, showMissingLinks, language },
      );

    case 'mal':
      return buildStandardSiteDescriptor(
        'mal',
        result.malUrl,
        buildMalSearchUrl(searchTitle),
        {
          searchTitle,
          showMissingLinks,
          allowMissingSearch: host === 'crunchyroll' || isAnime,
          language,
        },
      );
  }
}

export function buildLinkDescriptors(
  result: WikidataLookupResult,
  options: {
    isAnime: boolean;
    searchTitle: string;
    enabledSites?: readonly SiteId[];
    currentId?: string;
    showMissingLinks?: boolean;
    language?: Language;
  },
): LinkDescriptor[] {
  const sites = getSitesForHost(options.enabledSites ?? DEFAULT_ENABLED_SITES, 'myshows');
  const showMissingLinks = options.showMissingLinks ?? DEFAULT_SHOW_MISSING_LINKS;
  const language = options.language ?? DEFAULT_LANGUAGE;
  const links: LinkDescriptor[] = [];

  for (const site of sites) {
    const descriptor = buildDescriptorForSite(site, result, {
      host: 'myshows',
      isAnime: options.isAnime,
      searchTitle: options.searchTitle,
      currentId: options.currentId,
      showMissingLinks,
      language,
    });
    if (descriptor) {
      links.push(descriptor);
    }
  }

  return links;
}

export function buildCrunchyrollLinkDescriptors(
  result: WikidataLookupResult,
  options: {
    searchTitle: string;
    enabledSites?: readonly SiteId[];
    currentId?: string;
    showMissingLinks?: boolean;
    language?: Language;
  },
): LinkDescriptor[] {
  const sites = getSitesForHost(options.enabledSites ?? DEFAULT_ENABLED_SITES, 'crunchyroll');
  const showMissingLinks = options.showMissingLinks ?? DEFAULT_SHOW_MISSING_LINKS;
  const language = options.language ?? DEFAULT_LANGUAGE;
  const links: LinkDescriptor[] = [];

  for (const site of sites) {
    const descriptor = buildDescriptorForSite(site, result, {
      host: 'crunchyroll',
      isAnime: true,
      searchTitle: options.searchTitle,
      currentId: options.currentId,
      showMissingLinks,
      language,
    });
    if (descriptor) {
      links.push(descriptor);
    }
  }

  return links;
}

export function buildDisneyPlusLinkDescriptors(
  result: WikidataLookupResult,
  options: {
    isAnime?: boolean;
    searchTitle: string;
    enabledSites?: readonly SiteId[];
    currentId?: string;
    showMissingLinks?: boolean;
    language?: Language;
  },
): LinkDescriptor[] {
  const sites = getSitesForHost(options.enabledSites ?? DEFAULT_ENABLED_SITES, 'disneyplus');
  const showMissingLinks = options.showMissingLinks ?? DEFAULT_SHOW_MISSING_LINKS;
  const language = options.language ?? DEFAULT_LANGUAGE;
  const links: LinkDescriptor[] = [];

  for (const site of sites) {
    const descriptor = buildDescriptorForSite(site, result, {
      host: 'disneyplus',
      isAnime: Boolean(options.isAnime),
      searchTitle: options.searchTitle,
      currentId: options.currentId,
      showMissingLinks,
      language,
    });
    if (descriptor) {
      links.push(descriptor);
    }
  }

  return links;
}

export function buildOkkoLinkDescriptors(
  result: WikidataLookupResult,
  options: {
    isAnime?: boolean;
    searchTitle: string;
    enabledSites?: readonly SiteId[];
    currentId?: string;
    showMissingLinks?: boolean;
    language?: Language;
  },
): LinkDescriptor[] {
  const sites = getSitesForHost(options.enabledSites ?? DEFAULT_ENABLED_SITES, 'okko');
  const showMissingLinks = options.showMissingLinks ?? DEFAULT_SHOW_MISSING_LINKS;
  const language = options.language ?? DEFAULT_LANGUAGE;
  const links: LinkDescriptor[] = [];

  for (const site of sites) {
    const descriptor = buildDescriptorForSite(site, result, {
      host: 'okko',
      isAnime: Boolean(options.isAnime),
      searchTitle: options.searchTitle,
      currentId: options.currentId,
      showMissingLinks,
      language,
    });
    if (descriptor) {
      links.push(descriptor);
    }
  }

  return links;
}

export function buildPlexLinkDescriptors(
  result: WikidataLookupResult,
  options: {
    isAnime?: boolean;
    searchTitle: string;
    enabledSites?: readonly SiteId[];
    currentId?: string;
    parentId?: string;
    showMissingLinks?: boolean;
    language?: Language;
  },
): LinkDescriptor[] {
  const sites = getSitesForHost(options.enabledSites ?? DEFAULT_ENABLED_SITES, 'plex');
  const showMissingLinks = options.showMissingLinks ?? DEFAULT_SHOW_MISSING_LINKS;
  const language = options.language ?? DEFAULT_LANGUAGE;
  const links: LinkDescriptor[] = [];

  for (const site of sites) {
    const descriptor = buildDescriptorForSite(site, result, {
      host: 'plex',
      isAnime: Boolean(options.isAnime),
      searchTitle: options.searchTitle,
      currentId: options.currentId,
      parentId: options.parentId,
      showMissingLinks,
      language,
    });
    if (descriptor) {
      links.push(descriptor);
    }
  }

  return links;
}

export function buildImdbLinkDescriptors(
  result: WikidataLookupResult,
  options: {
    isAnime?: boolean;
    searchTitle: string;
    enabledSites?: readonly SiteId[];
    currentId?: string;
    showMissingLinks?: boolean;
    language?: Language;
  },
): LinkDescriptor[] {
  const sites = getSitesForHost(options.enabledSites ?? DEFAULT_ENABLED_SITES, 'imdb');
  const showMissingLinks = options.showMissingLinks ?? DEFAULT_SHOW_MISSING_LINKS;
  const language = options.language ?? DEFAULT_LANGUAGE;
  const links: LinkDescriptor[] = [];

  for (const site of sites) {
    const descriptor = buildDescriptorForSite(site, result, {
      host: 'imdb',
      isAnime: Boolean(options.isAnime),
      searchTitle: options.searchTitle,
      currentId: options.currentId,
      showMissingLinks,
      language,
    });
    if (descriptor) {
      links.push(descriptor);
    }
  }

  return links;
}

export function buildKinopoiskLinkDescriptors(
  result: WikidataLookupResult,
  options: {
    isAnime?: boolean;
    searchTitle: string;
    enabledSites?: readonly SiteId[];
    currentId?: string;
    showMissingLinks?: boolean;
    language?: Language;
  },
): LinkDescriptor[] {
  const sites = getSitesForHost(options.enabledSites ?? DEFAULT_ENABLED_SITES, 'kinopoisk');
  const showMissingLinks = options.showMissingLinks ?? DEFAULT_SHOW_MISSING_LINKS;
  const language = options.language ?? DEFAULT_LANGUAGE;
  const links: LinkDescriptor[] = [];

  for (const site of sites) {
    const descriptor = buildDescriptorForSite(site, result, {
      host: 'kinopoisk',
      isAnime: Boolean(options.isAnime),
      searchTitle: options.searchTitle,
      currentId: options.currentId,
      showMissingLinks,
      language,
    });
    if (descriptor) {
      links.push(descriptor);
    }
  }

  return links;
}

export function buildTmdbLinkDescriptors(
  result: WikidataLookupResult,
  options: {
    isAnime?: boolean;
    searchTitle: string;
    enabledSites?: readonly SiteId[];
    currentId?: string;
    showMissingLinks?: boolean;
    language?: Language;
  },
): LinkDescriptor[] {
  const sites = getSitesForHost(options.enabledSites ?? DEFAULT_ENABLED_SITES, 'tmdb');
  const showMissingLinks = options.showMissingLinks ?? DEFAULT_SHOW_MISSING_LINKS;
  const language = options.language ?? DEFAULT_LANGUAGE;
  const links: LinkDescriptor[] = [];

  for (const site of sites) {
    const descriptor = buildDescriptorForSite(site, result, {
      host: 'tmdb',
      isAnime: Boolean(options.isAnime),
      searchTitle: options.searchTitle,
      currentId: options.currentId,
      showMissingLinks,
      language,
    });
    if (descriptor) {
      links.push(descriptor);
    }
  }

  return links;
}

export function buildTraktLinkDescriptors(
  result: WikidataLookupResult,
  options: {
    isAnime?: boolean;
    searchTitle: string;
    enabledSites?: readonly SiteId[];
    currentId?: string;
    currentMovieId?: string;
    showMissingLinks?: boolean;
    language?: Language;
  },
): LinkDescriptor[] {
  const sites = getSitesForHost(options.enabledSites ?? DEFAULT_ENABLED_SITES, 'trakt');
  const showMissingLinks = options.showMissingLinks ?? DEFAULT_SHOW_MISSING_LINKS;
  const language = options.language ?? DEFAULT_LANGUAGE;
  const links: LinkDescriptor[] = [];

  for (const site of sites) {
    const descriptor = buildDescriptorForSite(site, result, {
      host: 'trakt',
      isAnime: Boolean(options.isAnime),
      searchTitle: options.searchTitle,
      currentId: options.currentId,
      parentId: options.currentMovieId,
      showMissingLinks,
      language,
    });
    if (descriptor) {
      links.push(descriptor);
    }
  }

  return links;
}

export function buildLetterboxdLinkDescriptors(
  result: WikidataLookupResult,
  options: {
    isAnime?: boolean;
    searchTitle: string;
    enabledSites?: readonly SiteId[];
    currentId?: string;
    showMissingLinks?: boolean;
    language?: Language;
  },
): LinkDescriptor[] {
  const sites = getSitesForHost(options.enabledSites ?? DEFAULT_ENABLED_SITES, 'letterboxd');
  const showMissingLinks = options.showMissingLinks ?? DEFAULT_SHOW_MISSING_LINKS;
  const language = options.language ?? DEFAULT_LANGUAGE;
  const links: LinkDescriptor[] = [];

  for (const site of sites) {
    const descriptor = buildDescriptorForSite(site, result, {
      host: 'letterboxd',
      isAnime: Boolean(options.isAnime),
      searchTitle: options.searchTitle,
      currentId: options.currentId,
      showMissingLinks,
      language,
    });
    if (descriptor) {
      links.push(descriptor);
    }
  }

  return links;
}

export function buildRottenTomatoesLinkDescriptors(
  result: WikidataLookupResult,
  options: {
    isAnime?: boolean;
    searchTitle: string;
    enabledSites?: readonly SiteId[];
    currentId?: string;
    showMissingLinks?: boolean;
    language?: Language;
  },
): LinkDescriptor[] {
  const sites = getSitesForHost(options.enabledSites ?? DEFAULT_ENABLED_SITES, 'rottentomatoes');
  const showMissingLinks = options.showMissingLinks ?? DEFAULT_SHOW_MISSING_LINKS;
  const language = options.language ?? DEFAULT_LANGUAGE;
  const links: LinkDescriptor[] = [];

  for (const site of sites) {
    const descriptor = buildDescriptorForSite(site, result, {
      host: 'rottentomatoes',
      isAnime: Boolean(options.isAnime),
      searchTitle: options.searchTitle,
      currentId: options.currentId,
      showMissingLinks,
      language,
    });
    if (descriptor) {
      links.push(descriptor);
    }
  }

  return links;
}

export function buildMetacriticLinkDescriptors(
  result: WikidataLookupResult,
  options: {
    isAnime?: boolean;
    searchTitle: string;
    enabledSites?: readonly SiteId[];
    currentId?: string;
    showMissingLinks?: boolean;
    language?: Language;
  },
): LinkDescriptor[] {
  const sites = getSitesForHost(options.enabledSites ?? DEFAULT_ENABLED_SITES, 'metacritic');
  const showMissingLinks = options.showMissingLinks ?? DEFAULT_SHOW_MISSING_LINKS;
  const language = options.language ?? DEFAULT_LANGUAGE;
  const links: LinkDescriptor[] = [];

  for (const site of sites) {
    const descriptor = buildDescriptorForSite(site, result, {
      host: 'metacritic',
      isAnime: Boolean(options.isAnime),
      searchTitle: options.searchTitle,
      currentId: options.currentId,
      showMissingLinks,
      language,
    });
    if (descriptor) {
      links.push(descriptor);
    }
  }

  return links;
}

export function buildTvGuideLinkDescriptors(
  result: WikidataLookupResult,
  options: {
    kind?: TvGuidePageKind;
    isAnime?: boolean;
    searchTitle: string;
    enabledSites?: readonly SiteId[];
    currentId?: string;
    showMissingLinks?: boolean;
    language?: Language;
  },
): LinkDescriptor[] {
  const sites = getSitesForHost(options.enabledSites ?? DEFAULT_ENABLED_SITES, 'tvguide');
  const showMissingLinks = options.showMissingLinks ?? DEFAULT_SHOW_MISSING_LINKS;
  const language = options.language ?? DEFAULT_LANGUAGE;
  const links: LinkDescriptor[] = [];

  for (const site of sites) {
    const descriptor = buildDescriptorForSite(site, result, {
      host: 'tvguide',
      tvGuideKind: options.kind,
      isAnime: Boolean(options.isAnime),
      searchTitle: options.searchTitle,
      currentId: options.currentId,
      showMissingLinks,
      language,
    });
    if (descriptor) {
      links.push(descriptor);
    }
  }

  return links;
}

export function buildTvmazeLinkDescriptors(
  result: WikidataLookupResult,
  options: {
    entityKind?: EntityKind;
    seasonNumber?: number | null;
    episodePosition?: EpisodePosition | null;
    parentSeriesResult?: WikidataLookupResult | null;
    isAnime?: boolean;
    searchTitle: string;
    enabledSites?: readonly SiteId[];
    currentId?: string;
    showMissingLinks?: boolean;
    language?: Language;
  },
): LinkDescriptor[] {
  const sites = getSitesForHost(options.enabledSites ?? DEFAULT_ENABLED_SITES, 'tvmaze');
  const showMissingLinks = options.showMissingLinks ?? DEFAULT_SHOW_MISSING_LINKS;
  const language = options.language ?? DEFAULT_LANGUAGE;
  const entityKind = options.entityKind ?? result.entityKind ?? 'title';
  const links: LinkDescriptor[] = [];

  for (const site of sites) {
    const descriptor = buildDescriptorForSite(site, result, {
      host: 'tvmaze',
      entityKind,
      seasonNumber: options.seasonNumber,
      episodePosition: options.episodePosition,
      parentSeriesResult: options.parentSeriesResult,
      isAnime: Boolean(options.isAnime),
      searchTitle: options.searchTitle,
      currentId: options.currentId,
      showMissingLinks,
      language,
    });
    if (descriptor) {
      links.push(descriptor);
    }
  }

  return links;
}

function createIconForKind(kind: LinkDescriptor['kind']): SVGSVGElement {
  switch (kind) {
    case 'wikidata':
      return createWikidataIcon();
    case 'crunchyroll':
      return createCrunchyrollIcon();
    case 'disneyplus':
      return createDisneyPlusIcon();
    case 'okko':
      return createOkkoIcon();
    case 'plex':
      return createPlexIcon();
    case 'myshows':
      return createMyShowsIcon();
    case 'imdb':
      return createImdbIcon();
    case 'kinopoisk':
      return createKinopoiskIcon();
    case 'tmdb':
      return createTmdbIcon();
    case 'trakt':
      return createTraktIcon();
    case 'letterboxd':
      return createLetterboxdIcon();
    case 'rottentomatoes':
      return createRottenTomatoesIcon();
    case 'metacritic':
      return createMetacriticIcon();
    case 'tvguide':
      return createTvGuideIcon();
    case 'tvmaze':
      return createTvmazeIcon();
    case 'mal':
      return createMalIcon();
  }
}

const HIDDEN_NATIVE_PANEL_CLASS = 'watchcompanion-ms-tab-hidden';
const FALLBACK_ACTIVE_TAB_CLASS = 'watchcompanion-ms-tab--active';

interface ActiveMyShowsTabController {
  tabsList: HTMLElement;
  headerBlock: HTMLElement;
  tabEl: HTMLElement;
  panelEl: HTMLElement;
  activeClassNames: string[];
  activeChildClassNames: string[];
  usesAriaSelected: boolean;
  deactivatedNativeTab: HTMLElement | null;
  hiddenNativePanels: HTMLElement[];
  isLinksActive: boolean;
  activate: () => void;
  deactivate: (clickedNativeTab?: HTMLElement | null) => void;
  dispose: () => void;
}

let activeMyShowsController: ActiveMyShowsTabController | null = null;
const selfRemovedNodes = new WeakSet<Node>();

export function wasRemovedByWatchCompanion(node: Node): boolean {
  return selfRemovedNodes.has(node);
}

function copyVueScopeAttributes(source: Element, target: Element): void {
  for (const attr of Array.from(source.attributes)) {
    if (attr.name.startsWith('data-v-')) {
      target.setAttribute(attr.name, attr.value);
    }
  }
}

function findCounterInClonedTab(tab: HTMLElement): HTMLElement | null {
  const descendants = tab.querySelectorAll<HTMLElement>('span, sup, small, div, b, strong');
  for (const el of descendants) {
    if (el.children.length > 0) continue;
    const text = (el.textContent ?? '').trim();
    if (/^\d+(?:[.,]\d+)?[kкmм]?$/i.test(text)) {
      return el;
    }
  }
  return null;
}

function setTabActiveClasses(
  tab: HTMLElement,
  active: boolean,
  activeClassNames: readonly string[],
  activeChildClassNames: readonly string[],
  usesAriaSelected: boolean,
  isWatchCompanionTab: boolean,
): void {
  for (const cls of activeClassNames) {
    tab.classList.toggle(cls, active);
  }
  const firstChild = tab.firstElementChild;
  if (firstChild instanceof HTMLElement) {
    for (const cls of activeChildClassNames) {
      firstChild.classList.toggle(cls, active);
    }
  }
  if (usesAriaSelected) {
    tab.setAttribute('aria-selected', active ? 'true' : 'false');
    if (firstChild instanceof HTMLElement && firstChild.hasAttribute('aria-selected')) {
      firstChild.setAttribute('aria-selected', active ? 'true' : 'false');
    }
  }
  if (isWatchCompanionTab && activeClassNames.length === 0 && activeChildClassNames.length === 0) {
    tab.classList.toggle(FALLBACK_ACTIVE_TAB_CLASS, active);
  }
}

function isNativeTabCurrentlyActive(
  tab: HTMLElement,
  activeClassNames: readonly string[],
  activeChildClassNames: readonly string[],
  usesAriaSelected: boolean,
): boolean {
  if (usesAriaSelected && tab.getAttribute('aria-selected') === 'true') {
    return true;
  }
  if (activeClassNames.length > 0 && activeClassNames.every((cls) => tab.classList.contains(cls))) {
    return true;
  }
  const firstChild = tab.firstElementChild;
  if (
    firstChild instanceof HTMLElement &&
    activeChildClassNames.length > 0 &&
    activeChildClassNames.every((cls) => firstChild.classList.contains(cls))
  ) {
    return true;
  }
  return false;
}

function buildMyShowsTabElement(
  target: MyShowsTabsTarget,
  count: number,
  signature: string,
  language: Language = DEFAULT_LANGUAGE,
): HTMLElement {
  const tabLabel = t('ui.myshowsTabLabel', language);
  const tab = target.templateTab.cloneNode(true) as HTMLElement;

  // Strip duplicate IDs and prevent native anchor navigation.
  tab.removeAttribute('id');
  for (const el of Array.from(tab.querySelectorAll('[id]'))) {
    el.removeAttribute('id');
  }
  if (tab.tagName === 'A') {
    tab.setAttribute('href', '#watchcompanion-links');
  }
  for (const link of Array.from(tab.querySelectorAll('a'))) {
    link.setAttribute('href', '#watchcompanion-links');
  }

  // Ensure inactive baseline before wiring active toggle.
  setTabActiveClasses(
    tab,
    false,
    target.activeClassNames,
    target.activeChildClassNames,
    target.usesAriaSelected,
    false,
  );

  tab.classList.add('watchcompanion-ms-tab');
  tab.dataset.watchcompanion = 'tab';
  tab.dataset.watchcompanionSignature = signature;
  if (tab.tagName !== 'BUTTON' && tab.tagName !== 'A' && !tab.hasAttribute('tabindex')) {
    tab.setAttribute('tabindex', '0');
  }
  if (!tab.hasAttribute('role') && tab.tagName !== 'BUTTON' && tab.tagName !== 'A') {
    tab.setAttribute('role', 'tab');
  }

  const existingCounter = findCounterInClonedTab(tab);

  // Replace the label text node(s) with localized "Links" label while preserving nested DOM structure.
  const walker = tab.ownerDocument.createTreeWalker(tab, NodeFilter.SHOW_TEXT);
  let replacedLabel = false;
  let labelParent: HTMLElement = tab;
  const nodesToClear: Text[] = [];

  let currentNode = walker.nextNode();
  while (currentNode) {
    const textNode = currentNode as Text;
    const isInsideCounter = Boolean(existingCounter && existingCounter.contains(textNode));
    if (!isInsideCounter) {
      const trimmed = (textNode.nodeValue ?? '').trim();
      if (trimmed) {
        if (!replacedLabel) {
          const raw = textNode.nodeValue ?? '';
          const hasTrailingSpace = /\s$/.test(raw);
          textNode.nodeValue = hasTrailingSpace ? `${tabLabel} ` : tabLabel;
          replacedLabel = true;
          if (textNode.parentElement) {
            labelParent = textNode.parentElement;
          }
        } else {
          nodesToClear.push(textNode);
        }
      }
    }
    currentNode = walker.nextNode();
  }

  for (const node of nodesToClear) {
    node.nodeValue = '';
  }

  if (!replacedLabel) {
    tab.textContent = tabLabel;
    labelParent = tab;
  }

  const countText = String(count);
  if (existingCounter) {
    existingCounter.textContent = countText;
  } else {
    let counterEl: HTMLElement;
    if (target.counterTemplate) {
      const tag = target.counterTemplate.tagName.toLowerCase();
      counterEl = tab.ownerDocument.createElement(tag);
      if (
        target.counterTemplate.className &&
        typeof target.counterTemplate.className === 'string'
      ) {
        counterEl.className = target.counterTemplate.className;
      }
      copyVueScopeAttributes(target.counterTemplate, counterEl);
    } else {
      counterEl = tab.ownerDocument.createElement('span');
      counterEl.className = 'watchcompanion-ms-tab__count';
    }
    counterEl.textContent = countText;

    // Place counter as sibling of the label inside the tab's inner interactive wrapper if one exists.
    const counterHost =
      labelParent !== tab && labelParent.parentElement === tab
        ? tab
        : labelParent.parentElement && tab.contains(labelParent.parentElement) && labelParent.tagName === 'SPAN'
          ? labelParent.parentElement
          : labelParent;
    counterHost.appendChild(counterEl);
  }

  return tab;
}

function insertAfterSkippingComments(reference: HTMLElement, node: HTMLElement): void {
  let anchor: Node = reference;
  while (
    anchor.nextSibling &&
    (anchor.nextSibling.nodeType === Node.COMMENT_NODE ||
      (anchor.nextSibling.nodeType === Node.TEXT_NODE &&
        !(anchor.nextSibling.textContent ?? '').trim()))
  ) {
    anchor = anchor.nextSibling;
  }
  anchor.parentNode?.insertBefore(node, anchor.nextSibling);
}

export function clearWatchCompanionLinks(root: ParentNode = document): void {
  if (root === document && activeMyShowsController) {
    activeMyShowsController.dispose();
    activeMyShowsController = null;
  }

  const hidden = root.querySelectorAll(`.${HIDDEN_NATIVE_PANEL_CLASS}`);
  for (const el of hidden) {
    el.classList.remove(HIDDEN_NATIVE_PANEL_CLASS);
  }

  const existing = root.querySelectorAll('[data-watchcompanion]:not([data-watchcompanion="toast"])');
  for (const node of existing) {
    selfRemovedNodes.add(node);
    node.remove();
  }

  const mediaHero =
    typeof root.querySelector === 'function'
      ? (root.querySelector('media-hero') as HTMLElement | null)
      : null;
  if (mediaHero?.shadowRoot) {
    const heroNodes = mediaHero.shadowRoot.querySelectorAll(
      '[data-watchcompanion]:not([data-watchcompanion="toast"])',
    );
    for (const node of heroNodes) {
      selfRemovedNodes.add(node);
      node.remove();
    }
  }
}

export function hasRenderedSignature(
  target: MyShowsTabsTarget,
  signature: string,
): boolean {
  const tab = target.tabsList.querySelector<HTMLElement>(':scope > [data-watchcompanion="tab"]');
  if (!tab || tab.dataset.watchcompanionSignature !== signature) {
    return false;
  }
  const panel = target.tabsList.ownerDocument.querySelector<HTMLElement>(
    '[data-watchcompanion="panel"]',
  );
  if (!panel || panel.dataset.watchcompanionSignature !== signature) {
    return false;
  }
  // Verify the tab is still positioned directly after the last listed native tab.
  return target.insertAfterTab.nextElementSibling === tab;
}

export function hasRenderedCrunchyrollSignature(
  target: CrunchyrollInjectionTarget,
  signature: string,
): boolean {
  if (target.placement === 'append') {
    const wrapper = target.element.querySelector<HTMLElement>(
      ':scope > [data-watchcompanion="container"]',
    );
    return wrapper?.dataset.watchcompanionSignature === signature;
  }

  const sibling = target.element.nextElementSibling;
  if (!sibling || typeof (sibling as HTMLElement).dataset !== 'object') {
    return false;
  }
  const el = sibling as HTMLElement;
  return (
    el.dataset.watchcompanion === 'container' &&
    el.dataset.watchcompanionSignature === signature
  );
}

export function hasRenderedDisneyPlusSignature(
  target: DisneyPlusInjectionTarget,
  signature: string,
): boolean {
  return hasRenderedCrunchyrollSignature(target, signature);
}

export function hasRenderedImdbSignature(
  target: ImdbInjectionTarget,
  signature: string,
): boolean {
  if (target.placement === 'before') {
    const sibling = target.element.previousElementSibling;
    if (!sibling || typeof (sibling as HTMLElement).dataset !== 'object') {
      return false;
    }
    const el = sibling as HTMLElement;
    return (
      el.dataset.watchcompanion === 'container' &&
      el.dataset.watchcompanionSignature === signature
    );
  }
  return hasRenderedCrunchyrollSignature(
    { element: target.element, placement: target.placement, variant: target.variant },
    signature,
  );
}

export function hasRenderedKinopoiskSignature(
  target: KinopoiskInjectionTarget,
  signature: string,
): boolean {
  return hasRenderedImdbSignature(target, signature);
}

export function hasRenderedTmdbSignature(
  target: TmdbInjectionTarget,
  signature: string,
): boolean {
  return hasRenderedImdbSignature(target, signature);
}

export function hasRenderedOkkoSignature(
  target: OkkoInjectionTarget,
  signature: string,
): boolean {
  return hasRenderedImdbSignature(target, signature);
}

export function hasRenderedPlexSignature(
  target: PlexInjectionTarget,
  signature: string,
): boolean {
  return hasRenderedImdbSignature(target, signature);
}

export function hasRenderedTraktSignature(
  target: TraktInjectionTarget,
  signature: string,
): boolean {
  return hasRenderedImdbSignature(target, signature);
}

export function hasRenderedLetterboxdSignature(
  target: LetterboxdInjectionTarget,
  signature: string,
): boolean {
  return hasRenderedImdbSignature(target, signature);
}

export function hasRenderedRottenTomatoesSignature(
  target: RottenTomatoesInjectionTarget,
  signature: string,
): boolean {
  return hasRenderedImdbSignature(target, signature);
}

export function hasRenderedMetacriticSignature(
  target: MetacriticInjectionTarget,
  signature: string,
): boolean {
  return hasRenderedImdbSignature(target, signature);
}

export function hasRenderedTvGuideSignature(
  target: TvGuideInjectionTarget,
  signature: string,
): boolean {
  return hasRenderedImdbSignature(target, signature);
}

export function hasRenderedTvmazeSignature(
  target: TvmazeInjectionTarget,
  signature: string,
): boolean {
  return hasRenderedImdbSignature(target, signature);
}

function isSafeHttpUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function openExternalLinkInNewTab(href: string): void {
  if (!isSafeHttpUrl(href)) return;
  window.open(href, '_blank', 'noopener,noreferrer');
}

export function replaceHiddenLinksWithButtons(container: HTMLElement): number {
  if (typeof window === 'undefined' || typeof window.getComputedStyle !== 'function') {
    return 0;
  }

  const anchors = container.querySelectorAll<HTMLAnchorElement>('a.watchcompanion-provider');
  let replaced = 0;

  for (const anchor of Array.from(anchors)) {
    const computed = window.getComputedStyle(anchor);
    if (computed?.display !== 'none') continue;

    const href = anchor.getAttribute('href') ?? anchor.href;
    if (!href) continue;

    const doc = anchor.ownerDocument ?? document;
    const button = doc.createElement('button');
    button.type = 'button';
    button.setAttribute('role', 'link');
    button.className = anchor.className;
    if (anchor.title) {
      button.title = anchor.title;
    }
    const ariaLabel = anchor.getAttribute('aria-label');
    if (ariaLabel) {
      button.setAttribute('aria-label', ariaLabel);
    }
    if (anchor.dataset.watchcompanion) {
      button.dataset.watchcompanion = anchor.dataset.watchcompanion;
    }
    if (anchor.dataset.watchcompanionSignature) {
      button.dataset.watchcompanionSignature = anchor.dataset.watchcompanionSignature;
    }
    button.dataset.watchcompanionFallback = 'button';

    while (anchor.firstChild) {
      button.appendChild(anchor.firstChild);
    }

    button.addEventListener('click', (event) => {
      event.preventDefault();
      openExternalLinkInNewTab(href);
    });
    button.addEventListener('mousedown', (event) => {
      if (event.button === 1) {
        event.preventDefault();
      }
    });
    button.addEventListener('auxclick', (event) => {
      if (event.button === 1) {
        event.preventDefault();
        openExternalLinkInNewTab(href);
      }
    });

    anchor.replaceWith(button);
    replaced++;
  }

  return replaced;
}

function scheduleHiddenLinksFallbackCheck(container: HTMLElement): void {
  replaceHiddenLinksWithButtons(container);
  if (typeof requestAnimationFrame === 'function') {
    requestAnimationFrame(() => {
      if (container.isConnected) {
        replaceHiddenLinksWithButtons(container);
      }
    });
  }
}

function mountLinksInShadowRoot(
  host: HTMLElement,
  options: {
    innerClassName: string;
    providerClassName: string;
    descriptors: readonly LinkDescriptor[];
    signature: string;
  },
): HTMLElement {
  const doc = host.ownerDocument ?? document;
  const inner = doc.createElement('div');
  inner.className = options.innerClassName;

  for (const item of options.descriptors) {
    const anchor = doc.createElement('a');
    anchor.className = item.isMissing
      ? `watchcompanion-provider ${options.providerClassName} watchcompanion-provider--missing`
      : `watchcompanion-provider ${options.providerClassName}`;
    anchor.href = item.href;
    anchor.target = '_blank';
    anchor.rel = 'noopener noreferrer';
    anchor.title = item.title;
    anchor.setAttribute('aria-label', item.ariaLabel);
    anchor.dataset.watchcompanion = item.kind;
    anchor.dataset.watchcompanionSignature = options.signature;

    anchor.appendChild(createIconForKind(item.kind));
    inner.appendChild(anchor);
  }

  if (typeof host.attachShadow === 'function') {
    const shadow = host.attachShadow({ mode: 'closed' });
    applyShadowLinksStyles(shadow);
    shadow.appendChild(inner);
  } else {
    host.appendChild(inner);
  }

  return inner;
}

export function renderWatchCompanionLinks(
  target: MyShowsTabsTarget,
  result: WikidataLookupResult,
  options: {
    isAnime: boolean;
    searchTitle: string;
    signature: string;
    enabledSites: readonly SiteId[];
    currentId?: string;
    showMissingLinks?: boolean;
    language?: Language;
  },
): void {
  const descriptors = buildLinkDescriptors(result, {
    isAnime: options.isAnime,
    searchTitle: options.searchTitle,
    enabledSites: options.enabledSites,
    currentId: options.currentId,
    showMissingLinks: options.showMissingLinks,
    language: options.language,
  });

  requestAnimationFrame(() => {
    if (!target.tabsList.isConnected || !target.insertAfterTab.isConnected) return;

    const shouldRestoreLinksActive = Boolean(
      activeMyShowsController?.isLinksActive &&
        activeMyShowsController.tabsList === target.tabsList,
    );

    clearWatchCompanionLinks(document);

    if (descriptors.length === 0) {
      return;
    }

    const tabEl = buildMyShowsTabElement(
      target,
      descriptors.length,
      options.signature,
      options.language,
    );

    const panelEl = document.createElement('div');
    panelEl.className = 'watchcompanion-ms-tabpanel';
    panelEl.dataset.watchcompanion = 'panel';
    panelEl.dataset.watchcompanionSignature = options.signature;
    panelEl.setAttribute('role', 'tabpanel');
    panelEl.hidden = true;

    const linksInner = mountLinksInShadowRoot(panelEl, {
      innerClassName: 'watchcompanion-ms-tabpanel__links',
      providerClassName: 'watchcompanion-ms-provider',
      descriptors,
      signature: options.signature,
    });

    // Insert our tab right after the last of Описание / Актёры / Новости / Лучшие серии.
    insertAfterSkippingComments(target.insertAfterTab, tabEl);

    // Insert our panel right after the native tab content container (or right after headerBlock).
    const initialPanels = findNativeTabPanels(target.headerBlock, target.tabsList);
    const panelAnchor =
      initialPanels[initialPanels.length - 1] ?? findNextNativeElementSibling(target.headerBlock);
    if (panelAnchor) {
      insertAfterSkippingComments(panelAnchor, panelEl);
    } else {
      insertAfterSkippingComments(target.headerBlock, panelEl);
    }
    scheduleHiddenLinksFallbackCheck(linksInner);

    const controller: ActiveMyShowsTabController = {
      tabsList: target.tabsList,
      headerBlock: target.headerBlock,
      tabEl,
      panelEl,
      activeClassNames: target.activeClassNames,
      activeChildClassNames: target.activeChildClassNames,
      usesAriaSelected: target.usesAriaSelected,
      deactivatedNativeTab: null,
      hiddenNativePanels: [],
      isLinksActive: false,
      activate() {
        if (controller.isLinksActive) return;

        const currentNativeTabs = Array.from(controller.tabsList.children).filter(
          (child): child is HTMLElement =>
            child instanceof HTMLElement && !child.hasAttribute('data-watchcompanion'),
        );
        const currentlyActive =
          currentNativeTabs.find((t) =>
            isNativeTabCurrentlyActive(
              t,
              controller.activeClassNames,
              controller.activeChildClassNames,
              controller.usesAriaSelected,
            ),
          ) ?? null;

        controller.deactivatedNativeTab = currentlyActive;
        if (currentlyActive) {
          setTabActiveClasses(
            currentlyActive,
            false,
            controller.activeClassNames,
            controller.activeChildClassNames,
            controller.usesAriaSelected,
            false,
          );
        }

        setTabActiveClasses(
          controller.tabEl,
          true,
          controller.activeClassNames,
          controller.activeChildClassNames,
          controller.usesAriaSelected,
          true,
        );

        controller.hiddenNativePanels = [];
        const nativePanels = findNativeTabPanels(controller.headerBlock, controller.tabsList);
        const panelsToHide =
          nativePanels.length > 0
            ? nativePanels
            : (() => {
                const fallback = findNextNativeElementSibling(controller.headerBlock);
                return fallback ? [fallback] : [];
              })();

        for (const nativePanelEl of panelsToHide) {
          nativePanelEl.classList.add(HIDDEN_NATIVE_PANEL_CLASS);
          controller.hiddenNativePanels.push(nativePanelEl);
        }

        controller.panelEl.hidden = false;
        controller.isLinksActive = true;
        replaceHiddenLinksWithButtons(linksInner);
      },
      deactivate(clickedNativeTab = null) {
        if (!controller.isLinksActive) return;

        setTabActiveClasses(
          controller.tabEl,
          false,
          controller.activeClassNames,
          controller.activeChildClassNames,
          controller.usesAriaSelected,
          true,
        );

        controller.panelEl.hidden = true;

        for (const hiddenEl of controller.hiddenNativePanels) {
          hiddenEl.classList.remove(HIDDEN_NATIVE_PANEL_CLASS);
        }
        controller.hiddenNativePanels = [];

        if (
          controller.deactivatedNativeTab &&
          controller.deactivatedNativeTab.isConnected &&
          (!clickedNativeTab || clickedNativeTab === controller.deactivatedNativeTab)
        ) {
          setTabActiveClasses(
            controller.deactivatedNativeTab,
            true,
            controller.activeClassNames,
            controller.activeChildClassNames,
            controller.usesAriaSelected,
            false,
          );
        }
        controller.deactivatedNativeTab = null;
        controller.isLinksActive = false;
      },
      dispose() {
        controller.deactivate(null);
        controller.tabsList.removeEventListener('click', handleTabsListClick, true);
        controller.tabEl.removeEventListener('keydown', handleTabKeydown);
      },
    };

    const handleTabsListClick = (event: MouseEvent): void => {
      const targetNode = event.target;
      if (!(targetNode instanceof Element)) return;

      if (controller.tabEl.contains(targetNode)) {
        event.preventDefault();
        event.stopPropagation();
        controller.activate();
        return;
      }

      const clickedTab = Array.from(controller.tabsList.children).find(
        (child): child is HTMLElement =>
          child instanceof HTMLElement &&
          !child.hasAttribute('data-watchcompanion') &&
          child.contains(targetNode),
      );
      if (clickedTab && controller.isLinksActive) {
        controller.deactivate(clickedTab);
      }
    };

    const handleTabKeydown = (event: KeyboardEvent): void => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        controller.activate();
      }
    };

    controller.tabsList.addEventListener('click', handleTabsListClick, true);
    controller.tabEl.addEventListener('keydown', handleTabKeydown);
    activeMyShowsController = controller;

    if (shouldRestoreLinksActive) {
      controller.activate();
    }
  });
}

export function renderCrunchyrollWatchCompanionLinks(
  target: CrunchyrollInjectionTarget,
  result: WikidataLookupResult,
  options: {
    searchTitle: string;
    signature: string;
    enabledSites: readonly SiteId[];
    currentId?: string;
    showMissingLinks?: boolean;
    language?: Language;
  },
): void {
  const descriptors = buildCrunchyrollLinkDescriptors(result, {
    searchTitle: options.searchTitle,
    enabledSites: options.enabledSites,
    currentId: options.currentId,
    showMissingLinks: options.showMissingLinks,
    language: options.language,
  });

  requestAnimationFrame(() => {
    if (!target.element.isConnected) return;

    clearWatchCompanionLinks(document);

    if (descriptors.length === 0) {
      return;
    }

    const wrapper = document.createElement('div');
    const linksClassName = `watchcompanion-cr-links watchcompanion-cr-links--${target.variant}`;
    wrapper.className = linksClassName;
    wrapper.dataset.watchcompanion = 'container';
    wrapper.dataset.watchcompanionSignature = options.signature;

    const linksInner = mountLinksInShadowRoot(wrapper, {
      innerClassName: linksClassName,
      providerClassName: 'watchcompanion-cr-provider',
      descriptors,
      signature: options.signature,
    });

    if (target.placement === 'append') {
      target.element.appendChild(wrapper);
    } else {
      target.element.insertAdjacentElement('afterend', wrapper);
    }
    scheduleHiddenLinksFallbackCheck(linksInner);
  });
}

export function renderDisneyPlusWatchCompanionLinks(
  target: DisneyPlusInjectionTarget,
  result: WikidataLookupResult,
  options: {
    isAnime?: boolean;
    searchTitle: string;
    signature: string;
    enabledSites: readonly SiteId[];
    currentId?: string;
    showMissingLinks?: boolean;
    language?: Language;
  },
): void {
  const descriptors = buildDisneyPlusLinkDescriptors(result, {
    isAnime: options.isAnime,
    searchTitle: options.searchTitle,
    enabledSites: options.enabledSites,
    currentId: options.currentId,
    showMissingLinks: options.showMissingLinks,
    language: options.language,
  });

  requestAnimationFrame(() => {
    if (!target.element.isConnected) return;

    clearWatchCompanionLinks(document);

    if (descriptors.length === 0) {
      return;
    }

    const wrapper = document.createElement('div');
    const linksClassName = `watchcompanion-dp-links watchcompanion-dp-links--${target.variant}`;
    wrapper.className = linksClassName;
    wrapper.dataset.watchcompanion = 'container';
    wrapper.dataset.watchcompanionSignature = options.signature;

    const linksInner = mountLinksInShadowRoot(wrapper, {
      innerClassName: linksClassName,
      providerClassName: 'watchcompanion-dp-provider',
      descriptors,
      signature: options.signature,
    });

    if (target.placement === 'append') {
      target.element.appendChild(wrapper);
    } else {
      target.element.insertAdjacentElement('afterend', wrapper);
    }
    scheduleHiddenLinksFallbackCheck(linksInner);
  });
}

export function renderImdbWatchCompanionLinks(
  target: ImdbInjectionTarget,
  result: WikidataLookupResult,
  options: {
    isAnime?: boolean;
    searchTitle: string;
    signature: string;
    enabledSites: readonly SiteId[];
    currentId?: string;
    showMissingLinks?: boolean;
    language?: Language;
  },
): void {
  const descriptors = buildImdbLinkDescriptors(result, {
    isAnime: options.isAnime,
    searchTitle: options.searchTitle,
    enabledSites: options.enabledSites,
    currentId: options.currentId,
    showMissingLinks: options.showMissingLinks,
    language: options.language,
  });

  requestAnimationFrame(() => {
    if (!target.element.isConnected) return;

    clearWatchCompanionLinks(document);

    if (descriptors.length === 0) {
      return;
    }

    const wrapper = document.createElement('div');
    const linksClassName = `watchcompanion-imdb-links watchcompanion-imdb-links--${target.variant}`;
    wrapper.className = linksClassName;
    wrapper.dataset.watchcompanion = 'container';
    wrapper.dataset.watchcompanionSignature = options.signature;

    const linksInner = mountLinksInShadowRoot(wrapper, {
      innerClassName: linksClassName,
      providerClassName: 'watchcompanion-imdb-provider',
      descriptors,
      signature: options.signature,
    });

    if (target.placement === 'append') {
      target.element.appendChild(wrapper);
    } else if (target.placement === 'before') {
      target.element.insertAdjacentElement('beforebegin', wrapper);
    } else {
      target.element.insertAdjacentElement('afterend', wrapper);
    }
    scheduleHiddenLinksFallbackCheck(linksInner);
  });
}

export function renderKinopoiskWatchCompanionLinks(
  target: KinopoiskInjectionTarget,
  result: WikidataLookupResult,
  options: {
    isAnime?: boolean;
    searchTitle: string;
    signature: string;
    enabledSites: readonly SiteId[];
    currentId?: string;
    showMissingLinks?: boolean;
    language?: Language;
  },
): void {
  const descriptors = buildKinopoiskLinkDescriptors(result, {
    isAnime: options.isAnime,
    searchTitle: options.searchTitle,
    enabledSites: options.enabledSites,
    currentId: options.currentId,
    showMissingLinks: options.showMissingLinks,
    language: options.language,
  });

  requestAnimationFrame(() => {
    if (!target.element.isConnected) return;

    clearWatchCompanionLinks(document);

    if (descriptors.length === 0) {
      return;
    }

    const isDark = isKinopoiskDarkSurface(target.element);
    const wrapper = document.createElement('div');
    const linksClassName = isDark
      ? `watchcompanion-kp-links watchcompanion-kp-links--${target.variant} watchcompanion-kp-links--dark`
      : `watchcompanion-kp-links watchcompanion-kp-links--${target.variant}`;
    wrapper.className = linksClassName;
    wrapper.dataset.watchcompanion = 'container';
    wrapper.dataset.watchcompanionSignature = options.signature;

    const linksInner = mountLinksInShadowRoot(wrapper, {
      innerClassName: linksClassName,
      providerClassName: 'watchcompanion-kp-provider',
      descriptors,
      signature: options.signature,
    });

    if (target.placement === 'append') {
      target.element.appendChild(wrapper);
    } else if (target.placement === 'before') {
      target.element.insertAdjacentElement('beforebegin', wrapper);
    } else {
      target.element.insertAdjacentElement('afterend', wrapper);
    }
    scheduleHiddenLinksFallbackCheck(linksInner);
  });
}

export function renderTmdbWatchCompanionLinks(
  target: TmdbInjectionTarget,
  result: WikidataLookupResult,
  options: {
    isAnime?: boolean;
    searchTitle: string;
    signature: string;
    enabledSites: readonly SiteId[];
    currentId?: string;
    showMissingLinks?: boolean;
    language?: Language;
  },
): void {
  const descriptors = buildTmdbLinkDescriptors(result, {
    isAnime: options.isAnime,
    searchTitle: options.searchTitle,
    enabledSites: options.enabledSites,
    currentId: options.currentId,
    showMissingLinks: options.showMissingLinks,
    language: options.language,
  });

  requestAnimationFrame(() => {
    if (!target.element.isConnected) return;

    clearWatchCompanionLinks(document);

    if (descriptors.length === 0) {
      return;
    }

    const wrapper = document.createElement('div');
    const linksClassName = `watchcompanion-tmdb-links watchcompanion-tmdb-links--${target.variant}`;
    wrapper.className = linksClassName;
    wrapper.dataset.watchcompanion = 'container';
    wrapper.dataset.watchcompanionSignature = options.signature;

    const linksInner = mountLinksInShadowRoot(wrapper, {
      innerClassName: linksClassName,
      providerClassName: 'watchcompanion-tmdb-provider',
      descriptors,
      signature: options.signature,
    });

    if (target.placement === 'append') {
      target.element.appendChild(wrapper);
    } else if (target.placement === 'before') {
      target.element.insertAdjacentElement('beforebegin', wrapper);
    } else {
      target.element.insertAdjacentElement('afterend', wrapper);
    }
    scheduleHiddenLinksFallbackCheck(linksInner);
  });
}

export function renderOkkoWatchCompanionLinks(
  target: OkkoInjectionTarget,
  result: WikidataLookupResult,
  options: {
    isAnime?: boolean;
    searchTitle: string;
    signature: string;
    enabledSites: readonly SiteId[];
    currentId?: string;
    showMissingLinks?: boolean;
    language?: Language;
  },
): void {
  const descriptors = buildOkkoLinkDescriptors(result, {
    isAnime: options.isAnime,
    searchTitle: options.searchTitle,
    enabledSites: options.enabledSites,
    currentId: options.currentId,
    showMissingLinks: options.showMissingLinks,
    language: options.language,
  });

  requestAnimationFrame(() => {
    if (!target.element.isConnected) return;

    clearWatchCompanionLinks(document);

    if (descriptors.length === 0) {
      return;
    }

    const wrapper = document.createElement('div');
    const linksClassName = `watchcompanion-okko-links watchcompanion-okko-links--${target.variant}`;
    wrapper.className = linksClassName;
    wrapper.dataset.watchcompanion = 'container';
    wrapper.dataset.watchcompanionSignature = options.signature;

    const linksInner = mountLinksInShadowRoot(wrapper, {
      innerClassName: linksClassName,
      providerClassName: 'watchcompanion-okko-provider',
      descriptors,
      signature: options.signature,
    });

    if (target.placement === 'append') {
      target.element.appendChild(wrapper);
    } else if (target.placement === 'before') {
      target.element.insertAdjacentElement('beforebegin', wrapper);
    } else {
      target.element.insertAdjacentElement('afterend', wrapper);
    }
    scheduleHiddenLinksFallbackCheck(linksInner);
  });
}

export function renderPlexWatchCompanionLinks(
  target: PlexInjectionTarget,
  result: WikidataLookupResult,
  options: {
    isAnime?: boolean;
    searchTitle: string;
    signature: string;
    enabledSites: readonly SiteId[];
    currentId?: string;
    parentId?: string;
    showMissingLinks?: boolean;
    language?: Language;
  },
): void {
  const descriptors = buildPlexLinkDescriptors(result, {
    isAnime: options.isAnime,
    searchTitle: options.searchTitle,
    enabledSites: options.enabledSites,
    currentId: options.currentId,
    parentId: options.parentId,
    showMissingLinks: options.showMissingLinks,
    language: options.language,
  });

  requestAnimationFrame(() => {
    if (!target.element.isConnected) return;

    clearWatchCompanionLinks(document);

    if (descriptors.length === 0) {
      return;
    }

    const wrapper = document.createElement('div');
    const linksClassName = `watchcompanion-plex-links watchcompanion-plex-links--${target.variant} watchcompanion-plex-links--${target.surface}`;
    wrapper.className = linksClassName;
    wrapper.dataset.watchcompanion = 'container';
    wrapper.dataset.watchcompanionSignature = options.signature;

    const linksInner = mountLinksInShadowRoot(wrapper, {
      innerClassName: linksClassName,
      providerClassName: `watchcompanion-plex-provider watchcompanion-plex-provider--${target.surface}`,
      descriptors,
      signature: options.signature,
    });

    if (target.placement === 'append') {
      target.element.appendChild(wrapper);
    } else if (target.placement === 'before') {
      target.element.insertAdjacentElement('beforebegin', wrapper);
    } else {
      target.element.insertAdjacentElement('afterend', wrapper);
    }
    scheduleHiddenLinksFallbackCheck(linksInner);
  });
}

export function renderTraktWatchCompanionLinks(
  target: TraktInjectionTarget,
  result: WikidataLookupResult,
  options: {
    isAnime?: boolean;
    searchTitle: string;
    signature: string;
    enabledSites: readonly SiteId[];
    currentId?: string;
    currentMovieId?: string;
    showMissingLinks?: boolean;
    language?: Language;
  },
): void {
  const descriptors = buildTraktLinkDescriptors(result, {
    isAnime: options.isAnime,
    searchTitle: options.searchTitle,
    enabledSites: options.enabledSites,
    currentId: options.currentId,
    currentMovieId: options.currentMovieId,
    showMissingLinks: options.showMissingLinks,
    language: options.language,
  });

  requestAnimationFrame(() => {
    if (!target.element.isConnected) return;

    clearWatchCompanionLinks(document);

    if (descriptors.length === 0) {
      return;
    }

    const isDark = isTraktDarkSurface(target.element.ownerDocument ?? document);
    const wrapper = document.createElement('div');
    const linksClassName = isDark
      ? `watchcompanion-trakt-links watchcompanion-trakt-links--${target.variant} watchcompanion-trakt-links--dark`
      : `watchcompanion-trakt-links watchcompanion-trakt-links--${target.variant}`;
    wrapper.className = linksClassName;
    wrapper.dataset.watchcompanion = 'container';
    wrapper.dataset.watchcompanionSignature = options.signature;

    const linksInner = mountLinksInShadowRoot(wrapper, {
      innerClassName: linksClassName,
      providerClassName: 'watchcompanion-trakt-provider',
      descriptors,
      signature: options.signature,
    });

    if (target.placement === 'append') {
      target.element.appendChild(wrapper);
    } else if (target.placement === 'before') {
      target.element.insertAdjacentElement('beforebegin', wrapper);
    } else {
      target.element.insertAdjacentElement('afterend', wrapper);
    }
    scheduleHiddenLinksFallbackCheck(linksInner);
  });
}

export function renderLetterboxdWatchCompanionLinks(
  target: LetterboxdInjectionTarget,
  result: WikidataLookupResult,
  options: {
    isAnime?: boolean;
    searchTitle: string;
    signature: string;
    enabledSites: readonly SiteId[];
    currentId?: string;
    showMissingLinks?: boolean;
    language?: Language;
  },
): void {
  const descriptors = buildLetterboxdLinkDescriptors(result, {
    isAnime: options.isAnime,
    searchTitle: options.searchTitle,
    enabledSites: options.enabledSites,
    currentId: options.currentId,
    showMissingLinks: options.showMissingLinks,
    language: options.language,
  });

  requestAnimationFrame(() => {
    if (!target.element.isConnected) return;

    clearWatchCompanionLinks(document);

    if (descriptors.length === 0) {
      return;
    }

    const wrapper = document.createElement('div');
    const linksClassName = `watchcompanion-lb-links watchcompanion-lb-links--${target.variant}`;
    wrapper.className = linksClassName;
    wrapper.dataset.watchcompanion = 'container';
    wrapper.dataset.watchcompanionSignature = options.signature;

    const linksInner = mountLinksInShadowRoot(wrapper, {
      innerClassName: linksClassName,
      providerClassName: 'watchcompanion-lb-provider',
      descriptors,
      signature: options.signature,
    });

    if (target.placement === 'append') {
      target.element.appendChild(wrapper);
    } else if (target.placement === 'before') {
      target.element.insertAdjacentElement('beforebegin', wrapper);
    } else {
      target.element.insertAdjacentElement('afterend', wrapper);
    }
    scheduleHiddenLinksFallbackCheck(linksInner);
  });
}

const RT_HERO_HOST_STYLE_CSS = `
.watchcompanion-rt-links {
  display: none;
  width: 100%;
  max-width: 450px;
  box-sizing: border-box;
}
@media (min-width: 768px) {
  .watchcompanion-rt-links {
    display: flex;
    margin-top: clamp(
      0px,
      (10px + var(--scrollYStartPx, 9999px) - var(--scrollYPx, 0px) + var(--titleRowBottomPx, 0px)),
      10px
    );
    max-height: clamp(
      0px,
      (76px + var(--scrollYStartPx, 9999px) - var(--scrollYPx, 0px) + var(--titleRowBottomPx, 0px)),
      76px
    );
    overflow: hidden;
  }
}
`;

export function renderRottenTomatoesWatchCompanionLinks(
  target: RottenTomatoesInjectionTarget,
  result: WikidataLookupResult,
  options: {
    isAnime?: boolean;
    searchTitle: string;
    signature: string;
    enabledSites: readonly SiteId[];
    currentId?: string;
    showMissingLinks?: boolean;
    language?: Language;
  },
): void {
  const descriptors = buildRottenTomatoesLinkDescriptors(result, {
    isAnime: options.isAnime,
    searchTitle: options.searchTitle,
    enabledSites: options.enabledSites,
    currentId: options.currentId,
    showMissingLinks: options.showMissingLinks,
    language: options.language,
  });

  requestAnimationFrame(() => {
    if (!target.element.isConnected) return;

    clearWatchCompanionLinks(document);

    const rootNode =
      typeof target.element.getRootNode === 'function' ? target.element.getRootNode() : null;
    if (rootNode && rootNode !== document && 'querySelectorAll' in rootNode) {
      const stale = (rootNode as ParentNode).querySelectorAll(
        '[data-watchcompanion]:not([data-watchcompanion="toast"])',
      );
      for (const node of stale) {
        selfRemovedNodes.add(node);
        node.remove();
      }
    }

    if (descriptors.length === 0) {
      return;
    }

    const doc = target.element.ownerDocument ?? document;

    if (target.inShadowRoot && rootNode && rootNode !== document && 'appendChild' in rootNode) {
      const styleEl = doc.createElement('style');
      styleEl.dataset.watchcompanion = 'rt-host-style';
      styleEl.textContent = RT_HERO_HOST_STYLE_CSS;
      (rootNode as ParentNode).appendChild(styleEl);
    }

    const wrapper = doc.createElement('div');
    const linksClassName = `watchcompanion-rt-links watchcompanion-rt-links--${target.variant}`;
    wrapper.className = linksClassName;
    wrapper.dataset.watchcompanion = 'container';
    wrapper.dataset.watchcompanionSignature = options.signature;

    const linksInner = mountLinksInShadowRoot(wrapper, {
      innerClassName: linksClassName,
      providerClassName: 'watchcompanion-rt-provider',
      descriptors,
      signature: options.signature,
    });

    if (target.placement === 'append') {
      target.element.appendChild(wrapper);
    } else if (target.placement === 'before') {
      target.element.insertAdjacentElement('beforebegin', wrapper);
    } else {
      target.element.insertAdjacentElement('afterend', wrapper);
    }
    scheduleHiddenLinksFallbackCheck(linksInner);
  });
}

export function renderMetacriticWatchCompanionLinks(
  target: MetacriticInjectionTarget,
  result: WikidataLookupResult,
  options: {
    isAnime?: boolean;
    searchTitle: string;
    signature: string;
    enabledSites: readonly SiteId[];
    currentId?: string;
    showMissingLinks?: boolean;
    language?: Language;
  },
): void {
  const descriptors = buildMetacriticLinkDescriptors(result, {
    isAnime: options.isAnime,
    searchTitle: options.searchTitle,
    enabledSites: options.enabledSites,
    currentId: options.currentId,
    showMissingLinks: options.showMissingLinks,
    language: options.language,
  });

  requestAnimationFrame(() => {
    if (!target.element.isConnected) return;

    clearWatchCompanionLinks(document);

    if (descriptors.length === 0) {
      return;
    }

    const wrapper = document.createElement('div');
    const linksClassName = `watchcompanion-mc-links watchcompanion-mc-links--${target.variant}`;
    wrapper.className = linksClassName;
    wrapper.dataset.watchcompanion = 'container';
    wrapper.dataset.watchcompanionSignature = options.signature;

    const linksInner = mountLinksInShadowRoot(wrapper, {
      innerClassName: linksClassName,
      providerClassName: 'watchcompanion-mc-provider',
      descriptors,
      signature: options.signature,
    });

    if (target.placement === 'append') {
      target.element.appendChild(wrapper);
    } else if (target.placement === 'before') {
      target.element.insertAdjacentElement('beforebegin', wrapper);
    } else {
      target.element.insertAdjacentElement('afterend', wrapper);
    }
    scheduleHiddenLinksFallbackCheck(linksInner);
  });
}

export function renderTvGuideWatchCompanionLinks(
  target: TvGuideInjectionTarget,
  result: WikidataLookupResult,
  options: {
    kind?: TvGuidePageKind;
    isAnime?: boolean;
    searchTitle: string;
    signature: string;
    enabledSites: readonly SiteId[];
    currentId?: string;
    showMissingLinks?: boolean;
    language?: Language;
  },
): void {
  const descriptors = buildTvGuideLinkDescriptors(result, {
    kind: options.kind,
    isAnime: options.isAnime,
    searchTitle: options.searchTitle,
    enabledSites: options.enabledSites,
    currentId: options.currentId,
    showMissingLinks: options.showMissingLinks,
    language: options.language,
  });

  requestAnimationFrame(() => {
    if (!target.element.isConnected) return;

    clearWatchCompanionLinks(document);

    if (descriptors.length === 0) {
      return;
    }

    const wrapper = document.createElement('div');
    const linksClassName = `watchcompanion-tvg-links watchcompanion-tvg-links--${target.variant}`;
    wrapper.className = linksClassName;
    wrapper.dataset.watchcompanion = 'container';
    wrapper.dataset.watchcompanionSignature = options.signature;

    const linksInner = mountLinksInShadowRoot(wrapper, {
      innerClassName: linksClassName,
      providerClassName: 'watchcompanion-tvg-provider',
      descriptors,
      signature: options.signature,
    });

    if (target.placement === 'append') {
      target.element.appendChild(wrapper);
    } else if (target.placement === 'before') {
      target.element.insertAdjacentElement('beforebegin', wrapper);
    } else {
      target.element.insertAdjacentElement('afterend', wrapper);
    }
    scheduleHiddenLinksFallbackCheck(linksInner);
  });
}

export function renderTvmazeWatchCompanionLinks(
  target: TvmazeInjectionTarget,
  result: WikidataLookupResult,
  options: {
    entityKind?: EntityKind;
    seasonNumber?: number | null;
    episodePosition?: EpisodePosition | null;
    parentSeriesResult?: WikidataLookupResult | null;
    isAnime?: boolean;
    isDark?: boolean;
    searchTitle: string;
    signature: string;
    enabledSites: readonly SiteId[];
    currentId?: string;
    showMissingLinks?: boolean;
    language?: Language;
  },
): void {
  const descriptors = buildTvmazeLinkDescriptors(result, {
    entityKind: options.entityKind,
    seasonNumber: options.seasonNumber,
    episodePosition: options.episodePosition,
    parentSeriesResult: options.parentSeriesResult,
    isAnime: options.isAnime,
    searchTitle: options.searchTitle,
    enabledSites: options.enabledSites,
    currentId: options.currentId,
    showMissingLinks: options.showMissingLinks,
    language: options.language,
  });

  requestAnimationFrame(() => {
    if (!target.element.isConnected) return;

    clearWatchCompanionLinks(document);

    if (descriptors.length === 0) {
      return;
    }

    const darkSurface = options.isDark ?? isTvmazeDarkSurface(document);
    const themeClass = darkSurface ? 'watchcompanion-tvm-links--dark' : 'watchcompanion-tvm-links--light';

    const wrapper = document.createElement('div');
    const linksClassName = `watchcompanion-tvm-links watchcompanion-tvm-links--${target.variant} ${themeClass}`;
    wrapper.className = linksClassName;
    wrapper.dataset.watchcompanion = 'container';
    wrapper.dataset.watchcompanionSignature = options.signature;

    const linksInner = mountLinksInShadowRoot(wrapper, {
      innerClassName: linksClassName,
      providerClassName: 'watchcompanion-tvm-provider',
      descriptors,
      signature: options.signature,
    });

    if (target.placement === 'append') {
      target.element.appendChild(wrapper);
    } else if (target.placement === 'before') {
      target.element.insertAdjacentElement('beforebegin', wrapper);
    } else {
      target.element.insertAdjacentElement('afterend', wrapper);
    }
    scheduleHiddenLinksFallbackCheck(linksInner);
  });
}
