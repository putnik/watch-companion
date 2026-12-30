import { CACHE_KEY_NAMESPACE } from '../shared/cache.ts';
import {
  DEBUG_LOGS_STORAGE_KEY,
  clearDebugLogs,
  getDebugLogs,
  type DebugLogEntry,
} from '../shared/debug-log.ts';
import {
  AUTO_TRACK_STORAGE_KEY,
  DEBUG_MODE_STORAGE_KEY,
  DEFAULT_AUTO_TRACK_ENABLED,
  DEFAULT_DEBUG_MODE_ENABLED,
  DEFAULT_ENABLED_SITES,
  DEFAULT_SITE_ORDER,
  SETTINGS_STORAGE_KEY,
  SITE_ORDER_STORAGE_KEY,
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
} from '../shared/types.ts';

const SVG_NS = 'http://www.w3.org/2000/svg';

const statusEl = document.getElementById('status') as HTMLParagraphElement | null;
const sitesCountEl = document.getElementById('sites-count') as HTMLSpanElement | null;
const sitesListEl = document.getElementById('sites-list') as HTMLOListElement | null;
const autoTrackToggleEl = document.getElementById('auto-track-toggle') as HTMLInputElement | null;
const cacheCountEl = document.getElementById('cache-count') as HTMLElement | null;
const clearCacheBtn = document.getElementById('clear-cache') as HTMLButtonElement | null;
const debugModeToggleEl = document.getElementById('debug-mode-toggle') as HTMLInputElement | null;
const debugLogsPanelEl = document.getElementById('debug-logs-panel') as HTMLElement | null;
const debugLogsCountEl = document.getElementById('debug-logs-count') as HTMLSpanElement | null;
const debugLogsToolbarEl = document.getElementById('debug-logs-toolbar') as HTMLElement | null;
const copyDebugLogsBtn = document.getElementById('copy-debug-logs') as HTMLButtonElement | null;
const clearDebugLogsBtn = document.getElementById('clear-debug-logs') as HTMLButtonElement | null;
const debugLogsEmptyEl = document.getElementById('debug-logs-empty') as HTMLParagraphElement | null;
const debugLogsListEl = document.getElementById('debug-logs-list') as HTMLOListElement | null;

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

function formatPrimarySiteRole(roles: readonly SiteRole[]): string | null {
  if (roles.includes('cinema')) return 'кинотеатр';
  if (roles.includes('tracker')) return 'трекер';
  return null;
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
  for (const item of sitesListEl.querySelectorAll('.options__site-item')) {
    item.classList.remove('options__site-item--drop-before', 'options__site-item--drop-after');
  }
}

