import {
  MIN_EPISODE_DURATION_SECONDS,
  WATCH_RESET_THRESHOLD,
  buildMediaKey,
  createPlaybackTrackerState,
  evaluatePlaybackProgress,
  resetPlaybackTrackerState,
  resolveEffectivePlaybackTiming,
  type PlaybackTrackerState,
} from '../shared/playback.ts';
import {
  DEBUG_MODE_STORAGE_KEY,
  DEFAULT_DEBUG_MODE_ENABLED,
  getDebugModeEnabled,
} from '../shared/settings.ts';

interface VideoTrackEntry {
  videoId: string;
  state: PlaybackTrackerState;
  streamMediaKey: string | null;
  streamPathname: string | null;
  streamRoute: string | null;
  lastLoggedDuration: number | null;
  lastSampleLogAt: number;
  lastBlockedLogAt: number;
  highFreqUntil: number;
  lastSeenPathname: string;
}

function getCurrentRoute(): string {
  return `${window.location.pathname}${window.location.search}${window.location.hash}`;
}

const attachedVideos = new WeakMap<HTMLVideoElement, VideoTrackEntry>();
const observedRoots = new WeakSet<Node>();

let videoSeq = 0;
let debugEnabled = DEFAULT_DEBUG_MODE_ENABLED;
let isDisposed = false;
let observer: MutationObserver | null = null;
let scanTimer: number | null = null;
let scanDebounceTimer: number | null = null;

function isTopFrameContext(): boolean {
  try {
    return window === window.top;
  } catch {
    return false;
  }
}

function isExtensionContextValid(): boolean {
  try {
    return Boolean(chrome?.runtime?.id);
  } catch {
    return false;
  }
}

function isContextInvalidatedError(err: unknown): boolean {
  const message = err instanceof Error ? err.message : String(err ?? '');
  return /extension context invalidated/i.test(message);
}

function teardown(): void {
  if (isDisposed) return;
  isDisposed = true;
  observer?.disconnect();
  observer = null;
  if (scanTimer !== null) {
    window.clearInterval(scanTimer);
    scanTimer = null;
  }
  if (scanDebounceTimer !== null) {
    window.clearTimeout(scanDebounceTimer);
    scanDebounceTimer = null;
  }
}

function round2(n: number): number | string {
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : String(n);
}

function getVideoSizeString(video: HTMLVideoElement): string {
  if (typeof video.getBoundingClientRect !== 'function') return 'unknown';
  const r = video.getBoundingClientRect();
  return `${Math.round(r.width)}x${Math.round(r.height)}`;
}

function emitDebugLog(event: string, data: Record<string, unknown>): void {
  if (!debugEnabled || isDisposed || !isExtensionContextValid()) return;
  const ts = Date.now();
  const url = window.location.pathname;
  console.debug('[WatchCompanion:player]', event, { url, ...data });
  try {
    void chrome.runtime
      .sendMessage({
        type: 'DEBUG_LOG',
        source: 'player',
        event,
        url,
        data,
        ts,
      })
      .catch((err) => {
        if (isContextInvalidatedError(err) || !isExtensionContextValid()) {
          teardown();
        }
      });
  } catch (err) {
    if (isContextInvalidatedError(err) || !isExtensionContextValid()) {
      teardown();
    }
  }
}

function isTrackableVideoElement(video: HTMLVideoElement): boolean {
  if (!video.isConnected) return false;
  if (video.readyState < 2) return false;
  // Ignore ambient muted looping background preview videos on title detail pages.
  if (video.loop && video.muted) return false;
  const src = (video.currentSrc || video.src || '').trim();
  if (!src) return false;

  if (typeof video.getBoundingClientRect === 'function') {
    const rect = video.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) {
      return false;
    }
  }

  return true;
}

function readSeekableBounds(video: HTMLVideoElement): {
  seekableStart?: number;
  seekableEnd?: number;
} {
  try {
    const seekable = video.seekable;
    if (!seekable || seekable.length === 0) {
      return {};
    }
    const start = seekable.start(0);
    const end = seekable.end(seekable.length - 1);
    if (Number.isFinite(start) && Number.isFinite(end) && end > start) {
      return { seekableStart: start, seekableEnd: end };
    }
  } catch {
    // Ignore transient TimeRanges access errors.
  }
  return {};
}

