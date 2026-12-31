import {
  WATCH_HISTORY_STORAGE_KEY,
  clearWatchHistory,
  getWatchHistory,
} from '../shared/history.ts';
import {
  applyTranslations,
  detectBrowserLanguage,
  normalizeLanguage,
  t,
  type Language,
} from '../shared/i18n.ts';
import {
  LANGUAGE_STORAGE_KEY,
  getLanguage,
  getSiteLabel,
} from '../shared/settings.ts';
import type {
  WatchHistoryEntry,
  WatchHistoryTrackerEntry,
} from '../shared/types.ts';

const openSettingsBtn = document.getElementById('open-settings') as HTMLButtonElement | null;
const historyCountEl = document.getElementById('history-count') as HTMLSpanElement | null;
const historyHintEl = document.getElementById('history-hint') as HTMLParagraphElement | null;
const clearHistoryBtn = document.getElementById('clear-history') as HTMLButtonElement | null;
const historyEmptyEl = document.getElementById('history-empty') as HTMLParagraphElement | null;
const historyListEl = document.getElementById('history-list') as HTMLOListElement | null;
const refreshBtn = document.getElementById('refresh-page') as HTMLButtonElement | null;
const statusEl = document.getElementById('status') as HTMLParagraphElement | null;

let currentLanguage: Language = detectBrowserLanguage();
let cachedHistory: WatchHistoryEntry[] = [];

function setStatus(text: string): void {
  if (statusEl) {
    statusEl.textContent = text;
  }
}

