import {
  computeTitleSimilarity,
  parseAirDate,
  parseEpisodeHeading,
} from '../../shared/episode-matcher.ts';
import type { ExternalIds, WatchedEpisodeInfo } from '../../shared/types.ts';
import {
  cleanDisneyPlusDocumentTitle,
  isDisneyPlusHostname,
  parseDisneyPlusPath,
} from '../disneyplus.ts';
import type { CinemaWatchAdapter } from './types.ts';

export const DISNEYPLUS_BRIDGE_SOURCE = 'watchcompanion-disneyplus-bridge';

const SESSION_PLAY_MAP_KEY = 'wc_dp_play_map:v1';
const SESSION_RECENT_BROWSE_KEY = 'wc_dp_recent_browse:v1';
const MAX_CACHED_PLAY_ENTRIES = 200;
const RECENT_BROWSE_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours

export interface ParsedDisneyPlusPlayPath {
  playId: string;
  locale?: string;
}

export interface DisneyPlusPlayMetadata {
  playId: string;
  entityId?: string;
  legacySeriesId?: string;
  seriesTitle?: string;
  seasonNumber?: number;
  episodeNumber?: number;
  title?: string;
  airDate?: string;
  durationSeconds?: number;
  isSpecial?: boolean;
  updatedAt?: number;
}

interface RecentBrowseEntity {
  entityId: string;
  legacySeriesId?: string;
  seriesTitle?: string;
  visitedAt: number;
}

interface DomPlaySnapshot {
  entityId?: string;
  seriesTitle?: string;
  seasonNumber?: number | null;
  episodeNumber?: number | null;
  title?: string | null;
  airDate?: string | null;
  isSpecial?: boolean;
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ENTITY_ID_PATTERN = /\b(entity-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\b/i;
const LEGACY_SERIES_ID_PATTERN = /^[A-Za-z0-9_-]{6,64}$/;

const TITLE_FIELD_SELECTORS = [
  '.title-field',
  '[data-testid="title-field"]',
  '[data-testid*="title-field"]',
  '[data-qa="title-field"]',
  '[class*="title-field"]',
  '[data-testid="player-title"]',
  '[data-testid="playback-title"]',
];

const SUBTITLE_FIELD_SELECTORS = [
  '.subtitle-field',
  '[data-testid="subtitle-field"]',
  '[data-testid*="subtitle-field"]',
  '[data-qa="subtitle-field"]',
  '[class*="subtitle-field"]',
  '[data-testid="player-subtitle"]',
  '[data-testid="playback-subtitle"]',
];

const SERIES_LINK_SELECTORS = [
  'a[href*="/browse/entity-"]',
  'a[href*="/series/"]',
];

const playMetadataCache = new Map<string, DisneyPlusPlayMetadata>();
const domSnapshotCache = new Map<string, DomPlaySnapshot>();
let recentBrowseCache: RecentBrowseEntity | null = null;
let sessionHydrated = false;

export function parseDisneyPlusPlayPath(pathname: string): ParsedDisneyPlusPlayPath | null {
  const match = pathname.match(
    /^(?:\/([a-z]{2}(?:-[a-z0-9]{2,4})?))?\/play\/([a-z0-9-]+)\/?$/i,
  );
  if (!match?.[2]) {
    return null;
  }

  const locale = match[1]?.toLowerCase();
  return {
    playId: match[2].toLowerCase(),
    ...(locale ? { locale } : {}),
  };
}

function safeReadSessionStorage<T>(key: string): T | null {
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) return null;
    const raw = window.sessionStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function safeWriteSessionStorage(key: string, value: unknown): void {
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) return;
    window.sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Non-fatal in private mode or quota overflow.
  }
}

function hydrateFromSession(): void {
  if (sessionHydrated) return;
  sessionHydrated = true;

  const savedPlayMap = safeReadSessionStorage<DisneyPlusPlayMetadata[]>(SESSION_PLAY_MAP_KEY);
  if (Array.isArray(savedPlayMap)) {
    for (const item of savedPlayMap) {
      if (item && typeof item.playId === 'string' && item.playId.trim()) {
        mergePlayMetadata(item);
      }
    }
  }

  const savedRecent = safeReadSessionStorage<RecentBrowseEntity>(SESSION_RECENT_BROWSE_KEY);
  if (
    savedRecent &&
    typeof savedRecent.entityId === 'string' &&
    /^entity-[a-z0-9-]+$/i.test(savedRecent.entityId) &&
    typeof savedRecent.visitedAt === 'number'
  ) {
    recentBrowseCache = savedRecent;
  }
}