async function reportProgress(
  currentTime: number,
  duration: number,
  progress: number,
  ended: boolean,
  mediaKey: string,
  sourceUrl?: string,
): Promise<void> {
  if (isDisposed || !isExtensionContextValid()) {
    teardown();
    return;
  }

  try {
    await chrome.runtime.sendMessage({
      type: 'PLAYER_PROGRESS',
      currentTime,
      duration,
      progress,
      ended,
      mediaKey,
      ...(sourceUrl ? { sourceUrl } : {}),
    });
  } catch (err) {
    if (isContextInvalidatedError(err) || !isExtensionContextValid()) {
      teardown();
    }
  }
}

function handleVideoEvent(video: HTMLVideoElement, ended: boolean): void {
  if (isDisposed || !isExtensionContextValid()) {
    teardown();
    return;
  }

  const entry = attachedVideos.get(video);
  if (!entry) return;

  const now = Date.now();
  const trackable = isTrackableVideoElement(video);
  const { seekableStart, seekableEnd } = readSeekableBounds(video);
  const mediaSrc = video.currentSrc || video.src || window.location.href;
  const pathname = window.location.pathname;
  const currentRoute = getCurrentRoute();

  if (pathname !== entry.lastSeenPathname) {
    const prevPathname = entry.lastSeenPathname;
    entry.lastSeenPathname = pathname;
    entry.highFreqUntil = now + 15_000;
    emitDebugLog('pathname_observed', {
      videoId: entry.videoId,
      from: prevPathname,
      to: pathname,
      streamPathname: entry.streamPathname,
      src: mediaSrc.slice(0, 80),
      t: round2(video.currentTime),
      d: round2(video.duration),
      paused: video.paused,
      ended: ended || video.ended,
      readyState: video.readyState,
    });
  }

  if (ended) {
    emitDebugLog('video_ended', {
      videoId: entry.videoId,
      trackable,
      pathname,
      streamPathname: entry.streamPathname,
      streamMediaKey: entry.streamMediaKey?.slice(0, 80) ?? null,
      src: mediaSrc.slice(0, 80),
      t: round2(video.currentTime),
      d: round2(video.duration),
      seekable: seekableStart !== undefined ? [round2(seekableStart), round2(seekableEnd!)] : null,
      paused: video.paused,
      readyState: video.readyState,
      size: getVideoSizeString(video),
    });
  }

  if (!trackable) {
    return;
  }

  const mediaKey = buildMediaKey(mediaSrc);

  if (
    debugEnabled &&
    Number.isFinite(video.duration) &&
    video.duration > 0 &&
    (entry.lastLoggedDuration === null || Math.abs(video.duration - entry.lastLoggedDuration) >= 1)
  ) {
    const prevDuration = entry.lastLoggedDuration;
    entry.lastLoggedDuration = video.duration;
    emitDebugLog('duration_changed', {
      videoId: entry.videoId,
      prevDuration: prevDuration !== null ? round2(prevDuration) : null,
      duration: round2(video.duration),
      t: round2(video.currentTime),
      seekable: seekableStart !== undefined ? [round2(seekableStart), round2(seekableEnd!)] : null,
      src: mediaSrc.slice(0, 80),
      pathname,
      streamPathname: entry.streamPathname,
    });
  }

  // Bind each stream to the pathname where it started playing so that clicking "Next Episode"
  // (which changes window.location.pathname before the outgoing stream fires `ended`) still
  // attributes completion to the outgoing episode instead of the newly started next episode.
  if (isTopFrameContext()) {
    const { effectiveCurrentTime, effectiveDuration } = resolveEffectivePlaybackTiming({
      currentTime: video.currentTime,
      duration: video.duration,
      seekableStart,
      seekableEnd,
    });
    const inFirstHalf =
      Number.isFinite(effectiveDuration) &&
      effectiveDuration >= MIN_EPISODE_DURATION_SECONDS &&
      Number.isFinite(effectiveCurrentTime) &&
      effectiveCurrentTime >= 0 &&
      effectiveCurrentTime / effectiveDuration < WATCH_RESET_THRESHOLD;

    if (entry.streamMediaKey !== mediaKey) {
      const prevKey = entry.streamMediaKey;
      const prevPath = entry.streamPathname;
      entry.streamMediaKey = mediaKey;
      entry.streamPathname = pathname;
      entry.streamRoute = currentRoute;
      entry.highFreqUntil = now + 15_000;
      emitDebugLog('stream_bound', {
        videoId: entry.videoId,
        trigger: 'new_media_key',
        prevKey: prevKey?.slice(0, 80) ?? null,
        mediaKey: mediaKey.slice(0, 80),
        prevPath,
        streamPathname: pathname,
        t: round2(effectiveCurrentTime),
        d: round2(effectiveDuration),
        inFirstHalf,
        paused: video.paused,
        ended: ended || video.ended,
      });
    } else if (inFirstHalf && entry.streamRoute !== currentRoute) {
      const prevPath = entry.streamPathname;
      entry.streamPathname = pathname;
      entry.streamRoute = currentRoute;
      entry.highFreqUntil = now + 15_000;
      emitDebugLog('stream_bound', {
        videoId: entry.videoId,
        trigger: 'first_half_rebind',
        mediaKey: mediaKey.slice(0, 80),
        prevPath,
        streamPathname: pathname,
        t: round2(effectiveCurrentTime),
        d: round2(effectiveDuration),
      });
    }
  }

  const decision = evaluatePlaybackProgress(
    entry.state,
    {
      currentTime: video.currentTime,
      duration: video.duration,
      paused: video.paused,
      ended: ended || video.ended,
      mediaSrc,
      seekableStart,
      seekableEnd,
    },
    now,
  );

  if (decision.shouldReport) {
    const boundRoute = entry.streamRoute ?? entry.streamPathname;
    const sourceUrl =
      isTopFrameContext() && boundRoute
        ? new URL(boundRoute, window.location.origin).toString()
        : undefined;
    emitDebugLog('progress_reported', {
      videoId: entry.videoId,
      t: round2(decision.effectiveCurrentTime),
      d: round2(decision.effectiveDuration),
      progress: round2(decision.progress),
      ended: ended || video.ended,
      paused: video.paused,
      mediaKey: decision.mediaKey.slice(0, 80),
      pathname,
      streamPathname: entry.streamPathname,
      sourceUrl: sourceUrl ?? null,
    });
    void reportProgress(
      decision.effectiveCurrentTime,
      decision.effectiveDuration,
      decision.progress,
      ended || video.ended,
      decision.mediaKey,
      sourceUrl,
    );
  } else if (debugEnabled) {
    const isNearEnd = ended || video.ended || decision.progress >= 0.8;
    if (isNearEnd && now - entry.lastBlockedLogAt >= 5_000) {
      entry.lastBlockedLogAt = now;
      emitDebugLog('progress_blocked', {
        videoId: entry.videoId,
        reason: decision.reason,
        t: round2(decision.effectiveCurrentTime),
        d: round2(decision.effectiveDuration),
        progress: round2(decision.progress),
        ended: ended || video.ended,
        paused: video.paused,
        mediaKey: decision.mediaKey.slice(0, 80),
        reportedMediaKey: entry.state.reportedMediaKey?.slice(0, 80) ?? null,
        pathname,
        streamPathname: entry.streamPathname,
      });
    } else {
      const sampleInterval = now < entry.highFreqUntil ? 2_000 : 30_000;
      if (now - entry.lastSampleLogAt >= sampleInterval) {
        entry.lastSampleLogAt = now;
        emitDebugLog('timeupdate_sample', {
          videoId: entry.videoId,
          reason: decision.reason,
          t: round2(decision.effectiveCurrentTime),
          d: round2(decision.effectiveDuration),
          progress: round2(decision.progress),
          paused: video.paused,
          readyState: video.readyState,
          src: mediaSrc.slice(0, 80),
          pathname,
          streamPathname: entry.streamPathname,
        });
      }
    }
  }
}

