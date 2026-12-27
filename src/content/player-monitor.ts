import {
  createPlaybackTrackerState,
  evaluatePlaybackProgress,
  resetPlaybackTrackerState,
  type PlaybackTrackerState,
} from '../shared/playback.ts';

const attachedVideos = new WeakMap<HTMLVideoElement, PlaybackTrackerState>();
let isDisposed = false;
let observer: MutationObserver | null = null;
let scanTimer: number | null = null;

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
}

async function reportProgress(
  video: HTMLVideoElement,
  progress: number,
  ended: boolean,
  mediaKey: string,
): Promise<void> {
  if (isDisposed || !isExtensionContextValid()) {
    teardown();
    return;
  }

  try {
    await chrome.runtime.sendMessage({
      type: 'PLAYER_PROGRESS',
      currentTime: video.currentTime,
      duration: video.duration,
      progress,
      ended,
      mediaKey,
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

  const state = attachedVideos.get(video);
  if (!state) return;

  const decision = evaluatePlaybackProgress(state, {
    currentTime: video.currentTime,
    duration: video.duration,
    paused: video.paused,
    ended: ended || video.ended,
    mediaSrc: video.currentSrc || video.src || window.location.href,
  });

  if (decision.shouldReport) {
    void reportProgress(video, decision.progress, ended || video.ended, decision.mediaKey);
  }
}

function attachVideo(video: HTMLVideoElement): void {
  if (attachedVideos.has(video)) return;
  const state = createPlaybackTrackerState();
  attachedVideos.set(video, state);

  video.addEventListener('timeupdate', () => {
    handleVideoEvent(video, false);
  });

  video.addEventListener('ended', () => {
    handleVideoEvent(video, true);
  });

  const handleReset = (): void => {
    resetPlaybackTrackerState(state);
  };
  video.addEventListener('loadstart', handleReset);
  video.addEventListener('emptied', handleReset);
}

function scanForVideos(): void {
  if (isDisposed || !isExtensionContextValid()) {
    teardown();
    return;
  }

  const videos = document.querySelectorAll('video');
  for (const video of Array.from(videos)) {
    attachVideo(video);
  }
}

function init(): void {
  if (!isExtensionContextValid()) return;

  scanForVideos();

  observer = new MutationObserver(() => {
    scanForVideos();
  });

  const root = document.documentElement ?? document.body;
  if (root) {
    observer.observe(root, { childList: true, subtree: true });
  }

  // Fallback periodic scan in case a player mounts inside a late shadow/dynamic container.
  scanTimer = window.setInterval(scanForVideos, 2500);
}

init();
