import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MYSHOWS_RPC_ENDPOINT,
  MYSHOWS_SESSION_ENDPOINT,
  createMyShowsTracker,
  mapMyShowsEpisodes,
} from '../src/background/trackers/myshows.ts';
import { syncWatchedEpisode } from '../src/background/trackers/index.ts';
import {
  extractCrunchyrollWatchEpisode,
  parseCrunchyrollWatchPath,
} from '../src/content/cinemas/crunchyroll-watch.ts';
import { clearLookupCache, type StorageAreaLike } from '../src/shared/cache.ts';
import {
  DEBUG_LOGS_MAX_ENTRIES,
  appendDebugLogEntry,
  clearDebugLogs,
  getDebugLogs,
} from '../src/shared/debug-log.ts';
import {
  WATCH_HISTORY_MAX_ENTRIES,
  appendWatchHistoryEntry,
  buildWatchHistoryEntry,
  clearWatchHistory,
  getWatchHistory,
} from '../src/shared/history.ts';
import {
  computeTitleSimilarity,
  extractDistinctAirDates,
  matchEpisode,
  parseAirDate,
  parseEpisodeHeading,
} from '../src/shared/episode-matcher.ts';
import {
  createPlaybackTrackerState,
  evaluatePlaybackProgress,
  isValidPlaybackCompletionForEpisode,
  resetPlaybackTrackerState,
} from '../src/shared/playback.ts';
import {
  DEFAULT_AUTO_TRACK_ENABLED,
  DEFAULT_DEBUG_MODE_ENABLED,
  DEFAULT_SCROBBLE_CINEMAS,
  DEFAULT_SCROBBLE_TRACKERS,
  getAutoTrackEnabled,
  getDebugModeEnabled,
  getScrobbleCinemas,
  getScrobbleTrackers,
  getSitesByRole,
  isCinemaSite,
  isTrackerSite,
  normalizeScrobbleCinemas,
  normalizeScrobbleTrackers,
  setAutoTrackEnabled,
  setDebugModeEnabled,
  setScrobbleCinemas,
  setScrobbleTrackers,
} from '../src/shared/settings.ts';
import { EMPTY_LOOKUP_RESULT } from '../src/shared/sparql.ts';
import type { TrackerEpisode, WatchedEpisodeInfo } from '../src/shared/types.ts';

function createMemoryStorage(): StorageAreaLike & { store: Map<string, unknown> } {
  const store = new Map<string, unknown>();
  return {
    store,
    async get(keys?: string | string[] | null) {
      if (keys == null) {
        return Object.fromEntries(store.entries());
      }
      const list = Array.isArray(keys) ? keys : [keys];
      const out: Record<string, unknown> = {};
      for (const k of list) {
        if (store.has(k)) out[k] = store.get(k);
      }
      return out;
    },
    async set(items: Record<string, unknown>) {
      for (const [k, v] of Object.entries(items)) {
        store.set(k, v);
      }
    },
    async remove(keys: string | string[]) {
      const list = Array.isArray(keys) ? keys : [keys];
      for (const k of list) {
        store.delete(k);
      }
    },
  };
}

test('site roles distinguish cinemas and trackers and auto-track setting persists across cache clear', async () => {
  assert.equal(isCinemaSite('crunchyroll'), true);
  assert.equal(isCinemaSite('disneyplus'), true);
  assert.equal(isCinemaSite('okko'), true);
  assert.equal(isCinemaSite('plex'), true);
  assert.equal(isCinemaSite('myshows'), false);
  assert.equal(isTrackerSite('myshows'), true);
  assert.equal(isTrackerSite('trakt'), true);
  assert.equal(isTrackerSite('mal'), true);
  assert.equal(isTrackerSite('crunchyroll'), false);
  assert.equal(isTrackerSite('disneyplus'), false);
  assert.equal(isTrackerSite('okko'), false);
  assert.equal(isTrackerSite('plex'), false);
  const cinemas = getSitesByRole('cinema');
  assert.deepEqual(cinemas.slice(0, 4), ['crunchyroll', 'disneyplus', 'okko', 'plex']);
  assert.ok(cinemas.includes('netflix'));
  assert.ok(cinemas.includes('primevideo'));
  const trackers = getSitesByRole('tracker');
  assert.deepEqual(trackers.slice(0, 3), ['myshows', 'trakt', 'mal']);
  assert.ok(trackers.includes('kinorium'));

  const storage = createMemoryStorage();
  assert.equal(await getAutoTrackEnabled(storage), DEFAULT_AUTO_TRACK_ENABLED);

  await setAutoTrackEnabled(false, storage);
  assert.equal(await getAutoTrackEnabled(storage), false);

  await clearLookupCache(storage);
  assert.equal(await getAutoTrackEnabled(storage), false);

  await setAutoTrackEnabled(true, storage);
  assert.equal(await getAutoTrackEnabled(storage), true);

  // Per-site scrobbling settings default to all enabled, persist, and survive cache clear
  assert.deepEqual(await getScrobbleCinemas(storage), DEFAULT_SCROBBLE_CINEMAS);
  assert.deepEqual(await getScrobbleTrackers(storage), DEFAULT_SCROBBLE_TRACKERS);

  await setScrobbleCinemas({ crunchyroll: true, disneyplus: false, okko: true, plex: false }, storage);
  await setScrobbleTrackers({ myshows: false }, storage);
  await clearLookupCache(storage);

  assert.deepEqual(await getScrobbleCinemas(storage), {
    crunchyroll: true,
    disneyplus: false,
    okko: true,
    plex: false,
  });
  assert.deepEqual(await getScrobbleTrackers(storage), { myshows: false });

  // Newly added cinemas/trackers missing from stored partial map default to enabled (true)
  assert.deepEqual(normalizeScrobbleCinemas({ okko: false }), {
    crunchyroll: true,
    disneyplus: true,
    okko: false,
    plex: true,
  });
  assert.deepEqual(normalizeScrobbleTrackers({}), { myshows: true });
});

