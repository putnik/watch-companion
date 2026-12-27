export const WATCH_COMPLETION_THRESHOLD = 0.9;
export const WATCH_RESET_THRESHOLD = 0.5;
export const MIN_EPISODE_DURATION_SECONDS = 30;
export const PROGRESS_REPORT_COOLDOWN_MS = 10_000;

export interface PlaybackProgressSnapshot {
  currentTime: number;
  duration: number;
  paused: boolean;
  ended: boolean;
  mediaSrc: string;
}

export interface PlaybackTrackerState {
  reportedMediaKey: string | null;
  lastReportedAt: number;
}

export interface PlaybackTriggerDecision {
  shouldReport: boolean;
  progress: number;
  mediaKey: string;
}

export function createPlaybackTrackerState(): PlaybackTrackerState {
  return {
    reportedMediaKey: null,
    lastReportedAt: 0,
  };
}

export function resetPlaybackTrackerState(state: PlaybackTrackerState): void {
  state.reportedMediaKey = null;
}

export function buildMediaKey(mediaSrc: string, duration: number): string {
  const bucket = Math.round(duration);
  const srcPart = mediaSrc.trim().slice(0, 200);
  return `${srcPart}|${bucket}`;
}

export function evaluatePlaybackProgress(
  state: PlaybackTrackerState,
  snapshot: PlaybackProgressSnapshot,
  now: number = Date.now(),
): PlaybackTriggerDecision {
  const { currentTime, duration, paused, ended, mediaSrc } = snapshot;

  if (
    !Number.isFinite(duration) ||
    duration < MIN_EPISODE_DURATION_SECONDS ||
    !Number.isFinite(currentTime) ||
    currentTime < 0
  ) {
    return { shouldReport: false, progress: 0, mediaKey: '' };
  }

  const progress = Math.min(1, currentTime / duration);
  const mediaKey = buildMediaKey(mediaSrc, duration);

  // If playback jumped back to the first half (e.g., new episode started in reused <video>),
  // allow the next 90% crossing to report again.
  if (progress < WATCH_RESET_THRESHOLD) {
    state.reportedMediaKey = null;
    return { shouldReport: false, progress, mediaKey };
  }

  if (!ended && paused) {
    return { shouldReport: false, progress, mediaKey };
  }

  if (!ended && progress < WATCH_COMPLETION_THRESHOLD) {
    return { shouldReport: false, progress, mediaKey };
  }

  if (state.reportedMediaKey === mediaKey) {
    return { shouldReport: false, progress, mediaKey };
  }

  if (now - state.lastReportedAt < PROGRESS_REPORT_COOLDOWN_MS && state.reportedMediaKey !== null) {
    return { shouldReport: false, progress, mediaKey };
  }

  state.reportedMediaKey = mediaKey;
  state.lastReportedAt = now;

  return {
    shouldReport: true,
    progress,
    mediaKey,
  };
}
