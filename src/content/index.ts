import {
  DEFAULT_ENABLED_SITES,
  SETTINGS_STORAGE_KEY,
  getEnabledSites,
  getSitesForHost,
  normalizeEnabledSites,
  type SiteId,
} from '../shared/settings.ts';
import type {
  ExternalIds,
  LookupResponse,
  TrackerSyncResult,
  WikidataLookupResult,
} from '../shared/types.ts';
import {
  DISNEYPLUS_BRIDGE_SOURCE,
  captureDisneyPlusPlayDomSnapshot,
  parseDisneyPlusPlayPath,
  recordDisneyPlusApiMetadata,
  rememberDisneyPlusBrowseContext,
  type DisneyPlusPlayMetadata,
} from './cinemas/disneyplus-watch.ts';
import { extractCurrentWatchEpisode } from './cinemas/index.ts';
import {
  extractCrunchyrollPageContext,
  findCrunchyrollInjectionTarget,
  isCrunchyrollHostname,
  parseCrunchyrollPath,
} from './crunchyroll.ts';
import {
  extractDisneyPlusPageContext,
  findDisneyPlusInjectionTarget,
  isDisneyPlusHostname,
  parseDisneyPlusPath,
} from './disneyplus.ts';
import {
  extractMyShowsPageContext,
  findMyShowsTabsTarget,
  parseMyShowsPath,
} from './myshows.ts';
import { showTrackSyncToast } from './toast.ts';
import {
  clearWatchCompanionLinks,
  hasRenderedCrunchyrollSignature,
  hasRenderedDisneyPlusSignature,
  hasRenderedSignature,
  renderCrunchyrollWatchCompanionLinks,
  renderDisneyPlusWatchCompanionLinks,
  renderWatchCompanionLinks,
  wasRemovedByWatchCompanion,
} from './ui.ts';

let lastProcessedSignature: string | null = null;
let lastResultForSignature: WikidataLookupResult | null = null;
let lastPathname = window.location.pathname;
let requestSeq = 0;
let debounceTimer: number | null = null;
let playCaptureTimer: number | null = null;
let enabledSitesCache: SiteId[] | null = null;
let isDisposed = false;
let domObserver: MutationObserver | null = null;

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

function handleNavigationEvent(): void {
  scheduleCheck(120);
}

function stopPlayCaptureLoop(): void {
  if (playCaptureTimer !== null) {
    window.clearInterval(playCaptureTimer);
    playCaptureTimer = null;
  }
}

function startDisneyPlusPlayCaptureLoop(pathname: string): void {
  stopPlayCaptureLoop();
  if (!parseDisneyPlusPlayPath(pathname)) return;

  const captureOnce = (): boolean => {
    if (isDisposed || window.location.pathname !== pathname) {
      stopPlayCaptureLoop();
      return true;
    }
    const snapshot = captureDisneyPlusPlayDomSnapshot(document, new URL(window.location.href));
    return Boolean(snapshot?.seriesTitle && (snapshot.episodeNumber !== null || snapshot.title));
  };

  if (captureOnce()) return;

  let attempts = 0;
  playCaptureTimer = window.setInterval(() => {
    attempts++;
    if (captureOnce() || attempts >= 15) {
      stopPlayCaptureLoop();
    }
  }, 1000);
}

function handleBridgeMessage(event: MessageEvent): void {
  if (event.source !== window || event.origin !== window.location.origin) return;
  const payload = event.data as {
    source?: string;
    type?: string;
    items?: DisneyPlusPlayMetadata[];
  } | null;
  if (!payload || payload.source !== DISNEYPLUS_BRIDGE_SOURCE) return;
  if (payload.type === 'PLAY_METADATA' && Array.isArray(payload.items)) {
    recordDisneyPlusApiMetadata(payload.items);
  }
}

function teardown(): void {
  if (isDisposed) return;
  isDisposed = true;
  requestSeq++;

  if (debounceTimer !== null) {
    window.clearTimeout(debounceTimer);
    debounceTimer = null;
  }
  stopPlayCaptureLoop();

  domObserver?.disconnect();
  domObserver = null;

  window.removeEventListener('popstate', handleNavigationEvent);
  window.removeEventListener('hashchange', handleNavigationEvent);
  window.removeEventListener('message', handleBridgeMessage);
}