test('parseAirDate and extractDistinctAirDates parse ISO, DD.MM.YYYY, EN, and RU dates', () => {
  assert.equal(parseAirDate('2025-02-25'), '2025-02-25');
  assert.equal(parseAirDate('2025-02-26T00:00:00+0900'), '2025-02-26');
  assert.equal(parseAirDate('25.02.2025'), '2025-02-25');
  assert.equal(parseAirDate('Released on Feb 25, 2025'), '2025-02-25');
  assert.equal(parseAirDate('25 Feb 2025'), '2025-02-25');
  assert.equal(parseAirDate('25 февр. 2025 г.'), '2025-02-25');
  assert.equal(parseAirDate('Дата выхода: 26 февраля 2025'), '2025-02-26');
  assert.equal(parseAirDate('2025-02-30'), null);
  assert.equal(parseAirDate('not a date'), null);

  assert.deepEqual(
    extractDistinctAirDates(['2025-02-25T18:00:00+0300', '2025-02-26T00:00:00+0900']),
    ['2025-02-25', '2025-02-26'],
  );
});

test('parseEpisodeHeading handles Crunchyroll and localized episode title formats', () => {
  assert.deepEqual(parseEpisodeHeading('E9 - The Reunion By the Lake'), {
    seasonNumber: null,
    episodeNumber: 9,
    title: 'The Reunion By the Lake',
    isSpecial: false,
  });

  assert.deepEqual(parseEpisodeHeading('S1 E9 - The Reunion By the Lake'), {
    seasonNumber: 1,
    episodeNumber: 9,
    title: 'The Reunion By the Lake',
    isSpecial: false,
  });

  assert.deepEqual(parseEpisodeHeading('S02E04 — Waves of Frenzy'), {
    seasonNumber: 2,
    episodeNumber: 4,
    title: 'Waves of Frenzy',
    isSpecial: false,
  });

  assert.deepEqual(parseEpisodeHeading('Серия 9 — Воссоединение у озера'), {
    seasonNumber: null,
    episodeNumber: 9,
    title: 'Воссоединение у озера',
    isSpecial: false,
  });

  assert.deepEqual(parseEpisodeHeading('E12.5 - Recap'), {
    seasonNumber: null,
    episodeNumber: null,
    title: 'Recap',
    isSpecial: true,
  });

  assert.deepEqual(parseEpisodeHeading('SP1 - Bonus OVA'), {
    seasonNumber: 0,
    episodeNumber: 1,
    title: 'Bonus OVA',
    isSpecial: true,
  });
});

test('matchEpisode matches user example: Crunchyroll E9 (25.02.2025) -> MyShows 18822836 (26.02.2025)', () => {
  const episodes: TrackerEpisode[] = [
    {
      id: '18822835',
      seasonNumber: 1,
      episodeNumber: 8,
      title: 'The Indomitable Torch Flame',
      airDates: ['2025-02-19'],
      isSpecial: false,
      url: 'https://myshows.me/view/episode/18822835/',
    },
    {
      id: '18822836',
      seasonNumber: 1,
      episodeNumber: 9,
      title: 'The Reunion By the Lake',
      airDates: ['2025-02-26'],
      isSpecial: false,
      url: 'https://myshows.me/view/episode/18822836/',
    },
    {
      id: '18822830',
      seasonNumber: 1,
      episodeNumber: 10,
      title: 'Waves of Frenzy',
      airDates: ['2025-03-05'],
      isSpecial: false,
      url: 'https://myshows.me/view/episode/18822830/',
    },
  ];

  const watched: WatchedEpisodeInfo = {
    cinema: 'crunchyroll',
    episodeKey: 'crunchyroll:GQJUM0G5Z',
    seriesIds: {
      crunchyrollId: 'GZJH3D801',
      crunchyrollLegacyId:
        'bogus-skill-fruitmaster-about-that-time-i-became-able-to-eat-unlimited-numbers-of-skill-fruits-that-kill-you',
    },
    seasonNumber: null,
    episodeNumber: 9,
    title: 'The Reunion By the Lake',
    slugTitle: 'the reunion by the lake',
    airDate: '2025-02-25',
    isSpecial: false,
    url: 'https://www.crunchyroll.com/watch/GQJUM0G5Z/the-reunion-by-the-lake',
  };

  const match = matchEpisode(watched, episodes);
  assert.ok(match);
  assert.equal(match.episode.id, '18822836');
  assert.ok(match.score >= 130);
});

