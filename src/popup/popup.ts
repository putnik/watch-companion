import {
  DEBUG_LOGS_STORAGE_KEY,
  clearDebugLogs,
  getDebugLogs,
  type DebugLogEntry,
} from '../shared/debug-log.ts';
import {
  WATCH_HISTORY_STORAGE_KEY,
  clearWatchHistory,
  getWatchHistory,
} from '../shared/history.ts';
import {
  DEFAULT_AUTO_TRACK_ENABLED,
  DEFAULT_DEBUG_MODE_ENABLED,
  DEFAULT_ENABLED_SITES,
  DEFAULT_SITE_ORDER,
  SUPPORTED_SITES,
  getAutoTrackEnabled,
  getDebugModeEnabled,
  getSiteOption,
  getSiteSettings,
  moveSiteRelative,
  reorderSiteList,
  setAutoTrackEnabled,
  setDebugModeEnabled,
  setSiteSettings,
  type SiteId,
} from '../shared/settings.ts';
import type {
  CacheStatsResponse,
  ClearCacheResponse,
  SiteRole,
  WatchHistoryEntry,
  WatchHistoryTrackerEntry,
} from '../shared/types.ts';

const SVG_NS = 'http://www.w3.org/2000/svg';

const cacheCountEl = document.getElementById('cache-count') as HTMLSpanElement | null;
const autoTrackToggleEl = document.getElementById('auto-track-toggle') as HTMLInputElement | null;
const debugModeToggleEl = document.getElementById('debug-mode-toggle') as HTMLInputElement | null;
const toggleSitesBtn = document.getElementById('toggle-sites') as HTMLButtonElement | null;
const sitesCountEl = document.getElementById('sites-count') as HTMLSpanElement | null;
const sitesPanelEl = document.getElementById('sites-panel') as HTMLElement | null;
const sitesListEl = document.getElementById('sites-list') as HTMLOListElement | null;
const toggleHistoryBtn = document.getElementById('toggle-history') as HTMLButtonElement | null;
const historyCountEl = document.getElementById('history-count') as HTMLSpanElement | null;
const historyPanelEl = document.getElementById('history-panel') as HTMLElement | null;
const historyToolbarEl = document.getElementById('history-toolbar') as HTMLElement | null;
const clearHistoryBtn = document.getElementById('clear-history') as HTMLButtonElement | null;
const historyEmptyEl = document.getElementById('history-empty') as HTMLParagraphElement | null;
const historyListEl = document.getElementById('history-list') as HTMLOListElement | null;
const toggleDebugLogsBtn = document.getElementById('toggle-debug-logs') as HTMLButtonElement | null;
const debugLogsCountEl = document.getElementById('debug-logs-count') as HTMLSpanElement | null;
const debugLogsPanelEl = document.getElementById('debug-logs-panel') as HTMLElement | null;
const debugLogsToolbarEl = document.getElementById('debug-logs-toolbar') as HTMLElement | null;
const copyDebugLogsBtn = document.getElementById('copy-debug-logs') as HTMLButtonElement | null;
const clearDebugLogsBtn = document.getElementById('clear-debug-logs') as HTMLButtonElement | null;
const debugLogsEmptyEl = document.getElementById('debug-logs-empty') as HTMLParagraphElement | null;
const debugLogsListEl = document.getElementById('debug-logs-list') as HTMLOListElement | null;
const refreshBtn = document.getElementById('refresh-page') as HTMLButtonElement | null;
const clearBtn = document.getElementById('clear-cache') as HTMLButtonElement | null;
const statusEl = document.getElementById('status') as HTMLParagraphElement | null;

let siteOrder: SiteId[] = [...DEFAULT_SITE_ORDER];
let selectedSites = new Set<SiteId>();
let debugModeEnabled = DEFAULT_DEBUG_MODE_ENABLED;
let cachedDebugLogs: DebugLogEntry[] = [];
let isSaving = false;
let pendingSaveStatus: string | null = null;

let draggedSiteId: SiteId | null = null;
let dropTarget: { siteId: SiteId; position: 'before' | 'after' } | null = null;