function clearDragState(): void {
  draggedSiteId = null;
  dropTarget = null;
  if (!sitesListEl) return;
  for (const item of sitesListEl.querySelectorAll('.options__site-item')) {
    item.classList.remove(
      'options__site-item--dragging',
      'options__site-item--drop-before',
      'options__site-item--drop-after',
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
      `.options__site-item[data-site-id="${escapedId}"] .options__site-move[data-direction="${focusAfter.direction}"]`,
    );
    if (sameDirBtn && !sameDirBtn.disabled) {
      sameDirBtn.focus();
    } else {
      const opposite = focusAfter.direction === 'up' ? 'down' : 'up';
      const fallbackBtn = sitesListEl.querySelector<HTMLButtonElement>(
        `.options__site-item[data-site-id="${escapedId}"] .options__site-move[data-direction="${opposite}"]`,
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
    const checkboxId = `site-toggle-${site.id}`;

    const item = document.createElement('li');
    item.className = 'options__site-item';
    item.draggable = true;
    item.dataset.siteId = site.id;

    item.addEventListener('dragstart', (event) => {
      if (event.target instanceof Element && event.target.closest('button, input')) {
        event.preventDefault();
        return;
      }
      draggedSiteId = site.id;
      dropTarget = null;
      item.classList.add('options__site-item--dragging');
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
        position === 'before' ? 'options__site-item--drop-before' : 'options__site-item--drop-after',
      );
    });

    item.addEventListener('dragend', () => {
      clearDragState();
    });

    const handle = document.createElement('span');
    handle.className = 'options__site-handle';
    handle.setAttribute('aria-hidden', 'true');
    handle.title = 'Перетащите, чтобы изменить порядок';
    handle.appendChild(createGripIcon());

    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.id = checkboxId;
    checkbox.className = 'options__site-checkbox';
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

    const label = document.createElement('label');
    label.className = 'options__site-option';
    label.htmlFor = checkboxId;

    const text = document.createElement('span');
    text.className = 'options__site-label';
    text.textContent = site.label;
    label.appendChild(text);

    const roleBadgeText = formatPrimarySiteRole(site.roles);
    if (roleBadgeText) {
      const badge = document.createElement('span');
      badge.className = 'options__site-role';
      badge.textContent = roleBadgeText;
      label.appendChild(badge);
    }

    const controls = document.createElement('div');
    controls.className = 'options__site-controls';

    const moveUpBtn = document.createElement('button');
    moveUpBtn.type = 'button';
    moveUpBtn.className = 'options__site-move';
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
    moveDownBtn.className = 'options__site-move';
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
    item.appendChild(checkbox);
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

async function loadAutoTrackSetting(): Promise<void> {
  if (!autoTrackToggleEl) return;
  try {
    autoTrackToggleEl.checked = await getAutoTrackEnabled();
  } catch {
    autoTrackToggleEl.checked = DEFAULT_AUTO_TRACK_ENABLED;
  }
}

function updateDebugLogsVisibility(): void {
  const shouldShow = debugModeEnabled || cachedDebugLogs.length > 0;
  if (debugLogsPanelEl) {
    debugLogsPanelEl.hidden = !shouldShow;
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

function formatDebugTime(timestamp: number): string {
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n: number, len = 2) => String(n).padStart(len, '0');
  return `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}.${pad(date.getMilliseconds(), 3)}`;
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
  const newestFirst = [...entries].reverse().slice(0, 200);

  for (const entry of newestFirst) {
    const item = document.createElement('li');
    item.className = 'options__debug-item';

    const head = document.createElement('div');
    head.className = 'options__debug-head';

    const evSpan = document.createElement('span');
    evSpan.className = 'options__debug-event';
    evSpan.textContent = `[${entry.source}] ${entry.event}`;

    const tsSpan = document.createElement('span');
    tsSpan.textContent = formatDebugTime(entry.ts);

    head.appendChild(evSpan);
    head.appendChild(tsSpan);
    item.appendChild(head);

    if (entry.data && Object.keys(entry.data).length > 0) {
      const dataEl = document.createElement('div');
      dataEl.className = 'options__debug-data';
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
  if (!clearCacheBtn) return;
  clearCacheBtn.disabled = true;
  setStatus('Очистка кеша…');
  try {
    const response = (await chrome.runtime.sendMessage({
      type: 'CLEAR_CACHE',
    })) as ClearCacheResponse;
    if (response?.ok) {
      setStatus(`Удалено записей кеша: ${response.removed}`);
      await loadCacheStats();
    } else {
      setStatus('Не удалось очистить кеш');
    }
  } catch {
    setStatus('Ошибка при очистке кеша');
  } finally {
    clearCacheBtn.disabled = false;
  }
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

copyDebugLogsBtn?.addEventListener('click', () => {
  void handleCopyDebugLogs();
});

clearDebugLogsBtn?.addEventListener('click', () => {
  void handleClearDebugLogs();
});

clearCacheBtn?.addEventListener('click', () => {
  void handleClearCache();
});

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName !== 'local') return;
  if (changes[DEBUG_LOGS_STORAGE_KEY]) {
    void loadDebugLogs();
  }
  if (changes[AUTO_TRACK_STORAGE_KEY]) {
    void loadAutoTrackSetting();
  }
  if (changes[DEBUG_MODE_STORAGE_KEY]) {
    void loadDebugModeSetting();
  }
  if ((changes[SETTINGS_STORAGE_KEY] || changes[SITE_ORDER_STORAGE_KEY]) && !isSaving) {
    void loadSiteSettings();
  }
  if (Object.keys(changes).some((key) => key.startsWith(CACHE_KEY_NAMESPACE))) {
    void loadCacheStats();
  }
});

void loadSiteSettings();
void loadAutoTrackSetting();
void loadDebugModeSetting();
void loadDebugLogs();
void loadCacheStats();