test('matchEpisode handles multi-season disambiguation, split-cour mismatch, absolute numbers, and ambiguity guard', () => {
  // 1. Multi-season show where Crunchyroll omits season number, disambiguated by +/-1 day air date + slug
  const multiSeason: TrackerEpisode[] = [
    {
      id: '101',
      seasonNumber: 1,
      episodeNumber: 9,
      title: 'First Season Ninth',
      airDates: ['2023-03-01'],
      isSpecial: false,
    },
    {
      id: '201',
      seasonNumber: 2,
      episodeNumber: 9,
      title: 'The Reunion By the Lake',
      airDates: ['2025-02-26'],
      isSpecial: false,
    },
  ];

  const localizedMatch = matchEpisode(
    {
      cinema: 'crunchyroll',
      episodeKey: 'crunchyroll:EP_RU',
      seriesIds: { crunchyrollId: 'ABC123' },
      seasonNumber: null,
      episodeNumber: 9,
      title: 'Воссоединение у озера',
      slugTitle: 'the reunion by the lake',
      airDate: '2025-02-25',
      url: 'https://www.crunchyroll.com/ru/watch/EP_RU/the-reunion-by-the-lake',
    },
    multiSeason,
  );
  assert.equal(localizedMatch?.episode.id, '201');

  // 2. Split-cour anime: Crunchyroll S2 E1 vs MyShows S1 E13
  const splitCour: TrackerEpisode[] = [
    {
      id: '1',
      seasonNumber: 1,
      episodeNumber: 1,
      title: 'Opening Day',
      airDates: ['2025-01-05'],
      isSpecial: false,
    },
    {
      id: '13',
      seasonNumber: 1,
      episodeNumber: 13,
      title: 'New Horizon',
      airDates: ['2025-04-06'],
      isSpecial: false,
    },
  ];

  const courMatch = matchEpisode(
    {
      cinema: 'crunchyroll',
      episodeKey: 'crunchyroll:COUR2_EP1',
      seriesIds: { crunchyrollId: 'COUR1' },
      seasonNumber: 2,
      episodeNumber: 1,
      title: 'New Horizon',
      airDate: '2025-04-05',
      url: 'https://www.crunchyroll.com/watch/COUR2_EP1/new-horizon',
    },
    splitCour,
  );
  assert.equal(courMatch?.episode.id, '13');

  // 3. Absolute numbering fallback: Crunchyroll E13 -> MyShows S2 E1
  const absoluteList: TrackerEpisode[] = [
    ...Array.from({ length: 12 }, (_, idx) => ({
      id: `s1e${idx + 1}`,
      seasonNumber: 1,
      episodeNumber: idx + 1,
      title: `Episode ${idx + 1}`,
      airDates: [`2024-01-${String(idx + 1).padStart(2, '0')}`],
      isSpecial: false,
    })),
    {
      id: 's2e1',
      seasonNumber: 2,
      episodeNumber: 1,
      title: 'Return of the Hero',
      airDates: ['2025-01-11'],
      isSpecial: false,
    },
  ];

  const absMatch = matchEpisode(
    {
      cinema: 'crunchyroll',
      episodeKey: 'crunchyroll:ABS13',
      seriesIds: { crunchyrollId: 'ABS' },
      seasonNumber: null,
      episodeNumber: 13,
      title: 'Возвращение героя',
      airDate: '2025-01-10',
      url: 'https://www.crunchyroll.com/watch/ABS13',
    },
    absoluteList,
  );
  assert.equal(absMatch?.episode.id, 's2e1');

  // 4. Ambiguity guard: two seasons both have E9, no matching title or date -> returns null
  const ambiguous = matchEpisode(
    {
      cinema: 'crunchyroll',
      episodeKey: 'crunchyroll:AMB',
      seriesIds: { crunchyrollId: 'AMB' },
      seasonNumber: null,
      episodeNumber: 9,
      title: 'Completely Unknown',
      airDate: null,
      url: 'https://www.crunchyroll.com/watch/AMB',
    },
    multiSeason,
  );
  assert.equal(ambiguous, null);

  assert.equal(computeTitleSimilarity('The Reunion By the Lake', 'the reunion by the lake'), 1);
});

