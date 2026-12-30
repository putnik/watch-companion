import type { WatchedEpisodeInfo } from '../../shared/types.ts';
import { crunchyrollWatchAdapter } from './crunchyroll-watch.ts';
import { disneyPlusWatchAdapter } from './disneyplus-watch.ts';
import { okkoWatchAdapter } from './okko-watch.ts';
import { plexWatchAdapter } from './plex-watch.ts';
import type { CinemaWatchAdapter } from './types.ts';

export const CINEMA_WATCH_ADAPTERS: readonly CinemaWatchAdapter[] = [
  crunchyrollWatchAdapter,
  disneyPlusWatchAdapter,
  okkoWatchAdapter,
  plexWatchAdapter,
];

export function findCinemaWatchAdapter(hostname: string): CinemaWatchAdapter | null {
  for (const adapter of CINEMA_WATCH_ADAPTERS) {
    if (adapter.matchesHost(hostname)) {
      return adapter;
    }
  }
  return null;
}

export function extractCurrentWatchEpisode(doc: Document, url: URL): WatchedEpisodeInfo | null {
  const adapter = findCinemaWatchAdapter(url.hostname);
  if (!adapter || !adapter.isWatchPage(url.pathname, url)) {
    return null;
  }
  return adapter.extractWatchEpisode(doc, url);
}
