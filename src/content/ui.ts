import {
  DEFAULT_ENABLED_SITES,
  DEFAULT_SHOW_MISSING_LINKS,
  getSitesForHost,
  isCinemaSite,
  type HostSiteId,
  type SiteId,
} from '../shared/settings.ts';
import type { WikidataLookupResult } from '../shared/types.ts';
import {
  buildCrunchyrollSearchUrl,
  buildDisneyPlusSearchUrl,
  buildImdbSearchUrl,
  buildKinopoiskSearchUrl,
  buildLetterboxdSearchUrl,
  buildMalSearchUrl,
  buildMetacriticSearchUrl,
  buildMyShowsSearchUrl,
  buildOkkoSearchUrl,
  buildPlexSearchUrl,
  buildRottenTomatoesSearchUrl,
  buildTmdbSearchUrl,
  buildTraktSearchUrl,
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

function formatMatchSourceLabel(matchedBy: WikidataLookupResult['matchedBy']): string {
  switch (matchedBy) {
    case 'imdb':
      return 'IMDb';
    case 'kinopoisk':
      return 'Кинопоиску';
    case 'tmdbMovie':
      return 'TMDB (P4947)';
    case 'tmdbTv':
      return 'TMDB (P4983)';
    case 'crunchyrollLegacy':
      return 'старому ID Crunchyroll (P4110)';
    case 'disneyPlusSeries':
      return 'старому ID сериала Disney+ (P7596)';
    case 'disneyPlusMovie':
      return 'старому ID фильма Disney+ (P7595)';
    case 'okkoMovie':
      return 'Okko (P14727)';
    case 'plex':
    case 'plexParent':
      return 'Plex (P11460)';
    case 'trakt':
      return 'Trakt.tv (P8013)';
    case 'traktMovie':
      return 'Trakt.tv (P12492)';
    case 'rottenTomatoes':
      return 'Rotten Tomatoes (P1258)';
    case 'letterboxd':
      return 'Letterboxd (P6127)';
    case 'metacritic':
      return 'Metacritic (P1712)';
    case 'tvGuide':
      return 'TV Guide (P3804)';
    default:
      return 'другому ID';
  }
}

function buildDescriptorForSite(
  site: SiteId,
  result: WikidataLookupResult,
  options: {
    host: HostSiteId;
    isAnime: boolean;
    searchTitle: string;
    currentId?: string;
    parentId?: string;
    showMissingLinks: boolean;
  },
): LinkDescriptor | null {
  const { host, isAnime, searchTitle, currentId, parentId, showMissingLinks } = options;

  switch (site) {
    case 'wikidata': {
      if (result.wikidataUrl && result.wikidataId) {
        if (host === 'myshows') {
          const isLinked =
            result.matchedBy === 'myshows' ||
            Boolean(currentId && result.myshowsId === currentId);
          return {
            kind: 'wikidata',
            href: result.wikidataUrl,
            title: isLinked
              ? `Викиданные (${result.wikidataId})`
              : `Викиданные (${result.wikidataId}) — найдено по ${formatMatchSourceLabel(result.matchedBy)}, нет связи MyShows (P12035)`,
            ariaLabel: isLinked
              ? `Открыть в Викиданных (${result.wikidataId})`
              : `Открыть в Викиданных (${result.wikidataId}), нет связи P12035`,
            isMissing: !isLinked,
          };
        }

        if (host === 'disneyplus') {
          const isLinked =
            result.matchedBy === 'disneyPlus' ||
            Boolean(currentId && result.disneyPlusId?.toLowerCase() === currentId.toLowerCase());
          return {
            kind: 'wikidata',
            href: result.wikidataUrl,
            title: isLinked
              ? `Викиданные (${result.wikidataId})`
              : `Викиданные (${result.wikidataId}) — найдено по ${formatMatchSourceLabel(result.matchedBy)}, нет связи Disney+ (P13902)`,
            ariaLabel: isLinked
              ? `Открыть в Викиданных (${result.wikidataId})`
              : `Открыть в Викиданных (${result.wikidataId}), нет связи P13902`,
            isMissing: !isLinked,
          };
        }

        if (host === 'okko') {
          const isLinked =
            result.matchedBy === 'okkoMovie' ||
            Boolean(currentId && result.okkoId?.toLowerCase() === currentId.toLowerCase());
          return {
            kind: 'wikidata',
            href: result.wikidataUrl,
            title: isLinked
              ? `Викиданные (${result.wikidataId})`
              : `Викиданные (${result.wikidataId}) — найдено по ${formatMatchSourceLabel(result.matchedBy)}, нет связи Okko (P14727)`,
            ariaLabel: isLinked
              ? `Открыть в Викиданных (${result.wikidataId})`
              : `Открыть в Викиданных (${result.wikidataId}), нет связи P14727`,
            isMissing: !isLinked,
          };
        }

        if (host === 'plex') {
          const isLinked =
            result.matchedBy === 'plex' ||
            result.matchedBy === 'plexParent' ||
            Boolean(currentId && result.plexId?.toLowerCase() === currentId.toLowerCase()) ||
            Boolean(parentId && result.plexId?.toLowerCase() === parentId.toLowerCase());
          return {
            kind: 'wikidata',
            href: result.wikidataUrl,
            title: isLinked
              ? `Викиданные (${result.wikidataId})`
              : `Викиданные (${result.wikidataId}) — найдено по ${formatMatchSourceLabel(result.matchedBy)}, нет связи Plex (P11460)`,
            ariaLabel: isLinked
              ? `Открыть в Викиданных (${result.wikidataId})`
              : `Открыть в Викиданных (${result.wikidataId}), нет связи P11460`,
            isMissing: !isLinked,
          };
        }

        if (host === 'imdb') {
          const isLinked =
            result.matchedBy === 'imdb' ||
            Boolean(currentId && result.imdbId?.toLowerCase() === currentId.toLowerCase());
          return {
            kind: 'wikidata',
            href: result.wikidataUrl,
            title: isLinked
              ? `Викиданные (${result.wikidataId})`
              : `Викиданные (${result.wikidataId}) — найдено по ${formatMatchSourceLabel(result.matchedBy)}, нет связи IMDb (P345)`,
            ariaLabel: isLinked
              ? `Открыть в Викиданных (${result.wikidataId})`
              : `Открыть в Викиданных (${result.wikidataId}), нет связи P345`,
            isMissing: !isLinked,
          };
        }

        if (host === 'kinopoisk') {
          const isLinked =
            result.matchedBy === 'kinopoisk' ||
            Boolean(currentId && result.kinopoiskId === currentId);
          return {
            kind: 'wikidata',
            href: result.wikidataUrl,
            title: isLinked
              ? `Викиданные (${result.wikidataId})`
              : `Викиданные (${result.wikidataId}) — найдено по ${formatMatchSourceLabel(result.matchedBy)}, нет связи Кинопоиска (P2603)`,
            ariaLabel: isLinked
              ? `Открыть в Викиданных (${result.wikidataId})`
              : `Открыть в Викиданных (${result.wikidataId}), нет связи P2603`,
            isMissing: !isLinked,
          };
        }

        if (host === 'tmdb') {
          const isLinked =
            result.matchedBy === 'tmdbMovie' ||
            result.matchedBy === 'tmdbTv' ||
            Boolean(currentId && result.tmdbId === currentId);
          return {
            kind: 'wikidata',
            href: result.wikidataUrl,
            title: isLinked
              ? `Викиданные (${result.wikidataId})`
              : `Викиданные (${result.wikidataId}) — найдено по ${formatMatchSourceLabel(result.matchedBy)}, нет связи TMDB (P4947/P4983)`,
            ariaLabel: isLinked
              ? `Открыть в Викиданных (${result.wikidataId})`
              : `Открыть в Викиданных (${result.wikidataId}), нет связи TMDB`,
            isMissing: !isLinked,
          };
        }

        if (host === 'trakt') {
          const isLinked =
            result.matchedBy === 'trakt' ||
            result.matchedBy === 'traktMovie' ||
            Boolean(currentId && result.traktId?.toLowerCase() === currentId.toLowerCase()) ||
            Boolean(parentId && result.traktMovieId === parentId);
          return {
            kind: 'wikidata',
            href: result.wikidataUrl,
            title: isLinked
              ? `Викиданные (${result.wikidataId})`
              : `Викиданные (${result.wikidataId}) — найдено по ${formatMatchSourceLabel(result.matchedBy)}, нет связи Trakt.tv (P8013/P12492)`,
            ariaLabel: isLinked
              ? `Открыть в Викиданных (${result.wikidataId})`
              : `Открыть в Викиданных (${result.wikidataId}), нет связи Trakt.tv`,
            isMissing: !isLinked,
          };
        }

        if (host === 'letterboxd') {
          const isLinked =
            result.matchedBy === 'letterboxd' ||
            Boolean(currentId && result.letterboxdId?.toLowerCase() === currentId.toLowerCase());
          return {
            kind: 'wikidata',
            href: result.wikidataUrl,
            title: isLinked
              ? `Викиданные (${result.wikidataId})`
              : `Викиданные (${result.wikidataId}) — найдено по ${formatMatchSourceLabel(result.matchedBy)}, нет связи Letterboxd (P6127)`,
            ariaLabel: isLinked
              ? `Открыть в Викиданных (${result.wikidataId})`
              : `Открыть в Викиданных (${result.wikidataId}), нет связи Letterboxd (P6127)`,
            isMissing: !isLinked,
          };
        }

        if (host === 'rottentomatoes') {
          const isLinked =
            result.matchedBy === 'rottenTomatoes' ||
            Boolean(
              currentId && result.rottenTomatoesId?.toLowerCase() === currentId.toLowerCase(),
            );
          return {
            kind: 'wikidata',
            href: result.wikidataUrl,
            title: isLinked
              ? `Викиданные (${result.wikidataId})`
              : `Викиданные (${result.wikidataId}) — найдено по ${formatMatchSourceLabel(result.matchedBy)}, нет связи Rotten Tomatoes (P1258)`,
            ariaLabel: isLinked
              ? `Открыть в Викиданных (${result.wikidataId})`
              : `Открыть в Викиданных (${result.wikidataId}), нет связи Rotten Tomatoes (P1258)`,
            isMissing: !isLinked,
          };
        }

        if (host === 'metacritic') {
          const isLinked =
            result.matchedBy === 'metacritic' ||
            Boolean(currentId && result.metacriticId?.toLowerCase() === currentId.toLowerCase());
          return {
            kind: 'wikidata',
            href: result.wikidataUrl,
            title: isLinked
              ? `Викиданные (${result.wikidataId})`
              : `Викиданные (${result.wikidataId}) — найдено по ${formatMatchSourceLabel(result.matchedBy)}, нет связи Metacritic (P1712)`,
            ariaLabel: isLinked
              ? `Открыть в Викиданных (${result.wikidataId})`
              : `Открыть в Викиданных (${result.wikidataId}), нет связи Metacritic (P1712)`,
            isMissing: !isLinked,
          };
        }

        const isLinked =
          result.matchedBy === 'crunchyroll' ||
          Boolean(currentId && result.crunchyrollId?.toUpperCase() === currentId.toUpperCase());
        return {
          kind: 'wikidata',
          href: result.wikidataUrl,
          title: isLinked
            ? `Викиданные (${result.wikidataId})`
            : `Викиданные (${result.wikidataId}) — найдено по ${formatMatchSourceLabel(result.matchedBy)}, нет связи Crunchyroll (P11330)`,
          ariaLabel: isLinked
            ? `Открыть в Викиданных (${result.wikidataId})`
            : `Открыть в Викиданных (${result.wikidataId}), нет связи P11330`,
          isMissing: !isLinked,
        };
      }

      if (!showMissingLinks) {
        return null;
      }

      return {
        kind: 'wikidata',
        href: buildWikidataSearchUrl(searchTitle),
        title: searchTitle
          ? `Не привязано к Викиданным — искать «${searchTitle}»`
          : 'Поиск в Викиданных',
        ariaLabel: 'Поиск в Викиданных',
        isMissing: true,
      };
    }

    case 'myshows': {
      if (result.myshowsUrl) {
        return {
          kind: 'myshows',
          href: result.myshowsUrl,
          title: 'MyShows',
          ariaLabel: 'Открыть на MyShows',
          isMissing: false,
        };
      }
      if (!showMissingLinks) {
        return null;
      }
      return {
        kind: 'myshows',
        href: buildMyShowsSearchUrl(searchTitle),
        title: searchTitle
          ? `Не привязано к MyShows — искать «${searchTitle}»`
          : 'Поиск на MyShows',
        ariaLabel: 'Поиск на MyShows',
        isMissing: true,
      };
    }

    case 'crunchyroll': {
      if (result.crunchyrollUrl) {
        return {
          kind: 'crunchyroll',
          href: result.crunchyrollUrl,
          title: 'Crunchyroll',
          ariaLabel: 'Открыть на Crunchyroll',
          isMissing: false,
        };
      }
      if (!showMissingLinks || isCinemaSite(host) || !isAnime) {
        return null;
      }
      return {
        kind: 'crunchyroll',
        href: buildCrunchyrollSearchUrl(searchTitle),
        title: searchTitle
          ? `Не привязано к Crunchyroll — искать «${searchTitle}»`
          : 'Поиск на Crunchyroll',
        ariaLabel: 'Поиск на Crunchyroll',
        isMissing: true,
      };
    }

    case 'disneyplus': {
      if (result.disneyPlusUrl) {
        return {
          kind: 'disneyplus',
          href: result.disneyPlusUrl,
          title: 'Disney+',
          ariaLabel: 'Открыть на Disney+',
          isMissing: false,
        };
      }
      if (!showMissingLinks || isCinemaSite(host)) {
        return null;
      }
      return {
        kind: 'disneyplus',
        href: buildDisneyPlusSearchUrl(),
        title: searchTitle
          ? `Не привязано к Disney+ — открыть поиск («${searchTitle}»)`
          : 'Поиск на Disney+',
        ariaLabel: 'Поиск на Disney+',
        isMissing: true,
      };
    }

    case 'okko': {
      if (result.okkoUrl) {
        return {
          kind: 'okko',
          href: result.okkoUrl,
          title: 'Okko',
          ariaLabel: 'Открыть на Okko',
          isMissing: false,
        };
      }
      if (!showMissingLinks || isCinemaSite(host)) {
        return null;
      }
      return {
        kind: 'okko',
        href: buildOkkoSearchUrl(searchTitle),
        title: searchTitle
          ? `Не привязано к Okko — искать «${searchTitle}»`
          : 'Поиск на Okko',
        ariaLabel: 'Поиск на Okko',
        isMissing: true,
      };
    }

    case 'plex': {
      if (result.plexUrl) {
        return {
          kind: 'plex',
          href: result.plexUrl,
          title: 'Plex',
          ariaLabel: 'Открыть на Plex',
          isMissing: false,
        };
      }
      if (!showMissingLinks || isCinemaSite(host)) {
        return null;
      }
      return {
        kind: 'plex',
        href: buildPlexSearchUrl(searchTitle),
        title: searchTitle
          ? `Не привязано к Plex — искать «${searchTitle}»`
          : 'Поиск на Plex',
        ariaLabel: 'Поиск на Plex',
        isMissing: true,
      };
    }

    case 'imdb': {
      if (result.imdbUrl) {
        return {
          kind: 'imdb',
          href: result.imdbUrl,
          title: 'IMDb',
          ariaLabel: 'Открыть на IMDb',
          isMissing: false,
        };
      }
      if (!showMissingLinks) {
        return null;
      }
      return {
        kind: 'imdb',
        href: buildImdbSearchUrl(searchTitle),
        title: searchTitle
          ? `Не привязано к IMDb — искать «${searchTitle}»`
          : 'Поиск на IMDb',
        ariaLabel: 'Поиск на IMDb',
        isMissing: true,
      };
    }

    case 'kinopoisk': {
      if (result.kinopoiskUrl) {
        return {
          kind: 'kinopoisk',
          href: result.kinopoiskUrl,
          title: 'Кинопоиск',
          ariaLabel: 'Открыть на Кинопоиске',
          isMissing: false,
        };
      }
      if (!showMissingLinks) {
        return null;
      }
      return {
        kind: 'kinopoisk',
        href: buildKinopoiskSearchUrl(searchTitle),
        title: searchTitle
          ? `Не привязано к Кинопоиску — искать «${searchTitle}»`
          : 'Поиск на Кинопоиске',
        ariaLabel: 'Поиск на Кинопоиске',
        isMissing: true,
      };
    }

    case 'tmdb': {
      if (result.tmdbUrl) {
        return {
          kind: 'tmdb',
          href: result.tmdbUrl,
          title: 'TMDB',
          ariaLabel: 'Открыть на TMDB',
          isMissing: false,
        };
      }
      if (!showMissingLinks) {
        return null;
      }
      return {
        kind: 'tmdb',
        href: buildTmdbSearchUrl(searchTitle),
        title: searchTitle
          ? `Не привязано к TMDB — искать «${searchTitle}»`
          : 'Поиск на TMDB',
        ariaLabel: 'Поиск на TMDB',
        isMissing: true,
      };
    }

    case 'trakt': {
      if (result.traktUrl) {
        return {
          kind: 'trakt',
          href: result.traktUrl,
          title: 'Trakt.tv',
          ariaLabel: 'Открыть на Trakt.tv',
          isMissing: false,
        };
      }
      if (!showMissingLinks) {
        return null;
      }
      return {
        kind: 'trakt',
        href: buildTraktSearchUrl(searchTitle),
        title: searchTitle
          ? `Не привязано к Trakt.tv — искать «${searchTitle}»`
          : 'Поиск на Trakt.tv',
        ariaLabel: 'Поиск на Trakt.tv',
        isMissing: true,
      };
    }

    case 'letterboxd': {
      if (result.letterboxdUrl) {
        return {
          kind: 'letterboxd',
          href: result.letterboxdUrl,
          title: 'Letterboxd',
          ariaLabel: 'Открыть на Letterboxd',
          isMissing: false,
        };
      }
      if (!showMissingLinks) {
        return null;
      }
      return {
        kind: 'letterboxd',
        href: buildLetterboxdSearchUrl(searchTitle),
        title: searchTitle
          ? `Не привязано к Letterboxd — искать «${searchTitle}»`
          : 'Поиск на Letterboxd',
        ariaLabel: 'Поиск на Letterboxd',
        isMissing: true,
      };
    }

    case 'rottentomatoes': {
      if (result.rottenTomatoesUrl) {
        return {
          kind: 'rottentomatoes',
          href: result.rottenTomatoesUrl,
          title: 'Rotten Tomatoes',
          ariaLabel: 'Открыть на Rotten Tomatoes',
          isMissing: false,
        };
      }
      if (!showMissingLinks) {
        return null;
      }
      return {
        kind: 'rottentomatoes',
        href: buildRottenTomatoesSearchUrl(searchTitle),
        title: searchTitle
          ? `Не привязано к Rotten Tomatoes — искать «${searchTitle}»`
          : 'Поиск на Rotten Tomatoes',
        ariaLabel: 'Поиск на Rotten Tomatoes',
        isMissing: true,
      };
    }

    case 'metacritic': {
      if (result.metacriticUrl) {
        return {
          kind: 'metacritic',
          href: result.metacriticUrl,
          title: 'Metacritic',
          ariaLabel: 'Открыть на Metacritic',
          isMissing: false,
        };
      }
      if (!showMissingLinks) {
        return null;
      }
      return {
        kind: 'metacritic',
        href: buildMetacriticSearchUrl(searchTitle),
        title: searchTitle
          ? `Не привязано к Metacritic — искать «${searchTitle}»`
          : 'Поиск на Metacritic',
        ariaLabel: 'Поиск на Metacritic',
        isMissing: true,
      };
    }

    case 'mal': {
      if (result.malUrl) {
        return {
          kind: 'mal',
          href: result.malUrl,
          title: 'MyAnimeList',
          ariaLabel: 'Открыть на MyAnimeList',
          isMissing: false,
        };
      }
      if (!showMissingLinks || (host !== 'crunchyroll' && !isAnime)) {
        return null;
      }
      return {
        kind: 'mal',
        href: buildMalSearchUrl(searchTitle),
        title: searchTitle
          ? `Не привязано к MyAnimeList — искать «${searchTitle}»`
          : 'Поиск на MyAnimeList',
        ariaLabel: 'Поиск на MyAnimeList',
        isMissing: true,
      };
    }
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
  },
): LinkDescriptor[] {
  const sites = getSitesForHost(options.enabledSites ?? DEFAULT_ENABLED_SITES, 'myshows');
  const showMissingLinks = options.showMissingLinks ?? DEFAULT_SHOW_MISSING_LINKS;
  const links: LinkDescriptor[] = [];

  for (const site of sites) {
    const descriptor = buildDescriptorForSite(site, result, {
      host: 'myshows',
      isAnime: options.isAnime,
      searchTitle: options.searchTitle,
      currentId: options.currentId,
      showMissingLinks,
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
  },
): LinkDescriptor[] {
  const sites = getSitesForHost(options.enabledSites ?? DEFAULT_ENABLED_SITES, 'crunchyroll');
  const showMissingLinks = options.showMissingLinks ?? DEFAULT_SHOW_MISSING_LINKS;
  const links: LinkDescriptor[] = [];

  for (const site of sites) {
    const descriptor = buildDescriptorForSite(site, result, {
      host: 'crunchyroll',
      isAnime: true,
      searchTitle: options.searchTitle,
      currentId: options.currentId,
      showMissingLinks,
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
  },
): LinkDescriptor[] {
  const sites = getSitesForHost(options.enabledSites ?? DEFAULT_ENABLED_SITES, 'disneyplus');
  const showMissingLinks = options.showMissingLinks ?? DEFAULT_SHOW_MISSING_LINKS;
  const links: LinkDescriptor[] = [];

  for (const site of sites) {
    const descriptor = buildDescriptorForSite(site, result, {
      host: 'disneyplus',
      isAnime: Boolean(options.isAnime),
      searchTitle: options.searchTitle,
      currentId: options.currentId,
      showMissingLinks,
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
  },
): LinkDescriptor[] {
  const sites = getSitesForHost(options.enabledSites ?? DEFAULT_ENABLED_SITES, 'okko');
  const showMissingLinks = options.showMissingLinks ?? DEFAULT_SHOW_MISSING_LINKS;
  const links: LinkDescriptor[] = [];

  for (const site of sites) {
    const descriptor = buildDescriptorForSite(site, result, {
      host: 'okko',
      isAnime: Boolean(options.isAnime),
      searchTitle: options.searchTitle,
      currentId: options.currentId,
      showMissingLinks,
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
  },
): LinkDescriptor[] {
  const sites = getSitesForHost(options.enabledSites ?? DEFAULT_ENABLED_SITES, 'plex');
  const showMissingLinks = options.showMissingLinks ?? DEFAULT_SHOW_MISSING_LINKS;
  const links: LinkDescriptor[] = [];

  for (const site of sites) {
    const descriptor = buildDescriptorForSite(site, result, {
      host: 'plex',
      isAnime: Boolean(options.isAnime),
      searchTitle: options.searchTitle,
      currentId: options.currentId,
      parentId: options.parentId,
      showMissingLinks,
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
  },
): LinkDescriptor[] {
  const sites = getSitesForHost(options.enabledSites ?? DEFAULT_ENABLED_SITES, 'imdb');
  const showMissingLinks = options.showMissingLinks ?? DEFAULT_SHOW_MISSING_LINKS;
  const links: LinkDescriptor[] = [];

  for (const site of sites) {
    const descriptor = buildDescriptorForSite(site, result, {
      host: 'imdb',
      isAnime: Boolean(options.isAnime),
      searchTitle: options.searchTitle,
      currentId: options.currentId,
      showMissingLinks,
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
  },
): LinkDescriptor[] {
  const sites = getSitesForHost(options.enabledSites ?? DEFAULT_ENABLED_SITES, 'kinopoisk');
  const showMissingLinks = options.showMissingLinks ?? DEFAULT_SHOW_MISSING_LINKS;
  const links: LinkDescriptor[] = [];

  for (const site of sites) {
    const descriptor = buildDescriptorForSite(site, result, {
      host: 'kinopoisk',
      isAnime: Boolean(options.isAnime),
      searchTitle: options.searchTitle,
      currentId: options.currentId,
      showMissingLinks,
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
  },
): LinkDescriptor[] {
  const sites = getSitesForHost(options.enabledSites ?? DEFAULT_ENABLED_SITES, 'tmdb');
  const showMissingLinks = options.showMissingLinks ?? DEFAULT_SHOW_MISSING_LINKS;
  const links: LinkDescriptor[] = [];

  for (const site of sites) {
    const descriptor = buildDescriptorForSite(site, result, {
      host: 'tmdb',
      isAnime: Boolean(options.isAnime),
      searchTitle: options.searchTitle,
      currentId: options.currentId,
      showMissingLinks,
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
  },
): LinkDescriptor[] {
  const sites = getSitesForHost(options.enabledSites ?? DEFAULT_ENABLED_SITES, 'trakt');
  const showMissingLinks = options.showMissingLinks ?? DEFAULT_SHOW_MISSING_LINKS;
  const links: LinkDescriptor[] = [];

  for (const site of sites) {
    const descriptor = buildDescriptorForSite(site, result, {
      host: 'trakt',
      isAnime: Boolean(options.isAnime),
      searchTitle: options.searchTitle,
      currentId: options.currentId,
      parentId: options.currentMovieId,
      showMissingLinks,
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
  },
): LinkDescriptor[] {
  const sites = getSitesForHost(options.enabledSites ?? DEFAULT_ENABLED_SITES, 'letterboxd');
  const showMissingLinks = options.showMissingLinks ?? DEFAULT_SHOW_MISSING_LINKS;
  const links: LinkDescriptor[] = [];

  for (const site of sites) {
    const descriptor = buildDescriptorForSite(site, result, {
      host: 'letterboxd',
      isAnime: Boolean(options.isAnime),
      searchTitle: options.searchTitle,
      currentId: options.currentId,
      showMissingLinks,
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
  },
): LinkDescriptor[] {
  const sites = getSitesForHost(options.enabledSites ?? DEFAULT_ENABLED_SITES, 'rottentomatoes');
  const showMissingLinks = options.showMissingLinks ?? DEFAULT_SHOW_MISSING_LINKS;
  const links: LinkDescriptor[] = [];

  for (const site of sites) {
    const descriptor = buildDescriptorForSite(site, result, {
      host: 'rottentomatoes',
      isAnime: Boolean(options.isAnime),
      searchTitle: options.searchTitle,
      currentId: options.currentId,
      showMissingLinks,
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
  },
): LinkDescriptor[] {
  const sites = getSitesForHost(options.enabledSites ?? DEFAULT_ENABLED_SITES, 'metacritic');
  const showMissingLinks = options.showMissingLinks ?? DEFAULT_SHOW_MISSING_LINKS;
  const links: LinkDescriptor[] = [];

  for (const site of sites) {
    const descriptor = buildDescriptorForSite(site, result, {
      host: 'metacritic',
      isAnime: Boolean(options.isAnime),
      searchTitle: options.searchTitle,
      currentId: options.currentId,
      showMissingLinks,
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
): HTMLElement {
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

  // Replace the label text node(s) with "Ссылки" while preserving nested DOM structure.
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
          textNode.nodeValue = hasTrailingSpace ? 'Ссылки ' : 'Ссылки';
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
    tab.textContent = 'Ссылки';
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
  },
): void {
  const descriptors = buildLinkDescriptors(result, {
    isAnime: options.isAnime,
    searchTitle: options.searchTitle,
    enabledSites: options.enabledSites,
    currentId: options.currentId,
    showMissingLinks: options.showMissingLinks,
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

    const tabEl = buildMyShowsTabElement(target, descriptors.length, options.signature);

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
  },
): void {
  const descriptors = buildCrunchyrollLinkDescriptors(result, {
    searchTitle: options.searchTitle,
    enabledSites: options.enabledSites,
    currentId: options.currentId,
    showMissingLinks: options.showMissingLinks,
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
  },
): void {
  const descriptors = buildDisneyPlusLinkDescriptors(result, {
    isAnime: options.isAnime,
    searchTitle: options.searchTitle,
    enabledSites: options.enabledSites,
    currentId: options.currentId,
    showMissingLinks: options.showMissingLinks,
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
  },
): void {
  const descriptors = buildImdbLinkDescriptors(result, {
    isAnime: options.isAnime,
    searchTitle: options.searchTitle,
    enabledSites: options.enabledSites,
    currentId: options.currentId,
    showMissingLinks: options.showMissingLinks,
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
  },
): void {
  const descriptors = buildKinopoiskLinkDescriptors(result, {
    isAnime: options.isAnime,
    searchTitle: options.searchTitle,
    enabledSites: options.enabledSites,
    currentId: options.currentId,
    showMissingLinks: options.showMissingLinks,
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
  },
): void {
  const descriptors = buildTmdbLinkDescriptors(result, {
    isAnime: options.isAnime,
    searchTitle: options.searchTitle,
    enabledSites: options.enabledSites,
    currentId: options.currentId,
    showMissingLinks: options.showMissingLinks,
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
  },
): void {
  const descriptors = buildOkkoLinkDescriptors(result, {
    isAnime: options.isAnime,
    searchTitle: options.searchTitle,
    enabledSites: options.enabledSites,
    currentId: options.currentId,
    showMissingLinks: options.showMissingLinks,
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
  },
): void {
  const descriptors = buildPlexLinkDescriptors(result, {
    isAnime: options.isAnime,
    searchTitle: options.searchTitle,
    enabledSites: options.enabledSites,
    currentId: options.currentId,
    parentId: options.parentId,
    showMissingLinks: options.showMissingLinks,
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
  },
): void {
  const descriptors = buildTraktLinkDescriptors(result, {
    isAnime: options.isAnime,
    searchTitle: options.searchTitle,
    enabledSites: options.enabledSites,
    currentId: options.currentId,
    currentMovieId: options.currentMovieId,
    showMissingLinks: options.showMissingLinks,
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
  },
): void {
  const descriptors = buildLetterboxdLinkDescriptors(result, {
    isAnime: options.isAnime,
    searchTitle: options.searchTitle,
    enabledSites: options.enabledSites,
    currentId: options.currentId,
    showMissingLinks: options.showMissingLinks,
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
  },
): void {
  const descriptors = buildRottenTomatoesLinkDescriptors(result, {
    isAnime: options.isAnime,
    searchTitle: options.searchTitle,
    enabledSites: options.enabledSites,
    currentId: options.currentId,
    showMissingLinks: options.showMissingLinks,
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
  },
): void {
  const descriptors = buildMetacriticLinkDescriptors(result, {
    isAnime: options.isAnime,
    searchTitle: options.searchTitle,
    enabledSites: options.enabledSites,
    currentId: options.currentId,
    showMissingLinks: options.showMissingLinks,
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
