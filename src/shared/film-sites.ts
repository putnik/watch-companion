// Auto-generated from Wikidata film identifier properties (P31 = Q29542094)
// Excludes deprecated/archived properties, adult/pornography properties, formatterless properties,
// and properties already handled by dedicated host integrations.
import type { SiteCountry, SiteRole } from './types.ts';

export type ExtraFilmSiteId =
  | 'atmovies'
  | 'm1905'
  | 'aathavanitligani'
  | 'oscars_db'
  | 'academycollection'
  | 'adorocinema'
  | 'afi'
  | 'afisha'
  | 'africultures'
  | 'allocine'
  | 'anica'
  | 'animator_ru'
  | 'ann'
  | 'appletv'
  | 'artdoc'
  | 'badtaste'
  | 'bmdb'
  | 'bechdeltest'
  | 'btva'
  | 'bfi'
  | 'bluray_com'
  | 'bollywoodhungama'
  | 'brewtv'
  | 'britishpathe'
  | 'cbfc'
  | 'cesar_award'
  | 'cine21'
  | 'cinecartaz'
  | 'cinefan_ro'
  | 'cinefox'
  | 'cinemabelgica'
  | 'cinemacontext'
  | 'cinemaofisrael'
  | 'cinema_de'
  | 'cinemaazi'
  | 'cinemaitaliano'
  | 'cinemarx'
  | 'cinematoday'
  | 'cinematografo'
  | 'cinenacional'
  | 'cineplex_de'
  | 'cinept'
  | 'cineuropa'
  | 'cnc_visa'
  | 'comingsoon_it'
  | 'commonsensemedia'
  | 'crewunited'
  | 'criticker'
  | 'dfi'
  | 'danskefilm'
  | 'daum_movie'
  | 'deafmovie'
  | 'decine21'
  | 'synchronkartei'
  | 'dhliz'
  | 'doesthedogdie'
  | 'dove_org'
  | 'dzygamdb'
  | 'edb'
  | 'efis'
  | 'eiga_com'
  | 'elcinema'
  | 'eldoblaje'
  | 'elonet'
  | 'fandango'
  | 'fbw'
  | 'filmindonesia'
  | 'film_documentaire'
  | 'film_ru'
  | 'filmaffinity'
  | 'filmas_lv'
  | 'filmdienst'
  | 'filmfriend'
  | 'filmitalia'
  | 'fdb_cz'
  | 'filmovyprehled'
  | 'filmow'
  | 'filmpolski'
  | 'filmportal'
  | 'filmstarts'
  | 'filmstriben'
  | 'filmtv_it'
  | 'filmweb_no'
  | 'filmweb_pl'
  | 'fvlb'
  | 'garance'
  | 'geocinema'
  | 'globoplay'
  | 'gog'
  | 'gosfilmofond'
  | 'hbomax'
  | 'hkcinema_ru'
  | 'hkmdb'
  | 'filmarchiv_hu'
  | 'icaa'
  | 'ign'
  | 'ilcinemaritrovato'
  | 'ina'
  | 'indiancinema'
  | 'iszdb'
  | 'jfdb'
  | 'kinenote'
  | 'kinomail'
  | 'kinoteatr_ru'
  | 'kinoteatr_ua'
  | 'kinobaza'
  | 'kinobox'
  | 'kinofilms_ua'
  | 'kinoglaz'
  | 'kinopolis'
  | 'kinorium'
  | 'kmdb'
  | 'kobis'
  | 'kvikmyndir'
  | 'libreflix'
  | 'lkc_lt'
  | 'lumiere'
  | 'm3db'
  | 'maoyan'
  | 'maxmovie'
  | 'mediaqueer'
  | 'medietilsynet'
  | 'megogo'
  | 'memobase'
  | 'mosfilm'
  | 'moviewalker'
  | 'moviebuff'
  | 'moviefone'
  | 'movieid'
  | 'movielens'
  | 'moviemeter'
  | 'moviepilot'
  | 'movieplayer_it'
  | 'moviesanywhere'
  | 'movist'
  | 'filmratings'
  | 'mppda'
  | 'mrqe'
  | 'mydramalist'
  | 'mymovies_it'
  | 'nfaj'
  | 'nfb'
  | 'naver_movie'
  | 'filmfestival_nl'
  | 'netflix'
  | 'nientepopcorn'
  | 'nb_filmografi'
  | 'nzonscreen'
  | 'ofdb'
  | 'okino_ua'
  | 'ouvoir'
  | 'padma'
  | 'paramountplus'
  | 'port_hu'
  | 'primevideo'
  | 'rogerebert'
  | 'rusactors'
  | 'culture_gov_ru'
  | 'scope_dk'
  | 'scripts_com'
  | 'seret'
  | 'shanghai_library'
  | 'siamzone'
  | 'silentera'
  | 'sinemalar'
  | 'sinematurk'
  | 'sinhala_cinema'
  | 'sourehcinema'
  | 'sratim'
  | 'sts'
  | 'sundance_archive'
  | 'sfdb'
  | 'swissfilms'
  | 'telerama'
  | 'criterion'
  | 'thetvdb'
  | 'tubi'
  | 'tsa_tr'
  | 'tvspielfilm'
  | 'tv3_cat'
  | 'tving'
  | 'unifrance'
  | 'wikitrek'
  | 'wmoov'
  | 'wowkorea'
  | 'wga'
  | 'xfinity';

export type CustomFilmIconKind =
  | 'netflix'
  | 'primevideo'
  | 'appletv'
  | 'hbomax'
  | 'paramountplus'
  | 'tubi'
  | 'filmaffinity'
  | 'allocine'
  | 'thetvdb'
  | 'filmweb'
  | 'kinorium'
  | 'megogo'
  | 'afisha'
  | 'filmru'
  | 'mydramalist'
  | 'ann'
  | 'gog'
  | 'ign'
  | 'bluray'
  | 'criterion'
  | 'bfi';

export interface FilmSitePropertyDef {
  property: string;
  urlTemplate: string;
}

export interface FilmSiteIconDef {
  bg: string;
  fg?: string;
  text: string;
  custom?: CustomFilmIconKind;
  file?: string;
}

export interface FilmSiteDefinition {
  id: ExtraFilmSiteId;
  nameEn: string;
  nameRu: string;
  roles: readonly SiteRole[];
  country: SiteCountry;
  homepage: string;
  searchUrlTemplate?: string;
  supportsSeries?: boolean;
  animeOnly?: boolean;
  properties: readonly FilmSitePropertyDef[];
  icon: FilmSiteIconDef;
}

