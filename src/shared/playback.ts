export const WATCH_COMPLETION_THRESHOLD = 0.85;
export const WATCH_RESET_THRESHOLD = 0.5;
export const MIN_EPISODE_DURATION_SECONDS = 30;
export const PROGRESS_REPORT_COOLDOWN_MS = 10_000;
export const DURATION_GROWTH_RATIO_THRESHOLD = 0.02;
export const DURATION_STABILITY_MS = 15_000;
export const MIN_SHORT_CLIP_REJECT_SECONDS = 180;
export const MIN_EXPECTED_EPISODE_SECONDS_FOR_SHORT_CLIP_GUARD = 600;

export interface PlaybackProgressSnapshot {
  currentTime: number;
  duration: number;
  paused: boolean;
  ended: boolean;
  mediaSrc: string;
  seekableStart?: number;
  seekableEnd?: number;
}

export interface PlaybackTrackerState {
  reportedMediaKey: string | null;
  lastReportedAt: number;
  lastMediaKey: string | null;
  lastDuration: number | null;
  lastDurationGrowthAt: number;
}

export type PlaybackDecisionReason =
  | 'invalid_timing'
  | 'below_reset'
  | 'paused'
  | 'below_threshold'
  | 'duration_growing'
  | 'already_reported'
  | 'cooldown'
  | 'reported';

export interface PlaybackTriggerDecision {
  shouldReport: boolean;
  progress: number;
  mediaKey: string;
  effectiveCurrentTime: number;
  effectiveDuration: number;
  reason: PlaybackDecisionReason;
}

export function createPlaybackTrackerState(): PlaybackTrackerState {
  return {
    reportedMediaKey: null,
    lastReportedAt: 0,
    lastMediaKey: null,
    lastDuration: null,
    lastDurationGrowthAt: 0,
  };
}

export function resetPlaybackTrackerState(state: PlaybackTrackerState): void {
  state.reportedMediaKey = null;
  state.lastMediaKey = null;
  state.lastDuration = null;
  state.lastDurationGrowthAt = 0;
}

export function buildMediaKey(mediaSrc: string, _duration?: number): string {
  return mediaSrc.trim().slice(0, 200);
}

export function resolveEffectivePlaybackTiming(snapshot: {
  currentTime: number;
  duration: number;
  seekableStart?: number;
  seekableEnd?: number;
}): { effectiveCurrentTime: number; effectiveDuration: number } {
  const { currentTime, duration, seekableStart, seekableEnd } = snapshot;

  // Handle shifted / epoch-based HLS/DASH timelines where seekable starts well above 0.
  if (
    typeof seekableStart === 'number' &&
    typeof seekableEnd === 'number' &&
    Number.isFinite(seekableStart) &&
    Number.isFinite(seekableEnd) &&
    seekableStart > 1 &&
    seekableEnd > seekableStart &&
    currentTime >= seekableStart - 1
  ) {
    return {
      effectiveCurrentTime: Math.max(0, currentTime - seekableStart),
      effectiveDuration: seekableEnd - seekableStart,
    };
  }

  return {
    effectiveCurrentTime: currentTime,
    effectiveDuration: duration,
  };
}

