# WatchCompanion

*Read this in other languages: [Русский](README.ru.md)*

A Chrome extension (Manifest V3) that connects movie and TV show pages across online cinemas, watch trackers, and databases via [Wikidata](https://www.wikidata.org/) (SPARQL / QLever), and automatically marks watched episodes.

## Supported Sites

| Site | Type | Wikidata Property | Links Block on Site | Link to Site | Watch Tracking | Enabled by Default |
| --- | --- | --- | --- | --- | --- | --- |
| [Wikidata](https://www.wikidata.org/) | Database | Entity `Q…` | No | Yes | No | Yes |
| [MyShows](https://myshows.me/) | Tracker | [P12035](https://www.wikidata.org/wiki/Property:P12035) | Yes (series, movies) | Yes | Yes (auto-marks episodes) | Yes |
| [Crunchyroll](https://www.crunchyroll.com/) | Online cinema | [P11330](https://www.wikidata.org/wiki/Property:P11330), [P4110](https://www.wikidata.org/wiki/Property:P4110) | Yes (series) | Yes¹ | Yes (source — episodes) | Yes |
| [Disney+](https://www.disneyplus.com/) | Online cinema | [P13902](https://www.wikidata.org/wiki/Property:P13902), [P7596](https://www.wikidata.org/wiki/Property:P7596), [P7595](https://www.wikidata.org/wiki/Property:P7595) | Yes (series, movies) | Yes | Yes (source — episodes, movies) | Yes |
| [Okko](https://okko.tv/) | Online cinema | [P14727](https://www.wikidata.org/wiki/Property:P14727) | Yes (movies) | Yes | Yes (source — movies) | Yes |
| [Plex](https://watch.plex.tv/) | Online cinema | [P11460](https://www.wikidata.org/wiki/Property:P11460) | Yes (series, seasons, movies) | Yes | Yes (source — movies) | Yes |
| [IMDb](https://www.imdb.com/) | Database | [P345](https://www.wikidata.org/wiki/Property:P345) | Yes (movies, series) | Yes | No | No |
| [Kinopoisk](https://www.kinopoisk.ru/) | Database | [P2603](https://www.wikidata.org/wiki/Property:P2603) | Yes (movies, series) | Yes | No | No |
| [TMDB](https://www.themoviedb.org/) | Database | [P4983](https://www.wikidata.org/wiki/Property:P4983), [P4947](https://www.wikidata.org/wiki/Property:P4947) | Yes (series, movies) | Yes | No | No |
| [Trakt.tv](https://trakt.tv/) | Tracker | [P8013](https://www.wikidata.org/wiki/Property:P8013), [P12492](https://www.wikidata.org/wiki/Property:P12492) | Yes (series, movies) | Yes | No | No |
| [Letterboxd](https://letterboxd.com/) | Database | [P6127](https://www.wikidata.org/wiki/Property:P6127) | Yes (movies) | Yes | No | No |
| [Rotten Tomatoes](https://www.rottentomatoes.com/) | Database | [P1258](https://www.wikidata.org/wiki/Property:P1258) | Yes (movies, series) | Yes | No | No |
| [Metacritic](https://www.metacritic.com/) | Database | [P1712](https://www.wikidata.org/wiki/Property:P1712) | Yes (movies, series) | Yes | No | No |
| [TV Guide](https://www.tvguide.com/) | Database | [P3804](https://www.wikidata.org/wiki/Property:P3804) | Yes (series) | Yes | No | No |
| [TVmaze](https://www.tvmaze.com/) | Database | [P8600](https://www.wikidata.org/wiki/Property:P8600), [P10669](https://www.wikidata.org/wiki/Property:P10669), [P11294](https://www.wikidata.org/wiki/Property:P11294) | Yes (series, seasons, episodes) | Yes | No | No |
| [MyAnimeList](https://myanimelist.net/) | Tracker | [P4086](https://www.wikidata.org/wiki/Property:P4086) | No | Yes¹ | No | No |

> ¹ By default only found links are displayed. You can optionally enable gray fallback search links in the extension settings (when enabled, Crunchyroll and MyAnimeList search links are shown for anime only, and missing fallback search links to other online cinemas are hidden on online cinema pages).

## Key Features

- **Cross-links via Wikidata**: looks up external identifiers through QLever (`query-next.wikidata.org`) with 24-hour caching and parent/part relation traversal (`P361`, `P179`).
- **Customizable sites**: toggle supported sites on/off and reorder links on the extension settings page (accessible via the gear button in the popup).
- **Automatic watch tracking**: when playback reaches ≥ 85% (or finishes) on a supported online cinema, the item is recorded in watch history and automatically marked as watched on MyShows (when signed in).
- **Debug mode**: optional tracking log collection with JSON export on the settings page.

## Build & Installation

```bash
npm install
npm run build
```

After building, open `chrome://extensions/`, enable **Developer mode**, and click **Load unpacked**, selecting the `dist/` directory.

### Useful Commands

- `npm run watch` — rebuild automatically on file changes
- `npm run typecheck` — run TypeScript type checking
- `npm test` — run unit tests
