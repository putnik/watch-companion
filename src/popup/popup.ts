import {
  WATCH_HISTORY_STORAGE_KEY,
  clearWatchHistory,
  getWatchHistory,
} from '../shared/history.ts';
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

function formatHistoryTimestamp(timestamp: number): string {
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(date.getDate())}.${pad(date.getMonth() + 1)}, ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function formatHistoryTrackerStatus(item: WatchHistoryTrackerEntry): {
  text: string;
  dotClass: string;
} {
  const epSuffix = item.episodeLabel ? ` (${item.episodeLabel})` : '';
  switch (item.status) {
    case 'marked':
      return {
        text: `${item.trackerLabel} — отмечена${epSuffix}`,
        dotClass: 'popup__history-dot--marked',
      };
    case 'already_watched':
      return {
        text: `${item.trackerLabel} — уже просмотрена${epSuffix}`,
        dotClass: 'popup__history-dot--already',
      };
    case 'auth_required':
      return {
        text: `${item.trackerLabel} — требуется вход`,
        dotClass: 'popup__history-dot--warning',
      };
    case 'not_matched':
      return {
        text: `${item.trackerLabel} — серия не найдена`,
        dotClass: 'popup__history-dot--info',
      };
    default:
      return {
        text: `${item.trackerLabel} — ошибка`,
        dotClass: 'popup__history-dot--warning',
      };
  }
}

function renderWatchHistory(entries: readonly WatchHistoryEntry[]): void {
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
      mainEl.title = `Открыть на ${entry.cinemaLabel}`;
    }

    const metaRow = document.createElement('div');
    metaRow.className = 'popup__history-meta';

    const cinemaSpan = document.createElement('span');
    cinemaSpan.className = 'popup__history-cinema';
    cinemaSpan.textContent = entry.cinemaLabel;

    const timeSpan = document.createElement('span');
    timeSpan.className = 'popup__history-time';
    timeSpan.textContent = formatHistoryTimestamp(entry.watchedAt);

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
      noTrackerLi.textContent = 'Трекеры не привязаны';
      trackersList.appendChild(noTrackerLi);
    } else {
      for (const trackerEntry of entry.trackers) {
        const trackerLi = document.createElement('li');
        trackerLi.className = 'popup__history-tracker';

        const { text, dotClass } = formatHistoryTrackerStatus(trackerEntry);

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
            ? `${trackerEntry.trackerLabel}: ${trackerEntry.episodeTitle}`
            : `Открыть на ${trackerEntry.trackerLabel}`;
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
    setStatus(`История очищена (удалено записей: ${removed})`);
  } catch {
    setStatus('Не удалось очистить историю');
  } finally {
    clearHistoryBtn.disabled = false;
  }
}

async function handleRefreshPage(): Promise<void> {
  if (!refreshBtn) return;
  refreshBtn.disabled = true;
  refreshBtn.setAttribute('aria-busy', 'true');
  setStatus('Запрос данных из Викиданных…');
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id) {
      setStatus('Активная вкладка не найдена');
      return;
    }
    await chrome.tabs.sendMessage(tab.id, { type: 'REFRESH_PAGE' });
    setStatus('Страница обновлена');
  } catch {
    setStatus(
      'Откройте поддерживаемую страницу на MyShows.me, Crunchyroll, Disney+, Okko, Plex, IMDb, Кинопоиске, TMDB, Trakt.tv, Letterboxd, Rotten Tomatoes или Metacritic',
    );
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
    setStatus('Не удалось открыть настройки');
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
  if (changes[WATCH_HISTORY_STORAGE_KEY]) {
    void loadWatchHistory();
  }
});

void loadWatchHistory();