test('parseCrunchyrollWatchPath and extractCrunchyrollWatchEpisode parse DOM and reject stale JSON-LD', () => {
  assert.deepEqual(
    parseCrunchyrollWatchPath('/watch/GQJUM0G5Z/the-reunion-by-the-lake'),
    {
      episodeId: 'GQJUM0G5Z',
      slug: 'the-reunion-by-the-lake',
    },
  );
  assert.deepEqual(
    parseCrunchyrollWatchPath('/ru/watch/gqjum0g5z/the-reunion-by-the-lake/'),
    {
      locale: 'ru',
      episodeId: 'GQJUM0G5Z',
      slug: 'the-reunion-by-the-lake',
    },
  );
  assert.equal(parseCrunchyrollWatchPath('/series/GZJH3D801/foo'), null);

  // Minimal DOM stub matching Crunchyroll's /watch/ structure plus a stale JSON-LD script
  const staleJsonLdScript = {
    textContent: JSON.stringify({
      '@type': 'TVEpisode',
      url: 'https://www.crunchyroll.com/watch/OLD_EP_ID/old-episode',
      episodeNumber: 8,
      name: 'Old Episode',
      datePublished: '2025-02-18',
      partOfSeries: {
        url: 'https://www.crunchyroll.com/series/WRONGID/wrong',
        name: 'Wrong',
      },
    }),
  };

  const seriesLink = {
    href: 'https://www.crunchyroll.com/series/GZJH3D801/bogus-skill-fruitmaster',
    textContent: 'Bogus Skill "Fruitmaster"',
    getAttribute(attr: string) {
      return attr === 'href' ? '/series/GZJH3D801/bogus-skill-fruitmaster' : null;
    },
    closest() {
      return null;
    },
  };

  const headingEl = {
    textContent: 'E9 - The Reunion By the Lake',
    closest() {
      return null;
    },
  };

  const releaseDateEl = {
    textContent: 'Released on Feb 25, 2025',
    getAttribute() {
      return null;
    },
    closest() {
      return null;
    },
  };

  const mediaInfoEl = {
    querySelectorAll() {
      return [];
    },
  };

  const mockDoc = {
    title: 'E9 - The Reunion By the Lake - Watch on Crunchyroll',
    querySelector(selector: string) {
      if (selector.includes('current-media-info')) return mediaInfoEl;
      return null;
    },
    querySelectorAll(selector: string) {
      if (selector === 'script[type="application/ld+json"]') return [staleJsonLdScript];
      if (selector.includes('a[href*="/series/"]')) return [seriesLink];
      if (selector.includes('h1')) return [headingEl];
      if (selector.includes('release-date')) return [releaseDateEl];
      return [];
    },
  } as unknown as Document;

  const info = extractCrunchyrollWatchEpisode(
    mockDoc,
    new URL('https://www.crunchyroll.com/watch/GQJUM0G5Z/the-reunion-by-the-lake'),
  );

  assert.deepEqual(info, {
    cinema: 'crunchyroll',
    episodeKey: 'crunchyroll:GQJUM0G5Z',
    seriesIds: {
      crunchyrollId: 'GZJH3D801',
      crunchyrollLegacyId: 'bogus-skill-fruitmaster',
    },
    seriesTitle: 'Bogus Skill "Fruitmaster"',
    seasonNumber: null,
    episodeNumber: 9,
    title: 'The Reunion By the Lake',
    slugTitle: 'the reunion by the lake',
    airDate: '2025-02-25',
    isSpecial: false,
    url: 'https://www.crunchyroll.com/watch/GQJUM0G5Z/the-reunion-by-the-lake',
  });
});

test('evaluatePlaybackProgress enforces 85% threshold, ignores short clips/paused, deduplicates, and resets on next episode', () => {
  const state = createPlaybackTrackerState();
  const src = 'blob:https://static.crunchyroll.com/ep9';

  // Ignores short 15s bumper/ad even at 93%
  assert.equal(
    evaluatePlaybackProgress(
      state,
      { currentTime: 14, duration: 15, paused: false, ended: false, mediaSrc: src },
      1000,
    ).shouldReport,
    false,
  );

  // Below 85% (e.g. 80%) does not report
  assert.equal(
    evaluatePlaybackProgress(
      state,
      { currentTime: 1152, duration: 1440, paused: false, ended: false, mediaSrc: src },
      2000,
    ).shouldReport,
    false,
  );

  // At 85% while paused does not report until playing or ended
  assert.equal(
    evaluatePlaybackProgress(
      state,
      { currentTime: 1224, duration: 1440, paused: true, ended: false, mediaSrc: src },
      3000,
    ).shouldReport,
    false,
  );

  // Crossing 85% while playing reports once
  const trigger = evaluatePlaybackProgress(
    state,
    { currentTime: 1224, duration: 1440, paused: false, ended: false, mediaSrc: src },
    4000,
  );
  assert.equal(trigger.shouldReport, true);
  assert.equal(trigger.progress, 0.85);

  // Subsequent ticks at 95% and ended for same media do not double-report
  assert.equal(
    evaluatePlaybackProgress(
      state,
      { currentTime: 1368, duration: 1440, paused: false, ended: false, mediaSrc: src },
      5000,
    ).shouldReport,
    false,
  );
  assert.equal(
    evaluatePlaybackProgress(
      state,
      { currentTime: 1440, duration: 1440, paused: true, ended: true, mediaSrc: src },
      20_000,
    ).shouldReport,
    false,
  );

  // Next episode starts at 0:05 in same <video> element -> resets latch
  assert.equal(
    evaluatePlaybackProgress(
      state,
      { currentTime: 5, duration: 1440, paused: false, ended: false, mediaSrc: src },
      21_000,
    ).shouldReport,
    false,
  );

  // Next episode reaches 92% -> reports again
  assert.equal(
    evaluatePlaybackProgress(
      state,
      { currentTime: 1325, duration: 1440, paused: false, ended: false, mediaSrc: src },
      40_000,
    ).shouldReport,
    true,
  );

  // Explicit reset on loadstart/emptied allows reporting for new media immediately
  resetPlaybackTrackerState(state);
  assert.equal(
    evaluatePlaybackProgress(
      state,
      {
        currentTime: 1310,
        duration: 1440,
        paused: false,
        ended: false,
        mediaSrc: 'blob:https://static.crunchyroll.com/ep11',
      },
      41_000,
    ).shouldReport,
    true,
  );
});