function persistPlayCache(): void {
  const entries = Array.from(playMetadataCache.values())
    .sort((a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0))
    .slice(0, MAX_CACHED_PLAY_ENTRIES);

  if (playMetadataCache.size > MAX_CACHED_PLAY_ENTRIES) {
    playMetadataCache.clear();
    for (const entry of entries) {
      playMetadataCache.set(entry.playId, entry);
    }
  }

  safeWriteSessionStorage(SESSION_PLAY_MAP_KEY, entries);
}

function mergePlayMetadata(incoming: DisneyPlusPlayMetadata): void {
  const playId = incoming.playId.trim().toLowerCase();
  if (!playId) return;

  const existing = playMetadataCache.get(playId);
  const merged: DisneyPlusPlayMetadata = {
    ...(existing ?? {}),
    playId,
    ...(incoming.entityId ? { entityId: incoming.entityId.toLowerCase() } : {}),
    ...(incoming.legacySeriesId ? { legacySeriesId: incoming.legacySeriesId } : {}),
    ...(incoming.seriesTitle ? { seriesTitle: incoming.seriesTitle } : {}),
    ...(incoming.seasonNumber !== undefined ? { seasonNumber: incoming.seasonNumber } : {}),
    ...(incoming.episodeNumber !== undefined ? { episodeNumber: incoming.episodeNumber } : {}),
    ...(incoming.title ? { title: incoming.title } : {}),
    ...(incoming.airDate ? { airDate: incoming.airDate } : {}),
    ...(incoming.durationSeconds !== undefined ? { durationSeconds: incoming.durationSeconds } : {}),
    ...(incoming.isSpecial !== undefined ? { isSpecial: incoming.isSpecial } : {}),
    updatedAt: incoming.updatedAt ?? Date.now(),
  };

  playMetadataCache.set(playId, merged);
}

export function recordDisneyPlusApiMetadata(items: readonly DisneyPlusPlayMetadata[]): void {
  hydrateFromSession();
  if (items.length === 0) return;

  let changed = false;
  for (const item of items) {
    if (!item || typeof item.playId !== 'string' || !item.playId.trim()) continue;
    mergePlayMetadata(item);
    changed = true;
  }

  if (changed) {
    persistPlayCache();
  }
}

export function rememberDisneyPlusBrowseContext(
  doc: Document,
  entityId: string,
  seriesTitle?: string,
  legacySeriesId?: string,
): void {
  hydrateFromSession();

  const normalizedEntityId = entityId.trim().toLowerCase();
  const cleanTitle = seriesTitle?.trim() || undefined;

  if (/^entity-[a-z0-9-]+$/i.test(normalizedEntityId)) {
    const preservedTitle =
      !cleanTitle && recentBrowseCache?.entityId === normalizedEntityId
        ? recentBrowseCache.seriesTitle
        : cleanTitle;
    const preservedLegacy =
      !legacySeriesId && recentBrowseCache?.entityId === normalizedEntityId
        ? recentBrowseCache.legacySeriesId
        : legacySeriesId;

    recentBrowseCache = {
      entityId: normalizedEntityId,
      ...(preservedLegacy ? { legacySeriesId: preservedLegacy } : {}),
      ...(preservedTitle ? { seriesTitle: preservedTitle } : {}),
      visitedAt: Date.now(),
    };
    safeWriteSessionStorage(SESSION_RECENT_BROWSE_KEY, recentBrowseCache);
  }

  // Also scan any episode links (<a href="/play/...">) rendered on the browse page.
  const playLinks = doc.querySelectorAll<HTMLAnchorElement>('a[href*="/play/"]');
  const discovered: DisneyPlusPlayMetadata[] = [];

  for (const link of Array.from(playLinks)) {
    const href = link.getAttribute('href') ?? link.href;
    if (!href) continue;

    let parsedPlay: ParsedDisneyPlusPlayPath | null = null;
    try {
      const resolved = new URL(href, 'https://www.disneyplus.com');
      parsedPlay = parseDisneyPlusPlayPath(resolved.pathname);
    } catch {
      continue;
    }
    if (!parsedPlay) continue;

    const rawText = (link.getAttribute('aria-label') || link.textContent || '')
      .replace(/\s+/g, ' ')
      .trim();
    const isGenericPlayCta =
      /^(?:play|continue|restart|resume|watch|trailer|play next|start watching|смотреть|продолжить|сначала)$/i.test(
        rawText,
      );
    const parsedHeading = rawText && !isGenericPlayCta ? parseEpisodeHeading(rawText) : null;

    discovered.push({
      playId: parsedPlay.playId,
      ...(normalizedEntityId ? { entityId: normalizedEntityId } : {}),
      ...(legacySeriesId ? { legacySeriesId } : {}),
      ...(cleanTitle ? { seriesTitle: cleanTitle } : {}),
      ...(parsedHeading?.seasonNumber ? { seasonNumber: parsedHeading.seasonNumber } : {}),
      ...(parsedHeading?.episodeNumber ? { episodeNumber: parsedHeading.episodeNumber } : {}),
      ...(parsedHeading?.title ? { title: parsedHeading.title } : {}),
      ...(parsedHeading?.isSpecial ? { isSpecial: true } : {}),
    });
  }

  if (discovered.length > 0) {
    recordDisneyPlusApiMetadata(discovered);
  }
}

