# WatchCompanion

*Читать на других языках: [English](README.md)*

Расширение для Chrome (Manifest V3), которое связывает страницы фильмов и сериалов между онлайн-кинотеатрами, трекерами и базами данных через [Викиданные](https://www.wikidata.org/) (SPARQL / QLever) и автоматически отмечает просмотренные эпизоды.

## Поддерживаемые сайты

| Сайт | Свойство Викиданных | Фильм | Сериал | Сезон | Эпизод | По умолчанию |
| --- | --- | :---: | :---: | :---: | :---: | --- |
| [Викиданные](https://www.wikidata.org/) | Сущность `Q…` | → | → | → | → | Да |
| [MyShows](https://myshows.me/) | [P12035](https://www.wikidata.org/wiki/Property:P12035) | ← | ↔ | | | Да |
| [Crunchyroll](https://www.crunchyroll.com/) | [P11330](https://www.wikidata.org/wiki/Property:P11330), [P4110](https://www.wikidata.org/wiki/Property:P4110) | | ↔¹ | | | Да |
| [Disney+](https://www.disneyplus.com/) | [P13902](https://www.wikidata.org/wiki/Property:P13902), [P7596](https://www.wikidata.org/wiki/Property:P7596), [P7595](https://www.wikidata.org/wiki/Property:P7595) | ↔ | ↔ | | | Да |
| [Okko](https://okko.tv/) | [P14727](https://www.wikidata.org/wiki/Property:P14727) | ↔ | | | | Да |
| [Plex](https://watch.plex.tv/) | [P11460](https://www.wikidata.org/wiki/Property:P11460) | ↔ | ↔ | ↔ | → | Да |
| [IMDb](https://www.imdb.com/) | [P345](https://www.wikidata.org/wiki/Property:P345) | ↔ | ↔ | | → | Нет |
| [Кинопоиск](https://www.kinopoisk.ru/) | [P2603](https://www.wikidata.org/wiki/Property:P2603) | ↔ | ↔ | | →² | Нет |
| [TMDB](https://www.themoviedb.org/) | [P4983](https://www.wikidata.org/wiki/Property:P4983), [P4947](https://www.wikidata.org/wiki/Property:P4947), [P12558](https://www.wikidata.org/wiki/Property:P12558), [P12559](https://www.wikidata.org/wiki/Property:P12559) | ↔ | ↔ | →² | →² | Нет |
| [Trakt.tv](https://trakt.tv/) | [P8013](https://www.wikidata.org/wiki/Property:P8013), [P12492](https://www.wikidata.org/wiki/Property:P12492) | ↔ | ↔ | →² | →² | Нет |
| [Letterboxd](https://letterboxd.com/) | [P6127](https://www.wikidata.org/wiki/Property:P6127) | ↔ | | | | Нет |
| [Rotten Tomatoes](https://www.rottentomatoes.com/) | [P1258](https://www.wikidata.org/wiki/Property:P1258) | ↔ | ↔ | →² | →² | Нет |
| [Metacritic](https://www.metacritic.com/) | [P1712](https://www.wikidata.org/wiki/Property:P1712) | ↔ | ↔ | →² | → | Нет |
| [TV Guide](https://www.tvguide.com/) | [P3804](https://www.wikidata.org/wiki/Property:P3804), [P14552](https://www.wikidata.org/wiki/Property:P14552) | ↔ | ↔ | | | Нет |
| [TVmaze](https://www.tvmaze.com/) | [P8600](https://www.wikidata.org/wiki/Property:P8600), [P10669](https://www.wikidata.org/wiki/Property:P10669), [P11294](https://www.wikidata.org/wiki/Property:P11294) | | ↔ | ↔ | ↔ | Нет |
| [MyAnimeList](https://myanimelist.net/) | [P4086](https://www.wikidata.org/wiki/Property:P4086) | →¹ | →¹ | | | Нет |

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
