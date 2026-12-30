import type { CinemaId, WatchedEpisodeInfo } from '../../shared/types.ts';

export interface CinemaWatchAdapter {
  readonly id: CinemaId;
  matchesHost(hostname: string): boolean;
  isWatchPage(pathname: string, url?: URL): boolean;
  extractWatchEpisode(doc: Document, url: URL): WatchedEpisodeInfo | null;
}