export function resetDisneyPlusWatchState(): void {
  playMetadataCache.clear();
  domSnapshotCache.clear();
  recentBrowseCache = null;
  sessionHydrated = false;
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      window.sessionStorage.removeItem(SESSION_PLAY_MAP_KEY);
      window.sessionStorage.removeItem(SESSION_RECENT_BROWSE_KEY);
    }
  } catch {
    // Ignore storage errors.
  }
}

function parsePositiveInt(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isInteger(value) && value > 0) {
    return value;
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (/^\d+$/.test(trimmed)) {
      const num = Number(trimmed);
      if (Number.isInteger(num) && num > 0) return num;
    }
  }
  return undefined;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function asNonEmptyString(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.replace(/\s+/g, ' ').trim();
  return trimmed || undefined;
}

function extractEntityIdFromString(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const match = value.match(ENTITY_ID_PATTERN);
  return match?.[1]?.toLowerCase();
}

function extractPlayIdFromString(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  if (UUID_PATTERN.test(trimmed)) {
    return trimmed.toLowerCase();
  }
  const pathMatch = trimmed.match(/\/play\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/i);
  if (pathMatch?.[1]) {
    return pathMatch[1].toLowerCase();
  }
  return undefined;
}

function extractDmcTitle(textObj: Record<string, unknown> | null, group: 'series' | 'program'): string | undefined {
  if (!textObj) return undefined;
  const titleObj = asRecord(textObj.title);
  const fullObj = asRecord(titleObj?.full);
  const groupObj = asRecord(fullObj?.[group]);
  const defaultObj = asRecord(groupObj?.default);
  return asNonEmptyString(defaultObj?.content);
}

function extractEntityIdFromActions(actions: unknown): string | undefined {
  if (!Array.isArray(actions)) return undefined;
  for (const item of actions) {
    const action = asRecord(item);
    if (!action) continue;
    const direct =
      extractEntityIdFromString(action.pageId) ??
      extractEntityIdFromString(action.resourceId) ??
      extractEntityIdFromString(action.entityId) ??
      extractEntityIdFromString(action.deeplink);
    if (direct) return direct;
  }
  return undefined;
}

function extractPlayIdFromActions(actions: unknown): string | undefined {
  if (!Array.isArray(actions)) return undefined;
  for (const item of actions) {
    const action = asRecord(item);
    if (!action) continue;
    const type = typeof action.type === 'string' ? action.type.toLowerCase() : '';
    const isPlaybackAction = !type || type.includes('play') || type.includes('watch');
    if (!isPlaybackAction) continue;

    const candidate =
      extractPlayIdFromString(action.resourceId) ??
      extractPlayIdFromString(action.contentId) ??
      extractPlayIdFromString(action.availId) ??
      extractPlayIdFromString(action.deeplink);
    if (candidate) return candidate;
  }
  return undefined;
}