test('evaluatePlaybackProgress resists MSE duration jitter/growth, shifted seekable timelines, and short pre-rolls', () => {
  const src = 'blob:https://www.disneyplus.com/3bb28ef7-1f80-4a8c-bede-986a899c63fc';

  // 1. Duration jitter on the same blob stream after 85% MUST NOT re-trigger every 10s
  const jitterState = createPlaybackTrackerState();
  assert.equal(
    evaluatePlaybackProgress(
      jitterState,
      { currentTime: 1300, duration: 1404.79, paused: false, ended: false, mediaSrc: src },
      1000,
    ).shouldReport,
    true,
  );
  // 11 seconds later, duration shifted by 1.3s -> still same stream, MUST NOT report again!
  assert.equal(
    evaluatePlaybackProgress(
      jitterState,
      { currentTime: 1311, duration: 1406.1, paused: false, ended: false, mediaSrc: src },
      12_000,
    ).shouldReport,
    false,
  );
  assert.equal(
    evaluatePlaybackProgress(
      jitterState,
      { currentTime: 1322, duration: 1407.4, paused: false, ended: false, mediaSrc: src },
      23_000,
    ).shouldReport,
    false,
  );

  // 2. Actively growing MSE duration near the start of an episode MUST NOT falsely trigger 85%
  const mseState = createPlaybackTrackerState();
  assert.equal(
    evaluatePlaybackProgress(
      mseState,
      { currentTime: 25, duration: 32, paused: false, ended: false, mediaSrc: src },
      1000,
    ).shouldReport,
    false,
  );
  assert.equal(
    evaluatePlaybackProgress(
      mseState,
      { currentTime: 36, duration: 38, paused: false, ended: false, mediaSrc: src },
      5000,
    ).shouldReport,
    false,
  );
  assert.equal(
    evaluatePlaybackProgress(
      mseState,
      { currentTime: 44, duration: 46, paused: false, ended: false, mediaSrc: src },
      11_000,
    ).shouldReport,
    false,
  );

  // 2b. Minor adaptive-streaming duration adjustment (<2%) on a full episode MUST NOT block 85% tracking
  const minorAdjustState = createPlaybackTrackerState();
  assert.equal(
    evaluatePlaybackProgress(
      minorAdjustState,
      { currentTime: 1100, duration: 1404.79, paused: false, ended: false, mediaSrc: src },
      1000,
    ).shouldReport,
    false,
  );
  assert.equal(
    evaluatePlaybackProgress(
      minorAdjustState,
      { currentTime: 1210, duration: 1408.5, paused: false, ended: false, mediaSrc: src },
      5000,
    ).shouldReport,
    true,
  );

  // 3. Shifted HLS/DASH seekable timeline (e.g. seekable [86400, 89400]) normalizes progress
  const shiftedState = createPlaybackTrackerState();
  const earlyShifted = evaluatePlaybackProgress(
    shiftedState,
    {
      currentTime: 86430,
      duration: 89400,
      seekableStart: 86400,
      seekableEnd: 89400,
      paused: false,
      ended: false,
      mediaSrc: src,
    },
    1000,
  );
  assert.equal(earlyShifted.shouldReport, false);
  assert.ok(earlyShifted.progress < 0.02);

  const lateShifted = evaluatePlaybackProgress(
    shiftedState,
    {
      currentTime: 89150,
      duration: 89400,
      seekableStart: 86400,
      seekableEnd: 89400,
      paused: false,
      ended: false,
      mediaSrc: src,
    },
    20_000,
  );
  assert.equal(lateShifted.shouldReport, true);
  assert.ok(lateShifted.progress >= 0.85);

  // 4. Expected episode runtime rejects short pre-roll/ad clips (< 3 min) while allowing real MSE periods
  assert.equal(
    isValidPlaybackCompletionForEpisode(
      { expectedDurationSeconds: 3120 },
      45,
      45,
      1,
      true,
    ),
    false,
  );
  assert.equal(
    isValidPlaybackCompletionForEpisode(
      { expectedDurationSeconds: 3120 },
      120,
      130,
      0.92,
      false,
    ),
    false,
  );
  assert.equal(
    isValidPlaybackCompletionForEpisode(
      { expectedDurationSeconds: 3300 },
      1280,
      1404.79,
      0.911,
      false,
    ),
    true,
  );
  assert.equal(
    isValidPlaybackCompletionForEpisode(
      { expectedDurationSeconds: 3120 },
      2620,
      3120,
      0.84,
      false,
    ),
    false,
  );
  assert.equal(
    isValidPlaybackCompletionForEpisode(
      { expectedDurationSeconds: 3120 },
      2652,
      3120,
      0.85,
      false,
    ),
    true,
  );
  assert.equal(
    isValidPlaybackCompletionForEpisode(
      { expectedDurationSeconds: 3120 },
      2850,
      3120,
      0.913,
      false,
    ),
    true,
  );
});