function setStatus(text: string): void {
  if (statusEl) {
    statusEl.textContent = text;
  }
}

function updateSitesCount(): void {
  if (sitesCountEl) {
    sitesCountEl.textContent = `${selectedSites.size} / ${SUPPORTED_SITES.length}`;
  }
}

function createGripIcon(): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 10 14');
  svg.setAttribute('width', '10');
  svg.setAttribute('height', '14');
  svg.setAttribute('aria-hidden', 'true');

  const coords: readonly [number, number][] = [
    [3, 3],
    [7, 3],
    [3, 7],
    [7, 7],
    [3, 11],
    [7, 11],
  ];
  for (const [cx, cy] of coords) {
    const dot = document.createElementNS(SVG_NS, 'circle');
    dot.setAttribute('cx', String(cx));
    dot.setAttribute('cy', String(cy));
    dot.setAttribute('r', '1.15');
    dot.setAttribute('fill', 'currentColor');
    svg.appendChild(dot);
  }
  return svg;
}

function createArrowIcon(direction: 'up' | 'down'): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 12 12');
  svg.setAttribute('width', '12');
  svg.setAttribute('height', '12');
  svg.setAttribute('aria-hidden', 'true');

  const path = document.createElementNS(SVG_NS, 'path');
  path.setAttribute('d', direction === 'up' ? 'M2.5 7.5L6 4L9.5 7.5' : 'M2.5 4.5L6 8L9.5 4.5');
  path.setAttribute('fill', 'none');
  path.setAttribute('stroke', 'currentColor');
  path.setAttribute('stroke-width', '1.5');
  path.setAttribute('stroke-linecap', 'round');
  path.setAttribute('stroke-linejoin', 'round');
  svg.appendChild(path);
  return svg;
}

function persistSiteSettings(statusText = 'Настройки сайтов сохранены'): void {
  pendingSaveStatus = statusText;
  if (!isSaving) {
    void flushPendingSaves();
  }
}

async function flushPendingSaves(): Promise<void> {
  isSaving = true;
  try {
    while (pendingSaveStatus !== null) {
      const statusText = pendingSaveStatus;
      pendingSaveStatus = null;

      const orderSnapshot = [...siteOrder];
      const enabledSnapshot = orderSnapshot.filter((id) => selectedSites.has(id));

      try {
        const saved = await setSiteSettings({
          enabledSites: enabledSnapshot,
          siteOrder: orderSnapshot,
        });
        if (pendingSaveStatus === null) {
          siteOrder = saved.siteOrder;
          selectedSites = new Set(saved.enabledSites);
          updateSitesCount();
          setStatus(statusText);
        }
      } catch {
        if (pendingSaveStatus === null) {
          setStatus('Не удалось сохранить настройки');
        }
      }
    }
  } finally {
    isSaving = false;
  }
}

function clearDropIndicators(): void {
  if (!sitesListEl) return;
  for (const item of sitesListEl.querySelectorAll('.popup__site-item')) {
    item.classList.remove('popup__site-item--drop-before', 'popup__site-item--drop-after');
  }
}

function clearDragState(): void {
  draggedSiteId = null;
  dropTarget = null;
  if (!sitesListEl) return;
  for (const item of sitesListEl.querySelectorAll('.popup__site-item')) {
    item.classList.remove(
      'popup__site-item--dragging',
      'popup__site-item--drop-before',
      'popup__site-item--drop-after',
    );
  }
}

function commitOrderChange(
  nextOrder: SiteId[],
  focusAfter?: { siteId: SiteId; direction: 'up' | 'down' },
): void {
  const changed = nextOrder.some((id, index) => id !== siteOrder[index]);
  if (!changed) return;

  siteOrder = nextOrder;
  renderSitesList();
  persistSiteSettings('Порядок сайтов сохранён');

  if (focusAfter && sitesListEl) {
    const escapedId = CSS.escape(focusAfter.siteId);
    const sameDirBtn = sitesListEl.querySelector<HTMLButtonElement>(
      `.popup__site-item[data-site-id="${escapedId}"] .popup__site-move[data-direction="${focusAfter.direction}"]`,
    );
    if (sameDirBtn && !sameDirBtn.disabled) {
      sameDirBtn.focus();
    } else {
      const opposite = focusAfter.direction === 'up' ? 'down' : 'up';
      const fallbackBtn = sitesListEl.querySelector<HTMLButtonElement>(
        `.popup__site-item[data-site-id="${escapedId}"] .popup__site-move[data-direction="${opposite}"]`,
      );
      fallbackBtn?.focus();
    }
  }
}

