import {
  DEBUG_MODE_STORAGE_KEY,
  DEFAULT_DEBUG_MODE_ENABLED,
  DEFAULT_ENABLED_SITES,
  DEFAULT_SHOW_MISSING_LINKS,
  LANGUAGE_STORAGE_KEY,
  SETTINGS_STORAGE_KEY,
  SHOW_MISSING_LINKS_STORAGE_KEY,
  detectBrowserLanguage,
  getDebugModeEnabled,
  getEnabledSites,
  getLanguage,
  getShowMissingLinks,
  getSitesForHost,
  isSiteSupportedForEntityKind,
  normalizeEnabledSites,
  normalizeLanguage,
  type Language,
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
import { rememberOkkoMovieContext } from './cinemas/okko-watch.ts';
import {
  PLEX_BRIDGE_SOURCE,
  getPlexBridgeMetadataForPage,
  recordPlexBridgeMetadata,
  rememberPlexMovieContext,
  type PlexBridgeMetadataItem,
} from './cinemas/plex-watch.ts';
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
  extractImdbPageContext,
  findImdbInjectionTarget,
  isImdbHostname,
  parseImdbPath,
} from './imdb.ts';
import {
  extractKinopoiskPageContext,
  findKinopoiskInjectionTarget,
  isKinopoiskHostname,
  parseKinopoiskPath,
} from './kinopoisk.ts';
import {
  extractLetterboxdPageContext,
  findLetterboxdInjectionTarget,
  isLetterboxdHostname,
  parseLetterboxdPath,
} from './letterboxd.ts';
import {
  extractMetacriticPageContext,
  findMetacriticInjectionTarget,
  isMetacriticHostname,
  parseMetacriticPath,
} from './metacritic.ts';
import {
  extractMyShowsPageContext,
  findMyShowsTabsTarget,
  parseMyShowsPath,
} from './myshows.ts';
import {
  extractOkkoPageContext,
  findOkkoInjectionTarget,
  isOkkoHostname,
  parseOkkoPath,
} from './okko.ts';
import {
  extractPlexPageContext,
  findPlexInjectionTarget,
  isPlexAppHostname,
  isPlexHostname,
  isPlexWatchHostname,
  parsePlexDetailsUrl,
} from './plex.ts';
import {
  extractRottenTomatoesPageContext,
  findRottenTomatoesInjectionTarget,
  isRottenTomatoesHostname,
  parseRottenTomatoesPath,
} from './rottentomatoes.ts';
import {
  extractTmdbPageContext,
  findTmdbInjectionTarget,
  isTmdbHostname,
  parseTmdbPath,
} from './tmdb.ts';
import {
  TRAKT_BRIDGE_SOURCE,
  extractTraktPageContext,
  findTraktInjectionTarget,
  isTraktHostname,
  parseTraktPath,
  recordTraktBridgeMetadata,
  type TraktBridgeMetadataItem,
} from './trakt.ts';
import {
  extractTvGuidePageContext,
  findTvGuideInjectionTarget,
  isTvGuideHostname,
  parseTvGuidePath,
} from './tvguide.ts';
import {
  extractTvmazePageContext,
  findTvmazeInjectionTarget,
  isTvmazeHostname,
  parseTvmazePath,
} from './tvmaze.ts';
import { showTrackSyncToast } from './toast.ts';
import {
  clearWatchCompanionLinks,
  hasRenderedCrunchyrollSignature,
  hasRenderedDisneyPlusSignature,
  hasRenderedImdbSignature,
  hasRenderedKinopoiskSignature,
  hasRenderedLetterboxdSignature,
  hasRenderedMetacriticSignature,
  hasRenderedOkkoSignature,
  hasRenderedPlexSignature,
  hasRenderedRottenTomatoesSignature,
  hasRenderedSignature,
  hasRenderedTmdbSignature,
  hasRenderedTraktSignature,
  hasRenderedTvGuideSignature,
  hasRenderedTvmazeSignature,
  renderCrunchyrollWatchCompanionLinks,
  renderDisneyPlusWatchCompanionLinks,
  renderImdbWatchCompanionLinks,
  renderKinopoiskWatchCompanionLinks,
  renderLetterboxdWatchCompanionLinks,
  renderMetacriticWatchCompanionLinks,
  renderOkkoWatchCompanionLinks,
  renderPlexWatchCompanionLinks,
  renderRottenTomatoesWatchCompanionLinks,
  renderTmdbWatchCompanionLinks,
  renderTraktWatchCompanionLinks,
  renderTvGuideWatchCompanionLinks,
  renderTvmazeWatchCompanionLinks,
  renderWatchCompanionLinks,
  wasRemovedByWatchCompanion,
} from './ui.ts';

function getCurrentRouteKey(): string {
  if (isPlexAppHostname(window.location.hostname)) {
    return `${window.location.pathname}${window.location.hash}`;
  }
  if (isPlexWatchHostname(window.location.hostname)) {
    return `${window.location.pathname}${window.location.search}`;
  }
  return window.location.pathname;
}

let lastProcessedSignature: string | null = null;
let lastResultForSignature: WikidataLookupResult | null = null;
let lastParentResultForSignature: WikidataLookupResult | null = null;
let lastRouteKey = getCurrentRouteKey();
let lastPlexBridgeProbePath: string | null = null;
let lastPlexBridgeProbeAt = 0;
let requestSeq = 0;
let debounceTimer: number | null = null;
let playCaptureTimer: number | null = null;
let enabledSitesCache: SiteId[] | null = null;
let showMissingLinksCache: boolean | null = null;
let languageCache: Language | null = null;
let debugEnabled = DEFAULT_DEBUG_MODE_ENABLED;
let isDisposed = false;
let domObserver: MutationObserver | null = null;