export const EXTRA_FILM_SITES: readonly FilmSiteDefinition[] = [
  {
    "id": "atmovies",
    "nameEn": "@movies",
    "nameRu": "@movies",
    "roles": [
      "database"
    ],
    "country": "TW",
    "homepage": "https://app2.atmovies.com.tw/",
    "properties": [
      {
        "property": "P15151",
        "urlTemplate": "https://app2.atmovies.com.tw/film/$1"
      }
    ],
    "icon": {
      "bg": "#0E7490",
      "text": "MOV",
      "file": "atmovies.png"
    }
  },
  {
    "id": "m1905",
    "nameEn": "1905.com",
    "nameRu": "1905.com",
    "roles": [
      "database"
    ],
    "country": "CN",
    "homepage": "https://www.1905.com/mdb/film/",
    "properties": [
      {
        "property": "P10537",
        "urlTemplate": "https://www.1905.com/mdb/film/$1/"
      }
    ],
    "icon": {
      "bg": "#0E7490",
      "text": "190",
      "file": "m1905.svg"
    }
  },
  {
    "id": "aathavanitligani",
    "nameEn": "Aathavanitli Gani",
    "nameRu": "Aathavanitli Gani",
    "roles": [
      "database"
    ],
    "country": "IN",
    "homepage": "https://www.aathavanitli-gani.com/",
    "properties": [
      {
        "property": "P11224",
        "urlTemplate": "https://www.aathavanitli-gani.com/Chitrapat/$1"
      }
    ],
    "icon": {
      "bg": "#9A3412",
      "text": "AG",
      "file": "aathavanitligani.png"
    }
  },
  {
    "id": "oscars_db",
    "nameEn": "Academy Awards Database",
    "nameRu": "База премии «Оскар»",
    "roles": [
      "database"
    ],
    "country": "US",
    "homepage": "https://awardsdatabase.oscars.org/",
    "properties": [
      {
        "property": "P6145",
        "urlTemplate": "https://awardsdatabase.oscars.org/Search/Nominations?filmId=$1&view=2-Film%20Title-Alpha"
      }
    ],
    "icon": {
      "bg": "#B45309",
      "text": "AAD",
      "file": "oscars_db.png"
    }
  },
  {
    "id": "academycollection",
    "nameEn": "Academy Collection",
    "nameRu": "Коллекция Киноакадемии",
    "roles": [
      "database"
    ],
    "country": "US",
    "homepage": "https://academycollection.org",
    "properties": [
      {
        "property": "P7118",
        "urlTemplate": "https://www.academycollection.org/search/#/entity/academy/$1"
      }
    ],
    "icon": {
      "bg": "#15803D",
      "text": "AC",
      "file": "academycollection.png"
    }
  },
  {
    "id": "adorocinema",
    "nameEn": "AdoroCinema",
    "nameRu": "AdoroCinema",
    "roles": [
      "database"
    ],
    "country": "BR",
    "homepage": "https://www.adorocinema.com/",
    "properties": [
      {
        "property": "P7777",
        "urlTemplate": "https://www.adorocinema.com/filmes/filme-$1/"
      }
    ],
    "icon": {
      "bg": "#9D174D",
      "text": "AC",
      "file": "adorocinema.png"
    }
  },
  {
    "id": "afi",
    "nameEn": "AFI Catalog",
    "nameRu": "Каталог AFI",
    "roles": [
      "database"
    ],
    "country": "US",
    "homepage": "https://www.afi.com/",
    "properties": [
      {
        "property": "P3593",
        "urlTemplate": "https://catalog.afi.com/Catalog/moviedetails/$1"
      }
    ],
    "icon": {
      "bg": "#BE123C",
      "text": "AC",
      "file": "afi.svg"
    }
  },
  {
    "id": "afisha",
    "nameEn": "Afisha",
    "nameRu": "Афиша",
    "roles": [
      "database"
    ],
    "country": "RU",
    "homepage": "https://afisha.ru",
    "searchUrlTemplate": "https://www.afisha.ru/search/?query=$q",
    "properties": [
      {
        "property": "P10773",
        "urlTemplate": "https://www.afisha.ru/movie/$1"
      }
    ],
    "icon": {
      "bg": "#FF2E2E",
      "text": "А",
      "custom": "afisha",
      "file": "afisha.png"
    }
  },
  {
    "id": "africultures",
    "nameEn": "Africultures",
    "nameRu": "Africultures",
    "roles": [
      "database"
    ],
    "country": "FR",
    "homepage": "http://africultures.com",
    "properties": [
      {
        "property": "P4513",
        "urlTemplate": "http://africultures.com/films/?no=$1"
      }
    ],
    "icon": {
      "bg": "#7C3AED",
      "text": "AFR",
      "file": "africultures.png"
    }
  },
  {
    "id": "allocine",
    "nameEn": "AlloCiné",
    "nameRu": "AlloCiné",
    "roles": [
      "database"
    ],
    "country": "FR",
    "homepage": "http://www.allocine.fr/",
    "searchUrlTemplate": "https://www.allocine.fr/rechercher/?q=$q",
    "properties": [
      {
        "property": "P1265",
        "urlTemplate": "https://www.allocine.fr/film/fichefilm_gen_cfilm=$1.html"
      }
    ],
    "icon": {
      "bg": "#FECC00",
      "fg": "#111111",
      "text": "AC",
      "custom": "allocine",
      "file": "allocine.svg"
    }
  },
  {
    "id": "anica",
    "nameEn": "ANICA",
    "nameRu": "ANICA",
    "roles": [
      "database"
    ],
    "country": "IT",
    "homepage": "http://www.archiviodelcinemaitaliano.it/",
    "properties": [
      {
        "property": "P6151",
        "urlTemplate": "http://www.archiviodelcinemaitaliano.it/index.php/scheda.html?codice=$1"
      }
    ],
    "icon": {
      "bg": "#BE123C",
      "text": "ANI",
      "file": "anica.png"
    }
  },
  {
    "id": "animator_ru",
    "nameEn": "Animator.ru",
    "nameRu": "Аниматор.ру",
    "roles": [
      "database"
    ],
    "country": "RU",
    "homepage": "http://www.animator.ru/db/",
    "properties": [
      {
        "property": "P1934",
        "urlTemplate": "https://www.animator.ru/db/?p=show_film&fid=$1"
      }
    ],
    "icon": {
      "bg": "#6B7280",
      "text": "ANI"
    }
  },
  {
    "id": "ann",
    "nameEn": "Anime News Network",
    "nameRu": "Anime News Network",
    "roles": [
      "database"
    ],
    "country": "global",
    "homepage": "https://www.animenewsnetwork.com/",
    "searchUrlTemplate": "https://www.animenewsnetwork.com/search?q=$q",
    "supportsSeries": true,
    "animeOnly": true,
    "properties": [
      {
        "property": "P1985",
        "urlTemplate": "https://www.animenewsnetwork.com/encyclopedia/anime.php?id=$1"
      }
    ],
    "icon": {
      "bg": "#2C5AA0",
      "text": "ANN",
      "custom": "ann",
      "file": "ann.svg"
    }
  },
  {
    "id": "appletv",
    "nameEn": "Apple TV",
    "nameRu": "Apple TV",
    "roles": [
      "cinema"
    ],
    "country": "global",
    "homepage": "https://tv.apple.com",
    "searchUrlTemplate": "https://tv.apple.com/search?term=$q",
    "properties": [
      {
        "property": "P9586",
        "urlTemplate": "https://tv.apple.com/movie/$1"
      },
      {
        "property": "P6398",
        "urlTemplate": "https://itunes.apple.com/us/movie/id$1"
      }
    ],
    "icon": {
      "bg": "#111111",
      "fg": "#FFFFFF",
      "text": "tv",
      "custom": "appletv",
      "file": "appletv.svg"
    }
  },
  {
    "id": "artdoc",
    "nameEn": "Artdoc.Media",
    "nameRu": "АртдокМедиа",
    "roles": [
      "cinema"
    ],
    "country": "RU",
    "homepage": "https://artdoc.media/movie",
    "properties": [
      {
        "property": "P14139",
        "urlTemplate": "https://artdoc.media/movie/$1"
      }
    ],
    "icon": {
      "bg": "#B45309",
      "text": "AM",
      "file": "artdoc.svg"
    }
  },
  {
    "id": "badtaste",
    "nameEn": "BadTaste.it",
    "nameRu": "BadTaste.it",
    "roles": [
      "database"
    ],
    "country": "IT",
    "homepage": "https://www.badtaste.it/",
    "properties": [
      {
        "property": "P6196",
        "urlTemplate": "https://www.badtaste.it/film/$1"
      }
    ],
    "icon": {
      "bg": "#0F766E",
      "text": "BT",
      "file": "badtaste.png"
    }
  },
  {
    "id": "bmdb",
    "nameEn": "Bangla Movie Database",
    "nameRu": "Bangla Movie Database",
    "roles": [
      "database"
    ],
    "country": "BD",
    "homepage": "http://www.bmdb.com.bd",
    "properties": [
      {
        "property": "P3821",
        "urlTemplate": "https://www.bmdb.com.bd/$1/"
      }
    ],
    "icon": {
      "bg": "#0369A1",
      "text": "BMD",
      "file": "bmdb.png"
    }
  },
  {
    "id": "bechdeltest",
    "nameEn": "Bechdel Test Movie List",
    "nameRu": "Bechdel Test Movie List",
    "roles": [
      "database"
    ],
    "country": "global",
    "homepage": "https://bechdeltest.com/",
    "properties": [
      {
        "property": "P4632",
        "urlTemplate": "https://bechdeltest.com/view/$1/"
      }
    ],
    "icon": {
      "bg": "#6B7280",
      "text": "BTM"
    }
  },
  {
    "id": "btva",
    "nameEn": "Behind The Voice Actors",
    "nameRu": "Behind The Voice Actors",
    "roles": [
      "database"
    ],
    "country": "US",
    "homepage": "https://www.behindthevoiceactors.com/",
    "properties": [
      {
        "property": "P5384",
        "urlTemplate": "https://www.behindthevoiceactors.com/movies/$1/"
      }
    ],
    "icon": {
      "bg": "#4338CA",
      "text": "BTV",
      "file": "btva.png"
    }
  },
  {
    "id": "bfi",
    "nameEn": "BFI National Archive",
    "nameRu": "Архив BFI",
    "roles": [
      "database"
    ],
    "country": "GB",
    "homepage": "https://bfi.org.uk/",
    "properties": [
      {
        "property": "P2703",
        "urlTemplate": "https://collections-search.bfi.org.uk/web/Details/ChoiceFilmWorks/$1"
      }
    ],
    "icon": {
      "bg": "#111111",
      "text": "BFI",
      "custom": "bfi"
    }
  },
  {
    "id": "bluray_com",
    "nameEn": "Blu-ray.com",
    "nameRu": "Blu-ray.com",
    "roles": [
      "database"
    ],
    "country": "global",
    "homepage": "https://www.blu-ray.com/",
    "properties": [
      {
        "property": "P13992",
        "urlTemplate": "https://www.blu-ray.com/_/$1/"
      }
    ],
    "icon": {
      "bg": "#0072CE",
      "text": "BD",
      "custom": "bluray",
      "file": "bluray_com.png"
    }
  },
  {
    "id": "bollywoodhungama",
    "nameEn": "Bollywood Hungama",
    "nameRu": "Bollywood Hungama",
    "roles": [
      "database"
    ],
    "country": "IN",
    "homepage": "https://www.bollywoodhungama.com/movies/",
    "properties": [
      {
        "property": "P8674",
        "urlTemplate": "https://www.bollywoodhungama.com/movie/$1"
      }
    ],
    "icon": {
      "bg": "#9A3412",
      "text": "BH",
      "file": "bollywoodhungama.png"
    }
  },
  {
    "id": "brewtv",
    "nameEn": "Brew TV",
    "nameRu": "Brew TV",
    "roles": [
      "cinema"
    ],
    "country": "global",
    "homepage": "https://www.brew.tv",
    "properties": [
      {
        "property": "P14403",
        "urlTemplate": "https://www.brew.tv/movie/$1"
      }
    ],
    "icon": {
      "bg": "#9D174D",
      "text": "BT",
      "file": "brewtv.png"
    }
  },
  {
    "id": "britishpathe",
    "nameEn": "British Pathé",
    "nameRu": "British Pathé",
    "roles": [
      "database"
    ],
    "country": "GB",
    "homepage": "https://www.britishpathe.com",
    "properties": [
      {
        "property": "P12352",
        "urlTemplate": "https://www.britishpathe.com/asset/$1"
      }
    ],
    "icon": {
      "bg": "#334155",
      "text": "BP",
      "file": "britishpathe.png"
    }
  },
  {
    "id": "cbfc",
    "nameEn": "CBFC India",
    "nameRu": "CBFC (Индия)",
    "roles": [
      "database"
    ],
    "country": "IN",
    "homepage": "https://cbfcindia.gov.in/",
    "properties": [
      {
        "property": "P13428",
        "urlTemplate": "https://cbfcindia.gov.in/cbfcAdmin/search-result.php?recid=$1"
      }
    ],
    "icon": {
      "bg": "#C2410C",
      "text": "CI",
      "file": "cbfc.png"
    }
  },
  {
    "id": "cesar_award",
    "nameEn": "César Award",
    "nameRu": "Премия «Сезар»",
    "roles": [
      "database"
    ],
    "country": "FR",
    "homepage": "https://www.academie-cinema.org/palmares/",
    "properties": [
      {
        "property": "P5318",
        "urlTemplate": "https://www.academie-cinema.org/films/wd-$1/"
      }
    ],
    "icon": {
      "bg": "#0F766E",
      "text": "CA",
      "file": "cesar_award.png"
    }
  },
  {
    "id": "cine21",
    "nameEn": "CINE21",
    "nameRu": "CINE21",
    "roles": [
      "database"
    ],
    "country": "KR",
    "homepage": "https://cine21.com/",
    "properties": [
      {
        "property": "P8908",
        "urlTemplate": "https://cine21.com/movie/info/?movie_id=$1"
      }
    ],
    "icon": {
      "bg": "#6D28D9",
      "text": "CIN",
      "file": "cine21.svg"
    }
  },
  {
    "id": "cinecartaz",
    "nameEn": "CineCartaz",
    "nameRu": "CineCartaz",
    "roles": [
      "database"
    ],
    "country": "PT",
    "homepage": "https://cinecartaz.publico.pt/",
    "properties": [
      {
        "property": "P10454",
        "urlTemplate": "https://cinecartaz.publico.pt/Filme/$1"
      }
    ],
    "icon": {
      "bg": "#0369A1",
      "text": "CC",
      "file": "cinecartaz.png"
    }
  },
  {
    "id": "cinefan_ro",
    "nameEn": "CineFAN.ro",
    "nameRu": "CineFAN.ro",
    "roles": [
      "database"
    ],
    "country": "RO",
    "homepage": "http://cinefan.ro",
    "properties": [
      {
        "property": "P9203",
        "urlTemplate": "https://cinefan.ro/filme/film/$1"
      }
    ],
    "icon": {
      "bg": "#9A3412",
      "text": "CIN",
      "file": "cinefan_ro.svg"
    }
  },
  {
    "id": "cinefox",
    "nameEn": "CINEFOX",
    "nameRu": "CINEFOX",
    "roles": [
      "cinema"
    ],
    "country": "KR",
    "homepage": "https://www.cinefox.com/",
    "properties": [
      {
        "property": "P14418",
        "urlTemplate": "https://www.cinefox.com/vod/view?product_seq=$1"
      }
    ],
    "icon": {
      "bg": "#6D28D9",
      "text": "CIN",
      "file": "cinefox.png"
    }
  },
  {
    "id": "cinemabelgica",
    "nameEn": "Cinema Belgica",
    "nameRu": "Cinema Belgica",
    "roles": [
      "database"
    ],
    "country": "BE",
    "homepage": "https://data.cinemabelgica.be/film",
    "properties": [
      {
        "property": "P13235",
        "urlTemplate": "https://data.cinemabelgica.be/film/$1"
      }
    ],
    "icon": {
      "bg": "#0E7490",
      "text": "CB",
      "file": "cinemabelgica.svg"
    }
  },
  {
    "id": "cinemacontext",
    "nameEn": "Cinema Context",
    "nameRu": "Cinema Context",
    "roles": [
      "database"
    ],
    "country": "NL",
    "homepage": "https://www.cinemacontext.nl/",
    "properties": [
      {
        "property": "P8296",
        "urlTemplate": "https://www.cinemacontext.nl/id/$1"
      }
    ],
    "icon": {
      "bg": "#B45309",
      "text": "CC",
      "file": "cinemacontext.svg"
    }
  },
  {
    "id": "cinemaofisrael",
    "nameEn": "Cinema of Israel",
    "nameRu": "Cinema of Israel",
    "roles": [
      "database"
    ],
    "country": "IL",
    "homepage": "http://www.cinemaofisrael.co.il/",
    "properties": [
      {
        "property": "P3445",
        "urlTemplate": "https://www.cinemaofisrael.co.il/?p=$1"
      }
    ],
    "icon": {
      "bg": "#6B7280",
      "text": "COI"
    }
  },
  {
    "id": "cinema_de",
    "nameEn": "Cinema.de",
    "nameRu": "Cinema.de",
    "roles": [
      "database"
    ],
    "country": "DE",
    "homepage": "https://www.cinema.de",
    "properties": [
      {
        "property": "P3933",
        "urlTemplate": "https://www.cinema.de/$1"
      }
    ],
    "icon": {
      "bg": "#9A3412",
      "text": "CIN",
      "file": "cinema_de.png"
    }
  },
  {
    "id": "cinemaazi",
    "nameEn": "Cinemaazi",
    "nameRu": "Cinemaazi",
    "roles": [
      "database"
    ],
    "country": "IN",
    "homepage": "https://www.cinemaazi.com/",
    "properties": [
      {
        "property": "P11256",
        "urlTemplate": "https://www.cinemaazi.com/film/$1"
      }
    ],
    "icon": {
      "bg": "#3F6212",
      "text": "CIN",
      "file": "cinemaazi.png"
    }
  },
  {
    "id": "cinemaitaliano",
    "nameEn": "Cinemaitaliano",
    "nameRu": "Cinemaitaliano",
    "roles": [
      "database"
    ],
    "country": "IT",
    "homepage": "https://cinemaitaliano.info",
    "properties": [
      {
        "property": "P9848",
        "urlTemplate": "https://cinemaitaliano.info/$1"
      }
    ],
    "icon": {
      "bg": "#9D174D",
      "text": "CIN",
      "file": "cinemaitaliano.png"
    }
  },
  {
    "id": "cinemarx",
    "nameEn": "CinemaRX",
    "nameRu": "CinemaRX",
    "roles": [
      "database"
    ],
    "country": "RO",
    "homepage": "https://cinemarx.ro/",
    "properties": [
      {
        "property": "P9204",
        "urlTemplate": "https://cinemarx.ro/film/$1"
      }
    ],
    "icon": {
      "bg": "#0F766E",
      "text": "CRX",
      "file": "cinemarx.png"
    }
  },
  {
    "id": "cinematoday",
    "nameEn": "CINEMATODAY",
    "nameRu": "CINEMATODAY",
    "roles": [
      "database"
    ],
    "country": "JP",
    "homepage": "https://www.cinematoday.jp/",
    "properties": [
      {
        "property": "P14523",
        "urlTemplate": "https://www.cinematoday.jp/movie/$1"
      }
    ],
    "icon": {
      "bg": "#6D28D9",
      "text": "CIN",
      "file": "cinematoday.png"
    }
  },
  {
    "id": "cinematografo",
    "nameEn": "Cinematografo.it",
    "nameRu": "Cinematografo.it",
    "roles": [
      "database"
    ],
    "country": "IT",
    "homepage": "https://www.cinematografo.it/trova-film",
    "properties": [
      {
        "property": "P11346",
        "urlTemplate": "https://www.cinematografo.it/film/$1"
      },
      {
        "property": "P4786",
        "urlTemplate": "https://www.cinematografo.it/pls/cinematografo/consultazione.redirect?sch=$1"
      }
    ],
    "icon": {
      "bg": "#9D174D",
      "text": "CIN",
      "file": "cinematografo.png"
    }
  },
  {
    "id": "cinenacional",
    "nameEn": "Cinenacional.com",
    "nameRu": "Cinenacional.com",
    "roles": [
      "database"
    ],
    "country": "AR",
    "homepage": "http://www.cinenacional.com/",
    "properties": [
      {
        "property": "P3851",
        "urlTemplate": "https://cinenacional.com/pelicula/$1"
      }
    ],
    "icon": {
      "bg": "#0F766E",
      "text": "CIN",
      "file": "cinenacional.png"
    }
  },
  {
    "id": "cineplex_de",
    "nameEn": "Cineplex Germany",
    "nameRu": "Cineplex (Германия)",
    "roles": [
      "database"
    ],
    "country": "DE",
    "homepage": "https://www.cineplex.de",
    "properties": [
      {
        "property": "P3077",
        "urlTemplate": "https://www.cineplex.de/film/id/$1"
      }
    ],
    "icon": {
      "bg": "#3F6212",
      "text": "CG",
      "file": "cineplex_de.svg"
    }
  },
  {
    "id": "cinept",
    "nameEn": "CinePT",
    "nameRu": "CinePT",
    "roles": [
      "database"
    ],
    "country": "PT",
    "homepage": "http://www.cinept.ubi.pt",
    "properties": [
      {
        "property": "P7593",
        "urlTemplate": "https://www.cinept.ubi.pt/pt/filme/$1"
      }
    ],
    "icon": {
      "bg": "#4338CA",
      "text": "CPT",
      "file": "cinept.png"
    }
  },
  {
    "id": "cineuropa",
    "nameEn": "Cineuropa",
    "nameRu": "Cineuropa",
    "roles": [
      "database"
    ],
    "country": "global",
    "homepage": "https://www.cineuropa.org",
    "properties": [
      {
        "property": "P5791",
        "urlTemplate": "https://cineuropa.org/en/film/$1/"
      }
    ],
    "icon": {
      "bg": "#0E7490",
      "text": "CIN",
      "file": "cineuropa.svg"
    }
  },
  {
    "id": "cnc_visa",
    "nameEn": "CNC Visa (France)",
    "nameRu": "Реестр CNC (Франция)",
    "roles": [
      "database"
    ],
    "country": "FR",
    "homepage": "https://www.cnc.fr/professionnels/visas-et-classification/",
    "properties": [
      {
        "property": "P2755",
        "urlTemplate": "https://www.cnc.fr/professionnels/visas-et-classification/$1"
      }
    ],
    "icon": {
      "bg": "#334155",
      "text": "CV",
      "file": "cnc_visa.svg"
    }
  },
  {
    "id": "comingsoon_it",
    "nameEn": "ComingSoon.it",
    "nameRu": "ComingSoon.it",
    "roles": [
      "database"
    ],
    "country": "IT",
    "homepage": "https://www.comingsoon.it/film/",
    "properties": [
      {
        "property": "P7132",
        "urlTemplate": "https://www.comingsoon.it/Film/Scheda/Trama/?key=$1"
      }
    ],
    "icon": {
      "bg": "#0F766E",
      "text": "CS",
      "file": "comingsoon_it.png"
    }
  },
  {
    "id": "commonsensemedia",
    "nameEn": "Common Sense Media",
    "nameRu": "Common Sense Media",
    "roles": [
      "database"
    ],
    "country": "US",
    "homepage": "https://www.commonsensemedia.org/",
    "supportsSeries": true,
    "properties": [
      {
        "property": "P7091",
        "urlTemplate": "https://www.commonsensemedia.org/node/$1"
      }
    ],
    "icon": {
      "bg": "#334155",
      "text": "CSM",
      "file": "commonsensemedia.png"
    }
  },
  {
    "id": "crewunited",
    "nameEn": "Crew United",
    "nameRu": "Crew United",
    "roles": [
      "database"
    ],
    "country": "DE",
    "homepage": "https://www.crew-united.com/",
    "supportsSeries": true,
    "properties": [
      {
        "property": "P6359",
        "urlTemplate": "https://www.crew-united.com/projects/displayProjectdata.asp?IDPD=$1"
      }
    ],
    "icon": {
      "bg": "#4338CA",
      "text": "CU",
      "file": "crewunited.png"
    }
  },
  {
    "id": "criticker",
    "nameEn": "Criticker",
    "nameRu": "Criticker",
    "roles": [
      "tracker",
      "database"
    ],
    "country": "global",
    "homepage": "https://www.criticker.com/films/",
    "properties": [
      {
        "property": "P14778",
        "urlTemplate": "https://www.criticker.com/film/$1/"
      }
    ],
    "icon": {
      "bg": "#B45309",
      "text": "CRI",
      "file": "criticker.png"
    }
  },
  {
    "id": "dfi",
    "nameEn": "Danish Film Database (DFI)",
    "nameRu": "Датская фильмография (DFI)",
    "roles": [
      "database"
    ],
    "country": "DK",
    "homepage": "https://www.dfi.dk/",
    "properties": [
      {
        "property": "P1804",
        "urlTemplate": "https://www.dfi.dk/viden-om-film/filmdatabasen/film/$1"
      }
    ],
    "icon": {
      "bg": "#C2410C",
      "text": "DFD",
      "file": "dfi.png"
    }
  },
  {
    "id": "danskefilm",
    "nameEn": "danskefilm.dk",
    "nameRu": "danskefilm.dk",
    "roles": [
      "database"
    ],
    "country": "DK",
    "homepage": "https://www.danskefilm.dk/",
    "properties": [
      {
        "property": "P3785",
        "urlTemplate": "https://www.danskefilm.dk/film.php?id=$1"
      },
      {
        "property": "P3787",
        "urlTemplate": "https://www.danskefilm.dk/stumfilm.php?id=$1"
      },
      {
        "property": "P4021",
        "urlTemplate": "https://www.danskefilm.dk/tegnefilm.php?id=$1"
      }
    ],
    "icon": {
      "bg": "#BE123C",
      "text": "DAN",
      "file": "danskefilm.png"
    }
  },
  {
    "id": "daum_movie",
    "nameEn": "Daum Movie",
    "nameRu": "Daum Movie",
    "roles": [
      "database"
    ],
    "country": "KR",
    "homepage": "https://movie.daum.net/",
    "properties": [
      {
        "property": "P4277",
        "urlTemplate": "https://search.daum.net/search?w=cin&q=_&coll=movie-main&spId=$1"
      }
    ],
    "icon": {
      "bg": "#0E7490",
      "text": "DM",
      "file": "daum_movie.png"
    }
  },
  {
    "id": "deafmovie",
    "nameEn": "Deaf Movie Database",
    "nameRu": "Deaf Movie Database",
    "roles": [
      "database"
    ],
    "country": "global",
    "homepage": "https://deafmovie.org/",
    "properties": [
      {
        "property": "P13650",
        "urlTemplate": "https://deafmovie.org/title/$1"
      }
    ],
    "icon": {
      "bg": "#334155",
      "text": "DMD",
      "file": "deafmovie.png"
    }
  },
  {
    "id": "decine21",
    "nameEn": "Decine21",
    "nameRu": "Decine21",
    "roles": [
      "database"
    ],
    "country": "ES",
    "homepage": "https://decine21.com/",
    "properties": [
      {
        "property": "P7978",
        "urlTemplate": "https://decine21.com/peliculas/$1"
      }
    ],
    "icon": {
      "bg": "#0E7490",
      "text": "DEC",
      "file": "decine21.svg"
    }
  },
  {
    "id": "synchronkartei",
    "nameEn": "Deutsche Synchronkartei",
    "nameRu": "Deutsche Synchronkartei",
    "roles": [
      "database"
    ],
    "country": "DE",
    "homepage": "https://www.synchronkartei.de/",
    "properties": [
      {
        "property": "P3844",
        "urlTemplate": "https://www.synchronkartei.de/film/$1"
      }
    ],
    "icon": {
      "bg": "#4338CA",
      "text": "DS",
      "file": "synchronkartei.svg"
    }
  },
  {
    "id": "dhliz",
    "nameEn": "Dhliz",
    "nameRu": "Dhliz",
    "roles": [
      "database"
    ],
    "country": "EG",
    "homepage": "https://dhliz.com",
    "supportsSeries": true,
    "properties": [
      {
        "property": "P12696",
        "urlTemplate": "https://dhliz.com/$1/"
      }
    ],
    "icon": {
      "bg": "#6B7280",
      "text": "DHL"
    }
  },
  {
    "id": "doesthedogdie",
    "nameEn": "Does the Dog Die?",
    "nameRu": "Does the Dog Die?",
    "roles": [
      "database"
    ],
    "country": "global",
    "homepage": "https://www.doesthedogdie.com/",
    "properties": [
      {
        "property": "P13888",
        "urlTemplate": "https://www.doesthedogdie.com/media/$1"
      }
    ],
    "icon": {
      "bg": "#0E7490",
      "text": "DTD",
      "file": "doesthedogdie.svg"
    }
  },
  {
    "id": "dove_org",
    "nameEn": "Dove.org",
    "nameRu": "Dove.org",
    "roles": [
      "database"
    ],
    "country": "US",
    "homepage": "https://dove.org/family-friendly-movie-film-reviews/",
    "properties": [
      {
        "property": "P7236",
        "urlTemplate": "https://dove.org/review/$1"
      }
    ],
    "icon": {
      "bg": "#3F6212",
      "text": "DOV",
      "file": "dove_org.png"
    }
  },
  {
    "id": "dzygamdb",
    "nameEn": "DzygaMDB",
    "nameRu": "DzygaMDB",
    "roles": [
      "database"
    ],
    "country": "UA",
    "homepage": "https://dzygamdb.com/",
    "properties": [
      {
        "property": "P9461",
        "urlTemplate": "https://dzygamdb.com/uk/films/$1"
      }
    ],
    "icon": {
      "bg": "#9A3412",
      "text": "DZY",
      "file": "dzygamdb.png"
    }
  },
  {
    "id": "edb",
    "nameEn": "EDb",
    "nameRu": "EDb",
    "roles": [
      "database"
    ],
    "country": "IL",
    "homepage": "http://www.edb.co.il",
    "properties": [
      {
        "property": "P3141",
        "urlTemplate": "https://www.edb.co.il/title/$1/"
      }
    ],
    "icon": {
      "bg": "#C2410C",
      "text": "ED",
      "file": "edb.png"
    }
  },
  {
    "id": "efis",
    "nameEn": "EFIS",
    "nameRu": "EFIS",
    "roles": [
      "database"
    ],
    "country": "EE",
    "homepage": "https://www.efis.ee/",
    "properties": [
      {
        "property": "P7892",
        "urlTemplate": "https://www.efis.ee/film/$1"
      }
    ],
    "icon": {
      "bg": "#15803D",
      "text": "EFI",
      "file": "efis.png"
    }
  },
  {
    "id": "eiga_com",
    "nameEn": "Eiga.com",
    "nameRu": "Eiga.com",
    "roles": [
      "database"
    ],
    "country": "JP",
    "homepage": "https://eiga.com/",
    "properties": [
      {
        "property": "P7222",
        "urlTemplate": "https://eiga.com/movie/$1"
      }
    ],
    "icon": {
      "bg": "#C2410C",
      "text": "EIG",
      "file": "eiga_com.png"
    }
  },
  {
    "id": "elcinema",
    "nameEn": "elCinema",
    "nameRu": "elCinema",
    "roles": [
      "database"
    ],
    "country": "EG",
    "homepage": "https://elcinema.com",
    "properties": [
      {
        "property": "P3135",
        "urlTemplate": "https://elcinema.com/work/$1/"
      }
    ],
    "icon": {
      "bg": "#9D174D",
      "text": "ELC",
      "file": "elcinema.png"
    }
  },
  {
    "id": "eldoblaje",
    "nameEn": "Eldoblaje.com",
    "nameRu": "Eldoblaje.com",
    "roles": [
      "database"
    ],
    "country": "ES",
    "homepage": "http://www.eldoblaje.com/",
    "properties": [
      {
        "property": "P2897",
        "urlTemplate": "https://www.eldoblaje.com/datos/FichaPelicula.asp?id=$1"
      }
    ],
    "icon": {
      "bg": "#3F6212",
      "text": "ELD",
      "file": "eldoblaje.png"
    }
  },
  {
    "id": "elonet",
    "nameEn": "Elonet",
    "nameRu": "Elonet",
    "roles": [
      "database"
    ],
    "country": "FI",
    "homepage": "https://elonet.finna.fi/",
    "properties": [
      {
        "property": "P2346",
        "urlTemplate": "https://elonet.finna.fi/Record/kavi.elonet_elokuva_$1"
      }
    ],
    "icon": {
      "bg": "#B45309",
      "text": "ELO",
      "file": "elonet.png"
    }
  },
  {
    "id": "fandango",
    "nameEn": "Fandango",
    "nameRu": "Fandango",
    "roles": [
      "database"
    ],
    "country": "US",
    "homepage": "https://www.fandango.com/",
    "properties": [
      {
        "property": "P5693",
        "urlTemplate": "https://www.fandango.com/redirect.aspx?searchby=moverview&mid=$1"
      }
    ],
    "icon": {
      "bg": "#334155",
      "text": "FAN",
      "file": "fandango.svg"
    }
  },
  {
    "id": "fbw",
    "nameEn": "FBW",
    "nameRu": "FBW",
    "roles": [
      "database"
    ],
    "country": "DE",
    "homepage": "https://www.fbw-filmbewertung.com/",
    "properties": [
      {
        "property": "P12684",
        "urlTemplate": "https://www.fbw-filmbewertung.com/film/$1"
      }
    ],
    "icon": {
      "bg": "#7C3AED",
      "text": "FBW",
      "file": "fbw.png"
    }
  },
  {
    "id": "filmindonesia",
    "nameEn": "Film Indonesia",
    "nameRu": "Film Indonesia",
    "roles": [
      "database"
    ],
    "country": "ID",
    "homepage": "http://filmindonesia.or.id/",
    "properties": [
      {
        "property": "P5820",
        "urlTemplate": "https://filmindonesia.or.id/movie/title/$1"
      }
    ],
    "icon": {
      "bg": "#3F6212",
      "text": "FI",
      "file": "filmindonesia.svg"
    }
  },
  {
    "id": "film_documentaire",
    "nameEn": "film-documentaire.fr",
    "nameRu": "film-documentaire.fr",
    "roles": [
      "database"
    ],
    "country": "FR",
    "homepage": "http://www.film-documentaire.fr/",
    "properties": [
      {
        "property": "P3673",
        "urlTemplate": "http://www.film-documentaire.fr/4DACTION/w_fiche_film/$1"
      }
    ],
    "icon": {
      "bg": "#3F6212",
      "text": "FD",
      "file": "film_documentaire.png"
    }
  },
  {
    "id": "film_ru",
    "nameEn": "Film.ru",
    "nameRu": "Film.ru",
    "roles": [
      "database"
    ],
    "country": "RU",
    "homepage": "https://www.film.ru/",
    "searchUrlTemplate": "https://www.film.ru/search/result?text=$q",
    "properties": [
      {
        "property": "P10303",
        "urlTemplate": "https://film.ru/movies/$1"
      }
    ],
    "icon": {
      "bg": "#D9232E",
      "text": "FR",
      "custom": "filmru",
      "file": "film_ru.svg"
    }
  },
  {
    "id": "filmaffinity",
    "nameEn": "FilmAffinity",
    "nameRu": "FilmAffinity",
    "roles": [
      "database"
    ],
    "country": "global",
    "homepage": "https://www.filmaffinity.com/",
    "searchUrlTemplate": "https://www.filmaffinity.com/en/search.php?stext=$q",
    "properties": [
      {
        "property": "P480",
        "urlTemplate": "https://www.filmaffinity.com/en/film$1.html"
      }
    ],
    "icon": {
      "bg": "#1A4B8C",
      "fg": "#FFD200",
      "text": "FA",
      "custom": "filmaffinity",
      "file": "filmaffinity.svg"
    }
  },
  {
    "id": "filmas_lv",
    "nameEn": "filmas.lv",
    "nameRu": "filmas.lv",
    "roles": [
      "database"
    ],
    "country": "LV",
    "homepage": "https://www.filmas.lv/filmu-katalogs",
    "properties": [
      {
        "property": "P12814",
        "urlTemplate": "https://www.filmas.lv/movie/$1/"
      }
    ],
    "icon": {
      "bg": "#6D28D9",
      "text": "FIL",
      "file": "filmas_lv.png"
    }
  },
  {
    "id": "filmdienst",
    "nameEn": "Filmdienst (LdiF)",
    "nameRu": "Filmdienst (LdiF)",
    "roles": [
      "database"
    ],
    "country": "DE",
    "homepage": "https://www.filmdienst.de/suche/filme",
    "properties": [
      {
        "property": "P3107",
        "urlTemplate": "https://www.filmdienst.de/film/details/$1"
      }
    ],
    "icon": {
      "bg": "#334155",
      "text": "FIL",
      "file": "filmdienst.png"
    }
  },
  {
    "id": "filmfriend",
    "nameEn": "Filmfriend",
    "nameRu": "Filmfriend",
    "roles": [
      "cinema"
    ],
    "country": "DE",
    "homepage": "https://www.filmfriend.org/",
    "properties": [
      {
        "property": "P13910",
        "urlTemplate": "https://www.filmfriend.org/de/movies/$1"
      }
    ],
    "icon": {
      "bg": "#6D28D9",
      "text": "FIL",
      "file": "filmfriend.svg"
    }
  },
  {
    "id": "filmitalia",
    "nameEn": "Filmitalia",
    "nameRu": "Filmitalia",
    "roles": [
      "database"
    ],
    "country": "IT",
    "homepage": "https://filmitalia.org/filmhome/",
    "properties": [
      {
        "property": "P9367",
        "urlTemplate": "https://filmitalia.org/film/$1"
      }
    ],
    "icon": {
      "bg": "#0F766E",
      "text": "FIL",
      "file": "filmitalia.png"
    }
  },
  {
    "id": "fdb_cz",
    "nameEn": "Filmová databáze (FDb.cz)",
    "nameRu": "Filmová databáze (FDb.cz)",
    "roles": [
      "database"
    ],
    "country": "CZ",
    "homepage": "https://www.fdb.cz",
    "properties": [
      {
        "property": "P12879",
        "urlTemplate": "https://www.fdb.cz/film/$1-wd"
      }
    ],
    "icon": {
      "bg": "#1D4ED8",
      "text": "FD",
      "file": "fdb_cz.png"
    }
  },
  {
    "id": "filmovyprehled",
    "nameEn": "Filmový přehled",
    "nameRu": "Filmový přehled",
    "roles": [
      "database"
    ],
    "country": "CZ",
    "homepage": "https://www.filmovyprehled.cz/",
    "properties": [
      {
        "property": "P7519",
        "urlTemplate": "https://www.filmovyprehled.cz/cs/film/$1"
      }
    ],
    "icon": {
      "bg": "#9D174D",
      "text": "FP",
      "file": "filmovyprehled.png"
    }
  },
  {
    "id": "filmow",
    "nameEn": "Filmow",
    "nameRu": "Filmow",
    "roles": [
      "tracker",
      "database"
    ],
    "country": "BR",
    "homepage": "https://filmow.com/",
    "properties": [
      {
        "property": "P5233",
        "urlTemplate": "https://filmow.com/wd-$1"
      }
    ],
    "icon": {
      "bg": "#3F6212",
      "text": "FIL",
      "file": "filmow.png"
    }
  },
  {
    "id": "filmpolski",
    "nameEn": "FilmPolski.pl",
    "nameRu": "FilmPolski.pl",
    "roles": [
      "database"
    ],
    "country": "PL",
    "homepage": "http://www.filmpolski.pl/",
    "properties": [
      {
        "property": "P3495",
        "urlTemplate": "http://www.filmpolski.pl/fp/index.php/$1"
      }
    ],
    "icon": {
      "bg": "#4338CA",
      "text": "FP",
      "file": "filmpolski.png"
    }
  },
  {
    "id": "filmportal",
    "nameEn": "Filmportal.de",
    "nameRu": "Filmportal.de",
    "roles": [
      "database"
    ],
    "country": "DE",
    "homepage": "https://www.filmportal.de/",
    "properties": [
      {
        "property": "P2639",
        "urlTemplate": "https://www.filmportal.de/$1"
      }
    ],
    "icon": {
      "bg": "#15803D",
      "text": "FIL",
      "file": "filmportal.png"
    }
  },
  {
    "id": "filmstarts",
    "nameEn": "Filmstarts",
    "nameRu": "Filmstarts",
    "roles": [
      "database"
    ],
    "country": "DE",
    "homepage": "http://www.filmstarts.de/",
    "properties": [
      {
        "property": "P8531",
        "urlTemplate": "https://www.filmstarts.de/kritiken/$1.html"
      }
    ],
    "icon": {
      "bg": "#15803D",
      "text": "FIL",
      "file": "filmstarts.png"
    }
  },
  {
    "id": "filmstriben",
    "nameEn": "Filmstriben",
    "nameRu": "Filmstriben",
    "roles": [
      "cinema"
    ],
    "country": "DK",
    "homepage": "https://fjernleje.filmstriben.dk/",
    "properties": [
      {
        "property": "P8928",
        "urlTemplate": "https://fjernleje.filmstriben.dk/film/$1"
      }
    ],
    "icon": {
      "bg": "#C2410C",
      "text": "FIL",
      "file": "filmstriben.png"
    }
  },
  {
    "id": "filmtv_it",
    "nameEn": "FilmTv.it",
    "nameRu": "FilmTv.it",
    "roles": [
      "database"
    ],
    "country": "IT",
    "homepage": "https://www.filmtv.it/cerca/",
    "properties": [
      {
        "property": "P5253",
        "urlTemplate": "https://www.filmtv.it/film/$1"
      }
    ],
    "icon": {
      "bg": "#0369A1",
      "text": "FT",
      "file": "filmtv_it.png"
    }
  },
  {
    "id": "filmweb_no",
    "nameEn": "Filmweb.no",
    "nameRu": "Filmweb.no",
    "roles": [
      "database"
    ],
    "country": "NO",
    "homepage": "https://www.filmweb.no/",
    "properties": [
      {
        "property": "P12222",
        "urlTemplate": "https://www.filmweb.no/streamingguide/film/$1"
      }
    ],
    "icon": {
      "bg": "#6D28D9",
      "text": "FIL",
      "file": "filmweb_no.png"
    }
  },
  {
    "id": "filmweb_pl",
    "nameEn": "Filmweb.pl",
    "nameRu": "Filmweb.pl",
    "roles": [
      "database"
    ],
    "country": "PL",
    "homepage": "https://www.filmweb.pl/",
    "searchUrlTemplate": "https://www.filmweb.pl/search#/?query=$q",
    "supportsSeries": true,
    "properties": [
      {
        "property": "P3995",
        "urlTemplate": "https://www.filmweb.pl/$1"
      },
      {
        "property": "P5032",
        "urlTemplate": "https://www.filmweb.pl/film?Id=$1"
      }
    ],
    "icon": {
      "bg": "#FFC200",
      "fg": "#111111",
      "text": "FW",
      "custom": "filmweb",
      "file": "filmweb_pl.svg"
    }
  },
  {
    "id": "fvlb",
    "nameEn": "FVLB",
    "nameRu": "FVLB",
    "roles": [
      "database"
    ],
    "country": "NZ",
    "homepage": "https://www.fvlb.org.nz",
    "properties": [
      {
        "property": "P8680",
        "urlTemplate": "https://www.fvlb.org.nz/film-detail?id=$1"
      }
    ],
    "icon": {
      "bg": "#C2410C",
      "text": "FVL",
      "file": "fvlb.png"
    }
  },
  {
    "id": "garance",
    "nameEn": "Garance",
    "nameRu": "Garance",
    "roles": [
      "database"
    ],
    "country": "FR",
    "homepage": "https://www.garance-patrimoine.fr/l/",
    "supportsSeries": true,
    "properties": [
      {
        "property": "P14724",
        "urlTemplate": "https://www.garance-patrimoine.fr/l/$1"
      }
    ],
    "icon": {
      "bg": "#9A3412",
      "text": "GAR",
      "file": "garance.png"
    }
  },
  {
    "id": "geocinema",
    "nameEn": "Georgian National Filmography",
    "nameRu": "Фильмография Грузии",
    "roles": [
      "database"
    ],
    "country": "GE",
    "homepage": "http://www.geocinema.ge/",
    "properties": [
      {
        "property": "P6420",
        "urlTemplate": "http://geocinema.ge/en/movies/$1"
      }
    ],
    "icon": {
      "bg": "#15803D",
      "text": "GNF",
      "file": "geocinema.png"
    }
  },
  {
    "id": "globoplay",
    "nameEn": "Globoplay",
    "nameRu": "Globoplay",
    "roles": [
      "cinema"
    ],
    "country": "BR",
    "homepage": "https://globoplay.globo.com",
    "properties": [
      {
        "property": "P12356",
        "urlTemplate": "https://globoplay.globo.com/-/t/$1/"
      }
    ],
    "icon": {
      "bg": "#7C3AED",
      "text": "GLO",
      "file": "globoplay.svg"
    }
  },
  {
    "id": "gog",
    "nameEn": "GOG.com",
    "nameRu": "GOG.com",
    "roles": [
      "cinema"
    ],
    "country": "global",
    "homepage": "https://www.gog.com/",
    "properties": [
      {
        "property": "P2725",
        "urlTemplate": "https://www.gog.com/$1"
      }
    ],
    "icon": {
      "bg": "#86328A",
      "text": "GOG",
      "custom": "gog",
      "file": "gog.svg"
    }
  },
  {
    "id": "gosfilmofond",
    "nameEn": "Gosfilmofond",
    "nameRu": "Госфильмофонд",
    "roles": [
      "database"
    ],
    "country": "RU",
    "homepage": "https://gosfilmofond.ru",
    "properties": [
      {
        "property": "P13858",
        "urlTemplate": "https://gosfilmofond.ru/films/$1"
      }
    ],
    "icon": {
      "bg": "#1D4ED8",
      "text": "GOS",
      "file": "gosfilmofond.svg"
    }
  },
  {
    "id": "hbomax",
    "nameEn": "HBO Max",
    "nameRu": "HBO Max",
    "roles": [
      "cinema"
    ],
    "country": "global",
    "homepage": "https://play.hbomax.com",
    "supportsSeries": true,
    "properties": [
      {
        "property": "P8298",
        "urlTemplate": "https://play.hbomax.com/$1"
      }
    ],
    "icon": {
      "bg": "#3E1286",
      "text": "MAX",
      "custom": "hbomax"
    }
  },
  {
    "id": "hkcinema_ru",
    "nameEn": "HKCinema.ru",
    "nameRu": "HKCinema.ru",
    "roles": [
      "database"
    ],
    "country": "RU",
    "homepage": "https://en.hkcinema.ru/",
    "properties": [
      {
        "property": "P14176",
        "urlTemplate": "https://en.hkcinema.ru/film/$1"
      }
    ],
    "icon": {
      "bg": "#9D174D",
      "text": "HKC",
      "file": "hkcinema_ru.png"
    }
  },
  {
    "id": "hkmdb",
    "nameEn": "HKMDB",
    "nameRu": "HKMDB",
    "roles": [
      "database"
    ],
    "country": "HK",
    "homepage": "https://hkmdb.com/db/index.php",
    "properties": [
      {
        "property": "P2883",
        "urlTemplate": "https://hkmdb.com/db/movies/view.mhtml?id=$1"
      }
    ],
    "icon": {
      "bg": "#6D28D9",
      "text": "HKM",
      "file": "hkmdb.png"
    }
  },
  {
    "id": "filmarchiv_hu",
    "nameEn": "Hungarian Film Archive",
    "nameRu": "Венгерский киноархив",
    "roles": [
      "database"
    ],
    "country": "HU",
    "homepage": "https://filmkereso.filmarchiv.hu/",
    "properties": [
      {
        "property": "P9067",
        "urlTemplate": "https://filmkereso.filmarchiv.hu/#///////$1"
      }
    ],
    "icon": {
      "bg": "#334155",
      "text": "HFA",
      "file": "filmarchiv_hu.png"
    }
  },
  {
    "id": "icaa",
    "nameEn": "ICAA Film Catalogue",
    "nameRu": "Каталог фильмов ICAA",
    "roles": [
      "database"
    ],
    "country": "ES",
    "homepage": "http://infoicaa.mecd.es/CatalogoICAA/",
    "properties": [
      {
        "property": "P5128",
        "urlTemplate": "https://sede.mcu.gob.es/CatalogoICAA/es-es/Peliculas/Detalle?Pelicula=$1"
      }
    ],
    "icon": {
      "bg": "#4338CA",
      "text": "IFC",
      "file": "icaa.svg"
    }
  },
  {
    "id": "ign",
    "nameEn": "IGN",
    "nameRu": "IGN",
    "roles": [
      "database"
    ],
    "country": "global",
    "homepage": "https://www.ign.com/",
    "properties": [
      {
        "property": "P5865",
        "urlTemplate": "https://www.ign.com/movies/$1"
      }
    ],
    "icon": {
      "bg": "#BF1313",
      "text": "IGN",
      "custom": "ign",
      "file": "ign.svg"
    }
  },
  {
    "id": "ilcinemaritrovato",
    "nameEn": "Il Cinema Ritrovato",
    "nameRu": "Il Cinema Ritrovato",
    "roles": [
      "database"
    ],
    "country": "IT",
    "homepage": "https://ilcinemaritrovato.it/films/",
    "properties": [
      {
        "property": "P14551",
        "urlTemplate": "https://ilcinemaritrovato.it/en/film/$1"
      }
    ],
    "icon": {
      "bg": "#0F766E",
      "text": "ICR",
      "file": "ilcinemaritrovato.png"
    }
  },
  {
    "id": "ina",
    "nameEn": "INA",
    "nameRu": "INA",
    "roles": [
      "database"
    ],
    "country": "FR",
    "homepage": "https://www.ina.fr/",
    "properties": [
      {
        "property": "P3194",
        "urlTemplate": "https://www.ina.fr/video/$1"
      }
    ],
    "icon": {
      "bg": "#3F6212",
      "text": "INA",
      "file": "ina.svg"
    }
  },
  {
    "id": "indiancinema",
    "nameEn": "Indiancine.ma",
    "nameRu": "Indiancine.ma",
    "roles": [
      "database"
    ],
    "country": "IN",
    "homepage": "https://indiancine.ma",
    "properties": [
      {
        "property": "P5987",
        "urlTemplate": "https://indiancine.ma/$1"
      }
    ],
    "icon": {
      "bg": "#0369A1",
      "text": "IND",
      "file": "indiancinema.png"
    }
  },
  {
    "id": "iszdb",
    "nameEn": "ISzDb",
    "nameRu": "ISzDb",
    "roles": [
      "database"
    ],
    "country": "HU",
    "homepage": "http://iszdb.hu",
    "properties": [
      {
        "property": "P3110",
        "urlTemplate": "http://iszdb.hu/?film=$1"
      }
    ],
    "icon": {
      "bg": "#B45309",
      "text": "ISD",
      "file": "iszdb.png"
    }
  },
  {
    "id": "jfdb",
    "nameEn": "Japanese Film Database (JFDB)",
    "nameRu": "Japanese Film Database (JFDB)",
    "roles": [
      "database"
    ],
    "country": "JP",
    "homepage": "https://jfdb.jp/en/",
    "properties": [
      {
        "property": "P13924",
        "urlTemplate": "https://jfdb.jp/en/$1"
      }
    ],
    "icon": {
      "bg": "#334155",
      "text": "JFD",
      "file": "jfdb.png"
    }
  },
  {
    "id": "kinenote",
    "nameEn": "KINENOTE",
    "nameRu": "KINENOTE",
    "roles": [
      "database"
    ],
    "country": "JP",
    "homepage": "http://www.kinenote.com/main/public/home/",
    "properties": [
      {
        "property": "P2508",
        "urlTemplate": "http://www.kinenote.com/main/public/cinema/detail.aspx?cinema_id=$1"
      }
    ],
    "icon": {
      "bg": "#6D28D9",
      "text": "KIN",
      "file": "kinenote.png"
    }
  },
  {
    "id": "kinomail",
    "nameEn": "Kino Mail.ru",
    "nameRu": "Кино Mail.ru",
    "roles": [
      "database"
    ],
    "country": "RU",
    "homepage": "https://kino.mail.ru",
    "properties": [
      {
        "property": "P10821",
        "urlTemplate": "https://kino.mail.ru/cinema/movies/$1_wd"
      }
    ],
    "icon": {
      "bg": "#15803D",
      "text": "KM",
      "file": "kinomail.svg"
    }
  },
  {
    "id": "kinoteatr_ru",
    "nameEn": "Kino-Teatr.ru",
    "nameRu": "Кино-театр.ру",
    "roles": [
      "database"
    ],
    "country": "RU",
    "homepage": "https://www.kino-teatr.ru/",
    "properties": [
      {
        "property": "P10269",
        "urlTemplate": "https://www.kino-teatr.ru/kino/movie/xyz/$1/annot/"
      }
    ],
    "icon": {
      "bg": "#0E7490",
      "text": "KT",
      "file": "kinoteatr_ru.png"
    }
  },
  {
    "id": "kinoteatr_ua",
    "nameEn": "Kino-teatr.ua",
    "nameRu": "Kino-teatr.ua",
    "roles": [
      "database"
    ],
    "country": "UA",
    "homepage": "https://kino-teatr.ua",
    "properties": [
      {
        "property": "P5311",
        "urlTemplate": "https://kino-teatr.ua/uk/film/$1.phtml"
      }
    ],
    "icon": {
      "bg": "#BE123C",
      "text": "KT",
      "file": "kinoteatr_ua.svg"
    }
  },
  {
    "id": "kinobaza",
    "nameEn": "KinoBaza",
    "nameRu": "Кинобаза",
    "roles": [
      "database"
    ],
    "country": "UA",
    "homepage": "https://kinobaza.com.ua/",
    "properties": [
      {
        "property": "P10167",
        "urlTemplate": "https://kinobaza.com.ua/titles/$1"
      }
    ],
    "icon": {
      "bg": "#1D4ED8",
      "text": "KB",
      "file": "kinobaza.svg"
    }
  },
  {
    "id": "kinobox",
    "nameEn": "Kinobox.cz",
    "nameRu": "Kinobox.cz",
    "roles": [
      "database"
    ],
    "country": "CZ",
    "homepage": "https://www.kinobox.cz",
    "properties": [
      {
        "property": "P12096",
        "urlTemplate": "https://www.kinobox.cz/film/$1"
      }
    ],
    "icon": {
      "bg": "#1D4ED8",
      "text": "KIN",
      "file": "kinobox.png"
    }
  },
  {
    "id": "kinofilms_ua",
    "nameEn": "Kinofilms.ua",
    "nameRu": "Kinofilms.ua",
    "roles": [
      "database"
    ],
    "country": "UA",
    "homepage": "https://kinofilms.ua",
    "properties": [
      {
        "property": "P10267",
        "urlTemplate": "https://kinofilms.ua/$1"
      }
    ],
    "icon": {
      "bg": "#4338CA",
      "text": "KIN",
      "file": "kinofilms_ua.png"
    }
  },
  {
    "id": "kinoglaz",
    "nameEn": "Kinoglaz",
    "nameRu": "Kinoglaz",
    "roles": [
      "database"
    ],
    "country": "FR",
    "homepage": "https://www.kinoglaz.fr",
    "properties": [
      {
        "property": "P11687",
        "urlTemplate": "https://www.kinoglaz.fr/index.php?page=fiche_film&num=$1"
      }
    ],
    "icon": {
      "bg": "#C2410C",
      "text": "KIN",
      "file": "kinoglaz.png"
    }
  },
  {
    "id": "kinopolis",
    "nameEn": "Kinopolis",
    "nameRu": "Kinopolis",
    "roles": [
      "database"
    ],
    "country": "DE",
    "homepage": "http://www.kinopolis.de/filmdetail/title/",
    "properties": [
      {
        "property": "P2970",
        "urlTemplate": "https://www.kinopolis.de/filmdetail/title/$1"
      }
    ],
    "icon": {
      "bg": "#0E7490",
      "text": "KIN",
      "file": "kinopolis.png"
    }
  },
  {
    "id": "kinorium",
    "nameEn": "Kinorium",
    "nameRu": "Кинориум",
    "roles": [
      "tracker",
      "database"
    ],
    "country": "global",
    "homepage": "https://kinorium.com",
    "searchUrlTemplate": "https://kinorium.com/search/?q=$q",
    "properties": [
      {
        "property": "P8847",
        "urlTemplate": "https://kinorium.com/$1/"
      }
    ],
    "icon": {
      "bg": "#1B1D24",
      "fg": "#FF5500",
      "text": "KR",
      "custom": "kinorium",
      "file": "kinorium.svg"
    }
  },
  {
    "id": "kmdb",
    "nameEn": "KMDb",
    "nameRu": "KMDb",
    "roles": [
      "database"
    ],
    "country": "KR",
    "homepage": "https://www.kmdb.or.kr",
    "properties": [
      {
        "property": "P3704",
        "urlTemplate": "https://www.kmdb.or.kr/db/kor/detail/movie/$1"
      },
      {
        "property": "P3750",
        "urlTemplate": "https://www.kmdb.or.kr/eng/db/kor/detail/movie/A/$1/credit"
      }
    ],
    "icon": {
      "bg": "#0F766E",
      "text": "KMD",
      "file": "kmdb.svg"
    }
  },
  {
    "id": "kobis",
    "nameEn": "KOBIS",
    "nameRu": "KOBIS",
    "roles": [
      "database"
    ],
    "country": "KR",
    "homepage": "https://www.kobis.or.kr",
    "properties": [
      {
        "property": "P8921",
        "urlTemplate": "https://www.kobis.or.kr/kobis/business/mast/mvie/searchMovieList.do?dtTp=movie&dtCd=$1"
      }
    ],
    "icon": {
      "bg": "#1D4ED8",
      "text": "KOB",
      "file": "kobis.png"
    }
  },
  {
    "id": "kvikmyndir",
    "nameEn": "Kvikmyndir",
    "nameRu": "Kvikmyndir",
    "roles": [
      "database"
    ],
    "country": "IS",
    "homepage": "https://kvikmyndir.is/",
    "properties": [
      {
        "property": "P3340",
        "urlTemplate": "https://kvikmyndir.is/mynd/?id=$1"
      }
    ],
    "icon": {
      "bg": "#9D174D",
      "text": "KVI",
      "file": "kvikmyndir.svg"
    }
  },
  {
    "id": "libreflix",
    "nameEn": "Libreflix",
    "nameRu": "Libreflix",
    "roles": [
      "cinema"
    ],
    "country": "BR",
    "homepage": "https://www.libreflix.org",
    "supportsSeries": true,
    "properties": [
      {
        "property": "P6614",
        "urlTemplate": "https://www.libreflix.org/i/$1"
      }
    ],
    "icon": {
      "bg": "#9D174D",
      "text": "LIB",
      "file": "libreflix.png"
    }
  },
  {
    "id": "lkc_lt",
    "nameEn": "Lithuanian Film Register",
    "nameRu": "Реестр фильмов Литвы",
    "roles": [
      "database"
    ],
    "country": "LT",
    "homepage": "https://www.lkc.lt/registras-ir-statistika/filmu-registras/",
    "properties": [
      {
        "property": "P14710",
        "urlTemplate": "https://www.lkc.lt/?psl=paieska&key=$1"
      }
    ],
    "icon": {
      "bg": "#4338CA",
      "text": "LFR",
      "file": "lkc_lt.png"
    }
  },
  {
    "id": "lumiere",
    "nameEn": "LUMIERE",
    "nameRu": "LUMIERE",
    "roles": [
      "database"
    ],
    "country": "global",
    "homepage": "https://lumiere.obs.coe.int/",
    "properties": [
      {
        "property": "P4282",
        "urlTemplate": "https://lumiere.obs.coe.int/movie/$1"
      }
    ],
    "icon": {
      "bg": "#15803D",
      "text": "LUM",
      "file": "lumiere.png"
    }
  },
  {
    "id": "m3db",
    "nameEn": "M3DB",
    "nameRu": "M3DB",
    "roles": [
      "database"
    ],
    "country": "IN",
    "homepage": "https://m3db.com",
    "properties": [
      {
        "property": "P8035",
        "urlTemplate": "https://m3db.com/film/$1"
      }
    ],
    "icon": {
      "bg": "#9D174D",
      "text": "MDB",
      "file": "m3db.png"
    }
  },
  {
    "id": "maoyan",
    "nameEn": "Maoyan",
    "nameRu": "Maoyan",
    "roles": [
      "database"
    ],
    "country": "CN",
    "homepage": "https://www.maoyan.com/",
    "supportsSeries": true,
    "properties": [
      {
        "property": "P14581",
        "urlTemplate": "https://www.maoyan.com/films/$1"
      }
    ],
    "icon": {
      "bg": "#1D4ED8",
      "text": "MAO",
      "file": "maoyan.png"
    }
  },
  {
    "id": "maxmovie",
    "nameEn": "Max Movie",
    "nameRu": "Max Movie",
    "roles": [
      "database"
    ],
    "country": "KR",
    "homepage": "https://www.maxmovie.com/",
    "properties": [
      {
        "property": "P8918",
        "urlTemplate": "https://www.maxmovie.com/movie/$1"
      }
    ],
    "icon": {
      "bg": "#C2410C",
      "text": "MM",
      "file": "maxmovie.png"
    }
  },
  {
    "id": "mediaqueer",
    "nameEn": "Mediaqueer.ca",
    "nameRu": "Mediaqueer.ca",
    "roles": [
      "database"
    ],
    "country": "CA",
    "homepage": "https://www.mediaqueer.ca/",
    "properties": [
      {
        "property": "P8245",
        "urlTemplate": "https://www.mediaqueer.ca/film/$1"
      }
    ],
    "icon": {
      "bg": "#0E7490",
      "text": "MED",
      "file": "mediaqueer.png"
    }
  },
  {
    "id": "medietilsynet",
    "nameEn": "Medietilsynet",
    "nameRu": "Medietilsynet",
    "roles": [
      "database"
    ],
    "country": "NO",
    "homepage": "https://www.medietilsynet.no/",
    "properties": [
      {
        "property": "P13028",
        "urlTemplate": "https://www.medietilsynet.no/filmdatabasen/$1"
      }
    ],
    "icon": {
      "bg": "#0E7490",
      "text": "MED",
      "file": "medietilsynet.png"
    }
  },
  {
    "id": "megogo",
    "nameEn": "Megogo",
    "nameRu": "Megogo",
    "roles": [
      "cinema"
    ],
    "country": "UA",
    "homepage": "https://megogo.net",
    "properties": [
      {
        "property": "P2826",
        "urlTemplate": "https://megogo.net/en/view/$1"
      }
    ],
    "icon": {
      "bg": "#111827",
      "fg": "#00C2A8",
      "text": "MG",
      "custom": "megogo",
      "file": "megogo.svg"
    }
  },
  {
    "id": "memobase",
    "nameEn": "Memobase",
    "nameRu": "Memobase",
    "roles": [
      "database"
    ],
    "country": "CH",
    "homepage": "https://memobase.ch/",
    "supportsSeries": true,
    "properties": [
      {
        "property": "P9657",
        "urlTemplate": "https://memobase.ch/object/$1"
      }
    ],
    "icon": {
      "bg": "#4338CA",
      "text": "MEM",
      "file": "memobase.png"
    }
  },
  {
    "id": "mosfilm",
    "nameEn": "Mosfilm",
    "nameRu": "Мосфильм",
    "roles": [
      "cinema"
    ],
    "country": "RU",
    "homepage": "https://cinema.mosfilm.ru",
    "properties": [
      {
        "property": "P11606",
        "urlTemplate": "https://cinema.mosfilm.ru/films/$1/"
      }
    ],
    "icon": {
      "bg": "#4338CA",
      "text": "MOS",
      "file": "mosfilm.png"
    }
  },
  {
    "id": "moviewalker",
    "nameEn": "Movie Walker Press",
    "nameRu": "Movie Walker Press",
    "roles": [
      "database"
    ],
    "country": "JP",
    "homepage": "https://moviewalker.jp",
    "properties": [
      {
        "property": "P2509",
        "urlTemplate": "https://moviewalker.jp/$1/"
      }
    ],
    "icon": {
      "bg": "#BE123C",
      "text": "MWP",
      "file": "moviewalker.png"
    }
  },
  {
    "id": "moviebuff",
    "nameEn": "Moviebuff",
    "nameRu": "Moviebuff",
    "roles": [
      "database"
    ],
    "country": "IN",
    "homepage": "https://www.moviebuff.com/",
    "properties": [
      {
        "property": "P12320",
        "urlTemplate": "https://www.moviebuff.com/$1"
      }
    ],
    "icon": {
      "bg": "#0E7490",
      "text": "MOV",
      "file": "moviebuff.png"
    }
  },
  {
    "id": "moviefone",
    "nameEn": "Moviefone",
    "nameRu": "Moviefone",
    "roles": [
      "database"
    ],
    "country": "US",
    "homepage": "https://www.moviefone.com/movies",
    "properties": [
      {
        "property": "P12264",
        "urlTemplate": "https://www.moviefone.com/movie/-/$1/main/"
      }
    ],
    "icon": {
      "bg": "#9D174D",
      "text": "MOV",
      "file": "moviefone.png"
    }
  },
  {
    "id": "movieid",
    "nameEn": "MovieID",
    "nameRu": "MovieID",
    "roles": [
      "database"
    ],
    "country": "global",
    "homepage": "https://movieid.com/",
    "properties": [
      {
        "property": "P13973",
        "urlTemplate": "https://movieid.com/$1"
      }
    ],
    "icon": {
      "bg": "#C2410C",
      "text": "MID",
      "file": "movieid.svg"
    }
  },
  {
    "id": "movielens",
    "nameEn": "MovieLens",
    "nameRu": "MovieLens",
    "roles": [
      "tracker",
      "database"
    ],
    "country": "global",
    "homepage": "https://movielens.org/",
    "properties": [
      {
        "property": "P14449",
        "urlTemplate": "https://movielens.org/movies/$1"
      }
    ],
    "icon": {
      "bg": "#4338CA",
      "text": "ML",
      "file": "movielens.png"
    }
  },
  {
    "id": "moviemeter",
    "nameEn": "MovieMeter",
    "nameRu": "MovieMeter",
    "roles": [
      "database"
    ],
    "country": "NL",
    "homepage": "https://www.moviemeter.nl/",
    "properties": [
      {
        "property": "P1970",
        "urlTemplate": "https://www.moviemeter.nl/film/$1"
      }
    ],
    "icon": {
      "bg": "#C2410C",
      "text": "MM",
      "file": "moviemeter.png"
    }
  },
  {
    "id": "moviepilot",
    "nameEn": "Moviepilot.de",
    "nameRu": "Moviepilot.de",
    "roles": [
      "database"
    ],
    "country": "DE",
    "homepage": "https://www.moviepilot.de/filme/beste",
    "properties": [
      {
        "property": "P5786",
        "urlTemplate": "https://www.moviepilot.de/movies/$1"
      }
    ],
    "icon": {
      "bg": "#9A3412",
      "text": "MOV",
      "file": "moviepilot.svg"
    }
  },
  {
    "id": "movieplayer_it",
    "nameEn": "Movieplayer.it",
    "nameRu": "Movieplayer.it",
    "roles": [
      "database"
    ],
    "country": "IT",
    "homepage": "https://movieplayer.it/ricerca/",
    "properties": [
      {
        "property": "P4783",
        "urlTemplate": "https://movieplayer.it/film/-_$1/"
      }
    ],
    "icon": {
      "bg": "#334155",
      "text": "MOV",
      "file": "movieplayer_it.svg"
    }
  },
  {
    "id": "moviesanywhere",
    "nameEn": "Movies Anywhere",
    "nameRu": "Movies Anywhere",
    "roles": [
      "cinema"
    ],
    "country": "US",
    "homepage": "https://moviesanywhere.com/",
    "properties": [
      {
        "property": "P5990",
        "urlTemplate": "https://moviesanywhere.com/movie/$1"
      }
    ],
    "icon": {
      "bg": "#9A3412",
      "text": "MA",
      "file": "moviesanywhere.png"
    }
  },
  {
    "id": "movist",
    "nameEn": "Movist",
    "nameRu": "Movist",
    "roles": [
      "database"
    ],
    "country": "KR",
    "homepage": "https://www.movist.com/",
    "properties": [
      {
        "property": "P8920",
        "urlTemplate": "https://www.movist.com/movist3d/movie.asp?mid=$1"
      }
    ],
    "icon": {
      "bg": "#15803D",
      "text": "MOV",
      "file": "movist.png"
    }
  },
  {
    "id": "filmratings",
    "nameEn": "MPA FilmRatings",
    "nameRu": "MPA FilmRatings",
    "roles": [
      "database"
    ],
    "country": "US",
    "homepage": "https://www.filmratings.com/",
    "properties": [
      {
        "property": "P14671",
        "urlTemplate": "https://www.filmratings.com/search-results/?cn=$1"
      }
    ],
    "icon": {
      "bg": "#BE123C",
      "text": "MF",
      "file": "filmratings.png"
    }
  },
  {
    "id": "mppda",
    "nameEn": "MPPDA Digital Archive",
    "nameRu": "Архив MPPDA",
    "roles": [
      "database"
    ],
    "country": "AU",
    "homepage": "https://mppda.flinders.edu.au/",
    "properties": [
      {
        "property": "P7631",
        "urlTemplate": "https://mppda.flinders.edu.au/films/$1"
      }
    ],
    "icon": {
      "bg": "#9D174D",
      "text": "MDA",
      "file": "mppda.png"
    }
  },
  {
    "id": "mrqe",
    "nameEn": "MRQE",
    "nameRu": "MRQE",
    "roles": [
      "database"
    ],
    "country": "global",
    "homepage": "https://www.mrqe.com/",
    "properties": [
      {
        "property": "P8033",
        "urlTemplate": "https://mrqe.com/movie/$1"
      }
    ],
    "icon": {
      "bg": "#9D174D",
      "text": "MRQ",
      "file": "mrqe.png"
    }
  },
  {
    "id": "mydramalist",
    "nameEn": "MyDramaList",
    "nameRu": "MyDramaList",
    "roles": [
      "tracker",
      "database"
    ],
    "country": "global",
    "homepage": "https://mydramalist.com/",
    "searchUrlTemplate": "https://mydramalist.com/search?q=$q",
    "supportsSeries": true,
    "properties": [
      {
        "property": "P3868",
        "urlTemplate": "https://mydramalist.com/$1"
      }
    ],
    "icon": {
      "bg": "#1675B6",
      "text": "MDL",
      "custom": "mydramalist",
      "file": "mydramalist.png"
    }
  },
  {
    "id": "mymovies_it",
    "nameEn": "MYmovies.it",
    "nameRu": "MYmovies.it",
    "roles": [
      "database"
    ],
    "country": "IT",
    "homepage": "https://www.mymovies.it",
    "supportsSeries": true,
    "properties": [
      {
        "property": "P4780",
        "urlTemplate": "https://www.mymovies.it/dizionario/recensione.asp?id=$1"
      }
    ],
    "icon": {
      "bg": "#3F6212",
      "text": "MY",
      "file": "mymovies_it.png"
    }
  },
  {
    "id": "nfaj",
    "nameEn": "National Film Archive of Japan",
    "nameRu": "Национальный киноархив Японии",
    "roles": [
      "database"
    ],
    "country": "JP",
    "homepage": "https://nfad.nfaj.go.jp/",
    "properties": [
      {
        "property": "P14902",
        "urlTemplate": "https://nfad.nfaj.go.jp/det.php?data_id=$1"
      }
    ],
    "icon": {
      "bg": "#6B7280",
      "text": "NFA"
    }
  },
  {
    "id": "nfb",
    "nameEn": "National Film Board of Canada",
    "nameRu": "NFB Canada",
    "roles": [
      "cinema",
      "database"
    ],
    "country": "CA",
    "homepage": "https://www.nfb.ca/films/",
    "properties": [
      {
        "property": "P4606",
        "urlTemplate": "https://www.nfb.ca/film/$1/"
      }
    ],
    "icon": {
      "bg": "#0E7490",
      "text": "NFB",
      "file": "nfb.png"
    }
  },
  {
    "id": "naver_movie",
    "nameEn": "Naver Movie",
    "nameRu": "Naver Movie",
    "roles": [
      "database"
    ],
    "country": "KR",
    "homepage": "https://movie.naver.com/",
    "properties": [
      {
        "property": "P8673",
        "urlTemplate": "https://movie.naver.com/movie/bi/mi/basic.nhn?code=$1"
      }
    ],
    "icon": {
      "bg": "#B45309",
      "text": "NM",
      "file": "naver_movie.svg"
    }
  },
  {
    "id": "filmfestival_nl",
    "nameEn": "Nederlands Film Festival",
    "nameRu": "Нидерландский кинофестиваль",
    "roles": [
      "database"
    ],
    "country": "NL",
    "homepage": "https://www.filmfestival.nl/nu-kijken/goud-platina-diamant-en-kristal/platina-film",
    "properties": [
      {
        "property": "P15054",
        "urlTemplate": "https://www.filmfestival.nl/film/$1"
      }
    ],
    "icon": {
      "bg": "#4338CA",
      "text": "NFF",
      "file": "filmfestival_nl.png"
    }
  },
  {
    "id": "netflix",
    "nameEn": "Netflix",
    "nameRu": "Netflix",
    "roles": [
      "cinema"
    ],
    "country": "global",
    "homepage": "https://www.netflix.com",
    "searchUrlTemplate": "https://www.netflix.com/search?q=$q",
    "supportsSeries": true,
    "properties": [
      {
        "property": "P1874",
        "urlTemplate": "https://www.netflix.com/title/$1"
      }
    ],
    "icon": {
      "bg": "#141414",
      "fg": "#E50914",
      "text": "N",
      "custom": "netflix",
      "file": "netflix.svg"
    }
  },
  {
    "id": "nientepopcorn",
    "nameEn": "NientePopCorn",
    "nameRu": "NientePopCorn",
    "roles": [
      "database"
    ],
    "country": "IT",
    "homepage": "https://www.nientepopcorn.it/",
    "properties": [
      {
        "property": "P12347",
        "urlTemplate": "https://www.nientepopcorn.it/film/$1/"
      }
    ],
    "icon": {
      "bg": "#0369A1",
      "text": "NPC",
      "file": "nientepopcorn.png"
    }
  },
  {
    "id": "nb_filmografi",
    "nameEn": "Norwegian Filmography",
    "nameRu": "Норвежская фильмография",
    "roles": [
      "database"
    ],
    "country": "NO",
    "homepage": "http://www.nb.no/filmografi",
    "properties": [
      {
        "property": "P1439",
        "urlTemplate": "https://www.nb.no/filmografi/show?id=$1"
      }
    ],
    "icon": {
      "bg": "#334155",
      "text": "NF",
      "file": "nb_filmografi.png"
    }
  },
  {
    "id": "nzonscreen",
    "nameEn": "NZ On Screen",
    "nameRu": "NZ On Screen",
    "roles": [
      "cinema",
      "database"
    ],
    "country": "NZ",
    "homepage": "https://www.nzonscreen.com/explore",
    "properties": [
      {
        "property": "P6549",
        "urlTemplate": "https://www.nzonscreen.com/title/$1"
      }
    ],
    "icon": {
      "bg": "#6D28D9",
      "text": "NOS",
      "file": "nzonscreen.png"
    }
  },
  {
    "id": "ofdb",
    "nameEn": "OFDb",
    "nameRu": "OFDb",
    "roles": [
      "database"
    ],
    "country": "DE",
    "homepage": "http://www.ofdb.de/",
    "properties": [
      {
        "property": "P3138",
        "urlTemplate": "https://www.ofdb.de/film/$1"
      }
    ],
    "icon": {
      "bg": "#7C3AED",
      "text": "OFD",
      "file": "ofdb.png"
    }
  },
  {
    "id": "okino_ua",
    "nameEn": "oKino.ua",
    "nameRu": "oKino.ua",
    "roles": [
      "database"
    ],
    "country": "UA",
    "homepage": "https://www.okino.ua",
    "supportsSeries": true,
    "properties": [
      {
        "property": "P10255",
        "urlTemplate": "https://www.okino.ua/film/wd-$1"
      }
    ],
    "icon": {
      "bg": "#7C3AED",
      "text": "OKI",
      "file": "okino_ua.png"
    }
  },
  {
    "id": "ouvoir",
    "nameEn": "Oùvoir.ça",
    "nameRu": "Oùvoir.ça",
    "roles": [
      "database"
    ],
    "country": "CA",
    "homepage": "https://ouvoir.ca/",
    "properties": [
      {
        "property": "P10098",
        "urlTemplate": "https://ouvoir.ca/film/$1"
      }
    ],
    "icon": {
      "bg": "#334155",
      "text": "OÙV",
      "file": "ouvoir.png"
    }
  },
  {
    "id": "padma",
    "nameEn": "pad.ma",
    "nameRu": "pad.ma",
    "roles": [
      "database"
    ],
    "country": "IN",
    "homepage": "https://pad.ma/",
    "properties": [
      {
        "property": "P10896",
        "urlTemplate": "https://pad.ma/$1"
      }
    ],
    "icon": {
      "bg": "#7C3AED",
      "text": "PAD",
      "file": "padma.png"
    }
  },
  {
    "id": "paramountplus",
    "nameEn": "Paramount+",
    "nameRu": "Paramount+",
    "roles": [
      "cinema"
    ],
    "country": "global",
    "homepage": "https://www.paramountplus.com/",
    "supportsSeries": true,
    "properties": [
      {
        "property": "P13147",
        "urlTemplate": "https://www.paramountplus.com/shows/video/$1/"
      }
    ],
    "icon": {
      "bg": "#0064FF",
      "text": "P+",
      "custom": "paramountplus",
      "file": "paramountplus.svg"
    }
  },
  {
    "id": "port_hu",
    "nameEn": "PORT.hu",
    "nameRu": "PORT.hu",
    "roles": [
      "database"
    ],
    "country": "HU",
    "homepage": "https://port.hu/",
    "properties": [
      {
        "property": "P905",
        "urlTemplate": "https://port.hu/jump/movie-$1"
      }
    ],
    "icon": {
      "bg": "#E30613",
      "text": "PR",
      "file": "port_hu.png"
    }
  },
  {
    "id": "primevideo",
    "nameEn": "Prime Video",
    "nameRu": "Prime Video",
    "roles": [
      "cinema"
    ],
    "country": "global",
    "homepage": "https://www.primevideo.com/",
    "searchUrlTemplate": "https://www.primevideo.com/search/ref=atv_nb_sr?phrase=$q",
    "supportsSeries": true,
    "properties": [
      {
        "property": "P14440",
        "urlTemplate": "https://www.primevideo.com/detail/$1"
      },
      {
        "property": "P8055",
        "urlTemplate": "https://www.amazon.com/gp/video/detail/$1"
      }
    ],
    "icon": {
      "bg": "#00A8E1",
      "fg": "#FFFFFF",
      "text": "PV",
      "custom": "primevideo",
      "file": "primevideo.svg"
    }
  },
  {
    "id": "rogerebert",
    "nameEn": "RogerEbert.com",
    "nameRu": "RogerEbert.com",
    "roles": [
      "database"
    ],
    "country": "US",
    "homepage": "https://www.rogerebert.com/",
    "properties": [
      {
        "property": "P6932",
        "urlTemplate": "https://www.rogerebert.com/reviews/$1"
      }
    ],
    "icon": {
      "bg": "#15803D",
      "text": "RE",
      "file": "rogerebert.png"
    }
  },
  {
    "id": "rusactors",
    "nameEn": "Rusactors.ru",
    "nameRu": "Rusactors.ru",
    "roles": [
      "database"
    ],
    "country": "RU",
    "homepage": "http://rusactors.ru",
    "supportsSeries": true,
    "properties": [
      {
        "property": "P10460",
        "urlTemplate": "http://rusactors.ru/film/$1/"
      }
    ],
    "icon": {
      "bg": "#9D174D",
      "text": "RUS",
      "file": "rusactors.png"
    }
  },
  {
    "id": "culture_gov_ru",
    "nameEn": "Russian Film Register",
    "nameRu": "Реестр прокатных удостоверений РФ",
    "roles": [
      "database"
    ],
    "country": "RU",
    "homepage": "https://culture.gov.ru/services/reestr-prokatnykh-udostovereniy",
    "properties": [
      {
        "property": "P14144",
        "urlTemplate": "https://culture.gov.ru/services/reestr-prokatnykh-udostovereniy/$1"
      }
    ],
    "icon": {
      "bg": "#B45309",
      "text": "RFR",
      "file": "culture_gov_ru.png"
    }
  },
  {
    "id": "scope_dk",
    "nameEn": "Scope.dk",
    "nameRu": "Scope.dk",
    "roles": [
      "database"
    ],
    "country": "DK",
    "homepage": "https://www.scope.dk/",
    "properties": [
      {
        "property": "P2518",
        "urlTemplate": "https://www.scope.dk/film/$1"
      }
    ],
    "icon": {
      "bg": "#4338CA",
      "text": "SCO",
      "file": "scope_dk.png"
    }
  },
  {
    "id": "scripts_com",
    "nameEn": "Scripts.com",
    "nameRu": "Scripts.com",
    "roles": [
      "database"
    ],
    "country": "global",
    "homepage": "https://www.scripts.com/",
    "properties": [
      {
        "property": "P6584",
        "urlTemplate": "https://www.scripts.com/script/$1"
      }
    ],
    "icon": {
      "bg": "#15803D",
      "text": "SCR",
      "file": "scripts_com.png"
    }
  },
  {
    "id": "seret",
    "nameEn": "Seret",
    "nameRu": "Seret",
    "roles": [
      "database"
    ],
    "country": "IL",
    "homepage": "https://www.seret.co.il",
    "properties": [
      {
        "property": "P12791",
        "urlTemplate": "https://www.seret.co.il/movies/s_movies.asp?MID=$1"
      }
    ],
    "icon": {
      "bg": "#1D4ED8",
      "text": "SER",
      "file": "seret.png"
    }
  },
  {
    "id": "shanghai_library",
    "nameEn": "Shanghai Library",
    "nameRu": "Шанхайская библиотека",
    "roles": [
      "database"
    ],
    "country": "CN",
    "homepage": "https://ldy.library.sh.cn/film",
    "properties": [
      {
        "property": "P12226",
        "urlTemplate": "https://data.library.sh.cn/dy/resource/movie/$1.html"
      }
    ],
    "icon": {
      "bg": "#1D4ED8",
      "text": "SL",
      "file": "shanghai_library.svg"
    }
  },
  {
    "id": "siamzone",
    "nameEn": "Siamzone",
    "nameRu": "Siamzone",
    "roles": [
      "database"
    ],
    "country": "TH",
    "homepage": "https://www.siamzone.com/",
    "properties": [
      {
        "property": "P6133",
        "urlTemplate": "https://www.siamzone.com/movie/m/$1"
      }
    ],
    "icon": {
      "bg": "#4338CA",
      "text": "SIA",
      "file": "siamzone.png"
    }
  },
  {
    "id": "silentera",
    "nameEn": "SilentEra.com",
    "nameRu": "SilentEra.com",
    "roles": [
      "database"
    ],
    "country": "US",
    "homepage": "https://www.silentera.com/PSFL/",
    "properties": [
      {
        "property": "P5338",
        "urlTemplate": "https://www.silentera.com/PSFL/data/$1.html"
      }
    ],
    "icon": {
      "bg": "#3F6212",
      "text": "SE",
      "file": "silentera.png"
    }
  },
  {
    "id": "sinemalar",
    "nameEn": "Sinemalar",
    "nameRu": "Sinemalar",
    "roles": [
      "database"
    ],
    "country": "TR",
    "homepage": "https://www.sinemalar.com",
    "properties": [
      {
        "property": "P9205",
        "urlTemplate": "https://www.sinemalar.com/film/$1/wd"
      }
    ],
    "icon": {
      "bg": "#0F766E",
      "text": "SIN",
      "file": "sinemalar.png"
    }
  },
  {
    "id": "sinematurk",
    "nameEn": "SinemaTürk",
    "nameRu": "SinemaTürk",
    "roles": [
      "database"
    ],
    "country": "TR",
    "homepage": "http://www.sinematurk.com",
    "properties": [
      {
        "property": "P6256",
        "urlTemplate": "https://www.sinematurk.com/film/$1"
      }
    ],
    "icon": {
      "bg": "#9A3412",
      "text": "ST",
      "file": "sinematurk.png"
    }
  },
  {
    "id": "sinhala_cinema",
    "nameEn": "Sinhala Cinema",
    "nameRu": "Sinhala Cinema",
    "roles": [
      "database"
    ],
    "country": "LK",
    "homepage": "https://www.films.lk/",
    "properties": [
      {
        "property": "P12760",
        "urlTemplate": "https://www.films.lk/FilmDetails.php?id=$1"
      }
    ],
    "icon": {
      "bg": "#6D28D9",
      "text": "SC",
      "file": "sinhala_cinema.png"
    }
  },
  {
    "id": "sourehcinema",
    "nameEn": "SourehCinema",
    "nameRu": "SourehCinema",
    "roles": [
      "database"
    ],
    "country": "IR",
    "homepage": "http://www.sourehcinema.com",
    "properties": [
      {
        "property": "P3139",
        "urlTemplate": "http://www.sourehcinema.com/Title/Title.aspx?id=$1"
      }
    ],
    "icon": {
      "bg": "#B45309",
      "text": "SC",
      "file": "sourehcinema.png"
    }
  },
  {
    "id": "sratim",
    "nameEn": "Sratim",
    "nameRu": "Sratim",
    "roles": [
      "database"
    ],
    "country": "IL",
    "homepage": "https://www.sratim.co.il",
    "properties": [
      {
        "property": "P3145",
        "urlTemplate": "https://www.sratim.co.il/$1/"
      }
    ],
    "icon": {
      "bg": "#15803D",
      "text": "SRA",
      "file": "sratim.png"
    }
  },
  {
    "id": "sts",
    "nameEn": "STS",
    "nameRu": "СТС",
    "roles": [
      "cinema"
    ],
    "country": "RU",
    "homepage": "https://www.ctc.ru",
    "supportsSeries": true,
    "properties": [
      {
        "property": "P11644",
        "urlTemplate": "https://ctc.ru/projects/$1/"
      }
    ],
    "icon": {
      "bg": "#15803D",
      "text": "STS",
      "file": "sts.png"
    }
  },
  {
    "id": "sundance_archive",
    "nameEn": "Sundance Institute Archive",
    "nameRu": "Архив Sundance",
    "roles": [
      "database"
    ],
    "country": "US",
    "homepage": "https://history.sundance.org/",
    "properties": [
      {
        "property": "P12423",
        "urlTemplate": "https://history.sundance.org/films/$1"
      }
    ],
    "icon": {
      "bg": "#3F6212",
      "text": "SIA",
      "file": "sundance_archive.svg"
    }
  },
  {
    "id": "sfdb",
    "nameEn": "Swedish Film Database",
    "nameRu": "Шведская база фильмов (SFDb)",
    "roles": [
      "database"
    ],
    "country": "SE",
    "homepage": "https://www.svenskfilmdatabas.se/",
    "properties": [
      {
        "property": "P2334",
        "urlTemplate": "https://www.svenskfilmdatabas.se/sv/item/?type=film&itemid=$1"
      }
    ],
    "icon": {
      "bg": "#6B7280",
      "text": "SFD",
      "file": "sfdb.svg"
    }
  },
  {
    "id": "swissfilms",
    "nameEn": "Swiss Films",
    "nameRu": "Swiss Films",
    "roles": [
      "database"
    ],
    "country": "CH",
    "homepage": "https://www.swissfilms.ch/",
    "properties": [
      {
        "property": "P6474",
        "urlTemplate": "https://www.swissfilms.ch/de/film_search/filmdetails/-/id_film/$1"
      }
    ],
    "icon": {
      "bg": "#0369A1",
      "text": "SF",
      "file": "swissfilms.png"
    }
  },
  {
    "id": "telerama",
    "nameEn": "Télérama",
    "nameRu": "Télérama",
    "roles": [
      "database"
    ],
    "country": "FR",
    "homepage": "https://www.telerama.fr/",
    "properties": [
      {
        "property": "P14058",
        "urlTemplate": "https://www.telerama.fr/cinema/films/$1.php"
      }
    ],
    "icon": {
      "bg": "#9A3412",
      "text": "TÉL",
      "file": "telerama.png"
    }
  },
  {
    "id": "criterion",
    "nameEn": "The Criterion Collection",
    "nameRu": "The Criterion Collection",
    "roles": [
      "database"
    ],
    "country": "US",
    "homepage": "https://www.criterion.com/",
    "properties": [
      {
        "property": "P9584",
        "urlTemplate": "https://www.criterion.com/films/$1"
      }
    ],
    "icon": {
      "bg": "#111111",
      "fg": "#FFFFFF",
      "text": "C",
      "custom": "criterion",
      "file": "criterion.svg"
    }
  },
  {
    "id": "thetvdb",
    "nameEn": "TheTVDB",
    "nameRu": "TheTVDB",
    "roles": [
      "database"
    ],
    "country": "global",
    "homepage": "https://thetvdb.com/search?menu%5Btype%5D=movie",
    "searchUrlTemplate": "https://thetvdb.com/search?query=$q",
    "properties": [
      {
        "property": "P12196",
        "urlTemplate": "https://thetvdb.com/dereferrer/movie/$1"
      }
    ],
    "icon": {
      "bg": "#1F3A3D",
      "fg": "#6CD591",
      "text": "TV",
      "custom": "thetvdb"
    }
  },
  {
    "id": "tubi",
    "nameEn": "Tubi",
    "nameRu": "Tubi",
    "roles": [
      "cinema"
    ],
    "country": "US",
    "homepage": "https://tubitv.com/",
    "searchUrlTemplate": "https://tubitv.com/search/$q",
    "properties": [
      {
        "property": "P7760",
        "urlTemplate": "https://tubitv.com/movies/$1"
      }
    ],
    "icon": {
      "bg": "#2B0E4E",
      "fg": "#FFFF13",
      "text": "tubi",
      "custom": "tubi",
      "file": "tubi.png"
    }
  },
  {
    "id": "tsa_tr",
    "nameEn": "Turkish Cinema Archive (TSA)",
    "nameRu": "Турецкий киноархив (TSA)",
    "roles": [
      "database"
    ],
    "country": "TR",
    "homepage": "https://www.tsa.org.tr/",
    "properties": [
      {
        "property": "P9857",
        "urlTemplate": "https://www.tsa.org.tr/tr/film/filmgoster/$1"
      }
    ],
    "icon": {
      "bg": "#15803D",
      "text": "TCA",
      "file": "tsa_tr.png"
    }
  },
  {
    "id": "tvspielfilm",
    "nameEn": "TV Spielfilm",
    "nameRu": "TV Spielfilm",
    "roles": [
      "database"
    ],
    "country": "DE",
    "homepage": "https://www.tvspielfilm.de/",
    "properties": [
      {
        "property": "P6383",
        "urlTemplate": "https://www.tvspielfilm.de/$1"
      }
    ],
    "icon": {
      "bg": "#BE123C",
      "text": "TS",
      "file": "tvspielfilm.png"
    }
  },
  {
    "id": "tv3_cat",
    "nameEn": "TV3 (3Cat)",
    "nameRu": "TV3 (3Cat)",
    "roles": [
      "cinema"
    ],
    "country": "ES",
    "homepage": "https://www.tv3.cat/",
    "supportsSeries": true,
    "properties": [
      {
        "property": "P10356",
        "urlTemplate": "https://www.tv3.cat/$1/"
      }
    ],
    "icon": {
      "bg": "#1D4ED8",
      "text": "TV",
      "file": "tv3_cat.svg"
    }
  },
  {
    "id": "tving",
    "nameEn": "TVING",
    "nameRu": "TVING",
    "roles": [
      "cinema"
    ],
    "country": "KR",
    "homepage": "https://www.tving.com/",
    "supportsSeries": true,
    "properties": [
      {
        "property": "P11960",
        "urlTemplate": "https://www.tving.com/contents/$1"
      }
    ],
    "icon": {
      "bg": "#7C3AED",
      "text": "TVI",
      "file": "tving.png"
    }
  },
  {
    "id": "unifrance",
    "nameEn": "Unifrance",
    "nameRu": "Unifrance",
    "roles": [
      "database"
    ],
    "country": "FR",
    "homepage": "http://www.unifrance.org",
    "properties": [
      {
        "property": "P3961",
        "urlTemplate": "https://www.unifrance.org/film/$1"
      }
    ],
    "icon": {
      "bg": "#0E7490",
      "text": "UNI",
      "file": "unifrance.svg"
    }
  },
  {
    "id": "wikitrek",
    "nameEn": "WikiTrek",
    "nameRu": "WikiTrek",
    "roles": [
      "database"
    ],
    "country": "IT",
    "homepage": "https://wikitrek.org",
    "supportsSeries": true,
    "properties": [
      {
        "property": "P8344",
        "urlTemplate": "https://wikitrek.org/wt/index.php/$1"
      }
    ],
    "icon": {
      "bg": "#B45309",
      "text": "WT",
      "file": "wikitrek.png"
    }
  },
  {
    "id": "wmoov",
    "nameEn": "WMOOV",
    "nameRu": "WMOOV",
    "roles": [
      "database"
    ],
    "country": "HK",
    "homepage": "https://wmoov.com/",
    "properties": [
      {
        "property": "P11190",
        "urlTemplate": "https://wmoov.com/movie/details/$1"
      }
    ],
    "icon": {
      "bg": "#0369A1",
      "text": "WMO",
      "file": "wmoov.png"
    }
  },
  {
    "id": "wowkorea",
    "nameEn": "wowKorea",
    "nameRu": "wowKorea",
    "roles": [
      "database"
    ],
    "country": "JP",
    "homepage": "https://www.wowkorea.jp/",
    "properties": [
      {
        "property": "P14907",
        "urlTemplate": "https://www.wowkorea.jp/profile/video/$1.html"
      }
    ],
    "icon": {
      "bg": "#4338CA",
      "text": "WOW",
      "file": "wowkorea.png"
    }
  },
  {
    "id": "wga",
    "nameEn": "Writers Guild of America",
    "nameRu": "Гильдия сценаристов США (WGA)",
    "roles": [
      "database"
    ],
    "country": "US",
    "homepage": "https://directories.wga.org/",
    "supportsSeries": true,
    "properties": [
      {
        "property": "P7285",
        "urlTemplate": "https://directories.wga.org/project/$1"
      }
    ],
    "icon": {
      "bg": "#1D4ED8",
      "text": "WGO",
      "file": "wga.png"
    }
  },
  {
    "id": "xfinity",
    "nameEn": "Xfinity Stream",
    "nameRu": "Xfinity Stream",
    "roles": [
      "cinema"
    ],
    "country": "US",
    "homepage": "https://www.xfinity.com/",
    "supportsSeries": true,
    "properties": [
      {
        "property": "P8823",
        "urlTemplate": "https://www.xfinity.com/stream/entity/$1"
      }
    ],
    "icon": {
      "bg": "#6D28D9",
      "text": "XS",
      "file": "xfinity.svg"
    }
  }
] as const;