function extractReleaseDateFromNode(node: Record<string, unknown>, visuals: Record<string, unknown> | null): string | undefined {
  const direct =
    parseAirDate(asNonEmptyString(node.releaseDate)) ??
    parseAirDate(asNonEmptyString(node.originalReleaseDate)) ??
    parseAirDate(asNonEmptyString(node.airDate)) ??
    parseAirDate(asNonEmptyString(visuals?.releaseDate)) ??
    parseAirDate(asNonEmptyString(visuals?.originalReleaseDate));
  if (direct) return direct;

  if (Array.isArray(node.releases)) {
    for (const rel of node.releases) {
      const relObj = asRecord(rel);
      const parsed = parseAirDate(asNonEmptyString(relObj?.releaseDate));
      if (parsed) return parsed;
    }
  }
  return undefined;
}

function parseDurationSecondsValue(raw: unknown, isMillisHint = false): number | undefined {
  if (typeof raw === 'number' && Number.isFinite(raw) && raw > 0) {
    const seconds = isMillisHint || raw > 36_000 ? Math.round(raw / 1000) : Math.round(raw);
    if (seconds >= 60 && seconds <= 36_000) return seconds;
    return undefined;
  }
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (/^\d+$/.test(trimmed)) {
      return parseDurationSecondsValue(Number(trimmed), isMillisHint);
    }
    const hmMatch = trimmed.match(/^(?:(\d+)\s*h\s*)?(\d+)\s*m$/i);
    if (hmMatch) {
      const hours = hmMatch[1] ? Number(hmMatch[1]) : 0;
      const mins = Number(hmMatch[2]);
      const seconds = hours * 3600 + mins * 60;
      if (seconds >= 60 && seconds <= 36_000) return seconds;
    }
  }
  return undefined;
}

function extractDurationSecondsFromNode(
  node: Record<string, unknown>,
  visuals: Record<string, unknown> | null,
): number | undefined {
  const mediaMetadata = asRecord(node.mediaMetadata);
  const metastringParts = asRecord(visuals?.metastringParts);
  const runtimeObj = asRecord(metastringParts?.runtime);

  return (
    parseDurationSecondsValue(node.runtimeMillis, true) ??
    parseDurationSecondsValue(node.durationMs, true) ??
    parseDurationSecondsValue(mediaMetadata?.runtimeMillis, true) ??
    parseDurationSecondsValue(mediaMetadata?.durationMs, true) ??
    parseDurationSecondsValue(visuals?.durationMs, true) ??
    parseDurationSecondsValue(visuals?.runtimeMillis, true) ??
    parseDurationSecondsValue(runtimeObj?.runtimeMs, true) ??
    parseDurationSecondsValue(runtimeObj?.runtimeMillis, true) ??
    parseDurationSecondsValue(metastringParts?.runtime, false) ??
    parseDurationSecondsValue(node.runtimeSeconds, false) ??
    parseDurationSecondsValue(node.durationSeconds, false)
  );
}

function extractSeasonFromContainerLabel(node: Record<string, unknown>, visuals: Record<string, unknown> | null): number | undefined {
  const direct =
    parsePositiveInt(node.seasonNumber) ??
    parsePositiveInt(node.seasonSequenceNumber) ??
    parsePositiveInt(visuals?.seasonNumber);
  if (direct) return direct;

  const label =
    asNonEmptyString(visuals?.name) ??
    asNonEmptyString(visuals?.title) ??
    asNonEmptyString(node.name) ??
    asNonEmptyString(node.title);
  if (label) {
    const match = label.match(/^(?:Season|Сезон|Saison|Temporada|Staffel|Stagione)\s+(\d+)$/i);
    if (match?.[1]) {
      return parsePositiveInt(match[1]);
    }
  }
  return undefined;
}

/**
 * Pure parser for Disney+ BAMGrid JSON responses (Explore v1.x page/set payloads and
 * DMC/playback metadata payloads). Extracts playId -> series/episode metadata mappings.
 */