function emitDebugLog(event: string, data: Record<string, unknown>): void {
  if (!debugEnabled || isDisposed || !isExtensionContextValid()) return;
  const ts = Date.now();
  const url = window.location.pathname;
  console.debug('[WatchCompanion:content]', event, { url, ...data });
  try {
    void chrome.runtime
      .sendMessage({
        type: 'DEBUG_LOG',
        source: 'content',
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
    items?: unknown[];
  } | null;
  if (!payload) return;

  if (payload.source === DISNEYPLUS_BRIDGE_SOURCE) {
    if (payload.type === 'PLAY_METADATA' && Array.isArray(payload.items)) {
      const items = payload.items as DisneyPlusPlayMetadata[];
      recordDisneyPlusApiMetadata(items);
      emitDebugLog('bridge_metadata', {
        count: items.length,
        items: items.slice(0, 10).map((it) => ({
          playId: it.playId,
          entityId: it.entityId ?? null,
          seriesTitle: it.seriesTitle ?? null,
          s: it.seasonNumber ?? null,
          e: it.episodeNumber ?? null,
          title: it.title ?? null,
          dur: it.durationSeconds ?? null,
        })),
      });
    }
    return;
  }

  if (payload.source === PLEX_BRIDGE_SOURCE) {
    if (payload.type === 'PAGE_METADATA' && Array.isArray(payload.items)) {
      const items = payload.items as PlexBridgeMetadataItem[];
      recordPlexBridgeMetadata(items);
      emitDebugLog('plex_bridge_metadata', {
        count: items.length,
        items: items.slice(0, 10).map((it) => ({
          plexId: it.plexId,
          plexParentId: it.plexParentId ?? null,
          slug: it.slug ?? null,
          kind: it.kind ?? null,
          title: it.title ?? null,
        })),
      });
      scheduleCheck(40);
    }
    return;
  }

  if (payload.source === TRAKT_BRIDGE_SOURCE) {
    if (payload.type === 'MEDIA_METADATA' && Array.isArray(payload.items)) {
      const items = payload.items as TraktBridgeMetadataItem[];
      const changed = recordTraktBridgeMetadata(items);
      emitDebugLog('trakt_bridge_metadata', {
        count: items.length,
        changed,
        items: items.slice(0, 10).map((it) => ({
          traktId: it.traktId,
          traktMovieId: it.traktMovieId ?? null,
          imdbId: it.imdbId ?? null,
          rt: it.rottenTomatoesId ?? null,
          lb: it.letterboxdId ?? null,
        })),
      });
      if (changed) {
        scheduleCheck(40);
      }
    }
  }
}

function requestPlexBridgeMetadata(pathname: string): void {
  if (!isPlexWatchHostname(window.location.hostname)) return;
  const now = Date.now();
  if (lastPlexBridgeProbePath === pathname && now - lastPlexBridgeProbeAt < 500) {
    return;
  }
  lastPlexBridgeProbePath = pathname;
  lastPlexBridgeProbeAt = now;
  try {
    window.postMessage(
      {
        source: PLEX_BRIDGE_SOURCE,
        type: 'REQUEST_PAGE_METADATA',
        pathname,
      },
      window.location.origin,
    );
  } catch {
    // Non-fatal if bridge is not present.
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

async function ensureShowMissingLinks(): Promise<boolean | null> {
  if (isDisposed || !isExtensionContextValid()) {
    teardown();
    return null;
  }
  if (showMissingLinksCache !== null) {
    return showMissingLinksCache;
  }
  try {
    showMissingLinksCache = await getShowMissingLinks();
  } catch (err) {
    if (isContextInvalidatedError(err) || !isExtensionContextValid()) {
      teardown();
      return null;
    }
    showMissingLinksCache = DEFAULT_SHOW_MISSING_LINKS;
  }
  return showMissingLinksCache;
}

async function ensureLanguage(): Promise<Language | null> {
  if (isDisposed || !isExtensionContextValid()) {
    teardown();
    return null;
  }
  if (languageCache !== null) {
    return languageCache;
  }
  try {
    languageCache = await getLanguage();
  } catch (err) {
    if (isContextInvalidatedError(err) || !isExtensionContextValid()) {
      teardown();
      return null;
    }
    languageCache = detectBrowserLanguage();
  }
  return languageCache;
}

function withRenderSignature(
  baseSignature: string,
  showMissingLinks: boolean,
  language: Language,
): string {
  return `${baseSignature}|missing=${showMissingLinks ? '1' : '0'}|lang=${language}`;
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

  const [enabledSites, showMissingLinks, language] = await Promise.all([
    ensureEnabledSites(),
    ensureShowMissingLinks(),
    ensureLanguage(),
  ]);
  if (
    !enabledSites ||
    showMissingLinks === null ||
    !language ||
    isDisposed ||
    window.location.pathname !== pathname
  ) {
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

  const renderSignature = withRenderSignature(context.signature, showMissingLinks, language);

  if (!forceRefresh && context.signature === lastProcessedSignature && lastResultForSignature) {
    if (!hasRenderedSignature(context.target, renderSignature)) {
      renderWatchCompanionLinks(context.target, lastResultForSignature, {
        isAnime: context.isAnime,
        searchTitle: context.searchTitle,
        signature: renderSignature,
        enabledSites,
        currentId: context.ids.myshowsId,
        showMissingLinks,
        language,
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
    signature: renderSignature,
    enabledSites,
    currentId: context.ids.myshowsId,
    showMissingLinks,
    language,
  });
}

async function processCrunchyrollPage(pathname: string, forceRefresh: boolean): Promise<void> {
  if (!parseCrunchyrollPath(pathname)) {
    clearWatchCompanionLinks(document);
    lastProcessedSignature = null;
    lastResultForSignature = null;
    return;
  }

  const [enabledSites, showMissingLinks, language] = await Promise.all([
    ensureEnabledSites(),
    ensureShowMissingLinks(),
    ensureLanguage(),
  ]);
  if (
    !enabledSites ||
    showMissingLinks === null ||
    !language ||
    isDisposed ||
    window.location.pathname !== pathname
  ) {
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

  const renderSignature = withRenderSignature(context.signature, showMissingLinks, language);

  if (!forceRefresh && context.signature === lastProcessedSignature && lastResultForSignature) {
    if (!hasRenderedCrunchyrollSignature(context.target, renderSignature)) {
      renderCrunchyrollWatchCompanionLinks(context.target, lastResultForSignature, {
        searchTitle: context.searchTitle,
        signature: renderSignature,
        enabledSites,
        currentId: context.seriesId,
        showMissingLinks,
        language,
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
    signature: renderSignature,
    enabledSites,
    currentId: context.seriesId,
    showMissingLinks,
    language,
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

  const [enabledSites, showMissingLinks, language] = await Promise.all([
    ensureEnabledSites(),
    ensureShowMissingLinks(),
    ensureLanguage(),
  ]);
  if (
    !enabledSites ||
    showMissingLinks === null ||
    !language ||
    isDisposed ||
    window.location.pathname !== pathname
  ) {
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

  const renderSignature = withRenderSignature(context.signature, showMissingLinks, language);

  if (!forceRefresh && context.signature === lastProcessedSignature && lastResultForSignature) {
    if (!hasRenderedDisneyPlusSignature(context.target, renderSignature)) {
      renderDisneyPlusWatchCompanionLinks(context.target, lastResultForSignature, {
        isAnime: context.isAnime,
        searchTitle: context.searchTitle,
        signature: renderSignature,
        enabledSites,
        currentId: context.currentId,
        showMissingLinks,
        language,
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
    signature: renderSignature,
    enabledSites,
    currentId: context.currentId,
    showMissingLinks,
    language,
  });
}

async function processImdbPage(pathname: string, forceRefresh: boolean): Promise<void> {
  if (!parseImdbPath(pathname)) {
    clearWatchCompanionLinks(document);
    lastProcessedSignature = null;
    lastResultForSignature = null;
    return;
  }

  const [enabledSites, showMissingLinks, language] = await Promise.all([
    ensureEnabledSites(),
    ensureShowMissingLinks(),
    ensureLanguage(),
  ]);
  if (
    !enabledSites ||
    showMissingLinks === null ||
    !language ||
    isDisposed ||
    window.location.pathname !== pathname
  ) {
    return;
  }

  const hostSites = getSitesForHost(enabledSites, 'imdb');
  if (hostSites.length === 0) {
    requestSeq++;
    clearWatchCompanionLinks(document);
    lastProcessedSignature = null;
    lastResultForSignature = null;
    return;
  }

  const context = extractImdbPageContext(document, pathname, enabledSites);
  if (!context) {
    return;
  }

  const renderSignature = withRenderSignature(context.signature, showMissingLinks, language);

  if (!forceRefresh && context.signature === lastProcessedSignature && lastResultForSignature) {
    if (!hasRenderedImdbSignature(context.target, renderSignature)) {
      renderImdbWatchCompanionLinks(context.target, lastResultForSignature, {
        isAnime: context.isAnime,
        searchTitle: context.searchTitle,
        signature: renderSignature,
        enabledSites,
        currentId: context.imdbId,
        showMissingLinks,
        language,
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
    findImdbInjectionTarget(document) ??
    (context.target.element.isConnected ? context.target : null);
  if (!activeTarget) {
    return;
  }

  lastResultForSignature = response.data;
  renderImdbWatchCompanionLinks(activeTarget, response.data, {
    isAnime: context.isAnime,
    searchTitle: context.searchTitle,
    signature: renderSignature,
    enabledSites,
    currentId: context.imdbId,
    showMissingLinks,
    language,
  });
}

async function processKinopoiskPage(pathname: string, forceRefresh: boolean): Promise<void> {
  if (!parseKinopoiskPath(pathname)) {
    clearWatchCompanionLinks(document);
    lastProcessedSignature = null;
    lastResultForSignature = null;
    return;
  }

  const [enabledSites, showMissingLinks, language] = await Promise.all([
    ensureEnabledSites(),
    ensureShowMissingLinks(),
    ensureLanguage(),
  ]);
  if (
    !enabledSites ||
    showMissingLinks === null ||
    !language ||
    isDisposed ||
    window.location.pathname !== pathname
  ) {
    return;
  }

  const hostSites = getSitesForHost(enabledSites, 'kinopoisk');
  if (hostSites.length === 0) {
    requestSeq++;
    clearWatchCompanionLinks(document);
    lastProcessedSignature = null;
    lastResultForSignature = null;
    return;
  }

  const context = extractKinopoiskPageContext(document, pathname, enabledSites);
  if (!context) {
    return;
  }

  const renderSignature = withRenderSignature(context.signature, showMissingLinks, language);

  if (!forceRefresh && context.signature === lastProcessedSignature && lastResultForSignature) {
    if (!hasRenderedKinopoiskSignature(context.target, renderSignature)) {
      renderKinopoiskWatchCompanionLinks(context.target, lastResultForSignature, {
        isAnime: context.isAnime,
        searchTitle: context.searchTitle,
        signature: renderSignature,
        enabledSites,
        currentId: context.kinopoiskId,
        showMissingLinks,
        language,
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
    findKinopoiskInjectionTarget(document) ??
    (context.target.element.isConnected ? context.target : null);
  if (!activeTarget) {
    return;
  }

  lastResultForSignature = response.data;
  renderKinopoiskWatchCompanionLinks(activeTarget, response.data, {
    isAnime: context.isAnime,
    searchTitle: context.searchTitle,
    signature: renderSignature,
    enabledSites,
    currentId: context.kinopoiskId,
    showMissingLinks,
    language,
  });
}

async function processTmdbPage(pathname: string, forceRefresh: boolean): Promise<void> {
  if (!parseTmdbPath(pathname)) {
    clearWatchCompanionLinks(document);
    lastProcessedSignature = null;
    lastResultForSignature = null;
    return;
  }

  const [enabledSites, showMissingLinks, language] = await Promise.all([
    ensureEnabledSites(),
    ensureShowMissingLinks(),
    ensureLanguage(),
  ]);
  if (
    !enabledSites ||
    showMissingLinks === null ||
    !language ||
    isDisposed ||
    window.location.pathname !== pathname
  ) {
    return;
  }

  const hostSites = getSitesForHost(enabledSites, 'tmdb');
  if (hostSites.length === 0) {
    requestSeq++;
    clearWatchCompanionLinks(document);
    lastProcessedSignature = null;
    lastResultForSignature = null;
    return;
  }

  const context = extractTmdbPageContext(document, pathname, enabledSites);
  if (!context) {
    return;
  }

  const renderSignature = withRenderSignature(context.signature, showMissingLinks, language);

  if (!forceRefresh && context.signature === lastProcessedSignature && lastResultForSignature) {
    if (!hasRenderedTmdbSignature(context.target, renderSignature)) {
      renderTmdbWatchCompanionLinks(context.target, lastResultForSignature, {
        isAnime: context.isAnime,
        searchTitle: context.searchTitle,
        signature: renderSignature,
        enabledSites,
        currentId: context.tmdbId,
        showMissingLinks,
        language,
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
    findTmdbInjectionTarget(document) ??
    (context.target.element.isConnected ? context.target : null);
  if (!activeTarget) {
    return;
  }

  lastResultForSignature = response.data;
  renderTmdbWatchCompanionLinks(activeTarget, response.data, {
    isAnime: context.isAnime,
    searchTitle: context.searchTitle,
    signature: renderSignature,
    enabledSites,
    currentId: context.tmdbId,
    showMissingLinks,
    language,
  });
}

async function processTraktPage(pathname: string, forceRefresh: boolean): Promise<void> {
  if (!parseTraktPath(pathname)) {
    clearWatchCompanionLinks(document);
    lastProcessedSignature = null;
    lastResultForSignature = null;
    return;
  }

  const [enabledSites, showMissingLinks, language] = await Promise.all([
    ensureEnabledSites(),
    ensureShowMissingLinks(),
    ensureLanguage(),
  ]);
  if (
    !enabledSites ||
    showMissingLinks === null ||
    !language ||
    isDisposed ||
    window.location.pathname !== pathname
  ) {
    return;
  }

  const hostSites = getSitesForHost(enabledSites, 'trakt');
  if (hostSites.length === 0) {
    requestSeq++;
    clearWatchCompanionLinks(document);
    lastProcessedSignature = null;
    lastResultForSignature = null;
    return;
  }

  const context = extractTraktPageContext(document, pathname, enabledSites);
  if (!context) {
    return;
  }

  const renderSignature = withRenderSignature(context.signature, showMissingLinks, language);

  if (!forceRefresh && context.signature === lastProcessedSignature && lastResultForSignature) {
    if (!hasRenderedTraktSignature(context.target, renderSignature)) {
      renderTraktWatchCompanionLinks(context.target, lastResultForSignature, {
        isAnime: context.isAnime,
        searchTitle: context.searchTitle,
        signature: renderSignature,
        enabledSites,
        currentId: context.traktId,
        currentMovieId: context.traktMovieId,
        showMissingLinks,
        language,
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
    findTraktInjectionTarget(document) ??
    (context.target.element.isConnected ? context.target : null);
  if (!activeTarget) {
    return;
  }

  lastResultForSignature = response.data;
  renderTraktWatchCompanionLinks(activeTarget, response.data, {
    isAnime: context.isAnime,
    searchTitle: context.searchTitle,
    signature: renderSignature,
    enabledSites,
    currentId: context.traktId,
    currentMovieId: context.traktMovieId,
    showMissingLinks,
    language,
  });
}

async function processLetterboxdPage(pathname: string, forceRefresh: boolean): Promise<void> {
  if (!parseLetterboxdPath(pathname)) {
    clearWatchCompanionLinks(document);
    lastProcessedSignature = null;
    lastResultForSignature = null;
    return;
  }

  const [enabledSites, showMissingLinks, language] = await Promise.all([
    ensureEnabledSites(),
    ensureShowMissingLinks(),
    ensureLanguage(),
  ]);
  if (
    !enabledSites ||
    showMissingLinks === null ||
    !language ||
    isDisposed ||
    window.location.pathname !== pathname
  ) {
    return;
  }

  const hostSites = getSitesForHost(enabledSites, 'letterboxd');
  if (hostSites.length === 0) {
    requestSeq++;
    clearWatchCompanionLinks(document);
    lastProcessedSignature = null;
    lastResultForSignature = null;
    return;
  }

  const context = extractLetterboxdPageContext(document, pathname, enabledSites);
  if (!context) {
    return;
  }

  const renderSignature = withRenderSignature(context.signature, showMissingLinks, language);

  if (!forceRefresh && context.signature === lastProcessedSignature && lastResultForSignature) {
    if (!hasRenderedLetterboxdSignature(context.target, renderSignature)) {
      renderLetterboxdWatchCompanionLinks(context.target, lastResultForSignature, {
        isAnime: context.isAnime,
        searchTitle: context.searchTitle,
        signature: renderSignature,
        enabledSites,
        currentId: context.filmSlug,
        showMissingLinks,
        language,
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
    findLetterboxdInjectionTarget(document) ??
    (context.target.element.isConnected ? context.target : null);
  if (!activeTarget) {
    return;
  }

  lastResultForSignature = response.data;
  renderLetterboxdWatchCompanionLinks(activeTarget, response.data, {
    isAnime: context.isAnime,
    searchTitle: context.searchTitle,
    signature: renderSignature,
    enabledSites,
    currentId: context.filmSlug,
    showMissingLinks,
    language,
  });
}

async function processRottenTomatoesPage(pathname: string, forceRefresh: boolean): Promise<void> {
  if (!parseRottenTomatoesPath(pathname)) {
    clearWatchCompanionLinks(document);
    lastProcessedSignature = null;
    lastResultForSignature = null;
    return;
  }

  const [enabledSites, showMissingLinks, language] = await Promise.all([
    ensureEnabledSites(),
    ensureShowMissingLinks(),
    ensureLanguage(),
  ]);
  if (
    !enabledSites ||
    showMissingLinks === null ||
    !language ||
    isDisposed ||
    window.location.pathname !== pathname
  ) {
    return;
  }

  const hostSites = getSitesForHost(enabledSites, 'rottentomatoes');
  if (hostSites.length === 0) {
    requestSeq++;
    clearWatchCompanionLinks(document);
    lastProcessedSignature = null;
    lastResultForSignature = null;
    return;
  }

  const context = extractRottenTomatoesPageContext(document, pathname, enabledSites);
  if (!context) {
    return;
  }

  const renderSignature = withRenderSignature(context.signature, showMissingLinks, language);

  if (!forceRefresh && context.signature === lastProcessedSignature && lastResultForSignature) {
    if (!hasRenderedRottenTomatoesSignature(context.target, renderSignature)) {
      renderRottenTomatoesWatchCompanionLinks(context.target, lastResultForSignature, {
        isAnime: context.isAnime,
        searchTitle: context.searchTitle,
        signature: renderSignature,
        enabledSites,
        currentId: context.rottenTomatoesId,
        showMissingLinks,
        language,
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
    findRottenTomatoesInjectionTarget(document) ??
    (context.target.element.isConnected ? context.target : null);
  if (!activeTarget) {
    return;
  }

  lastResultForSignature = response.data;
  renderRottenTomatoesWatchCompanionLinks(activeTarget, response.data, {
    isAnime: context.isAnime,
    searchTitle: context.searchTitle,
    signature: renderSignature,
    enabledSites,
    currentId: context.rottenTomatoesId,
    showMissingLinks,
    language,
  });
}

async function processMetacriticPage(pathname: string, forceRefresh: boolean): Promise<void> {
  if (!parseMetacriticPath(pathname)) {
    clearWatchCompanionLinks(document);
    lastProcessedSignature = null;
    lastResultForSignature = null;
    return;
  }

  const [enabledSites, showMissingLinks, language] = await Promise.all([
    ensureEnabledSites(),
    ensureShowMissingLinks(),
    ensureLanguage(),
  ]);
  if (
    !enabledSites ||
    showMissingLinks === null ||
    !language ||
    isDisposed ||
    window.location.pathname !== pathname
  ) {
    return;
  }

  const hostSites = getSitesForHost(enabledSites, 'metacritic');
  if (hostSites.length === 0) {
    requestSeq++;
    clearWatchCompanionLinks(document);
    lastProcessedSignature = null;
    lastResultForSignature = null;
    return;
  }

  const context = extractMetacriticPageContext(document, pathname, enabledSites);
  if (!context) {
    return;
  }

  const renderSignature = withRenderSignature(context.signature, showMissingLinks, language);

  if (!forceRefresh && context.signature === lastProcessedSignature && lastResultForSignature) {
    if (!hasRenderedMetacriticSignature(context.target, renderSignature)) {
      renderMetacriticWatchCompanionLinks(context.target, lastResultForSignature, {
        isAnime: context.isAnime,
        searchTitle: context.searchTitle,
        signature: renderSignature,
        enabledSites,
        currentId: context.metacriticId,
        showMissingLinks,
        language,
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
    findMetacriticInjectionTarget(document) ??
    (context.target.element.isConnected ? context.target : null);
  if (!activeTarget) {
    return;
  }

  lastResultForSignature = response.data;
  renderMetacriticWatchCompanionLinks(activeTarget, response.data, {
    isAnime: context.isAnime,
    searchTitle: context.searchTitle,
    signature: renderSignature,
    enabledSites,
    currentId: context.metacriticId,
    showMissingLinks,
    language,
  });
}

async function processTvGuidePage(pathname: string, forceRefresh: boolean): Promise<void> {
  if (!parseTvGuidePath(pathname)) {
    clearWatchCompanionLinks(document);
    lastProcessedSignature = null;
    lastResultForSignature = null;
    return;
  }

  const [enabledSites, showMissingLinks, language] = await Promise.all([
    ensureEnabledSites(),
    ensureShowMissingLinks(),
    ensureLanguage(),
  ]);
  if (
    !enabledSites ||
    showMissingLinks === null ||
    !language ||
    isDisposed ||
    window.location.pathname !== pathname
  ) {
    return;
  }

  const hostSites = getSitesForHost(enabledSites, 'tvguide');
  if (hostSites.length === 0) {
    requestSeq++;
    clearWatchCompanionLinks(document);
    lastProcessedSignature = null;
    lastResultForSignature = null;
    return;
  }

  const context = extractTvGuidePageContext(document, pathname, enabledSites);
  if (!context) {
    return;
  }

  const renderSignature = withRenderSignature(context.signature, showMissingLinks, language);

  if (!forceRefresh && context.signature === lastProcessedSignature && lastResultForSignature) {
    if (!hasRenderedTvGuideSignature(context.target, renderSignature)) {
      renderTvGuideWatchCompanionLinks(context.target, lastResultForSignature, {
        kind: context.kind,
        isAnime: context.isAnime,
        searchTitle: context.searchTitle,
        signature: renderSignature,
        enabledSites,
        currentId: context.tvGuideId,
        showMissingLinks,
        language,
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
    findTvGuideInjectionTarget(document) ??
    (context.target.element.isConnected ? context.target : null);
  if (!activeTarget) {
    return;
  }

  lastResultForSignature = response.data;
  renderTvGuideWatchCompanionLinks(activeTarget, response.data, {
    kind: context.kind,
    isAnime: context.isAnime,
    searchTitle: context.searchTitle,
    signature: renderSignature,
    enabledSites,
    currentId: context.tvGuideId,
    showMissingLinks,
    language,
  });
}

async function processTvmazePage(pathname: string, forceRefresh: boolean): Promise<void> {
  const parsedPath = parseTvmazePath(pathname);
  if (!parsedPath) {
    clearWatchCompanionLinks(document);
    lastProcessedSignature = null;
    lastResultForSignature = null;
    lastParentResultForSignature = null;
    return;
  }

  const [enabledSites, showMissingLinks, language] = await Promise.all([
    ensureEnabledSites(),
    ensureShowMissingLinks(),
    ensureLanguage(),
  ]);
  if (
    !enabledSites ||
    showMissingLinks === null ||
    !language ||
    isDisposed ||
    window.location.pathname !== pathname
  ) {
    return;
  }

  const hostSites = getSitesForHost(enabledSites, 'tvmaze').filter((site) =>
    isSiteSupportedForEntityKind(site, parsedPath.entityKind),
  );
  if (hostSites.length === 0) {
    requestSeq++;
    clearWatchCompanionLinks(document);
    lastProcessedSignature = null;
    lastResultForSignature = null;
    lastParentResultForSignature = null;
    return;
  }

  const context = extractTvmazePageContext(document, pathname, enabledSites);
  if (!context) {
    return;
  }

  const renderSignature = withRenderSignature(context.signature, showMissingLinks, language);

  if (!forceRefresh && context.signature === lastProcessedSignature && lastResultForSignature) {
    if (!hasRenderedTvmazeSignature(context.target, renderSignature)) {
      renderTvmazeWatchCompanionLinks(context.target, lastResultForSignature, {
        entityKind: context.entityKind,
        seasonNumber: context.seasonNumber,
        episodePosition: context.episodePosition,
        parentSeriesResult: lastParentResultForSignature,
        isAnime: context.isAnime,
        isDark: context.isDark,
        searchTitle: context.searchTitle,
        signature: renderSignature,
        enabledSites,
        currentId: context.tvmazeId,
        showMissingLinks,
        language,
      });
    }
    return;
  }

  const token = ++requestSeq;
  lastProcessedSignature = context.signature;
  lastResultForSignature = null;
  lastParentResultForSignature = null;

  const needsParentSeriesLookup =
    Boolean(context.parentShowId) &&
    ((context.kind === 'season' &&
      Boolean(context.seasonNumber) &&
      hostSites.some(
        (site) =>
          site === 'tmdb' ||
          site === 'trakt' ||
          site === 'rottentomatoes' ||
          site === 'metacritic',
      )) ||
      (context.kind === 'episode' &&
        Boolean(context.episodePosition) &&
        hostSites.some(
          (site) =>
            site === 'kinopoisk' ||
            site === 'tmdb' ||
            site === 'trakt' ||
            site === 'rottentomatoes',
        )));

  const [response, parentResponse] = await Promise.all([
    requestLookup(context.ids, forceRefresh),
    needsParentSeriesLookup && context.parentShowId
      ? requestLookup({ entityKind: 'title', tvmazeShowId: context.parentShowId }, forceRefresh)
      : Promise.resolve(null),
  ]);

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
    findTvmazeInjectionTarget(document, context.kind) ??
    (context.target.element.isConnected ? context.target : null);
  if (!activeTarget) {
    return;
  }

  const parentSeriesResult = parentResponse?.ok ? parentResponse.data : null;
  lastResultForSignature = response.data;
  lastParentResultForSignature = parentSeriesResult;
  renderTvmazeWatchCompanionLinks(activeTarget, response.data, {
    entityKind: context.entityKind,
    seasonNumber: context.seasonNumber,
    episodePosition: context.episodePosition,
    parentSeriesResult,
    isAnime: context.isAnime,
    isDark: context.isDark,
    searchTitle: context.searchTitle,
    signature: renderSignature,
    enabledSites,
    currentId: context.tvmazeId,
    showMissingLinks,
    language,
  });
}

async function processOkkoPage(pathname: string, forceRefresh: boolean): Promise<void> {
  const parsedPath = parseOkkoPath(pathname);
  if (!parsedPath) {
    clearWatchCompanionLinks(document);
    lastProcessedSignature = null;
    lastResultForSignature = null;
    return;
  }

  const [enabledSites, showMissingLinks, language] = await Promise.all([
    ensureEnabledSites(),
    ensureShowMissingLinks(),
    ensureLanguage(),
  ]);
  if (
    !enabledSites ||
    showMissingLinks === null ||
    !language ||
    isDisposed ||
    window.location.pathname !== pathname
  ) {
    return;
  }

  const context = extractOkkoPageContext(document, pathname, enabledSites);
  rememberOkkoMovieContext(document, parsedPath.movieId, context?.searchTitle);

  const hostSites = getSitesForHost(enabledSites, 'okko');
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

  const renderSignature = withRenderSignature(context.signature, showMissingLinks, language);

  if (!forceRefresh && context.signature === lastProcessedSignature && lastResultForSignature) {
    if (!hasRenderedOkkoSignature(context.target, renderSignature)) {
      renderOkkoWatchCompanionLinks(context.target, lastResultForSignature, {
        isAnime: context.isAnime,
        searchTitle: context.searchTitle,
        signature: renderSignature,
        enabledSites,
        currentId: context.movieId,
        showMissingLinks,
        language,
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
    findOkkoInjectionTarget(document) ??
    (context.target.element.isConnected ? context.target : null);
  if (!activeTarget) {
    return;
  }

  lastResultForSignature = response.data;
  renderOkkoWatchCompanionLinks(activeTarget, response.data, {
    isAnime: context.isAnime,
    searchTitle: context.searchTitle,
    signature: renderSignature,
    enabledSites,
    currentId: context.movieId,
    showMissingLinks,
    language,
  });
}

async function processPlexPage(routeKey: string, forceRefresh: boolean): Promise<void> {
  const currentUrl = new URL(window.location.href);
  const parsed = parsePlexDetailsUrl(currentUrl);
  if (!parsed) {
    clearWatchCompanionLinks(document);
    lastProcessedSignature = null;
    lastResultForSignature = null;
    return;
  }

  const [enabledSites, showMissingLinks, language] = await Promise.all([
    ensureEnabledSites(),
    ensureShowMissingLinks(),
    ensureLanguage(),
  ]);
  if (
    !enabledSites ||
    showMissingLinks === null ||
    !language ||
    isDisposed ||
    getCurrentRouteKey() !== routeKey
  ) {
    return;
  }

  const bridgeMeta =
    parsed.surface === 'watch'
      ? getPlexBridgeMetadataForPage(currentUrl.pathname, parsed.slug)
      : null;

  const context = extractPlexPageContext(
    document,
    currentUrl,
    enabledSites,
    bridgeMeta
      ? {
          plexId: bridgeMeta.plexId,
          ...(bridgeMeta.plexParentId ? { plexParentId: bridgeMeta.plexParentId } : {}),
        }
      : undefined,
  );

  if (parsed.surface === 'watch' && !context?.plexId) {
    requestPlexBridgeMetadata(currentUrl.pathname);
  }

  if (context?.plexId && context.kind === 'movie') {
    rememberPlexMovieContext(document, currentUrl, {
      plexId: context.plexId,
      ...(context.slug ? { slug: context.slug } : {}),
      title: context.searchTitle,
      isMovie: true,
    });
  }

  const hostSites = getSitesForHost(enabledSites, 'plex');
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

  const renderSignature = withRenderSignature(context.signature, showMissingLinks, language);

  if (!forceRefresh && context.signature === lastProcessedSignature && lastResultForSignature) {
    if (!hasRenderedPlexSignature(context.target, renderSignature)) {
      renderPlexWatchCompanionLinks(context.target, lastResultForSignature, {
        isAnime: context.isAnime,
        searchTitle: context.searchTitle,
        signature: renderSignature,
        enabledSites,
        currentId: context.plexId,
        parentId: context.plexParentId,
        showMissingLinks,
        language,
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

  if (getCurrentRouteKey() !== routeKey) {
    return;
  }

  const activeTarget =
    findPlexInjectionTarget(document, context.surface) ??
    (context.target.element.isConnected ? context.target : null);
  if (!activeTarget) {
    return;
  }

  lastResultForSignature = response.data;
  renderPlexWatchCompanionLinks(activeTarget, response.data, {
    isAnime: context.isAnime,
    searchTitle: context.searchTitle,
    signature: renderSignature,
    enabledSites,
    currentId: context.plexId,
    parentId: context.plexParentId,
    showMissingLinks,
    language,
  });
}

async function processCurrentPage(forceRefresh = false): Promise<void> {
  if (isDisposed || !isExtensionContextValid()) {
    teardown();
    return;
  }

  const pathname = window.location.pathname;
  const routeKey = getCurrentRouteKey();

  if (routeKey !== lastRouteKey) {
    const prevRouteKey = lastRouteKey;
    lastRouteKey = routeKey;
    lastProcessedSignature = null;
    lastResultForSignature = null;
    lastParentResultForSignature = null;
    requestSeq++;
    clearWatchCompanionLinks(document);
    emitDebugLog('route_change', { from: prevRouteKey, to: routeKey });
  }

  if (isCrunchyrollHostname(window.location.hostname)) {
    await processCrunchyrollPage(pathname, forceRefresh);
  } else if (isDisneyPlusHostname(window.location.hostname)) {
    await processDisneyPlusPage(pathname, forceRefresh);
  } else if (isOkkoHostname(window.location.hostname)) {
    await processOkkoPage(pathname, forceRefresh);
  } else if (isPlexHostname(window.location.hostname)) {
    await processPlexPage(routeKey, forceRefresh);
  } else if (isImdbHostname(window.location.hostname)) {
    await processImdbPage(pathname, forceRefresh);
  } else if (isKinopoiskHostname(window.location.hostname)) {
    await processKinopoiskPage(pathname, forceRefresh);
  } else if (isTmdbHostname(window.location.hostname)) {
    await processTmdbPage(pathname, forceRefresh);
  } else if (isTraktHostname(window.location.hostname)) {
    await processTraktPage(pathname, forceRefresh);
  } else if (isLetterboxdHostname(window.location.hostname)) {
    await processLetterboxdPage(pathname, forceRefresh);
  } else if (isRottenTomatoesHostname(window.location.hostname)) {
    await processRottenTomatoesPage(pathname, forceRefresh);
  } else if (isMetacriticHostname(window.location.hostname)) {
    await processMetacriticPage(pathname, forceRefresh);
  } else if (isTvGuideHostname(window.location.hostname)) {
    await processTvGuidePage(pathname, forceRefresh);
  } else if (isTvmazeHostname(window.location.hostname)) {
    await processTvmazePage(pathname, forceRefresh);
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

  void (async () => {
    try {
      debugEnabled = await getDebugModeEnabled();
    } catch {
      debugEnabled = DEFAULT_DEBUG_MODE_ENABLED;
    }
  })();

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
  } else if (isPlexWatchHostname(window.location.hostname)) {
    window.addEventListener('message', handleBridgeMessage);
    window.postMessage(
      { source: PLEX_BRIDGE_SOURCE, type: 'REQUEST_BUFFERED_METADATA' },
      window.location.origin,
    );
  } else if (isTraktHostname(window.location.hostname)) {
    window.addEventListener('message', handleBridgeMessage);
    window.postMessage(
      { source: TRAKT_BRIDGE_SOURCE, type: 'REQUEST_BUFFERED_METADATA' },
      window.location.origin,
    );
  }

  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (isDisposed || !isExtensionContextValid()) {
      teardown();
      return;
    }
    if (areaName !== 'local') return;

    const debugChange = changes[DEBUG_MODE_STORAGE_KEY];
    if (debugChange) {
      debugEnabled = Boolean(debugChange.newValue);
    }

    const change = changes[SETTINGS_STORAGE_KEY];
    const missingLinksChange = changes[SHOW_MISSING_LINKS_STORAGE_KEY];
    const languageChange = changes[LANGUAGE_STORAGE_KEY];
    if (!change && !missingLinksChange && !languageChange) return;

    if (change) {
      enabledSitesCache = normalizeEnabledSites(change.newValue);
    }
    if (missingLinksChange) {
      showMissingLinksCache =
        typeof missingLinksChange.newValue === 'boolean'
          ? missingLinksChange.newValue
          : DEFAULT_SHOW_MISSING_LINKS;
    }
    if (languageChange) {
      languageCache =
        typeof languageChange.newValue === 'string'
          ? normalizeLanguage(languageChange.newValue)
          : detectBrowserLanguage();
    }
    void processCurrentPage(false);
  });

  chrome.runtime.onMessage.addListener(
    (
      message: { type?: string; results?: TrackerSyncResult[]; targetUrl?: string },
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
          const resolvedUrl =
            typeof message.targetUrl === 'string' && message.targetUrl
              ? new URL(message.targetUrl, window.location.href)
              : new URL(window.location.href);
          const context = extractCurrentWatchEpisode(document, resolvedUrl);
          emitDebugLog('watch_context', {
            targetUrl: message.targetUrl ?? null,
            currentHref: window.location.href,
            resolvedPathname: resolvedUrl.pathname,
            found: Boolean(context),
            ...(context
              ? {
                  episodeKey: context.episodeKey,
                  seriesTitle: context.seriesTitle ?? null,
                  s: context.seasonNumber ?? null,
                  e: context.episodeNumber ?? null,
                  title: context.title ?? null,
                  expectedDur: context.expectedDurationSeconds ?? null,
                  seriesIds: context.seriesIds,
                }
              : {}),
          });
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
          const results = message.results;
          void (async () => {
            const language = (await ensureLanguage()) ?? detectBrowserLanguage();
            if (!isDisposed) {
              showTrackSyncToast(results, { language });
            }
          })();
        }
        sendResponse({ ok: true });
        return false;
      }
      return false;
    },
  );
}

init();