function renderSitesList(): void {
  if (!sitesListEl) return;
  sitesListEl.textContent = '';

  const fragment = document.createDocumentFragment();
  const lastIndex = siteOrder.length - 1;

  for (let index = 0; index < siteOrder.length; index++) {
    const siteId = siteOrder[index]!;
    const site = getSiteOption(siteId);

    const item = document.createElement('li');
    item.className = 'popup__site-item';
    item.draggable = true;
    item.dataset.siteId = site.id;

    item.addEventListener('dragstart', (event) => {
      if (event.target instanceof Element && event.target.closest('button, input')) {
        event.preventDefault();
        return;
      }
      draggedSiteId = site.id;
      dropTarget = null;
      item.classList.add('popup__site-item--dragging');
      if (event.dataTransfer) {
        event.dataTransfer.effectAllowed = 'move';
        event.dataTransfer.setData('text/plain', site.id);
      }
    });

    item.addEventListener('dragover', (event) => {
      if (!draggedSiteId) return;
      event.preventDefault();
      if (event.dataTransfer) {
        event.dataTransfer.dropEffect = 'move';
      }

      if (draggedSiteId === site.id) {
        dropTarget = null;
        clearDropIndicators();
        return;
      }

      const rect = item.getBoundingClientRect();
      const position: 'before' | 'after' =
        event.clientY < rect.top + rect.height / 2 ? 'before' : 'after';

      if (dropTarget?.siteId === site.id && dropTarget.position === position) {
        return;
      }

      dropTarget = { siteId: site.id, position };
      clearDropIndicators();
      item.classList.add(
        position === 'before' ? 'popup__site-item--drop-before' : 'popup__site-item--drop-after',
      );
    });

    item.addEventListener('dragend', () => {
      clearDragState();
    });

    const handle = document.createElement('span');
    handle.className = 'popup__site-handle';
    handle.setAttribute('aria-hidden', 'true');
    handle.title = 'Перетащите, чтобы изменить порядок';
    handle.appendChild(createGripIcon());

    const label = document.createElement('label');
    label.className = 'popup__site-option';

    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.className = 'popup__site-checkbox';
    checkbox.value = site.id;
    checkbox.checked = selectedSites.has(site.id);
    checkbox.addEventListener('change', () => {
      if (checkbox.checked) {
        selectedSites.add(site.id);
      } else {
        selectedSites.delete(site.id);
      }
      updateSitesCount();
      persistSiteSettings();
    });

    const text = document.createElement('span');
    text.className = 'popup__site-label';
    text.textContent = site.label;

    label.appendChild(checkbox);
    label.appendChild(text);

    const roleBadgeText = formatPrimarySiteRole(site.roles);
    if (roleBadgeText) {
      const badge = document.createElement('span');
      badge.className = 'popup__site-role';
      badge.textContent = roleBadgeText;
      label.appendChild(badge);
    }

    const controls = document.createElement('div');
    controls.className = 'popup__site-controls';

    const moveUpBtn = document.createElement('button');
    moveUpBtn.type = 'button';
    moveUpBtn.className = 'popup__site-move';
    moveUpBtn.dataset.direction = 'up';
    moveUpBtn.disabled = index === 0;
    moveUpBtn.title = 'Переместить выше';
    moveUpBtn.setAttribute('aria-label', `Переместить «${site.label}» выше`);
    moveUpBtn.appendChild(createArrowIcon('up'));
    moveUpBtn.addEventListener('click', () => {
      commitOrderChange(reorderSiteList(siteOrder, site.id, index - 1), {
        siteId: site.id,
        direction: 'up',
      });
    });

    const moveDownBtn = document.createElement('button');
    moveDownBtn.type = 'button';
    moveDownBtn.className = 'popup__site-move';
    moveDownBtn.dataset.direction = 'down';
    moveDownBtn.disabled = index === lastIndex;
    moveDownBtn.title = 'Переместить ниже';
    moveDownBtn.setAttribute('aria-label', `Переместить «${site.label}» ниже`);
    moveDownBtn.appendChild(createArrowIcon('down'));
    moveDownBtn.addEventListener('click', () => {
      commitOrderChange(reorderSiteList(siteOrder, site.id, index + 1), {
        siteId: site.id,
        direction: 'down',
      });
    });

    controls.appendChild(moveUpBtn);
    controls.appendChild(moveDownBtn);

    item.appendChild(handle);
    item.appendChild(label);
    item.appendChild(controls);
    fragment.appendChild(item);
  }

  sitesListEl.appendChild(fragment);
  updateSitesCount();
}