async function ensureEnabledSites(): Promise<SiteId[] | null> {
  if (isDisposed || !isExtensionContextValid()) {
    teardown();
    return null;
  }
  if (enabledSitesCache !== null) {
    return enabledSitesCache;
  }
  try {
    enabledSitesCache = await getEnabledSites();
  } catch (err) {
    if (isContextInvalidatedError(err) || !isExtensionContextValid()) {
      teardown();
      return null;
    }
    enabledSitesCache = [...DEFAULT_ENABLED_SITES];
  }
  return enabledSitesCache;
}

async function requestLookup(
  ids: ExternalIds,
  forceRefresh = false,
): Promise<LookupResponse | null> {
  if (isDisposed || !isExtensionContextValid()) {
    teardown();
    return null;
  }

  try {
    return (await chrome.runtime.sendMessage({
      type: 'LOOKUP_SHOW',
      ids,
      forceRefresh,
    })) as LookupResponse;
  } catch (err) {
    if (isContextInvalidatedError(err) || !isExtensionContextValid()) {
      teardown();
      return null;
    }
    console.warn('[WatchCompanion] Failed to message background worker:', err);
    return null;
  }
}

async function processMyShowsPage(pathname: string, forceRefresh: boolean): Promise<void> {
  if (!parseMyShowsPath(pathname)) {
    clearWatchCompanionLinks(document);
    lastProcessedSignature = null;
    lastResultForSignature = null;
    return;
  }

  const enabledSites = await ensureEnabledSites();
  if (!enabledSites || isDisposed || window.location.pathname !== pathname) {
    return;
  }

  const hostSites = getSitesForHost(enabledSites, 'myshows');
  if (hostSites.length === 0) {
    requestSeq++;
    clearWatchCompanionLinks(document);
    lastProcessedSignature = null;
    lastResultForSignature = null;
    return;
  }

  const context = extractMyShowsPageContext(document, pathname, enabledSites);
  if (!context) {
    return;
  }

  if (!forceRefresh && context.signature === lastProcessedSignature && lastResultForSignature) {
    if (!hasRenderedSignature(context.target, context.signature)) {
      renderWatchCompanionLinks(context.target, lastResultForSignature, {
        isAnime: context.isAnime,
        searchTitle: context.searchTitle,
        signature: context.signature,
        enabledSites,
        currentId: context.ids.myshowsId,
      });
    }
    return;
  }

  const token = ++requestSeq;
  lastProcessedSignature = context.signature;
  lastResultForSignature = null;

  const response = await requestLookup(context.ids, forceRefresh);

  if (token !== requestSeq) {
    return;
  }

  if (!response || !response.ok) {
    // Do not lock signature on transient failure so subsequent DOM settles or refreshes can retry.
    lastProcessedSignature = null;
    return;
  }

  // Re-verify target is still on the same route after async gap.
  if (window.location.pathname !== pathname) {
    return;
  }

  const activeTarget =
    findMyShowsTabsTarget(document) ??
    (context.target.tabsList.isConnected && context.target.insertAfterTab.isConnected
      ? context.target
      : null);
  if (!activeTarget) {
    return;
  }

  lastResultForSignature = response.data;
  renderWatchCompanionLinks(activeTarget, response.data, {
    isAnime: context.isAnime,
    searchTitle: context.searchTitle,
    signature: context.signature,
    enabledSites,
    currentId: context.ids.myshowsId,
  });
}

