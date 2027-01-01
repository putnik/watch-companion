# WatchCompanion

*Читать на других языках: [English](README.md)*

Расширение для Chrome (Manifest V3), которое связывает страницы фильмов и сериалов между онлайн-кинотеатрами, трекерами и базами данных через [Викиданные](https://www.wikidata.org/) (SPARQL / QLever) и автоматически отмечает просмотренные эпизоды.

## Поддерживаемые сайты

| Сайт | Свойство Викиданных | Фильм | Сериал | Сезон | Эпизод | По умолчанию |
| --- | --- | :---: | :---: | :---: | :---: | --- |
| [@movies](https://app2.atmovies.com.tw/) | [P15151](https://www.wikidata.org/wiki/Property:P15151) | → |  | | | |
| [1905.com](https://www.1905.com/mdb/film/) | [P10537](https://www.wikidata.org/wiki/Property:P10537) | → |  | | | |
| [Аниматор.ру](http://www.animator.ru/db/) | [P1934](https://www.wikidata.org/wiki/Property:P1934) | → |  | | | |
| [АртдокМедиа](https://artdoc.media/movie) | [P14139](https://www.wikidata.org/wiki/Property:P14139) | → |  | | | |
| [Архив BFI](https://bfi.org.uk/) | [P2703](https://www.wikidata.org/wiki/Property:P2703) | → |  | | | |
| [Архив MPPDA](https://mppda.flinders.edu.au/) | [P7631](https://www.wikidata.org/wiki/Property:P7631) | → |  | | | |
| [Архив Sundance](https://history.sundance.org/) | [P12423](https://www.wikidata.org/wiki/Property:P12423) | → |  | | | |
| [Афиша](https://afisha.ru) | [P10773](https://www.wikidata.org/wiki/Property:P10773) | → |  | | | |
| [База премии «Оскар»](https://awardsdatabase.oscars.org/) | [P6145](https://www.wikidata.org/wiki/Property:P6145) | → |  | | | |
| [Венгерский киноархив](https://filmkereso.filmarchiv.hu/) | [P9067](https://www.wikidata.org/wiki/Property:P9067) | → |  | | | |
| [Викиданные](https://www.wikidata.org/) | Сущность `Q…` | → | → | → | → | Да |
| [Гильдия сценаристов США (WGA)](https://directories.wga.org/) | [P7285](https://www.wikidata.org/wiki/Property:P7285) | → | → | | | |
| [Госфильмофонд](https://gosfilmofond.ru) | [P13858](https://www.wikidata.org/wiki/Property:P13858) | → |  | | | |
| [Датская фильмография (DFI)](https://www.dfi.dk/) | [P1804](https://www.wikidata.org/wiki/Property:P1804) | → |  | | | |
| [Каталог фильмов ICAA](http://infoicaa.mecd.es/CatalogoICAA/) | [P5128](https://www.wikidata.org/wiki/Property:P5128) | → |  | | | |
| [Каталог AFI](https://www.afi.com/) | [P3593](https://www.wikidata.org/wiki/Property:P3593) | → |  | | | |
| [Кино Mail.ru](https://kino.mail.ru) | [P10821](https://www.wikidata.org/wiki/Property:P10821) | → |  | | | |
| [Кино-театр.ру](https://www.kino-teatr.ru/) | [P10269](https://www.wikidata.org/wiki/Property:P10269) | → |  | | | |
| [Кинобаза](https://kinobaza.com.ua/) | [P10167](https://www.wikidata.org/wiki/Property:P10167) | → |  | | | |
| [Кинопоиск](https://www.kinopoisk.ru/) | [P2603](https://www.wikidata.org/wiki/Property:P2603) | ↔ | ↔ | | →² | |
| [Кинориум](https://kinorium.com) | [P8847](https://www.wikidata.org/wiki/Property:P8847) | → |  | | | |
| [Коллекция Киноакадемии](https://academycollection.org) | [P7118](https://www.wikidata.org/wiki/Property:P7118) | → |  | | | |
| [Мосфильм](https://cinema.mosfilm.ru) | [P11606](https://www.wikidata.org/wiki/Property:P11606) | → |  | | | |
| [Национальный киноархив Японии](https://nfad.nfaj.go.jp/) | [P14902](https://www.wikidata.org/wiki/Property:P14902) | → |  | | | |
| [Нидерландский кинофестиваль](https://www.filmfestival.nl/nu-kijken/goud-platina-diamant-en-kristal/platina-film) | [P15054](https://www.wikidata.org/wiki/Property:P15054) | → |  | | | |
| [Норвежская фильмография](http://www.nb.no/filmografi) | [P1439](https://www.wikidata.org/wiki/Property:P1439) | → |  | | | |
| [Премия «Сезар»](https://www.academie-cinema.org/palmares/) | [P5318](https://www.wikidata.org/wiki/Property:P5318) | → |  | | | |
| [Реестр прокатных удостоверений РФ](https://culture.gov.ru/services/reestr-prokatnykh-udostovereniy) | [P14144](https://www.wikidata.org/wiki/Property:P14144) | → |  | | | |
| [Реестр фильмов Литвы](https://www.lkc.lt/registras-ir-statistika/filmu-registras/) | [P14710](https://www.wikidata.org/wiki/Property:P14710) | → |  | | | |
| [Реестр CNC (Франция)](https://www.cnc.fr/professionnels/visas-et-classification/) | [P2755](https://www.wikidata.org/wiki/Property:P2755) | → |  | | | |
| [СТС](https://www.ctc.ru) | [P11644](https://www.wikidata.org/wiki/Property:P11644) | → | → | | | |
| [Турецкий киноархив (TSA)](https://www.tsa.org.tr/) | [P9857](https://www.wikidata.org/wiki/Property:P9857) | → |  | | | |
| [Фильмография Грузии](http://www.geocinema.ge/) | [P6420](https://www.wikidata.org/wiki/Property:P6420) | → |  | | | |
| [Шанхайская библиотека](https://ldy.library.sh.cn/film) | [P12226](https://www.wikidata.org/wiki/Property:P12226) | → |  | | | |
| [Шведская база фильмов (SFDb)](https://www.svenskfilmdatabas.se/) | [P2334](https://www.wikidata.org/wiki/Property:P2334) | → |  | | | |
| [Aathavanitli Gani](https://www.aathavanitli-gani.com/) | [P11224](https://www.wikidata.org/wiki/Property:P11224) | → |  | | | |
| [AdoroCinema](https://www.adorocinema.com/) | [P7777](https://www.wikidata.org/wiki/Property:P7777) | → |  | | | |
| [Africultures](http://africultures.com) | [P4513](https://www.wikidata.org/wiki/Property:P4513) | → |  | | | |
| [AlloCiné](http://www.allocine.fr/) | [P1265](https://www.wikidata.org/wiki/Property:P1265) | → |  | | | |
| [ANICA](http://www.archiviodelcinemaitaliano.it/) | [P6151](https://www.wikidata.org/wiki/Property:P6151) | → |  | | | |
| [Anime News Network](https://www.animenewsnetwork.com/) | [P1985](https://www.wikidata.org/wiki/Property:P1985) | →¹ | →¹ | | | |
| [Apple TV](https://tv.apple.com) | [P9586](https://www.wikidata.org/wiki/Property:P9586), [P6398](https://www.wikidata.org/wiki/Property:P6398) | → |  | | | |
| [BadTaste.it](https://www.badtaste.it/) | [P6196](https://www.wikidata.org/wiki/Property:P6196) | → |  | | | |
| [Bangla Movie Database](http://www.bmdb.com.bd) | [P3821](https://www.wikidata.org/wiki/Property:P3821) | → |  | | | |
| [Bechdel Test Movie List](https://bechdeltest.com/) | [P4632](https://www.wikidata.org/wiki/Property:P4632) | → |  | | | |
| [Behind The Voice Actors](https://www.behindthevoiceactors.com/) | [P5384](https://www.wikidata.org/wiki/Property:P5384) | → |  | | | |
| [Blu-ray.com](https://www.blu-ray.com/) | [P13992](https://www.wikidata.org/wiki/Property:P13992) | → |  | | | |
| [Bollywood Hungama](https://www.bollywoodhungama.com/movies/) | [P8674](https://www.wikidata.org/wiki/Property:P8674) | → |  | | | |
| [Brew TV](https://www.brew.tv) | [P14403](https://www.wikidata.org/wiki/Property:P14403) | → |  | | | |
| [British Pathé](https://www.britishpathe.com) | [P12352](https://www.wikidata.org/wiki/Property:P12352) | → |  | | | |
| [CBFC (Индия)](https://cbfcindia.gov.in/) | [P13428](https://www.wikidata.org/wiki/Property:P13428) | → |  | | | |
| [CINE21](https://cine21.com/) | [P8908](https://www.wikidata.org/wiki/Property:P8908) | → |  | | | |
| [CineCartaz](https://cinecartaz.publico.pt/) | [P10454](https://www.wikidata.org/wiki/Property:P10454) | → |  | | | |
| [CineFAN.ro](http://cinefan.ro) | [P9203](https://www.wikidata.org/wiki/Property:P9203) | → |  | | | |
| [CINEFOX](https://www.cinefox.com/) | [P14418](https://www.wikidata.org/wiki/Property:P14418) | → |  | | | |
| [Cinema Belgica](https://data.cinemabelgica.be/film) | [P13235](https://www.wikidata.org/wiki/Property:P13235) | → |  | | | |
| [Cinema Context](https://www.cinemacontext.nl/) | [P8296](https://www.wikidata.org/wiki/Property:P8296) | → |  | | | |
| [Cinema of Israel](http://www.cinemaofisrael.co.il/) | [P3445](https://www.wikidata.org/wiki/Property:P3445) | → |  | | | |
| [Cinema.de](https://www.cinema.de) | [P3933](https://www.wikidata.org/wiki/Property:P3933) | → |  | | | |
| [Cinemaazi](https://www.cinemaazi.com/) | [P11256](https://www.wikidata.org/wiki/Property:P11256) | → |  | | | |
| [Cinemaitaliano](https://cinemaitaliano.info) | [P9848](https://www.wikidata.org/wiki/Property:P9848) | → |  | | | |
| [CinemaRX](https://cinemarx.ro/) | [P9204](https://www.wikidata.org/wiki/Property:P9204) | → |  | | | |
| [CINEMATODAY](https://www.cinematoday.jp/) | [P14523](https://www.wikidata.org/wiki/Property:P14523) | → |  | | | |
| [Cinematografo.it](https://www.cinematografo.it/trova-film) | [P11346](https://www.wikidata.org/wiki/Property:P11346), [P4786](https://www.wikidata.org/wiki/Property:P4786) | → |  | | | |
| [Cinenacional.com](http://www.cinenacional.com/) | [P3851](https://www.wikidata.org/wiki/Property:P3851) | → |  | | | |
| [Cineplex (Германия)](https://www.cineplex.de) | [P3077](https://www.wikidata.org/wiki/Property:P3077) | → |  | | | |
| [CinePT](http://www.cinept.ubi.pt) | [P7593](https://www.wikidata.org/wiki/Property:P7593) | → |  | | | |
| [Cineuropa](https://www.cineuropa.org) | [P5791](https://www.wikidata.org/wiki/Property:P5791) | → |  | | | |
| [ComingSoon.it](https://www.comingsoon.it/film/) | [P7132](https://www.wikidata.org/wiki/Property:P7132) | → |  | | | |
| [Common Sense Media](https://www.commonsensemedia.org/) | [P7091](https://www.wikidata.org/wiki/Property:P7091) | → | → | | | |
| [Crew United](https://www.crew-united.com/) | [P6359](https://www.wikidata.org/wiki/Property:P6359) | → | → | | | |
| [Criticker](https://www.criticker.com/films/) | [P14778](https://www.wikidata.org/wiki/Property:P14778) | → |  | | | |
| [Crunchyroll](https://www.crunchyroll.com/) | [P11330](https://www.wikidata.org/wiki/Property:P11330), [P4110](https://www.wikidata.org/wiki/Property:P4110) | | ↔¹ | | | Да |
| [danskefilm.dk](https://www.danskefilm.dk/) | [P3785](https://www.wikidata.org/wiki/Property:P3785), [P3787](https://www.wikidata.org/wiki/Property:P3787), [P4021](https://www.wikidata.org/wiki/Property:P4021) | → |  | | | |
| [Daum Movie](https://movie.daum.net/) | [P4277](https://www.wikidata.org/wiki/Property:P4277) | → |  | | | |
| [Deaf Movie Database](https://deafmovie.org/) | [P13650](https://www.wikidata.org/wiki/Property:P13650) | → |  | | | |
| [Decine21](https://decine21.com/) | [P7978](https://www.wikidata.org/wiki/Property:P7978) | → |  | | | |
| [Deutsche Synchronkartei](https://www.synchronkartei.de/) | [P3844](https://www.wikidata.org/wiki/Property:P3844) | → |  | | | |
| [Dhliz](https://dhliz.com) | [P12696](https://www.wikidata.org/wiki/Property:P12696) | → | → | | | |
| [Disney+](https://www.disneyplus.com/) | [P13902](https://www.wikidata.org/wiki/Property:P13902), [P7596](https://www.wikidata.org/wiki/Property:P7596), [P7595](https://www.wikidata.org/wiki/Property:P7595) | ↔ | ↔ | | | Да |
| [Does the Dog Die?](https://www.doesthedogdie.com/) | [P13888](https://www.wikidata.org/wiki/Property:P13888) | → |  | | | |
| [Dove.org](https://dove.org/family-friendly-movie-film-reviews/) | [P7236](https://www.wikidata.org/wiki/Property:P7236) | → |  | | | |
| [DzygaMDB](https://dzygamdb.com/) | [P9461](https://www.wikidata.org/wiki/Property:P9461) | → |  | | | |
| [EDb](http://www.edb.co.il) | [P3141](https://www.wikidata.org/wiki/Property:P3141) | → |  | | | |
| [EFIS](https://www.efis.ee/) | [P7892](https://www.wikidata.org/wiki/Property:P7892) | → |  | | | |
| [Eiga.com](https://eiga.com/) | [P7222](https://www.wikidata.org/wiki/Property:P7222) | → |  | | | |
| [elCinema](https://elcinema.com) | [P3135](https://www.wikidata.org/wiki/Property:P3135) | → |  | | | |
| [Eldoblaje.com](http://www.eldoblaje.com/) | [P2897](https://www.wikidata.org/wiki/Property:P2897) | → |  | | | |
| [Elonet](https://elonet.finna.fi/) | [P2346](https://www.wikidata.org/wiki/Property:P2346) | → |  | | | |
| [Fandango](https://www.fandango.com/) | [P5693](https://www.wikidata.org/wiki/Property:P5693) | → |  | | | |
| [FBW](https://www.fbw-filmbewertung.com/) | [P12684](https://www.wikidata.org/wiki/Property:P12684) | → |  | | | |
| [Film Indonesia](http://filmindonesia.or.id/) | [P5820](https://www.wikidata.org/wiki/Property:P5820) | → |  | | | |
| [film-documentaire.fr](http://www.film-documentaire.fr/) | [P3673](https://www.wikidata.org/wiki/Property:P3673) | → |  | | | |
| [Film.ru](https://www.film.ru/) | [P10303](https://www.wikidata.org/wiki/Property:P10303) | → |  | | | |
| [FilmAffinity](https://www.filmaffinity.com/) | [P480](https://www.wikidata.org/wiki/Property:P480) | → |  | | | |
| [filmas.lv](https://www.filmas.lv/filmu-katalogs) | [P12814](https://www.wikidata.org/wiki/Property:P12814) | → |  | | | |
| [Filmdienst (LdiF)](https://www.filmdienst.de/suche/filme) | [P3107](https://www.wikidata.org/wiki/Property:P3107) | → |  | | | |
| [Filmfriend](https://www.filmfriend.org/) | [P13910](https://www.wikidata.org/wiki/Property:P13910) | → |  | | | |
| [Filmitalia](https://filmitalia.org/filmhome/) | [P9367](https://www.wikidata.org/wiki/Property:P9367) | → |  | | | |
| [Filmová databáze (FDb.cz)](https://www.fdb.cz) | [P12879](https://www.wikidata.org/wiki/Property:P12879) | → |  | | | |
| [Filmový přehled](https://www.filmovyprehled.cz/) | [P7519](https://www.wikidata.org/wiki/Property:P7519) | → |  | | | |
| [Filmow](https://filmow.com/) | [P5233](https://www.wikidata.org/wiki/Property:P5233) | → |  | | | |
| [FilmPolski.pl](http://www.filmpolski.pl/) | [P3495](https://www.wikidata.org/wiki/Property:P3495) | → |  | | | |
| [Filmportal.de](https://www.filmportal.de/) | [P2639](https://www.wikidata.org/wiki/Property:P2639) | → |  | | | |
| [Filmstarts](http://www.filmstarts.de/) | [P8531](https://www.wikidata.org/wiki/Property:P8531) | → |  | | | |
| [Filmstriben](https://fjernleje.filmstriben.dk/) | [P8928](https://www.wikidata.org/wiki/Property:P8928) | → |  | | | |
| [FilmTv.it](https://www.filmtv.it/cerca/) | [P5253](https://www.wikidata.org/wiki/Property:P5253) | → |  | | | |
| [Filmweb.no](https://www.filmweb.no/) | [P12222](https://www.wikidata.org/wiki/Property:P12222) | → |  | | | |
| [Filmweb.pl](https://www.filmweb.pl/) | [P3995](https://www.wikidata.org/wiki/Property:P3995), [P5032](https://www.wikidata.org/wiki/Property:P5032) | → | → | | | |
| [FVLB](https://www.fvlb.org.nz) | [P8680](https://www.wikidata.org/wiki/Property:P8680) | → |  | | | |
| [Garance](https://www.garance-patrimoine.fr/l/) | [P14724](https://www.wikidata.org/wiki/Property:P14724) | → | → | | | |
| [Globoplay](https://globoplay.globo.com) | [P12356](https://www.wikidata.org/wiki/Property:P12356) | → |  | | | |
| [GOG.com](https://www.gog.com/) | [P2725](https://www.wikidata.org/wiki/Property:P2725) | → |  | | | |
| [HBO Max](https://play.hbomax.com) | [P8298](https://www.wikidata.org/wiki/Property:P8298) | → | → | | | |
| [HKCinema.ru](https://en.hkcinema.ru/) | [P14176](https://www.wikidata.org/wiki/Property:P14176) | → |  | | | |
| [HKMDB](https://hkmdb.com/db/index.php) | [P2883](https://www.wikidata.org/wiki/Property:P2883) | → |  | | | |
| [IGN](https://www.ign.com/) | [P5865](https://www.wikidata.org/wiki/Property:P5865) | → |  | | | |
| [Il Cinema Ritrovato](https://ilcinemaritrovato.it/films/) | [P14551](https://www.wikidata.org/wiki/Property:P14551) | → |  | | | |
| [IMDb](https://www.imdb.com/) | [P345](https://www.wikidata.org/wiki/Property:P345) | ↔ | ↔ | | → | |
| [INA](https://www.ina.fr/) | [P3194](https://www.wikidata.org/wiki/Property:P3194) | → |  | | | |
| [Indiancine.ma](https://indiancine.ma) | [P5987](https://www.wikidata.org/wiki/Property:P5987) | → |  | | | |
| [ISzDb](http://iszdb.hu) | [P3110](https://www.wikidata.org/wiki/Property:P3110) | → |  | | | |
| [Japanese Film Database (JFDB)](https://jfdb.jp/en/) | [P13924](https://www.wikidata.org/wiki/Property:P13924) | → |  | | | |
| [KINENOTE](http://www.kinenote.com/main/public/home/) | [P2508](https://www.wikidata.org/wiki/Property:P2508) | → |  | | | |
| [Kino-teatr.ua](https://kino-teatr.ua) | [P5311](https://www.wikidata.org/wiki/Property:P5311) | → |  | | | |
| [Kinobox.cz](https://www.kinobox.cz) | [P12096](https://www.wikidata.org/wiki/Property:P12096) | → |  | | | |
| [Kinofilms.ua](https://kinofilms.ua) | [P10267](https://www.wikidata.org/wiki/Property:P10267) | → |  | | | |
| [Kinoglaz](https://www.kinoglaz.fr) | [P11687](https://www.wikidata.org/wiki/Property:P11687) | → |  | | | |
| [Kinopolis](http://www.kinopolis.de/filmdetail/title/) | [P2970](https://www.wikidata.org/wiki/Property:P2970) | → |  | | | |
| [KMDb](https://www.kmdb.or.kr) | [P3704](https://www.wikidata.org/wiki/Property:P3704), [P3750](https://www.wikidata.org/wiki/Property:P3750) | → |  | | | |
| [KOBIS](https://www.kobis.or.kr) | [P8921](https://www.wikidata.org/wiki/Property:P8921) | → |  | | | |
| [Kvikmyndir](https://kvikmyndir.is/) | [P3340](https://www.wikidata.org/wiki/Property:P3340) | → |  | | | |
| [Letterboxd](https://letterboxd.com/) | [P6127](https://www.wikidata.org/wiki/Property:P6127) | ↔ | | | | |
| [Libreflix](https://www.libreflix.org) | [P6614](https://www.wikidata.org/wiki/Property:P6614) | → | → | | | |
| [LUMIERE](https://lumiere.obs.coe.int/) | [P4282](https://www.wikidata.org/wiki/Property:P4282) | → |  | | | |
| [M3DB](https://m3db.com) | [P8035](https://www.wikidata.org/wiki/Property:P8035) | → |  | | | |
| [Maoyan](https://www.maoyan.com/) | [P14581](https://www.wikidata.org/wiki/Property:P14581) | → | → | | | |
| [Max Movie](https://www.maxmovie.com/) | [P8918](https://www.wikidata.org/wiki/Property:P8918) | → |  | | | |
| [Mediaqueer.ca](https://www.mediaqueer.ca/) | [P8245](https://www.wikidata.org/wiki/Property:P8245) | → |  | | | |
| [Medietilsynet](https://www.medietilsynet.no/) | [P13028](https://www.wikidata.org/wiki/Property:P13028) | → |  | | | |
| [Megogo](https://megogo.net) | [P2826](https://www.wikidata.org/wiki/Property:P2826) | → |  | | | |
| [Memobase](https://memobase.ch/) | [P9657](https://www.wikidata.org/wiki/Property:P9657) | → | → | | | |
| [Metacritic](https://www.metacritic.com/) | [P1712](https://www.wikidata.org/wiki/Property:P1712) | ↔ | ↔ | →² | → | |
| [Movie Walker Press](https://moviewalker.jp) | [P2509](https://www.wikidata.org/wiki/Property:P2509) | → |  | | | |
| [Moviebuff](https://www.moviebuff.com/) | [P12320](https://www.wikidata.org/wiki/Property:P12320) | → |  | | | |
| [Moviefone](https://www.moviefone.com/movies) | [P12264](https://www.wikidata.org/wiki/Property:P12264) | → |  | | | |
| [MovieID](https://movieid.com/) | [P13973](https://www.wikidata.org/wiki/Property:P13973) | → |  | | | |
| [MovieLens](https://movielens.org/) | [P14449](https://www.wikidata.org/wiki/Property:P14449) | → |  | | | |
| [MovieMeter](https://www.moviemeter.nl/) | [P1970](https://www.wikidata.org/wiki/Property:P1970) | → |  | | | |
| [Moviepilot.de](https://www.moviepilot.de/filme/beste) | [P5786](https://www.wikidata.org/wiki/Property:P5786) | → |  | | | |
| [Movieplayer.it](https://movieplayer.it/ricerca/) | [P4783](https://www.wikidata.org/wiki/Property:P4783) | → |  | | | |
| [Movies Anywhere](https://moviesanywhere.com/) | [P5990](https://www.wikidata.org/wiki/Property:P5990) | → |  | | | |
| [Movist](https://www.movist.com/) | [P8920](https://www.wikidata.org/wiki/Property:P8920) | → |  | | | |
| [MPA FilmRatings](https://www.filmratings.com/) | [P14671](https://www.wikidata.org/wiki/Property:P14671) | → |  | | | |
| [MRQE](https://www.mrqe.com/) | [P8033](https://www.wikidata.org/wiki/Property:P8033) | → |  | | | |
| [MyAnimeList](https://myanimelist.net/) | [P4086](https://www.wikidata.org/wiki/Property:P4086) | →¹ | →¹ | | | |
| [MyDramaList](https://mydramalist.com/) | [P3868](https://www.wikidata.org/wiki/Property:P3868) | → | → | | | |
| [MYmovies.it](https://www.mymovies.it) | [P4780](https://www.wikidata.org/wiki/Property:P4780) | → | → | | | |
| [MyShows](https://myshows.me/) | [P12035](https://www.wikidata.org/wiki/Property:P12035) | ← | ↔ | | | Да |
| [Naver Movie](https://movie.naver.com/) | [P8673](https://www.wikidata.org/wiki/Property:P8673) | → |  | | | |
| [Netflix](https://www.netflix.com) | [P1874](https://www.wikidata.org/wiki/Property:P1874) | → | → | | | |
| [NFB Canada](https://www.nfb.ca/films/) | [P4606](https://www.wikidata.org/wiki/Property:P4606) | → |  | | | |
| [NientePopCorn](https://www.nientepopcorn.it/) | [P12347](https://www.wikidata.org/wiki/Property:P12347) | → |  | | | |
| [NZ On Screen](https://www.nzonscreen.com/explore) | [P6549](https://www.wikidata.org/wiki/Property:P6549) | → |  | | | |
| [OFDb](http://www.ofdb.de/) | [P3138](https://www.wikidata.org/wiki/Property:P3138) | → |  | | | |
| [oKino.ua](https://www.okino.ua) | [P10255](https://www.wikidata.org/wiki/Property:P10255) | → | → | | | |
| [Okko](https://okko.tv/) | [P14727](https://www.wikidata.org/wiki/Property:P14727) | ↔ | | | | Да |
| [Oùvoir.ça](https://ouvoir.ca/) | [P10098](https://www.wikidata.org/wiki/Property:P10098) | → |  | | | |
| [pad.ma](https://pad.ma/) | [P10896](https://www.wikidata.org/wiki/Property:P10896) | → |  | | | |
| [Paramount+](https://www.paramountplus.com/) | [P13147](https://www.wikidata.org/wiki/Property:P13147) | → | → | | | |
| [Plex](https://watch.plex.tv/) | [P11460](https://www.wikidata.org/wiki/Property:P11460) | ↔ | ↔ | ↔ | → | Да |
| [PORT.hu](https://port.hu/) | [P905](https://www.wikidata.org/wiki/Property:P905) | → |  | | | |
| [Prime Video](https://www.primevideo.com/) | [P14440](https://www.wikidata.org/wiki/Property:P14440), [P8055](https://www.wikidata.org/wiki/Property:P8055) | → | → | | | |
| [RogerEbert.com](https://www.rogerebert.com/) | [P6932](https://www.wikidata.org/wiki/Property:P6932) | → |  | | | |
| [Rotten Tomatoes](https://www.rottentomatoes.com/) | [P1258](https://www.wikidata.org/wiki/Property:P1258) | ↔ | ↔ | →² | →² | |
| [Rusactors.ru](http://rusactors.ru) | [P10460](https://www.wikidata.org/wiki/Property:P10460) | → | → | | | |
| [Scope.dk](https://www.scope.dk/) | [P2518](https://www.wikidata.org/wiki/Property:P2518) | → |  | | | |
| [Scripts.com](https://www.scripts.com/) | [P6584](https://www.wikidata.org/wiki/Property:P6584) | → |  | | | |
| [Seret](https://www.seret.co.il) | [P12791](https://www.wikidata.org/wiki/Property:P12791) | → |  | | | |
| [Siamzone](https://www.siamzone.com/) | [P6133](https://www.wikidata.org/wiki/Property:P6133) | → |  | | | |
| [SilentEra.com](https://www.silentera.com/PSFL/) | [P5338](https://www.wikidata.org/wiki/Property:P5338) | → |  | | | |
| [Sinemalar](https://www.sinemalar.com) | [P9205](https://www.wikidata.org/wiki/Property:P9205) | → |  | | | |
| [SinemaTürk](http://www.sinematurk.com) | [P6256](https://www.wikidata.org/wiki/Property:P6256) | → |  | | | |
| [Sinhala Cinema](https://www.films.lk/) | [P12760](https://www.wikidata.org/wiki/Property:P12760) | → |  | | | |
| [SourehCinema](http://www.sourehcinema.com) | [P3139](https://www.wikidata.org/wiki/Property:P3139) | → |  | | | |
| [Sratim](https://www.sratim.co.il) | [P3145](https://www.wikidata.org/wiki/Property:P3145) | → |  | | | |
| [Swiss Films](https://www.swissfilms.ch/) | [P6474](https://www.wikidata.org/wiki/Property:P6474) | → |  | | | |
| [Télérama](https://www.telerama.fr/) | [P14058](https://www.wikidata.org/wiki/Property:P14058) | → |  | | | |
| [The Criterion Collection](https://www.criterion.com/) | [P9584](https://www.wikidata.org/wiki/Property:P9584) | → |  | | | |
| [TheTVDB](https://thetvdb.com/search?menu%5Btype%5D=movie) | [P12196](https://www.wikidata.org/wiki/Property:P12196) | → |  | | | |
| [TMDB](https://www.themoviedb.org/) | [P4983](https://www.wikidata.org/wiki/Property:P4983), [P4947](https://www.wikidata.org/wiki/Property:P4947), [P12558](https://www.wikidata.org/wiki/Property:P12558), [P12559](https://www.wikidata.org/wiki/Property:P12559) | ↔ | ↔ | →² | →² | |
| [Trakt.tv](https://trakt.tv/) | [P8013](https://www.wikidata.org/wiki/Property:P8013), [P12492](https://www.wikidata.org/wiki/Property:P12492) | ↔ | ↔ | →² | →² | |
| [Tubi](https://tubitv.com/) | [P7760](https://www.wikidata.org/wiki/Property:P7760) | → |  | | | |
| [TV Guide](https://www.tvguide.com/) | [P3804](https://www.wikidata.org/wiki/Property:P3804), [P14552](https://www.wikidata.org/wiki/Property:P14552) | ↔ | ↔ | | | |
| [TV Spielfilm](https://www.tvspielfilm.de/) | [P6383](https://www.wikidata.org/wiki/Property:P6383) | → |  | | | |
| [TV3 (3Cat)](https://www.tv3.cat/) | [P10356](https://www.wikidata.org/wiki/Property:P10356) | → | → | | | |
| [TVING](https://www.tving.com/) | [P11960](https://www.wikidata.org/wiki/Property:P11960) | → | → | | | |
| [TVmaze](https://www.tvmaze.com/) | [P8600](https://www.wikidata.org/wiki/Property:P8600), [P10669](https://www.wikidata.org/wiki/Property:P10669), [P11294](https://www.wikidata.org/wiki/Property:P11294) | | ↔ | ↔ | ↔ | |
| [Unifrance](http://www.unifrance.org) | [P3961](https://www.wikidata.org/wiki/Property:P3961) | → |  | | | |
| [WikiTrek](https://wikitrek.org) | [P8344](https://www.wikidata.org/wiki/Property:P8344) | → | → | | | |
| [WMOOV](https://wmoov.com/) | [P11190](https://www.wikidata.org/wiki/Property:P11190) | → |  | | | |
| [wowKorea](https://www.wowkorea.jp/) | [P14907](https://www.wikidata.org/wiki/Property:P14907) | → |  | | | |
| [Xfinity Stream](https://www.xfinity.com/) | [P8823](https://www.wikidata.org/wiki/Property:P8823) | → | → | | | |

**Обозначения:** `↔` — блок ссылок на сайте и ссылка на сайт; `←` — только блок ссылок на сайте; `→` — только ссылка на сайт.

> ¹ По умолчанию отображаются только найденные ссылки. При желании в настройках расширения можно включить показ серых ссылок на поиск для ненайденных сервисов (при этом поиск по Crunchyroll и MyAnimeList показывается только для аниме, а на страницах онлайн-кинотеатров ссылки-заглушки на другие кинотеатры не отображаются).
>
> ² Если в Викиданных нет прямого свойства для сезона/эпизода (а также для эпизодов Кинопоиска), показывается серая ссылка, построенная по ID родительского сериала и номеру сезона/эпизода.

## Отслеживание просмотров (скробблинг) *[beta]*

При просмотре ≥ 85% длительности (или завершении воспроизведения) в поддерживаемых онлайн-кинотеатрах просмотр сохраняется в историю в попапе и автоматически синхронизируется с подключёнными трекерами (при активной сессии). Автоотметку можно включить или отключить в настройках расширения.

| Сайт | Роль | Фильмы | Серии |
| --- | --- | :---: | :---: |
| [Crunchyroll](https://www.crunchyroll.com/) | Источник | | ✓ |
| [Disney+](https://www.disneyplus.com/) | Источник | ✓ | ✓ |
| [Okko](https://okko.tv/) | Источник | ✓ | |
| [Plex](https://watch.plex.tv/) | Источник | ✓ | |
| [MyShows](https://myshows.me/) | Трекер (получатель) | | ✓ |

## Основные возможности

- **Перекрёстные ссылки через Викиданные**: поиск по внешним идентификаторам через QLever (`query-next.wikidata.org`) с кешированием результатов на 24 часа и учётом связей родитель/часть (`P361`, `P179`).
- **Настройка сайтов**: на отдельной странице настроек расширения (кнопка с шестерёнкой в попапе) можно включать и отключать сайты, а также менять порядок отображения ссылок.
- **Режим отладки**: опциональный сбор логов скробблинга и копирование их в JSON на странице настроек.

## Сборка и установка

```bash
npm install
npm run build
```

После сборки откройте `chrome://extensions/`, включите **Режим разработчика** и загрузите распакованное расширение из папки `dist/`.

### Полезные команды

- `npm run watch` — пересборка при изменении файлов
- `npm run typecheck` — проверка типов TypeScript
- `npm test` — запуск тестов