function attachVideo(video: HTMLVideoElement): void {
  if (attachedVideos.has(video)) return;
  const now = Date.now();
  const entry: VideoTrackEntry = {
    videoId: `v${++videoSeq}`,
    state: createPlaybackTrackerState(),
    streamMediaKey: null,
    streamPathname: null,
    streamRoute: null,
    lastLoggedDuration: null,
    lastSampleLogAt: 0,
    lastBlockedLogAt: 0,
    highFreqUntil: now + 15_000,
    lastSeenPathname: window.location.pathname,
  };
  attachedVideos.set(video, entry);

  emitDebugLog('video_attached', {
    videoId: entry.videoId,
    cls: typeof video.className === 'string' ? video.className.slice(0, 60) : '',
    size: getVideoSizeString(video),
    readyState: video.readyState,
    src: (video.currentSrc || video.src || '').slice(0, 80),
    t: round2(video.currentTime),
    d: round2(video.duration),
    paused: video.paused,
    ended: video.ended,
    inShadow: video.getRootNode() !== document,
    isTopFrame: isTopFrameContext(),
  });

  video.addEventListener('timeupdate', () => {
    handleVideoEvent(video, false);
  });

  video.addEventListener('ended', () => {
    handleVideoEvent(video, true);
  });

  const handleReset = (eventName: string): void => {
    emitDebugLog('video_reset', {
      videoId: entry.videoId,
      event: eventName,
      pathname: window.location.pathname,
      prevStreamPathname: entry.streamPathname,
      prevStreamMediaKey: entry.streamMediaKey?.slice(0, 80) ?? null,
      src: (video.currentSrc || video.src || '').slice(0, 80),
      t: round2(video.currentTime),
      d: round2(video.duration),
      readyState: video.readyState,
    });
    resetPlaybackTrackerState(entry.state);
    entry.streamMediaKey = null;
    entry.streamPathname = null;
    entry.streamRoute = null;
    entry.lastLoggedDuration = null;
    entry.highFreqUntil = Date.now() + 15_000;
  };
  video.addEventListener('loadstart', () => handleReset('loadstart'));
  video.addEventListener('emptied', () => handleReset('emptied'));
}

