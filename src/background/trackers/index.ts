import type { StorageAreaLike } from '../../shared/cache.ts';
import { formatEpisodeLabel, matchEpisode } from '../../shared/episode-matcher.ts';
import {
  buildSyncRecordKey,
  getSyncedEpisodeRecord,
  saveSyncedEpisodeRecord,
} from '../../shared/sync-cache.ts';
import type {
  ExternalIds,
  TrackerId,
  TrackerSyncResult,
  WatchedEpisodeInfo,
  WikidataLookupResult,
} from '../../shared/types.ts';
import { myShowsTracker } from './myshows.ts';
import type { WatchTrackerAdapter } from './types.ts';

export const DEFAULT_WATCH_TRACKERS: readonly WatchTrackerAdapter[] = [myShowsTracker];

export interface SyncWatchedEpisodeDeps {
  lookupShow: (ids: ExternalIds) => Promise<WikidataLookupResult>;
  trackers?: readonly WatchTrackerAdapter[];
  enabledTrackers?: Readonly<Partial<Record<TrackerId, boolean>>>;
  storage?: StorageAreaLike;
  now?: () => number;
}

const inFlightSyncs = new Map<string, Promise<TrackerSyncResult>>();

async function syncSingleTracker(
  episode: WatchedEpisodeInfo,
  tracker: WatchTrackerAdapter,
  lookup: WikidataLookupResult,
  storage?: StorageAreaLike,
  now: () => number = () => Date.now(),
): Promise<TrackerSyncResult> {
  const showId = tracker.getLinkedShowId(lookup);
  if (!showId) {
    return {
      tracker: tracker.id,
      trackerLabel: tracker.label,
      status: 'not_linked',
    };
  }

  const showUrl = tracker.getShowUrl(showId);
  const syncKey = buildSyncRecordKey(episode.episodeKey, tracker.id);

  // Skip if already synced recently.
  const cached = await getSyncedEpisodeRecord(episode.episodeKey, tracker.id, now(), storage);
  if (cached) {
    const cachedEpisodeUrl =
      cached.episodeUrl ?? tracker.getEpisodeUrl?.(cached.trackerEpisodeId) ?? showUrl;
    return {
      tracker: tracker.id,
      trackerLabel: tracker.label,
      status: 'already_watched',
      episodeId: cached.trackerEpisodeId,
      ...(cached.episodeTitle ? { episodeTitle: cached.episodeTitle } : {}),
      ...(cached.episodeLabel ? { episodeLabel: cached.episodeLabel } : {}),
      episodeUrl: cachedEpisodeUrl,
      showUrl: cached.showUrl ?? showUrl,
    };
  }

  let pending = inFlightSyncs.get(syncKey);
  if (!pending) {
    pending = (async (): Promise<TrackerSyncResult> => {
      try {
        const episodes = await tracker.fetchShowEpisodes(showId);
        const match = matchEpisode(episode, episodes);

        if (!match) {
          return {
            tracker: tracker.id,
            trackerLabel: tracker.label,
            status: 'not_matched',
            showUrl,
          };
        }

        const matchedEpisode = match.episode;
        const episodeLabel = formatEpisodeLabel(
          matchedEpisode.seasonNumber,
          matchedEpisode.episodeNumber,
        );
        const resolvedEpisodeUrl =
          matchedEpisode.url ?? tracker.getEpisodeUrl?.(matchedEpisode.id) ?? showUrl;

        const outcome = await tracker.markEpisodeWatched(showId, matchedEpisode);

        if (outcome.status === 'marked' || outcome.status === 'already_watched') {
          await saveSyncedEpisodeRecord(
            {
              tracker: tracker.id,
              episodeKey: episode.episodeKey,
              trackerEpisodeId: matchedEpisode.id,
              syncedAt: now(),
              episodeTitle: matchedEpisode.title,
              episodeLabel,
              episodeUrl: resolvedEpisodeUrl,
              showUrl,
            },
            now(),
            storage,
          );
        }

        return {
          tracker: tracker.id,
          trackerLabel: tracker.label,
          status: outcome.status,
          episodeId: matchedEpisode.id,
          episodeTitle: matchedEpisode.title,
          episodeLabel,
          episodeUrl: resolvedEpisodeUrl,
          showUrl,
          ...(outcome.status === 'auth_required' && outcome.message
            ? { error: outcome.message }
            : {}),
        };
      } catch (err) {
        return {
          tracker: tracker.id,
          trackerLabel: tracker.label,
          status: 'error',
          showUrl,
          error: err instanceof Error ? err.message : String(err),
        };
      } finally {
        inFlightSyncs.delete(syncKey);
      }
    })();

    inFlightSyncs.set(syncKey, pending);
  }

  return pending;
}

export async function syncWatchedEpisode(
  episode: WatchedEpisodeInfo,
  deps: SyncWatchedEpisodeDeps,
): Promise<TrackerSyncResult[]> {
  const allTrackers = deps.trackers ?? DEFAULT_WATCH_TRACKERS;
  const trackers = deps.enabledTrackers
    ? allTrackers.filter((tracker) => deps.enabledTrackers![tracker.id] !== false)
    : allTrackers;
  if (trackers.length === 0) {
    return [];
  }

  const lookup = await deps.lookupShow(episode.seriesIds);

  const results = await Promise.all(
    trackers.map((tracker) =>
      syncSingleTracker(episode, tracker, lookup, deps.storage, deps.now),
    ),
  );

  return results;
}