export const EXTRA_FILM_SITE_BY_ID: ReadonlyMap<string, FilmSiteDefinition> = /* @__PURE__ */ (() =>
  new Map(EXTRA_FILM_SITES.map((site) => [site.id, site])))();

export function isExtraFilmSiteId(id: string): id is ExtraFilmSiteId {
  return EXTRA_FILM_SITE_BY_ID.has(id);
}

export function getExtraFilmSite(id: string): FilmSiteDefinition | undefined {
  return EXTRA_FILM_SITE_BY_ID.get(id);
}

export function normalizeExtraFilmPropertyValue(value: string | undefined): string | null {
  const trimmed = value?.trim();
  if (!trimmed) return null;
  // Reject control characters, path traversal, or obvious script/XSS injections
  if (/[\u0000-\u001f\u007f<>"]/.test(trimmed)) return null;
  if (/(?:^|\/)\.\.(?:\/|$)/.test(trimmed)) return null;
  return trimmed;
}

/**
 * Formats an external identifier value into a safe HTTP(S) URL using a Wikidata P1630 template.
 * Path segments preserve '/' and ':' when the identifier itself is a relative path or URN.
 */
export function formatFilmSiteUrl(urlTemplate: string, rawValue: string): string | null {
  const cleaned = normalizeExtraFilmPropertyValue(rawValue);
  if (!cleaned) return null;

  const isQueryPlaceholder = /[?&][^#]*\$1/.test(urlTemplate);
  const encoded = isQueryPlaceholder
    ? encodeURIComponent(cleaned)
    : cleaned
        .split('/')
        .map((segment) => encodeURIComponent(segment).replace(/%3A/gi, ':'))
        .join('/');

  const built = urlTemplate.replace('$1', encoded);
  try {
    const parsed = new URL(built);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export function buildExtraFilmSiteSearchUrl(
  site: FilmSiteDefinition,
  query: string,
): string {
  const trimmed = query.trim();
  if (site.searchUrlTemplate && trimmed) {
    return site.searchUrlTemplate.replace('$q', encodeURIComponent(trimmed));
  }
  return site.homepage;
}