sitesListEl?.addEventListener('dragover', (event) => {
  if (!draggedSiteId) return;
  event.preventDefault();
  if (event.dataTransfer) {
    event.dataTransfer.dropEffect = 'move';
  }
});

sitesListEl?.addEventListener('dragleave', (event) => {
  if (!draggedSiteId) return;
  const related = event.relatedTarget;
  if (related instanceof Node && sitesListEl.contains(related)) {
    return;
  }
  const rect = sitesListEl.getBoundingClientRect();
  const isInside =
    event.clientX >= rect.left &&
    event.clientX <= rect.right &&
    event.clientY >= rect.top &&
    event.clientY <= rect.bottom;
  if (!isInside) {
    dropTarget = null;
    clearDropIndicators();
  }
});

sitesListEl?.addEventListener('drop', (event) => {
  if (!draggedSiteId) return;
  event.preventDefault();
  const sourceId = draggedSiteId;
  const target = dropTarget;
  clearDragState();

  if (target) {
    commitOrderChange(moveSiteRelative(siteOrder, sourceId, target.siteId, target.position));
  }
});

async function loadSiteSettings(): Promise<void> {
  try {
    const settings = await getSiteSettings();
    siteOrder = settings.siteOrder;
    selectedSites = new Set(settings.enabledSites);
  } catch {
    siteOrder = [...DEFAULT_SITE_ORDER];
    selectedSites = new Set(DEFAULT_ENABLED_SITES);
  }
  renderSitesList();
}

function setPanelOpen(
  toggleBtn: HTMLButtonElement | null,
  panelEl: HTMLElement | null,
  open: boolean,
): void {
  if (!toggleBtn || !panelEl) return;
  panelEl.hidden = !open;
  toggleBtn.setAttribute('aria-expanded', String(open));
}

function toggleSitesPanel(): void {
  if (!toggleSitesBtn || !sitesPanelEl) return;
  const shouldOpen = Boolean(sitesPanelEl.hidden);
  setPanelOpen(toggleSitesBtn, sitesPanelEl, shouldOpen);
  if (shouldOpen) {
    setPanelOpen(toggleHistoryBtn, historyPanelEl, false);
    setPanelOpen(toggleDebugLogsBtn, debugLogsPanelEl, false);
  }
}

function toggleHistoryPanel(): void {
  if (!toggleHistoryBtn || !historyPanelEl) return;
  const shouldOpen = Boolean(historyPanelEl.hidden);
  setPanelOpen(toggleHistoryBtn, historyPanelEl, shouldOpen);
  if (shouldOpen) {
    setPanelOpen(toggleSitesBtn, sitesPanelEl, false);
    setPanelOpen(toggleDebugLogsBtn, debugLogsPanelEl, false);
  }
}