test('MyShows tracker and syncWatchedEpisode mark episode 18822836, refresh token on 401, and deduplicate', async () => {
  const tokenStorage = createMemoryStorage();
  const syncStorage = createMemoryStorage();

  // Seed an expired token to verify 401 refresh & retry behavior.
  await tokenStorage.set({ 'wc_myshows_token:v1': 'expired-token' });

  const calls: Array<{ url: string; method?: string; auth?: string; rpcMethod?: string; params?: unknown }> = [];

  const mockFetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const headers = (init?.headers ?? {}) as Record<string, string>;
    const auth = headers.Authorization2;

    if (url === MYSHOWS_SESSION_ENDPOINT) {
      calls.push({ url, method: init?.method });
      return new Response(JSON.stringify({ token: 'fresh-token-123' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    assert.equal(url, MYSHOWS_RPC_ENDPOINT);
    const body = JSON.parse(String(init?.body ?? '{}')) as {
      method: string;
      params: Record<string, unknown>;
    };
    calls.push({ url, method: init?.method, auth, rpcMethod: body.method, params: body.params });

    if (body.method === 'shows.GetById') {
      return new Response(
        JSON.stringify({
          jsonrpc: '2.0',
          id: 1,
          result: {
            id: 92463,
            episodes: [
              {
                id: 18822836,
                title: 'The Reunion By the Lake',
                seasonNumber: 1,
                episodeNumber: 9,
                airDate: '2025-02-25T18:00:00+0300',
                airDateUTC: '2025-02-26T00:00:00+0900',
                isSpecial: false,
              },
              {
                id: 18822835,
                title: 'The Indomitable Torch Flame',
                seasonNumber: 1,
                episodeNumber: 8,
                airDate: '2025-02-18T18:00:00+0300',
                airDateUTC: '2025-02-19T00:00:00+0900',
                isSpecial: false,
              },
            ],
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }

    if (auth !== 'Bearer fresh-token-123') {
      return new Response(
        JSON.stringify({ jsonrpc: '2.0', id: 1, error: { code: 401, message: 'Invalid token' } }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }

    if (body.method === 'profile.Episode') {
      return new Response(
        JSON.stringify({ jsonrpc: '2.0', id: 1, result: { id: 18822836, watchDate: null } }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }

    if (body.method === 'profile.Show') {
      return new Response(
        JSON.stringify({ jsonrpc: '2.0', id: 1, result: { watchStatus: '' } }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }

    if (body.method === 'manage.SetShowStatus' || body.method === 'manage.CheckEpisode') {
      return new Response(
        JSON.stringify({ jsonrpc: '2.0', id: 1, result: true }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }

    throw new Error(`Unexpected RPC method: ${body.method}`);
  }) as typeof fetch;

  const tracker = createMyShowsTracker({ fetchImpl: mockFetch, tokenStorage });

  const episode: WatchedEpisodeInfo = {
    cinema: 'crunchyroll',
    episodeKey: 'crunchyroll:GQJUM0G5Z',
    seriesIds: { crunchyrollId: 'GZJH3D801' },
    seasonNumber: null,
    episodeNumber: 9,
    title: 'The Reunion By the Lake',
    slugTitle: 'the reunion by the lake',
    airDate: '2025-02-25',
    isSpecial: false,
    url: 'https://www.crunchyroll.com/watch/GQJUM0G5Z/the-reunion-by-the-lake',
  };

  const lookupShow = async () => ({
    ...EMPTY_LOOKUP_RESULT,
    wikidataId: 'Q123456',
    wikidataUrl: 'https://www.wikidata.org/wiki/Q123456',
    myshowsId: '92463',
    myshowsUrl: 'https://myshows.me/view/92463/',
    crunchyrollId: 'GZJH3D801',
    crunchyrollUrl: 'https://www.crunchyroll.com/series/GZJH3D801',
    matchedBy: 'crunchyroll' as const,
  });

  const firstRun = await syncWatchedEpisode(episode, {
    lookupShow,
    trackers: [tracker],
    storage: syncStorage,
    now: () => 1_700_000_000_000,
  });

  assert.deepEqual(firstRun, [
    {
      tracker: 'myshows',
      trackerLabel: 'MyShows',
      status: 'marked',
      episodeId: '18822836',
      episodeTitle: 'The Reunion By the Lake',
      episodeLabel: 'S01E09',
      episodeUrl: 'https://myshows.me/view/episode/18822836/',
      showUrl: 'https://myshows.me/view/92463/',
    },
  ]);

  // Verify RPC sequence: GetById -> profile.Episode (401) -> PUT /api/session -> profile.Episode -> profile.Show -> SetShowStatus -> CheckEpisode
  assert.deepEqual(
    calls.map((c) => c.rpcMethod ?? `${c.method} ${c.url}`),
    [
      'shows.GetById',
      'profile.Episode',
      `PUT ${MYSHOWS_SESSION_ENDPOINT}`,
      'profile.Episode',
      'profile.Show',
      'manage.SetShowStatus',
      'manage.CheckEpisode',
    ],
  );
  assert.deepEqual(calls[calls.length - 2]?.params, { id: 92463, status: 'watching' });
  assert.deepEqual(calls[calls.length - 1]?.params, { id: 18822836 });

  // Second run for the same episode is deduplicated via sync cache without extra HTTP calls,
  // while preserving episode URL & metadata for watch history.
  const countBefore = calls.length;
  const secondRun = await syncWatchedEpisode(episode, {
    lookupShow,
    trackers: [tracker],
    storage: syncStorage,
    now: () => 1_700_000_060_000,
  });
  assert.equal(calls.length, countBefore);
  assert.deepEqual(secondRun, [
    {
      tracker: 'myshows',
      trackerLabel: 'MyShows',
      status: 'already_watched',
      episodeId: '18822836',
      episodeTitle: 'The Reunion By the Lake',
      episodeLabel: 'S01E09',
      episodeUrl: 'https://myshows.me/view/episode/18822836/',
      showUrl: 'https://myshows.me/view/92463/',
    },
  ]);

  // Disabled tracker in per-site scrobbling settings is skipped cleanly
  const skippedByTrackerSetting = await syncWatchedEpisode(episode, {
    lookupShow,
    trackers: [tracker],
    enabledTrackers: { myshows: false },
    storage: syncStorage,
    now: () => 1_700_000_120_000,
  });
  assert.deepEqual(skippedByTrackerSetting, []);
  assert.equal(calls.length, countBefore);
});

test('MyShows tracker reports auth_required when user has no active MyShows session', async () => {
  const tokenStorage = createMemoryStorage();
  const syncStorage = createMemoryStorage();

  const mockFetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    if (url === MYSHOWS_SESSION_ENDPOINT) {
      return new Response(JSON.stringify({}), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    const body = JSON.parse(String(init?.body ?? '{}')) as { method: string };
    if (body.method === 'shows.GetById') {
      return new Response(
        JSON.stringify({
          jsonrpc: '2.0',
          id: 1,
          result: {
            id: 92463,
            episodes: [
              {
                id: 18822836,
                title: 'The Reunion By the Lake',
                seasonNumber: 1,
                episodeNumber: 9,
                airDate: '2025-02-25T18:00:00+0300',
              },
            ],
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }
    throw new Error(`Unexpected call: ${url} ${body.method}`);
  }) as typeof fetch;

  const tracker = createMyShowsTracker({ fetchImpl: mockFetch, tokenStorage });
  const results = await syncWatchedEpisode(
    {
      cinema: 'crunchyroll',
      episodeKey: 'crunchyroll:GQJUM0G5Z',
      seriesIds: { crunchyrollId: 'GZJH3D801' },
      episodeNumber: 9,
      title: 'The Reunion By the Lake',
      airDate: '2025-02-25',
      url: 'https://www.crunchyroll.com/watch/GQJUM0G5Z/the-reunion-by-the-lake',
    },
    {
      lookupShow: async () => ({
        ...EMPTY_LOOKUP_RESULT,
        myshowsId: '92463',
        myshowsUrl: 'https://myshows.me/view/92463/',
      }),
      trackers: [tracker],
      storage: syncStorage,
    },
  );

  assert.equal(results[0]?.status, 'auth_required');
  assert.equal(mapMyShowsEpisodes([{ id: 1, seasonNumber: 1, episodeNumber: 1 }])[0]?.url, 'https://myshows.me/view/episode/1/');
});

test('watch history stores newest-first entries with nested tracker records, fallback show URLs, and survives cache clear', async () => {
  const storage = createMemoryStorage();

  const episode: WatchedEpisodeInfo = {
    cinema: 'crunchyroll',
    episodeKey: 'crunchyroll:GQJUM0G5Z',
    seriesIds: { crunchyrollId: 'GZJH3D801' },
    seriesTitle: 'Bogus Skill "Fruitmaster"',
    seasonNumber: null,
    episodeNumber: 9,
    title: 'The Reunion By the Lake',
    slugTitle: 'the reunion by the lake',
    airDate: '2025-02-25',
    url: 'https://www.crunchyroll.com/watch/GQJUM0G5Z/the-reunion-by-the-lake',
  };

  const firstEntry = buildWatchHistoryEntry(
    episode,
    [
      {
        tracker: 'myshows',
        trackerLabel: 'MyShows',
        status: 'marked',
        episodeId: '18822836',
        episodeLabel: 'S01E09',
        episodeTitle: 'The Reunion By the Lake',
        episodeUrl: 'https://myshows.me/view/episode/18822836/',
        showUrl: 'https://myshows.me/view/92463/',
      },
    ],
    1_700_000_000_000,
  );

  const secondEntry = buildWatchHistoryEntry(
    episode,
    [
      {
        tracker: 'myshows',
        trackerLabel: 'MyShows',
        status: 'already_watched',
        episodeId: '18822836',
        episodeLabel: 'S01E09',
        episodeTitle: 'The Reunion By the Lake',
        // No episodeUrl -> falls back to showUrl
        showUrl: 'https://myshows.me/view/92463/',
      },
      {
        tracker: 'myshows',
        trackerLabel: 'MyShows',
        status: 'not_linked',
      },
    ],
    1_700_000_100_000,
  );

  await appendWatchHistoryEntry(firstEntry, storage);
  await appendWatchHistoryEntry(secondEntry, storage);

  // History survives Wikidata cache clear
  await clearLookupCache(storage);

  const loaded = await getWatchHistory(storage);
  assert.equal(loaded.length, 2);
  assert.equal(loaded[0]?.watchedAt, 1_700_000_100_000);
  assert.equal(loaded[0]?.cinemaLabel, 'Crunchyroll');
  assert.equal(loaded[0]?.episodeLabel, 'E9');
  assert.equal(loaded[0]?.url, 'https://www.crunchyroll.com/watch/GQJUM0G5Z/the-reunion-by-the-lake');
  assert.equal(loaded[0]?.trackers.length, 1);
  assert.equal(loaded[0]?.trackers[0]?.status, 'already_watched');
  assert.equal(loaded[0]?.trackers[0]?.url, 'https://myshows.me/view/92463/');

  assert.equal(loaded[1]?.watchedAt, 1_700_000_000_000);
  assert.equal(loaded[1]?.trackers[0]?.status, 'marked');
  assert.equal(loaded[1]?.trackers[0]?.url, 'https://myshows.me/view/episode/18822836/');

  // Enforces WATCH_HISTORY_MAX_ENTRIES bound
  for (let i = 0; i < WATCH_HISTORY_MAX_ENTRIES + 5; i++) {
    await appendWatchHistoryEntry(
      buildWatchHistoryEntry(episode, [], 1_700_000_200_000 + i),
      storage,
    );
  }
  const trimmed = await getWatchHistory(storage);
  assert.equal(trimmed.length, WATCH_HISTORY_MAX_ENTRIES);

  const removed = await clearWatchHistory(storage);
  assert.equal(removed, WATCH_HISTORY_MAX_ENTRIES);
  assert.deepEqual(await getWatchHistory(storage), []);
});

test('debug mode defaults to false, persists across cache clear, and debug logs enforce ring-buffer cap', async () => {
  const storage = createMemoryStorage();

  assert.equal(DEFAULT_DEBUG_MODE_ENABLED, false);
  assert.equal(await getDebugModeEnabled(storage), false);

  await setDebugModeEnabled(true, storage);
  assert.equal(await getDebugModeEnabled(storage), true);

  await appendDebugLogEntry(
    {
      ts: 1_700_000_000_000,
      source: 'player',
      event: 'progress_reported',
      url: '/play/ep4',
      data: { t: 1300, d: 1400, progress: 0.93 },
    },
    storage,
  );

  // Debug setting & logs survive Wikidata cache clear
  await clearLookupCache(storage);
  assert.equal(await getDebugModeEnabled(storage), true);
  const loaded = await getDebugLogs(storage);
  assert.equal(loaded.length, 1);
  assert.equal(loaded[0]?.event, 'progress_reported');
  assert.deepEqual(loaded[0]?.data, { t: 1300, d: 1400, progress: 0.93 });

  // Ring buffer keeps newest DEBUG_LOGS_MAX_ENTRIES entries
  for (let i = 0; i < DEBUG_LOGS_MAX_ENTRIES + 5; i++) {
    await appendDebugLogEntry(
      { ts: 1_700_000_000_001 + i, source: 'sw', event: `ev_${i}` },
      storage,
    );
  }
  const capped = await getDebugLogs(storage);
  assert.equal(capped.length, DEBUG_LOGS_MAX_ENTRIES);
  assert.equal(capped[capped.length - 1]?.event, `ev_${DEBUG_LOGS_MAX_ENTRIES + 4}`);

  const cleared = await clearDebugLogs(storage);
  assert.equal(cleared, DEBUG_LOGS_MAX_ENTRIES);
  assert.deepEqual(await getDebugLogs(storage), []);
});