export function evaluatePlaybackProgress(
  state: PlaybackTrackerState,
  snapshot: PlaybackProgressSnapshot,
  now: number = Date.now(),
): PlaybackTriggerDecision {
  const { paused, ended, mediaSrc } = snapshot;
  const { effectiveCurrentTime, effectiveDuration } = resolveEffectivePlaybackTiming(snapshot);

  if (
    !Number.isFinite(effectiveDuration) ||
    effectiveDuration < MIN_EPISODE_DURATION_SECONDS ||
    !Number.isFinite(effectiveCurrentTime) ||
    effectiveCurrentTime < 0
  ) {
    return {
      shouldReport: false,
      progress: 0,
      mediaKey: '',
      effectiveCurrentTime: 0,
      effectiveDuration: 0,
      reason: 'invalid_timing',
    };
  }

  const progress = Math.min(1, effectiveCurrentTime / effectiveDuration);
  const mediaKey = buildMediaKey(mediaSrc);

  // Track whether MSE duration is actively ramping up (>2% growth, typical of progressive startup buffers),
  // while ignoring minor adaptive-streaming duration adjustments (<2%) on full episodes.
  if (state.lastMediaKey !== mediaKey) {
    state.lastMediaKey = mediaKey;
    state.lastDuration = effectiveDuration;
    state.lastDurationGrowthAt = 0;
  } else if (
    state.lastDuration !== null &&
    effectiveDuration > state.lastDuration * (1 + DURATION_GROWTH_RATIO_THRESHOLD)
  ) {
    state.lastDuration = effectiveDuration;
    state.lastDurationGrowthAt = now;
  } else if (state.lastDuration === null) {
    state.lastDuration = effectiveDuration;
  }

  // If playback jumped back to the first half (e.g., new episode started in reused <video>),
  // allow the next 85% crossing to report again.
  if (progress < WATCH_RESET_THRESHOLD) {
    state.reportedMediaKey = null;
    return {
      shouldReport: false,
      progress,
      mediaKey,
      effectiveCurrentTime,
      effectiveDuration,
      reason: 'below_reset',
    };
  }

  if (!ended && paused) {
    return {
      shouldReport: false,
      progress,
      mediaKey,
      effectiveCurrentTime,
      effectiveDuration,
      reason: 'paused',
    };
  }

  if (!ended && progress < WATCH_COMPLETION_THRESHOLD) {
    return {
      shouldReport: false,
      progress,
      mediaKey,
      effectiveCurrentTime,
      effectiveDuration,
      reason: 'below_threshold',
    };
  }

  // Do not trigger a non-ended 85% report while MSE duration is actively expanding.
  if (
    !ended &&
    state.lastDurationGrowthAt > 0 &&
    now - state.lastDurationGrowthAt < DURATION_STABILITY_MS
  ) {
    return {
      shouldReport: false,
      progress,
      mediaKey,
      effectiveCurrentTime,
      effectiveDuration,
      reason: 'duration_growing',
    };
  }

  if (state.reportedMediaKey === mediaKey) {
    return {
      shouldReport: false,
      progress,
      mediaKey,
      effectiveCurrentTime,
      effectiveDuration,
      reason: 'already_reported',
    };
  }

  if (now - state.lastReportedAt < PROGRESS_REPORT_COOLDOWN_MS && state.reportedMediaKey !== null) {
    return {
      shouldReport: false,
      progress,
      mediaKey,
      effectiveCurrentTime,
      effectiveDuration,
      reason: 'cooldown',
    };
  }

  state.reportedMediaKey = mediaKey;
  state.lastReportedAt = now;

  return {
    shouldReport: true,
    progress,
    mediaKey,
    effectiveCurrentTime,
    effectiveDuration,
    reason: 'reported',
  };
}

export function isValidPlaybackCompletionForEpisode(
  episode: { expectedDurationSeconds?: number | null },
  _currentTime: number,
  duration: number,
  progress: number,
  ended: boolean,
): boolean {
  if (!ended && progress < WATCH_COMPLETION_THRESHOLD) {
    return false;
  }

  // Only reject obvious short pre-roll ads/bumpers (< 3 min) when we know the episode is >= 10 min.
  // Do NOT reject full MSE periods whose video.duration differs from catalog runtimeMillis.
  const expected = episode.expectedDurationSeconds;
  if (
    typeof expected === 'number' &&
    Number.isFinite(expected) &&
    expected >= MIN_EXPECTED_EPISODE_SECONDS_FOR_SHORT_CLIP_GUARD &&
    Number.isFinite(duration) &&
    duration > 0 &&
    duration < MIN_SHORT_CLIP_REJECT_SECONDS
  ) {
    return false;
  }

  return true;
}