function toggleDebugLogsPanel(): void {
  if (!toggleDebugLogsBtn || !debugLogsPanelEl) return;
  const shouldOpen = Boolean(debugLogsPanelEl.hidden);
  setPanelOpen(toggleDebugLogsBtn, debugLogsPanelEl, shouldOpen);
  if (shouldOpen) {
    setPanelOpen(toggleSitesBtn, sitesPanelEl, false);
    setPanelOpen(toggleHistoryBtn, historyPanelEl, false);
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
  if (historyToolbarEl) historyToolbarEl.hidden = isEmpty;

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

function formatDebugTime(timestamp: number): string {
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n: number, len = 2) => String(n).padStart(len, '0');
  return `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}.${pad(date.getMilliseconds(), 3)}`;
}

function updateDebugLogsVisibility(): void {
  const shouldShowToggle = debugModeEnabled || cachedDebugLogs.length > 0;
  if (toggleDebugLogsBtn) {
    toggleDebugLogsBtn.hidden = !shouldShowToggle;
  }
  if (!shouldShowToggle) {
    setPanelOpen(toggleDebugLogsBtn, debugLogsPanelEl, false);
  }
}

function renderDebugLogs(entries: readonly DebugLogEntry[]): void {
  cachedDebugLogs = [...entries];
  if (debugLogsCountEl) {
    debugLogsCountEl.textContent = String(entries.length);
  }
  updateDebugLogsVisibility();
  if (!debugLogsListEl) return;

  debugLogsListEl.textContent = '';

  const isEmpty = entries.length === 0;
  if (debugLogsEmptyEl) debugLogsEmptyEl.hidden = !isEmpty;
  if (debugLogsToolbarEl) debugLogsToolbarEl.hidden = isEmpty;

  if (isEmpty) return;

  const fragment = document.createDocumentFragment();
  const newestFirst = [...entries].reverse().slice(0, 60);

  for (const entry of newestFirst) {
    const item = document.createElement('li');
    item.className = 'popup__debug-item';

    const head = document.createElement('div');
    head.className = 'popup__debug-head';

    const evSpan = document.createElement('span');
    evSpan.className = 'popup__debug-event';
    evSpan.textContent = `[${entry.source}] ${entry.event}`;

    const tsSpan = document.createElement('span');
    tsSpan.textContent = formatDebugTime(entry.ts);

    head.appendChild(evSpan);
    head.appendChild(tsSpan);
    item.appendChild(head);

    if (entry.data && Object.keys(entry.data).length > 0) {
      const dataEl = document.createElement('div');
      dataEl.className = 'popup__debug-data';
      dataEl.textContent = JSON.stringify(entry.data);
      item.appendChild(dataEl);
    }

    fragment.appendChild(item);
  }

  debugLogsListEl.appendChild(fragment);
}

async function loadDebugLogs(): Promise<void> {
  try {
    const entries = await getDebugLogs();
    renderDebugLogs(entries);
  } catch {
    renderDebugLogs([]);
  }
}

async function handleCopyDebugLogs(): Promise<void> {
  if (!copyDebugLogsBtn) return;
  try {
    const entries = await getDebugLogs();
    await navigator.clipboard.writeText(JSON.stringify(entries, null, 2));
    setStatus(`Скопировано логов: ${entries.length}`);
  } catch {
    setStatus('Не удалось скопировать логи');
  }
}

async function handleClearDebugLogs(): Promise<void> {
  if (!clearDebugLogsBtn) return;
  clearDebugLogsBtn.disabled = true;
  try {
    const removed = await clearDebugLogs();
    renderDebugLogs([]);
    setStatus(`Логи очищены (удалено: ${removed})`);
  } catch {
    setStatus('Не удалось очистить логи');
  } finally {
    clearDebugLogsBtn.disabled = false;
  }
}

async function loadCacheStats(): Promise<void> {
  if (!cacheCountEl) return;
  try {
    const response = (await chrome.runtime.sendMessage({
      type: 'GET_CACHE_STATS',
    })) as CacheStatsResponse;
    if (response?.ok) {
      cacheCountEl.textContent = `${response.stats.valid} записей`;
    } else {
      cacheCountEl.textContent = 'Недоступно';
    }
  } catch {
    cacheCountEl.textContent = 'Недоступно';
  }
}

async function handleClearCache(): Promise<void> {
  if (!clearBtn) return;
  clearBtn.disabled = true;
  setStatus('Очистка кеша…');
  try {
    const response = (await chrome.runtime.sendMessage({
      type: 'CLEAR_CACHE',
    })) as ClearCacheResponse;
    if (response?.ok) {
      setStatus(`Удалено записей: ${response.removed}`);
      await loadCacheStats();
    } else {
      setStatus('Не удалось очистить кеш');
    }
  } catch {
    setStatus('Ошибка при очистке кеша');
  } finally {
    clearBtn.disabled = false;
  }
}

async function handleRefreshPage(): Promise<void> {
  if (!refreshBtn) return;
  refreshBtn.disabled = true;
  setStatus('Запрос данных из Викиданных…');
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id) {
      setStatus('Активная вкладка не найдена');
      return;
    }
    await chrome.tabs.sendMessage(tab.id, { type: 'REFRESH_PAGE' });
    setStatus('Страница обновлена');
    await loadCacheStats();
  } catch {
    setStatus(
      'Откройте поддерживаемую страницу на MyShows.me, Crunchyroll, Disney+, Okko, IMDb, Кинопоиске или TMDB',
    );
  } finally {
    refreshBtn.disabled = false;
  }
}