async function processCrunchyrollPage(pathname: string, forceRefresh: boolean): Promise<void> {
  if (!parseCrunchyrollPath(pathname)) {
    clearWatchCompanionLinks(document);
    lastProcessedSignature = null;
    lastResultForSignature = null;
    return;
  }

  const enabledSites = await ensureEnabledSites();
  if (!enabledSites || isDisposed || window.location.pathname !== pathname) {
    return;
  }

  const hostSites = getSitesForHost(enabledSites, 'crunchyroll');
  if (hostSites.length === 0) {
    requestSeq++;
    clearWatchCompanionLinks(document);
    lastProcessedSignature = null;
    lastResultForSignature = null;
    return;
  }

  const context = extractCrunchyrollPageContext(document, pathname, enabledSites);
  if (!context) {
    return;
  }

  if (!forceRefresh && context.signature === lastProcessedSignature && lastResultForSignature) {
    if (!hasRenderedCrunchyrollSignature(context.target, context.signature)) {
      renderCrunchyrollWatchCompanionLinks(context.target, lastResultForSignature, {
        searchTitle: context.searchTitle,
        signature: context.signature,
        enabledSites,
        currentId: context.seriesId,
      });
    }
    return;
  }

  const token = ++requestSeq;
  lastProcessedSignature = context.signature;
  lastResultForSignature = null;

  const response = await requestLookup(context.ids, forceRefresh);

  if (token !== requestSeq) {
    return;
  }

  if (!response || !response.ok) {
    lastProcessedSignature = null;
    return;
  }

  if (window.location.pathname !== pathname) {
    return;
  }

  const activeTarget =
    findCrunchyrollInjectionTarget(document) ??
    (context.target.element.isConnected ? context.target : null);
  if (!activeTarget) {
    return;
  }

  lastResultForSignature = response.data;
  renderCrunchyrollWatchCompanionLinks(activeTarget, response.data, {
    searchTitle: context.searchTitle,
    signature: context.signature,
    enabledSites,
    currentId: context.seriesId,
  });
}

async function processDisneyPlusPage(pathname: string, forceRefresh: boolean): Promise<void> {
  if (parseDisneyPlusPlayPath(pathname)) {
    clearWatchCompanionLinks(document);
    lastProcessedSignature = null;
    lastResultForSignature = null;
    startDisneyPlusPlayCaptureLoop(pathname);
    return;
  }

  stopPlayCaptureLoop();

  const parsedPath = parseDisneyPlusPath(pathname);
  if (!parsedPath) {
    clearWatchCompanionLinks(document);
    lastProcessedSignature = null;
    lastResultForSignature = null;
    return;
  }

  const enabledSites = await ensureEnabledSites();
  if (!enabledSites || isDisposed || window.location.pathname !== pathname) {
    return;
  }

  const context = extractDisneyPlusPageContext(document, pathname, enabledSites);
  if (parsedPath.entityId) {
    rememberDisneyPlusBrowseContext(
      document,
      parsedPath.entityId,
      context?.searchTitle,
      parsedPath.legacySeriesId,
    );
  }

  const hostSites = getSitesForHost(enabledSites, 'disneyplus');
  if (hostSites.length === 0) {
    requestSeq++;
    clearWatchCompanionLinks(document);
    lastProcessedSignature = null;
    lastResultForSignature = null;
    return;
  }

  if (!context) {
    return;
  }

  if (!forceRefresh && context.signature === lastProcessedSignature && lastResultForSignature) {
    if (!hasRenderedDisneyPlusSignature(context.target, context.signature)) {
      renderDisneyPlusWatchCompanionLinks(context.target, lastResultForSignature, {
        isAnime: context.isAnime,
        searchTitle: context.searchTitle,
        signature: context.signature,
        enabledSites,
        currentId: context.currentId,
      });
    }
    return;
  }

  const token = ++requestSeq;
  lastProcessedSignature = context.signature;
  lastResultForSignature = null;

  const response = await requestLookup(context.ids, forceRefresh);

  if (token !== requestSeq) {
    return;
  }

  if (!response || !response.ok) {
    lastProcessedSignature = null;
    return;
  }

  if (window.location.pathname !== pathname) {
    return;
  }

  const activeTarget =
    findDisneyPlusInjectionTarget(document) ??
    (context.target.element.isConnected ? context.target : null);
  if (!activeTarget) {
    return;
  }

  lastResultForSignature = response.data;
  renderDisneyPlusWatchCompanionLinks(activeTarget, response.data, {
    isAnime: context.isAnime,
    searchTitle: context.searchTitle,
    signature: context.signature,
    enabledSites,
    currentId: context.currentId,
  });
}

