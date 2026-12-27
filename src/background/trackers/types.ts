import type { TrackerEpisode, TrackerId, WikidataLookupResult } from '../../shared/types.ts';

export type MarkEpisodeOutcome =
  | { status: 'marked' }
  | { status: 'already_watched' }
  | { status: 'auth_required'; message?: string };

export interface WatchTrackerAdapter {
  readonly id: TrackerId;
  readonly label: string;
  getLinkedShowId(lookup: WikidataLookupResult): string | null;
  getShowUrl(showId: string): string;
  getEpisodeUrl?(episodeId: string): string;
  fetchShowEpisodes(showId: string): Promise<TrackerEpisode[]>;
  markEpisodeWatched(showId: string, episode: TrackerEpisode): Promise<MarkEpisodeOutcome>;
}