function formatPrimarySiteRole(roles: readonly SiteRole[]): string | null {
  if (roles.includes('cinema')) return 'кинотеатр';
  if (roles.includes('tracker')) return 'трекер';
  return null;
}

async function loadAutoTrackSetting(): Promise<void> {
  if (!autoTrackToggleEl) return;
  try {
    autoTrackToggleEl.checked = await getAutoTrackEnabled();
  } catch {
    autoTrackToggleEl.checked = DEFAULT_AUTO_TRACK_ENABLED;
  }
}

async function loadDebugModeSetting(): Promise<void> {
  try {
    debugModeEnabled = await getDebugModeEnabled();
  } catch {
    debugModeEnabled = DEFAULT_DEBUG_MODE_ENABLED;
  }
  if (debugModeToggleEl) {
    debugModeToggleEl.checked = debugModeEnabled;
  }
  updateDebugLogsVisibility();
}

autoTrackToggleEl?.addEventListener('change', async () => {
  const nextValue = Boolean(autoTrackToggleEl.checked);
  try {
    await setAutoTrackEnabled(nextValue);
    setStatus(nextValue ? 'Автоотметка серий включена' : 'Автоотметка серий выключена');
  } catch {
    setStatus('Не удалось сохранить настройку');
  }
});

debugModeToggleEl?.addEventListener('change', async () => {
  const nextValue = Boolean(debugModeToggleEl.checked);
  try {
    debugModeEnabled = await setDebugModeEnabled(nextValue);
    updateDebugLogsVisibility();
    setStatus(nextValue ? 'Debug-режим включён' : 'Debug-режим выключен');
  } catch {
    setStatus('Не удалось сохранить настройку');
  }
});

toggleSitesBtn?.addEventListener('click', () => {
  toggleSitesPanel();
});

toggleHistoryBtn?.addEventListener('click', () => {
  toggleHistoryPanel();
});

toggleDebugLogsBtn?.addEventListener('click', () => {
  toggleDebugLogsPanel();
});

clearHistoryBtn?.addEventListener('click', () => {
  void handleClearHistory();
});

copyDebugLogsBtn?.addEventListener('click', () => {
  void handleCopyDebugLogs();
});

clearDebugLogsBtn?.addEventListener('click', () => {
  void handleClearDebugLogs();
});

clearBtn?.addEventListener('click', () => {
  void handleClearCache();
});

refreshBtn?.addEventListener('click', () => {
  void handleRefreshPage();
});

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName !== 'local') return;
  if (changes[WATCH_HISTORY_STORAGE_KEY]) {
    void loadWatchHistory();
  }
  if (changes[DEBUG_LOGS_STORAGE_KEY]) {
    void loadDebugLogs();
  }
});

void loadSiteSettings();
void loadAutoTrackSetting();
void loadDebugModeSetting();
void loadWatchHistory();
void loadDebugLogs();
void loadCacheStats();