function observeRoot(root: Node): void {
  if (!observer || observedRoots.has(root)) return;
  observedRoots.add(root);
  try {
    observer.observe(root, { childList: true, subtree: true });
  } catch {
    // Non-fatal if a shadow root cannot be observed.
  }
}

function collectVideosDeep(root: Document | ShadowRoot, out: HTMLVideoElement[]): void {
  const directVideos = root.querySelectorAll('video');
  for (const video of Array.from(directVideos)) {
    out.push(video);
  }

  const elements = root.querySelectorAll('*');
  for (const el of Array.from(elements)) {
    if (el.shadowRoot) {
      observeRoot(el.shadowRoot);
      collectVideosDeep(el.shadowRoot, out);
    }
  }
}

function scanForVideos(): void {
  if (isDisposed || !isExtensionContextValid()) {
    teardown();
    return;
  }

  const videos: HTMLVideoElement[] = [];
  collectVideosDeep(document, videos);
  for (const video of videos) {
    attachVideo(video);
  }
}

function scheduleScan(): void {
  if (isDisposed || !isExtensionContextValid()) {
    teardown();
    return;
  }
  if (scanDebounceTimer !== null) return;
  scanDebounceTimer = window.setTimeout(() => {
    scanDebounceTimer = null;
    scanForVideos();
  }, 150);
}

async function loadDebugSetting(): Promise<void> {
  if (isDisposed || !isExtensionContextValid()) return;
  try {
    debugEnabled = await getDebugModeEnabled();
  } catch {
    debugEnabled = DEFAULT_DEBUG_MODE_ENABLED;
  }
}

function init(): void {
  if (!isExtensionContextValid()) return;

  void loadDebugSetting();

  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (isDisposed || !isExtensionContextValid()) {
      teardown();
      return;
    }
    if (areaName !== 'local') return;
    const change = changes[DEBUG_MODE_STORAGE_KEY];
    if (!change) return;
    debugEnabled = Boolean(change.newValue);
  });

  observer = new MutationObserver(() => {
    scheduleScan();
  });

  const root = document.documentElement ?? document.body;
  if (root) {
    observeRoot(root);
  }

  scanForVideos();

  // Fallback periodic scan in case a player mounts inside a late shadow/dynamic container.
  scanTimer = window.setInterval(scanForVideos, 2500);
}

init();
