import {
  createPlaybackTrackerState,
  evaluatePlaybackProgress,
  resetPlaybackTrackerState,
  type PlaybackTrackerState,
} from '../shared/playback.ts';

const attachedVideos = new WeakMap<HTMLVideoElement, PlaybackTrackerState>();
const trackedVideoRefs = new Set<HTMLVideoElement>();
const observedRoots = new WeakSet<Node>();

let isDisposed = false;
let observer: MutationObserver | null = null;
let scanTimer: number | null = null;
let scanDebounceTimer: number | null = null;
let lastPathname = window.location.pathname;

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
  trackedVideoRefs.clear();
}

function syncPathnameReset(): void {
  const currentPathname = window.location.pathname;
  if (currentPathname === lastPathname) return;
  lastPathname = currentPathname;

  for (const video of Array.from(trackedVideoRefs)) {
    if (!video.isConnected) {
      trackedVideoRefs.delete(video);
      continue;
    }
    const state = attachedVideos.get(video);
    if (state) {
      resetPlaybackTrackerState(state);
    }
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

  syncPathnameReset();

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
  trackedVideoRefs.add(video);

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

  syncPathnameReset();

  for (const video of Array.from(trackedVideoRefs)) {
    if (!video.isConnected) {
      trackedVideoRefs.delete(video);
    }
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

function init(): void {
  if (!isExtensionContextValid()) return;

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