export function extractDisneyPlusApiMetadata(
  payload: unknown,
  requestUrl?: string,
): DisneyPlusPlayMetadata[] {
  const resultsByPlayId = new Map<string, DisneyPlusPlayMetadata>();
  const urlEntityId = extractEntityIdFromString(requestUrl);
  const urlPlayId = (() => {
    if (!requestUrl) return undefined;
    try {
      const parsed = new URL(requestUrl);
      const paramPlay =
        extractPlayIdFromString(parsed.searchParams.get('contentId')) ??
        extractPlayIdFromString(parsed.searchParams.get('resourceId'));
      if (paramPlay) return paramPlay;
      const segMatch = parsed.pathname.match(
        /\/(?:play|video|content|playback)\/(?:play-)?([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/i,
      );
      return segMatch?.[1]?.toLowerCase();
    } catch {
      return undefined;
    }
  })();

  let visitedNodes = 0;
  const MAX_NODES = 4000;

  interface WalkContext {
    entityId?: string;
    legacySeriesId?: string;
    seriesTitle?: string;
    seasonNumber?: number;
  }

  function recordItem(item: DisneyPlusPlayMetadata): void {
    const key = item.playId.toLowerCase();
    const prev = resultsByPlayId.get(key);
    resultsByPlayId.set(key, {
      ...(prev ?? {}),
      playId: key,
      ...(item.entityId ? { entityId: item.entityId } : {}),
      ...(item.legacySeriesId ? { legacySeriesId: item.legacySeriesId } : {}),
      ...(item.seriesTitle ? { seriesTitle: item.seriesTitle } : {}),
      ...(item.seasonNumber !== undefined ? { seasonNumber: item.seasonNumber } : {}),
      ...(item.episodeNumber !== undefined ? { episodeNumber: item.episodeNumber } : {}),
      ...(item.title ? { title: item.title } : {}),
      ...(item.airDate ? { airDate: item.airDate } : {}),
      ...(item.durationSeconds !== undefined ? { durationSeconds: item.durationSeconds } : {}),
      ...(item.isSpecial !== undefined ? { isSpecial: item.isSpecial } : {}),
    });
  }

  function walk(value: unknown, ctx: WalkContext, depth: number): void {
    if (visitedNodes >= MAX_NODES || depth > 14 || !value || typeof value !== 'object') {
      return;
    }
    visitedNodes++;

    if (Array.isArray(value)) {
      for (const entry of value) {
        walk(entry, ctx, depth + 1);
      }
      return;
    }

    const node = value as Record<string, unknown>;
    const visuals = asRecord(node.visuals);
    const textObj = asRecord(node.text);

    // Determine entity/series context propagated downward.
    const nodeEntityId =
      extractEntityIdFromString(node.parentEntityId) ??
      extractEntityIdFromString(node.seriesEntityId) ??
      extractEntityIdFromString(node.entityId) ??
      extractEntityIdFromString(node.pageId) ??
      extractEntityIdFromString(node.id) ??
      extractEntityIdFromActions(node.actions);

    const rawEncodedSeries = asNonEmptyString(node.encodedSeriesId);
    const nodeLegacySeriesId =
      rawEncodedSeries && LEGACY_SERIES_ID_PATTERN.test(rawEncodedSeries)
        ? rawEncodedSeries
        : undefined;

    const dmcSeriesTitle = extractDmcTitle(textObj, 'series');
    const dmcProgramTitle = extractDmcTitle(textObj, 'program');

    const explicitSeriesTitle =
      asNonEmptyString(node.seriesTitle) ??
      asNonEmptyString(visuals?.seriesTitle) ??
      dmcSeriesTitle;

    // A page/entity container with an entity-* ID often holds the show title in visuals.title.
    const pageLevelSeriesTitle =
      !explicitSeriesTitle &&
      extractEntityIdFromString(node.id) &&
      !node.episodeNumber &&
      !node.episodeSequenceNumber &&
      !visuals?.episodeNumber
        ? (asNonEmptyString(visuals?.title) ?? asNonEmptyString(visuals?.name))
        : undefined;

    const containerSeason = extractSeasonFromContainerLabel(node, visuals);

    const nextCtx: WalkContext = {
      entityId: nodeEntityId ?? ctx.entityId,
      legacySeriesId: nodeLegacySeriesId ?? ctx.legacySeriesId,
      seriesTitle: explicitSeriesTitle ?? pageLevelSeriesTitle ?? ctx.seriesTitle,
      seasonNumber: containerSeason ?? ctx.seasonNumber,
    };

    // Detect if this node represents a playable episode / video entry.
    const explicitPlayId =
      extractPlayIdFromString(node.contentId) ??
      extractPlayIdFromString(node.playbackId) ??
      extractPlayIdFromString(node.mediaId) ??
      extractPlayIdFromActions(node.actions);

    const rawEpisodeNum =
      parsePositiveInt(node.episodeNumber) ??
      parsePositiveInt(node.episodeSequenceNumber) ??
      parsePositiveInt(visuals?.episodeNumber);

    const rawSeasonNum =
      parsePositiveInt(node.seasonNumber) ??
      parsePositiveInt(node.seasonSequenceNumber) ??
      parsePositiveInt(visuals?.seasonNumber) ??
      nextCtx.seasonNumber;

    const rawEpisodeTitle =
      asNonEmptyString(visuals?.episodeTitle) ??
      dmcProgramTitle ??
      (rawEpisodeNum !== undefined
        ? (asNonEmptyString(visuals?.title) ?? asNonEmptyString(node.episodeTitle))
        : undefined) ??
      asNonEmptyString(node.episodeTitle);

    const hasEpisodeSignals =
      rawEpisodeNum !== undefined ||
      Boolean(asNonEmptyString(visuals?.episodeTitle)) ||
      Boolean(dmcProgramTitle) ||
      Boolean(asNonEmptyString(node.episodeTitle));

    const fallbackIdAsPlayId =
      !explicitPlayId && hasEpisodeSignals ? extractPlayIdFromString(node.id) : undefined;

    const resolvedPlayId =
      explicitPlayId ??
      fallbackIdAsPlayId ??
      (depth <= 3 && hasEpisodeSignals && urlPlayId ? urlPlayId : undefined);

    if (resolvedPlayId && (hasEpisodeSignals || nextCtx.entityId || nextCtx.legacySeriesId)) {
      const parsedTitle = rawEpisodeTitle ? parseEpisodeHeading(rawEpisodeTitle) : null;
      const episodeNumber = rawEpisodeNum ?? parsedTitle?.episodeNumber ?? undefined;
      const seasonNumber = rawSeasonNum ?? parsedTitle?.seasonNumber ?? undefined;
      const cleanTitle = parsedTitle?.title ?? rawEpisodeTitle;
      const airDate = extractReleaseDateFromNode(node, visuals);
      const durationSeconds = extractDurationSecondsFromNode(node, visuals);

      recordItem({
        playId: resolvedPlayId,
        ...(nextCtx.entityId ? { entityId: nextCtx.entityId } : {}),
        ...(nextCtx.legacySeriesId ? { legacySeriesId: nextCtx.legacySeriesId } : {}),
        ...(nextCtx.seriesTitle ? { seriesTitle: nextCtx.seriesTitle } : {}),
        ...(seasonNumber !== undefined ? { seasonNumber } : {}),
        ...(episodeNumber !== undefined ? { episodeNumber } : {}),
        ...(cleanTitle ? { title: cleanTitle } : {}),
        ...(airDate ? { airDate } : {}),
        ...(durationSeconds !== undefined ? { durationSeconds } : {}),
        ...(parsedTitle?.isSpecial ? { isSpecial: true } : {}),
      });
    }

    for (const childValue of Object.values(node)) {
      if (childValue && typeof childValue === 'object') {
        walk(childValue, nextCtx, depth + 1);
      }
    }
  }

  walk(payload, { ...(urlEntityId ? { entityId: urlEntityId } : {}) }, 0);

  return Array.from(resultsByPlayId.values());
}

function collectDocumentRoots(doc: Document): ParentNode[] {
  const roots: ParentNode[] = [doc];
  const seen = new Set<ParentNode>([doc]);

  const queue: ParentNode[] = [doc];
  while (queue.length > 0 && roots.length < 40) {
    const current = queue.shift()!;
    if (typeof current.querySelectorAll !== 'function') continue;

    let elements: Iterable<Element>;
    try {
      elements = current.querySelectorAll('*');
    } catch {
      continue;
    }

    for (const el of Array.from(elements)) {
      const shadow = (el as Element & { shadowRoot?: ShadowRoot | null }).shadowRoot;
      if (shadow && !seen.has(shadow)) {
        seen.add(shadow);
        roots.push(shadow);
        queue.push(shadow);
      }
    }
  }

  return roots;
}

function queryFirstTextDeep(roots: readonly ParentNode[], selectors: readonly string[]): string | null {
  for (const selector of selectors) {
    for (const root of roots) {
      if (typeof root.querySelectorAll !== 'function') continue;
      const nodes = root.querySelectorAll(selector);
      for (const el of Array.from(nodes)) {
        const text = el.textContent?.replace(/\s+/g, ' ').trim();
        if (text && !/^disney(?:\+| plus)?$/i.test(text)) {
          return text;
        }
      }
    }
  }
  return null;
}

function extractSeriesEntityFromDomDeep(
  roots: readonly ParentNode[],
  baseUrl: string,
): { entityId?: string; legacySeriesId?: string } | null {
  for (const selector of SERIES_LINK_SELECTORS) {
    for (const root of roots) {
      if (typeof root.querySelectorAll !== 'function') continue;
      const links = root.querySelectorAll(selector);
      for (const link of Array.from(links)) {
        const href =
          (typeof link.getAttribute === 'function' ? link.getAttribute('href') : null) ??
          (link as HTMLAnchorElement).href;
        if (!href) continue;

        try {
          const resolved = new URL(href, baseUrl);
          if (!isDisneyPlusHostname(resolved.hostname)) continue;
          const parsed = parseDisneyPlusPath(resolved.pathname);
          if (parsed?.entityId) {
            return { entityId: parsed.entityId };
          }
          if (parsed?.legacySeriesId) {
            return { legacySeriesId: parsed.legacySeriesId };
          }
        } catch {
          continue;
        }
      }
    }
  }
  return null;
}

function extractOverlayHeadingFallbackDeep(roots: readonly ParentNode[]): string | null {
  const pattern = /^(?:Season|Сезон|S|С)\s*\d+\s*[:\s·•\-–—]+\s*(?:Episode|Ep\.?|E|Серия|Эпизод|Э)\s*\d+\b/i;
  for (const root of roots) {
    if (typeof root.querySelectorAll !== 'function') continue;
    const nodes = root.querySelectorAll('h1, h2, h3, p, span, div');
    for (const el of Array.from(nodes)) {
      if (el.children && el.children.length > 1) continue;
      const text = el.textContent?.replace(/\s+/g, ' ').trim();
      if (!text || text.length > 140) continue;
      if (pattern.test(text)) {
        return text;
      }
    }
  }
  return null;
}

function extractPlayDomSnapshot(doc: Document, url: URL): DomPlaySnapshot {
  const roots = collectDocumentRoots(doc);
  const domSeries = extractSeriesEntityFromDomDeep(roots, url.toString());

  const rawTitleField = queryFirstTextDeep(roots, TITLE_FIELD_SELECTORS);
  const rawSubtitleField =
    queryFirstTextDeep(roots, SUBTITLE_FIELD_SELECTORS) ??
    extractOverlayHeadingFallbackDeep(roots);
  const cleanedDocTitle = cleanDisneyPlusDocumentTitle(doc.title ?? '');

  // If title-field itself contains S1:E1 format (unusual), parse it; otherwise treat as seriesTitle.
  const parsedTitleField = rawTitleField ? parseEpisodeHeading(rawTitleField) : null;
  const titleFieldHasEpisodeNumber =
    parsedTitleField !== null &&
    (parsedTitleField.seasonNumber !== null || parsedTitleField.episodeNumber !== null);

  const seriesTitle =
    (!titleFieldHasEpisodeNumber ? rawTitleField : null) || cleanedDocTitle || undefined;

  const parsedSubtitle = rawSubtitleField
    ? parseEpisodeHeading(rawSubtitleField)
    : titleFieldHasEpisodeNumber
      ? parsedTitleField
      : null;

  return {
    ...(domSeries?.entityId ? { entityId: domSeries.entityId } : {}),
    ...(seriesTitle ? { seriesTitle } : {}),
    seasonNumber: parsedSubtitle?.seasonNumber ?? null,
    episodeNumber: parsedSubtitle?.episodeNumber ?? null,
    title: parsedSubtitle?.title ?? null,
    isSpecial: parsedSubtitle?.isSpecial ?? false,
  };
}

export function captureDisneyPlusPlayDomSnapshot(doc: Document, url: URL): DomPlaySnapshot | null {
  if (!isDisneyPlusHostname(url.hostname)) return null;
  const parsed = parseDisneyPlusPlayPath(url.pathname);
  if (!parsed) return null;

  const live = extractPlayDomSnapshot(doc, url);
  const prev = domSnapshotCache.get(parsed.playId);

  const merged: DomPlaySnapshot = {
    entityId: live.entityId ?? prev?.entityId,
    seriesTitle: live.seriesTitle ?? prev?.seriesTitle,
    seasonNumber: live.seasonNumber ?? prev?.seasonNumber ?? null,
    episodeNumber: live.episodeNumber ?? prev?.episodeNumber ?? null,
    title: live.title ?? prev?.title ?? null,
    airDate: live.airDate ?? prev?.airDate ?? null,
    isSpecial: live.isSpecial ?? prev?.isSpecial ?? false,
  };

  if (
    merged.entityId ||
    merged.seriesTitle ||
    merged.seasonNumber !== null ||
    merged.episodeNumber !== null ||
    merged.title
  ) {
    domSnapshotCache.set(parsed.playId, merged);
  }

  return merged;
}

function canUseRecentBrowseFallback(
  recent: RecentBrowseEntity | null,
  seriesTitle: string | null | undefined,
  now: number,
): recent is RecentBrowseEntity {
  if (!recent) return false;
  if (now - recent.visitedAt > RECENT_BROWSE_TTL_MS) return false;

  // If both titles are known, ensure we don't accidentally attach a previous show's entityId
  // when the user jumped directly to a different show via Continue Watching / Search.
  if (recent.seriesTitle && seriesTitle) {
    return computeTitleSimilarity(recent.seriesTitle, seriesTitle) >= 0.6;
  }

  return true;
}

export function extractDisneyPlusWatchEpisode(
  doc: Document,
  url: URL,
  now: number = Date.now(),
): WatchedEpisodeInfo | null {
  hydrateFromSession();

  if (!isDisneyPlusHostname(url.hostname)) {
    return null;
  }

  const parsedPlay = parseDisneyPlusPlayPath(url.pathname);
  if (!parsedPlay) {
    return null;
  }

  const isCurrentBrowserUrl =
    typeof window === 'undefined' ||
    !window.location?.pathname ||
    window.location.pathname.toLowerCase() === url.pathname.toLowerCase();

  const domSnapshot = isCurrentBrowserUrl
    ? captureDisneyPlusPlayDomSnapshot(doc, url)
    : (domSnapshotCache.get(parsedPlay.playId) ?? null);
  const apiMeta = playMetadataCache.get(parsedPlay.playId);

  const resolvedSeriesTitle = domSnapshot?.seriesTitle ?? apiMeta?.seriesTitle ?? null;

  let entityId = domSnapshot?.entityId ?? apiMeta?.entityId;
  let legacySeriesId = apiMeta?.legacySeriesId;

  if (!entityId && !legacySeriesId && canUseRecentBrowseFallback(recentBrowseCache, resolvedSeriesTitle, now)) {
    entityId = recentBrowseCache.entityId;
    legacySeriesId = recentBrowseCache.legacySeriesId;
  }

  const seriesIds: ExternalIds = {
    ...(entityId ? { disneyPlusId: entityId } : {}),
    ...(legacySeriesId ? { disneyPlusSeriesId: legacySeriesId } : {}),
  };

  if (!seriesIds.disneyPlusId && !seriesIds.disneyPlusSeriesId) {
    return null;
  }

  const seasonNumber = domSnapshot?.seasonNumber ?? apiMeta?.seasonNumber ?? null;
  const episodeNumber = domSnapshot?.episodeNumber ?? apiMeta?.episodeNumber ?? null;
  const title = domSnapshot?.title ?? apiMeta?.title ?? null;
  const airDate = domSnapshot?.airDate ?? apiMeta?.airDate ?? null;
  const expectedDurationSeconds = apiMeta?.durationSeconds ?? null;
  const isSpecial = Boolean(domSnapshot?.isSpecial || apiMeta?.isSpecial);

  return {
    cinema: 'disneyplus',
    episodeKey: `disneyplus:${parsedPlay.playId}`,
    seriesIds,
    seriesTitle: resolvedSeriesTitle ?? recentBrowseCache?.seriesTitle ?? null,
    seasonNumber,
    episodeNumber,
    title,
    slugTitle: null,
    airDate,
    ...(expectedDurationSeconds !== null ? { expectedDurationSeconds } : {}),
    isSpecial,
    url: url.toString(),
  };
}

export const disneyPlusWatchAdapter: CinemaWatchAdapter = {
  id: 'disneyplus',
  matchesHost: isDisneyPlusHostname,
  isWatchPage: (pathname: string) => parseDisneyPlusPlayPath(pathname) !== null,
  extractWatchEpisode: extractDisneyPlusWatchEpisode,
};