async function processCurrentPage(forceRefresh = false): Promise<void> {
  if (isDisposed || !isExtensionContextValid()) {
    teardown();
    return;
  }

  const pathname = window.location.pathname;

  if (pathname !== lastPathname) {
    lastPathname = pathname;
    lastProcessedSignature = null;
    lastResultForSignature = null;
    requestSeq++;
    clearWatchCompanionLinks(document);
  }

  if (isCrunchyrollHostname(window.location.hostname)) {
    await processCrunchyrollPage(pathname, forceRefresh);
  } else if (isDisneyPlusHostname(window.location.hostname)) {
    await processDisneyPlusPage(pathname, forceRefresh);
  } else {
    await processMyShowsPage(pathname, forceRefresh);
  }
}

function scheduleCheck(delayMs = 150): void {
  if (isDisposed || !isExtensionContextValid()) {
    teardown();
    return;
  }
  if (debounceTimer !== null) {
    window.clearTimeout(debounceTimer);
  }
  debounceTimer = window.setTimeout(() => {
    debounceTimer = null;
    void processCurrentPage(false);
  }, delayMs);
}

function isOnlyWatchCompanionMutation(records: MutationRecord[]): boolean {
  for (const record of records) {
    const target = record.target instanceof Element ? record.target : record.target.parentElement;
    if (target?.closest('[data-watchcompanion]')) continue;

    if (record.addedNodes.length === 0 && record.removedNodes.length === 0) {
      return false;
    }

    for (const node of Array.from(record.addedNodes)) {
      if (!(node instanceof Element) || !node.hasAttribute('data-watchcompanion')) {
        return false;
      }
    }

    // Only ignore removals that WatchCompanion itself performed. If the host framework (Vue/React)
    // removed our injected tab/panel during hydration or re-render, we MUST re-check and re-inject!
    for (const node of Array.from(record.removedNodes)) {
      if (
        !wasRemovedByWatchCompanion(node) &&
        !(node instanceof Element && node.getAttribute('data-watchcompanion') === 'toast')
      ) {
        return false;
      }
    }
  }
  return true;
}

function init(): void {
  if (!isExtensionContextValid()) {
    teardown();
    return;
  }

  void processCurrentPage(false);

  domObserver = new MutationObserver((records) => {
    if (isDisposed || !isExtensionContextValid()) {
      teardown();
      return;
    }
    if (isOnlyWatchCompanionMutation(records)) return;
    scheduleCheck(180);
  });

  if (document.body) {
    domObserver.observe(document.body, {
      childList: true,
      subtree: true,
    });
  }

  window.addEventListener('popstate', handleNavigationEvent);
  window.addEventListener('hashchange', handleNavigationEvent);
  if (isDisneyPlusHostname(window.location.hostname)) {
    window.addEventListener('message', handleBridgeMessage);
    window.postMessage(
      { source: DISNEYPLUS_BRIDGE_SOURCE, type: 'REQUEST_BUFFERED_METADATA' },
      window.location.origin,
    );
  }

  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (isDisposed || !isExtensionContextValid()) {
      teardown();
      return;
    }
    if (areaName !== 'local') return;
    const change = changes[SETTINGS_STORAGE_KEY];
    if (!change) return;

    enabledSitesCache = normalizeEnabledSites(change.newValue);
    void processCurrentPage(false);
  });

  chrome.runtime.onMessage.addListener(
    (
      message: { type?: string; results?: TrackerSyncResult[] },
      _sender,
      sendResponse,
    ) => {
      if (isDisposed || !isExtensionContextValid()) {
        teardown();
        return false;
      }
      if (message?.type === 'REFRESH_PAGE') {
        (async () => {
          await processCurrentPage(true);
          if (!isDisposed && isExtensionContextValid()) {
            sendResponse({ ok: true });
          }
        })();
        return true;
      }
      if (message?.type === 'GET_WATCH_CONTEXT') {
        try {
          const context = extractCurrentWatchEpisode(document, new URL(window.location.href));
          sendResponse({ ok: true, context });
        } catch (err) {
          sendResponse({
            ok: false,
            error: err instanceof Error ? err.message : String(err),
          });
        }
        return false;
      }
      if (message?.type === 'TRACK_EPISODE_RESULT') {
        if (Array.isArray(message.results)) {
          showTrackSyncToast(message.results);
        }
        sendResponse({ ok: true });
        return false;
      }
      return false;
    },
  );
}

init();
