# WatchCompanion

*Читать на других языках: [English](README.md)*

Расширение для Chrome (Manifest V3), которое связывает страницы фильмов и сериалов между онлайн-кинотеатрами, трекерами и базами данных через [Викиданные](https://www.wikidata.org/) (SPARQL / QLever) и автоматически отмечает просмотренные эпизоды.

## Поддерживаемые сайты

| Сайт | Тип | Свойство Викиданных | Блок ссылок на сайте | Ссылка на сайт | Отслеживание просмотров | По умолчанию |
| --- | --- | --- | --- | --- | --- | --- |
| [Викиданные](https://www.wikidata.org/) | База данных | Сущность `Q…` | Нет | Да | Нет | Да |
| [MyShows](https://myshows.me/) | Трекер | [P12035](https://www.wikidata.org/wiki/Property:P12035) | Да (сериалы, фильмы) | Да | Да (автоотметка серий) | Да |
| [Crunchyroll](https://www.crunchyroll.com/) | Кинотеатр | [P11330](https://www.wikidata.org/wiki/Property:P11330), [P4110](https://www.wikidata.org/wiki/Property:P4110) | Да (сериалы) | Да¹ | Да (источник — серии) | Да |
| [Disney+](https://www.disneyplus.com/) | Кинотеатр | [P13902](https://www.wikidata.org/wiki/Property:P13902), [P7596](https://www.wikidata.org/wiki/Property:P7596), [P7595](https://www.wikidata.org/wiki/Property:P7595) | Да (сериалы, фильмы) | Да | Да (источник — серии, фильмы) | Да |
| [Okko](https://okko.tv/) | Кинотеатр | [P14727](https://www.wikidata.org/wiki/Property:P14727) | Да (фильмы) | Да | Да (источник — фильмы) | Да |
| [Plex](https://watch.plex.tv/) | Кинотеатр | [P11460](https://www.wikidata.org/wiki/Property:P11460) | Да (сериалы, сезоны, фильмы) | Да | Да (источник — фильмы) | Да |
| [IMDb](https://www.imdb.com/) | База данных | [P345](https://www.wikidata.org/wiki/Property:P345) | Да (фильмы, сериалы) | Да | Нет | Нет |
| [Кинопоиск](https://www.kinopoisk.ru/) | База данных | [P2603](https://www.wikidata.org/wiki/Property:P2603) | Да (фильмы, сериалы) | Да | Нет | Нет |
| [TMDB](https://www.themoviedb.org/) | База данных | [P4983](https://www.wikidata.org/wiki/Property:P4983), [P4947](https://www.wikidata.org/wiki/Property:P4947) | Да (сериалы, фильмы) | Да | Нет | Нет |
| [Trakt.tv](https://trakt.tv/) | Трекер | [P8013](https://www.wikidata.org/wiki/Property:P8013), [P12492](https://www.wikidata.org/wiki/Property:P12492) | Да (сериалы, фильмы) | Да | Нет | Нет |
| [Letterboxd](https://letterboxd.com/) | База данных | [P6127](https://www.wikidata.org/wiki/Property:P6127) | Да (фильмы) | Да | Нет | Нет |
| [Rotten Tomatoes](https://www.rottentomatoes.com/) | База данных | [P1258](https://www.wikidata.org/wiki/Property:P1258) | Да (фильмы, сериалы) | Да | Нет | Нет |
| [Metacritic](https://www.metacritic.com/) | База данных | [P1712](https://www.wikidata.org/wiki/Property:P1712) | Да (фильмы, сериалы) | Да | Нет | Нет |
| [TV Guide](https://www.tvguide.com/) | База данных | [P3804](https://www.wikidata.org/wiki/Property:P3804) | Да (сериалы) | Да | Нет | Нет |
| [TVmaze](https://www.tvmaze.com/) | База данных | [P8600](https://www.wikidata.org/wiki/Property:P8600), [P10669](https://www.wikidata.org/wiki/Property:P10669), [P11294](https://www.wikidata.org/wiki/Property:P11294) | Да (сериалы, сезоны, эпизоды) | Да | Нет | Нет |
| [MyAnimeList](https://myanimelist.net/) | Трекер | [P4086](https://www.wikidata.org/wiki/Property:P4086) | Нет | Да¹ | Нет | Нет |

> ¹ По умолчанию отображаются только найденные ссылки. При желании в настройках расширения можно включить показ серых ссылок на поиск для ненайденных сервисов (при этом поиск по Crunchyroll и MyAnimeList показывается только для аниме, а на страницах онлайн-кинотеатров ссылки-заглушки на другие кинотеатры не отображаются).

## Основные возможности

- **Перекрёстные ссылки через Викиданные**: поиск по внешним идентификаторам через QLever (`query-next.wikidata.org`) с кешированием результатов на 24 часа и учётом связей родитель/часть (`P361`, `P179`).
- **Настройка сайтов**: на отдельной странице настроек расширения (кнопка с шестерёнкой в попапе) можно включать и отключать сайты, а также менять порядок отображения ссылок.
- **Автоотметка просмотров**: при просмотре ≥ 85% длительности (или завершении воспроизведения) в поддерживаемых кинотеатрах эпизод сохраняется в историю просмотров и автоматически отмечается на MyShows (при активной сессии).
- **Режим отладки**: опциональный сбор логов трекинга и копирование их в JSON на странице настроек.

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