function isSafeHttpUrl(rawUrl: string | undefined): rawUrl is string {
  if (!rawUrl) return false;
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function formatHistoryTimestamp(timestamp: number, lang: Language): string {
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  if (lang === 'ru') {
    return `${pad(date.getDate())}.${pad(date.getMonth() + 1)}, ${pad(date.getHours())}:${pad(date.getMinutes())}`;
  }
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
}

function formatHistoryTrackerStatus(
  item: WatchHistoryTrackerEntry,
  lang: Language,
): {
  text: string;
  dotClass: string;
} {
  const tracker = getSiteLabel(item.tracker, lang) || item.trackerLabel;
  const epSuffix = item.episodeLabel ? ` (${item.episodeLabel})` : '';
  switch (item.status) {
    case 'marked':
      return {
        text: t('popup.history.status.marked', lang, { tracker, epSuffix }),
        dotClass: 'popup__history-dot--marked',
      };
    case 'already_watched':
      return {
        text: t('popup.history.status.alreadyWatched', lang, { tracker, epSuffix }),
        dotClass: 'popup__history-dot--already',
      };
    case 'auth_required':
      return {
        text: t('popup.history.status.authRequired', lang, { tracker }),
        dotClass: 'popup__history-dot--warning',
      };
    case 'not_matched':
      return {
        text: t('popup.history.status.notMatched', lang, { tracker }),
        dotClass: 'popup__history-dot--info',
      };
    default:
      return {
        text: t('popup.history.status.error', lang, { tracker }),
        dotClass: 'popup__history-dot--warning',
      };
  }
}

function renderWatchHistory(entries: readonly WatchHistoryEntry[]): void {
  cachedHistory = [...entries];
  if (historyCountEl) {
    historyCountEl.textContent = String(entries.length);
  }
  if (!historyListEl) return;

  historyListEl.textContent = '';

  const isEmpty = entries.length === 0;
  if (historyEmptyEl) historyEmptyEl.hidden = !isEmpty;
  if (historyHintEl) historyHintEl.hidden = isEmpty;
  if (clearHistoryBtn) clearHistoryBtn.hidden = isEmpty;

  if (isEmpty) return;

  const fragment = document.createDocumentFragment();

  for (const entry of entries) {
    const cinemaLabel = getSiteLabel(entry.cinema, currentLanguage) || entry.cinemaLabel;
    const item = document.createElement('li');
    item.className = 'popup__history-item';

    const mainEl = isSafeHttpUrl(entry.url)
      ? document.createElement('a')
      : document.createElement('div');
    mainEl.className = 'popup__history-main';
    if (mainEl instanceof HTMLAnchorElement) {
      mainEl.href = entry.url;
      mainEl.target = '_blank';
      mainEl.rel = 'noopener noreferrer';
      mainEl.title = t('popup.history.openOn', currentLanguage, { site: cinemaLabel });
    }

    const metaRow = document.createElement('div');
    metaRow.className = 'popup__history-meta';

    const cinemaSpan = document.createElement('span');
    cinemaSpan.className = 'popup__history-cinema';
    cinemaSpan.textContent = cinemaLabel;

    const timeSpan = document.createElement('span');
    timeSpan.className = 'popup__history-time';
    timeSpan.textContent = formatHistoryTimestamp(entry.watchedAt, currentLanguage);

    metaRow.appendChild(cinemaSpan);
    metaRow.appendChild(timeSpan);
    mainEl.appendChild(metaRow);

    if (entry.seriesTitle) {
      const seriesEl = document.createElement('div');
      seriesEl.className = 'popup__history-series';
      seriesEl.textContent = entry.seriesTitle;
      mainEl.appendChild(seriesEl);
    }

    const epText =
      [entry.episodeLabel, entry.episodeTitle].filter(Boolean).join(' — ') || entry.episodeKey;
    const epEl = document.createElement('div');
    epEl.className = 'popup__history-episode';
    epEl.textContent = epText;
    mainEl.appendChild(epEl);

    item.appendChild(mainEl);

    const trackersList = document.createElement('ul');
    trackersList.className = 'popup__history-trackers';

    if (entry.trackers.length === 0) {
      const noTrackerLi = document.createElement('li');
      noTrackerLi.className = 'popup__history-no-trackers';
      noTrackerLi.textContent = t('popup.history.noTrackers', currentLanguage);
      trackersList.appendChild(noTrackerLi);
    } else {
      for (const trackerEntry of entry.trackers) {
        const trackerLabel =
          getSiteLabel(trackerEntry.tracker, currentLanguage) || trackerEntry.trackerLabel;
        const trackerLi = document.createElement('li');
        trackerLi.className = 'popup__history-tracker';

        const { text, dotClass } = formatHistoryTrackerStatus(trackerEntry, currentLanguage);

        const dot = document.createElement('span');
        dot.className = `popup__history-dot ${dotClass}`;
        dot.setAttribute('aria-hidden', 'true');
        trackerLi.appendChild(dot);

        if (isSafeHttpUrl(trackerEntry.url)) {
          const link = document.createElement('a');
          link.className = 'popup__history-tracker-link';
          link.href = trackerEntry.url;
          link.target = '_blank';
          link.rel = 'noopener noreferrer';
          link.textContent = text;
          link.title = trackerEntry.episodeTitle
            ? `${trackerLabel}: ${trackerEntry.episodeTitle}`
            : t('popup.history.openOn', currentLanguage, { site: trackerLabel });
          trackerLi.appendChild(link);
        } else {
          const span = document.createElement('span');
          span.className = 'popup__history-tracker-link popup__history-tracker-link--static';
          span.textContent = text;
          trackerLi.appendChild(span);
        }

        trackersList.appendChild(trackerLi);
      }
    }

    item.appendChild(trackersList);
    fragment.appendChild(item);
  }

  historyListEl.appendChild(fragment);
}

function applyLanguage(lang: Language): void {
  currentLanguage = lang;
  applyTranslations(document, lang);
  renderWatchHistory(cachedHistory);
}

async function loadLanguage(): Promise<void> {
  try {
    applyLanguage(await getLanguage());
  } catch {
    applyLanguage(detectBrowserLanguage());
  }
}

async function loadWatchHistory(): Promise<void> {
  try {
    const entries = await getWatchHistory();
    renderWatchHistory(entries);
  } catch {
    renderWatchHistory([]);
  }
}

async function handleClearHistory(): Promise<void> {
  if (!clearHistoryBtn) return;
  clearHistoryBtn.disabled = true;
  try {
    const removed = await clearWatchHistory();
    renderWatchHistory([]);
    setStatus(t('popup.history.cleared', currentLanguage, { count: removed }));
  } catch {
    setStatus(t('popup.history.clearFailed', currentLanguage));
  } finally {
    clearHistoryBtn.disabled = false;
  }
}

async function handleRefreshPage(): Promise<void> {
  if (!refreshBtn) return;
  refreshBtn.disabled = true;
  refreshBtn.setAttribute('aria-busy', 'true');
  setStatus(t('popup.refresh.fetching', currentLanguage));
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id) {
      setStatus(t('popup.refresh.noActiveTab', currentLanguage));
      return;
    }
    await chrome.tabs.sendMessage(tab.id, { type: 'REFRESH_PAGE' });
    setStatus(t('popup.refresh.done', currentLanguage));
  } catch {
    setStatus(t('popup.refresh.unsupportedPage', currentLanguage));
  } finally {
    refreshBtn.disabled = false;
    refreshBtn.removeAttribute('aria-busy');
  }
}

async function handleOpenSettings(): Promise<void> {
  try {
    await chrome.runtime.openOptionsPage();
    window.close();
  } catch {
    setStatus(t('popup.openSettingsFailed', currentLanguage));
  }
}

openSettingsBtn?.addEventListener('click', () => {
  void handleOpenSettings();
});

clearHistoryBtn?.addEventListener('click', () => {
  void handleClearHistory();
});

refreshBtn?.addEventListener('click', () => {
  void handleRefreshPage();
});

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName !== 'local') return;
  if (changes[LANGUAGE_STORAGE_KEY]) {
    const nextVal = changes[LANGUAGE_STORAGE_KEY].newValue;
    applyLanguage(
      typeof nextVal === 'string' ? normalizeLanguage(nextVal) : detectBrowserLanguage(),
    );
  }
  if (changes[WATCH_HISTORY_STORAGE_KEY]) {
    void loadWatchHistory();
  }
});

void (async () => {
  await loadLanguage();
  await loadWatchHistory();
})();
