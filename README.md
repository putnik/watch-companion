# WatchCompanion

*Read this in other languages: [Русский](README.ru.md)*

A Chrome extension (Manifest V3) that connects movie and TV show pages across online cinemas, watch trackers, and databases via [Wikidata](https://www.wikidata.org/) (SPARQL / QLever), and automatically marks watched episodes.

## Supported Sites

| Site | Wikidata Property | Movie | Series | Season | Episode | Enabled by Default |
| --- | --- | :---: | :---: | :---: | :---: | --- |
| [Wikidata](https://www.wikidata.org/) | Entity `Q…` | → | → | → | → | Yes |
| [MyShows](https://myshows.me/) | [P12035](https://www.wikidata.org/wiki/Property:P12035) | ← | ↔ | | | Yes |
| [Crunchyroll](https://www.crunchyroll.com/) | [P11330](https://www.wikidata.org/wiki/Property:P11330), [P4110](https://www.wikidata.org/wiki/Property:P4110) | | ↔¹ | | | Yes |
| [Disney+](https://www.disneyplus.com/) | [P13902](https://www.wikidata.org/wiki/Property:P13902), [P7596](https://www.wikidata.org/wiki/Property:P7596), [P7595](https://www.wikidata.org/wiki/Property:P7595) | ↔ | ↔ | | | Yes |
| [Okko](https://okko.tv/) | [P14727](https://www.wikidata.org/wiki/Property:P14727) | ↔ | | | | Yes |
| [Plex](https://watch.plex.tv/) | [P11460](https://www.wikidata.org/wiki/Property:P11460) | ↔ | ↔ | ↔ | → | Yes |
| [IMDb](https://www.imdb.com/) | [P345](https://www.wikidata.org/wiki/Property:P345) | ↔ | ↔ | | → | No |
| [Kinopoisk](https://www.kinopoisk.ru/) | [P2603](https://www.wikidata.org/wiki/Property:P2603) | ↔ | ↔ | | →² | No |
| [TMDB](https://www.themoviedb.org/) | [P4983](https://www.wikidata.org/wiki/Property:P4983), [P4947](https://www.wikidata.org/wiki/Property:P4947), [P12558](https://www.wikidata.org/wiki/Property:P12558), [P12559](https://www.wikidata.org/wiki/Property:P12559) | ↔ | ↔ | →² | →² | No |
| [Trakt.tv](https://trakt.tv/) | [P8013](https://www.wikidata.org/wiki/Property:P8013), [P12492](https://www.wikidata.org/wiki/Property:P12492) | ↔ | ↔ | →² | →² | No |
| [Letterboxd](https://letterboxd.com/) | [P6127](https://www.wikidata.org/wiki/Property:P6127) | ↔ | | | | No |
| [Rotten Tomatoes](https://www.rottentomatoes.com/) | [P1258](https://www.wikidata.org/wiki/Property:P1258) | ↔ | ↔ | →² | →² | No |
| [Metacritic](https://www.metacritic.com/) | [P1712](https://www.wikidata.org/wiki/Property:P1712) | ↔ | ↔ | →² | → | No |
| [TV Guide](https://www.tvguide.com/) | [P3804](https://www.wikidata.org/wiki/Property:P3804), [P14552](https://www.wikidata.org/wiki/Property:P14552) | ↔ | ↔ | | | No |
| [TVmaze](https://www.tvmaze.com/) | [P8600](https://www.wikidata.org/wiki/Property:P8600), [P10669](https://www.wikidata.org/wiki/Property:P10669), [P11294](https://www.wikidata.org/wiki/Property:P11294) | | ↔ | ↔ | ↔ | No |
| [MyAnimeList](https://myanimelist.net/) | [P4086](https://www.wikidata.org/wiki/Property:P4086) | →¹ | →¹ | | | No |

**Legend:** `↔` — links block on the site and link to the site; `←` — links block on the site only; `→` — link to the site only.

> ¹ By default only found links are displayed. You can optionally enable gray fallback search links in the extension settings (when enabled, Crunchyroll and MyAnimeList search links are shown for anime only, and missing fallback search links to other online cinemas are hidden on online cinema pages).
>
> ² When no direct season/episode property is set in Wikidata (or for Kinopoisk episodes), a gray link is inferred from the parent series ID and the season/episode number.

## Watch Tracking (Scrobbling) *[beta]*

When playback reaches ≥ 85% of duration (or finishes) in a supported online cinema, the item is recorded in the popup watch history and automatically synced to connected trackers (when signed in). Auto-tracking can be toggled in the extension settings.

| Site | Role | Movies | Episodes |
| --- | --- | :---: | :---: |
| [Crunchyroll](https://www.crunchyroll.com/) | Source | | ✓ |
| [Disney+](https://www.disneyplus.com/) | Source | ✓ | ✓ |
| [Okko](https://okko.tv/) | Source | ✓ | |
| [Plex](https://watch.plex.tv/) | Source | ✓ | |
| [MyShows](https://myshows.me/) | Tracker (target) | | ✓ |

## Key Features

- **Cross-links via Wikidata**: looks up external identifiers through QLever (`query-next.wikidata.org`) with 24-hour caching and parent/part relation traversal (`P361`, `P179`).
- **Customizable sites**: toggle supported sites on/off and reorder links on the extension settings page (accessible via the gear button in the popup).
- **Debug mode**: optional scrobbling log collection with JSON export on the settings page.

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
