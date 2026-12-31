import { createSiteCountryFlag, createSiteIcon } from '../content/icons.ts';
import { CACHE_KEY_NAMESPACE } from '../shared/cache.ts';
import {
  DEBUG_LOGS_STORAGE_KEY,
  clearDebugLogs,
  getDebugLogs,
  type DebugLogEntry,
} from '../shared/debug-log.ts';
import {
  SUPPORTED_LANGUAGES,
  applyTranslations,
  detectBrowserLanguage,
  formatCacheEntryCount,
  formatSiteRoleLabel,
  normalizeLanguage,
  t,
  type Language,
  type MessageKey,
} from '../shared/i18n.ts';
import {
  AUTO_TRACK_STORAGE_KEY,
  DEBUG_MODE_STORAGE_KEY,
  DEFAULT_AUTO_TRACK_ENABLED,
  DEFAULT_DEBUG_MODE_ENABLED,
  DEFAULT_ENABLED_SITES,
  DEFAULT_SHOW_MISSING_LINKS,
  DEFAULT_SITE_ORDER,
  LANGUAGE_STORAGE_KEY,
  SETTINGS_STORAGE_KEY,
  SHOW_MISSING_LINKS_STORAGE_KEY,
  SITE_ORDER_STORAGE_KEY,
  SUPPORTED_SITES,
  filterSiteIds,
  getAutoTrackEnabled,
  getAvailableSiteCountries,
  getDebugModeEnabled,
  getLanguage,
  getShowMissingLinks,
  getSiteCountryMeta,
  getSiteLabel,
  getSiteOption,
  getSiteSettings,
  moveSelectedSite,
  moveSiteRelative,
  setAutoTrackEnabled,
  setDebugModeEnabled,
  setLanguage,
  setShowMissingLinks,
  setSiteSettings,
  splitSitesBySelection,
  type SiteCountryFilter,
  type SiteId,
  type SiteRoleFilter,
} from '../shared/settings.ts';
import type {
  CacheStatsResponse,
  ClearCacheResponse,
  SiteCountry,
  SiteRole,
} from '../shared/types.ts';

const SVG_NS = 'http://www.w3.org/2000/svg';

const statusEl = document.getElementById('status') as HTMLParagraphElement | null;
const languageSelectEl = document.getElementById('language-select') as HTMLSelectElement | null;
const sitesCountEl = document.getElementById('sites-count') as HTMLSpanElement | null;
const selectedSitesCountEl = document.getElementById(
  'selected-sites-count',
) as HTMLSpanElement | null;
const selectedSitesEmptyEl = document.getElementById(
  'selected-sites-empty',
) as HTMLParagraphElement | null;
const selectedSitesListEl = document.getElementById(
  'selected-sites-list',
) as HTMLOListElement | null;
const unselectedSitesCountEl = document.getElementById(
  'unselected-sites-count',
) as HTMLSpanElement | null;
const unselectedSitesEmptyEl = document.getElementById(
  'unselected-sites-empty',
) as HTMLParagraphElement | null;
const unselectedSitesListEl = document.getElementById(
  'unselected-sites-list',
) as HTMLUListElement | null;
const unselectedRoleFilterEl = document.getElementById(
  'unselected-role-filter',
) as HTMLSelectElement | null;
const unselectedCountryFilterEl = document.getElementById(
  'unselected-country-filter',
) as HTMLSelectElement | null;
const unselectedFilterResetBtn = document.getElementById(
  'unselected-filter-reset',
) as HTMLButtonElement | null;
const showMissingLinksToggleEl = document.getElementById(
  'show-missing-links-toggle',
) as HTMLInputElement | null;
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

let currentLanguage: Language = detectBrowserLanguage();
let siteOrder: SiteId[] = [...DEFAULT_SITE_ORDER];
let selectedSites = new Set<SiteId>();
let unselectedRoleFilter: SiteRoleFilter = 'all';
let unselectedCountryFilter: SiteCountryFilter = 'all';
let debugModeEnabled = DEFAULT_DEBUG_MODE_ENABLED;
let cachedDebugLogs: DebugLogEntry[] = [];
let cacheStatsState: 'loading' | 'loaded' | 'unavailable' = 'loading';
let cachedValidCount = 0;
let isSaving = false;
let pendingSaveStatusKey: MessageKey | null = null;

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
  if (roles.includes('cinema')) return formatSiteRoleLabel('cinema', currentLanguage);
  if (roles.includes('tracker')) return formatSiteRoleLabel('tracker', currentLanguage);
  if (roles.includes('database')) return formatSiteRoleLabel('database', currentLanguage);
  return null;
}

function initLanguageOptions(): void {
  if (!languageSelectEl) return;
  languageSelectEl.textContent = '';
  for (const optionMeta of SUPPORTED_LANGUAGES) {
    const option = document.createElement('option');
    option.value = optionMeta.code;
    option.textContent = optionMeta.label;
    languageSelectEl.appendChild(option);
  }
  languageSelectEl.value = currentLanguage;
}

function renderCountryFilterOptions(): void {
  if (!unselectedCountryFilterEl) return;

  unselectedCountryFilterEl.textContent = '';

  const allOption = document.createElement('option');
  allOption.value = 'all';
  allOption.textContent = t('options.sites.filterCountryAll', currentLanguage);
  unselectedCountryFilterEl.appendChild(allOption);

  for (const country of getAvailableSiteCountries(currentLanguage)) {
    const meta = getSiteCountryMeta(country, currentLanguage);
    const option = document.createElement('option');
    option.value = country;
    option.textContent = `${meta.flag} ${meta.filterLabel}`;
    unselectedCountryFilterEl.appendChild(option);
  }

  unselectedCountryFilterEl.value = unselectedCountryFilter;
}

function renderCacheCount(): void {
  if (!cacheCountEl) return;
  if (cacheStatsState === 'loading') {
    cacheCountEl.textContent = t('options.cache.loading', currentLanguage);
  } else if (cacheStatsState === 'loaded') {
    cacheCountEl.textContent = formatCacheEntryCount(cachedValidCount, currentLanguage);
  } else {
    cacheCountEl.textContent = t('options.cache.unavailable', currentLanguage);
  }
}

function applyLanguage(lang: Language): void {
  currentLanguage = lang;
  if (languageSelectEl) {
    languageSelectEl.value = lang;
  }
  applyTranslations(document, lang);
  document.title = t('options.pageTitle', lang);
  renderCountryFilterOptions();
  renderSitesList();
  renderCacheCount();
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

function persistSiteSettings(statusKey: MessageKey = 'options.sites.saved'): void {
  pendingSaveStatusKey = statusKey;
  if (!isSaving) {
    void flushPendingSaves();
  }
}

async function flushPendingSaves(): Promise<void> {
  isSaving = true;
  try {
    while (pendingSaveStatusKey !== null) {
      const statusKey = pendingSaveStatusKey;
      pendingSaveStatusKey = null;

      const orderSnapshot = [...siteOrder];
      const enabledSnapshot = orderSnapshot.filter((id) => selectedSites.has(id));

      try {
        const saved = await setSiteSettings({
          enabledSites: enabledSnapshot,
          siteOrder: orderSnapshot,
        });
        if (pendingSaveStatusKey === null) {
          siteOrder = saved.siteOrder;
          selectedSites = new Set(saved.enabledSites);
          updateSitesCount();
          setStatus(t(statusKey, currentLanguage));
        }
      } catch {
        if (pendingSaveStatusKey === null) {
          setStatus(t('options.sites.saveFailed', currentLanguage));
        }
      }
    }
  } finally {
    isSaving = false;
  }
}

function clearDropIndicators(): void {
  if (!selectedSitesListEl) return;
  for (const item of selectedSitesListEl.querySelectorAll('.options__site-item')) {
    item.classList.remove('options__site-item--drop-before', 'options__site-item--drop-after');
  }
}

function clearDragState(): void {
  draggedSiteId = null;
  dropTarget = null;
  if (!selectedSitesListEl) return;
  for (const item of selectedSitesListEl.querySelectorAll('.options__site-item')) {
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
  persistSiteSettings('options.sites.orderSaved');

  if (focusAfter && selectedSitesListEl) {
    const escapedId = CSS.escape(focusAfter.siteId);
    const sameDirBtn = selectedSitesListEl.querySelector<HTMLButtonElement>(
      `.options__site-item[data-site-id="${escapedId}"] .options__site-move[data-direction="${focusAfter.direction}"]`,
    );
    if (sameDirBtn && !sameDirBtn.disabled) {
      sameDirBtn.focus();
    } else {
      const opposite = focusAfter.direction === 'up' ? 'down' : 'up';
      const fallbackBtn = selectedSitesListEl.querySelector<HTMLButtonElement>(
        `.options__site-item[data-site-id="${escapedId}"] .options__site-move[data-direction="${opposite}"]`,
      );
      fallbackBtn?.focus();
    }
  }
}

function createSiteItemElement(
  siteId: SiteId,
  options: {
    selected: boolean;
    index: number;
    total: number;
  },
): HTMLLIElement {
  const site = getSiteOption(siteId);
  const siteLabel = getSiteLabel(site.id, currentLanguage);
  const countryMeta = getSiteCountryMeta(site.country, currentLanguage);
  const checkboxId = `site-toggle-${site.id}`;

  const item = document.createElement('li');
  item.className = 'options__site-item';
  item.dataset.siteId = site.id;

  if (options.selected) {
    item.draggable = true;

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
    handle.title = t('options.sites.dragHandleTitle', currentLanguage);
    handle.appendChild(createGripIcon());
    item.appendChild(handle);
  }

  const labelId = `site-label-${site.id}`;

  const checkbox = document.createElement('input');
  checkbox.type = 'checkbox';
  checkbox.id = checkboxId;
  checkbox.className = 'options__site-checkbox';
  checkbox.value = site.id;
  checkbox.checked = options.selected;
  checkbox.setAttribute('aria-labelledby', labelId);
  checkbox.addEventListener('change', () => {
    const hadFocus = document.activeElement === checkbox;
    if (checkbox.checked) {
      selectedSites.add(site.id);
    } else {
      selectedSites.delete(site.id);
    }
    renderSitesList();
    persistSiteSettings();

    if (hadFocus) {
      const nextCheckbox = document.getElementById(checkboxId) as HTMLInputElement | null;
      nextCheckbox?.focus();
    }
  });

  const info = document.createElement('div');
  info.className = 'options__site-option';

  const iconWrap = document.createElement('span');
  iconWrap.className = 'options__site-icon';
  iconWrap.setAttribute('aria-hidden', 'true');
  iconWrap.appendChild(createSiteIcon(site.id));
  info.appendChild(iconWrap);

  const text = document.createElement('span');
  text.id = labelId;
  text.className = 'options__site-label';
  text.textContent = siteLabel;
  info.appendChild(text);

  const meta = document.createElement('span');
  meta.className = 'options__site-meta';

  const roleBadgeText = formatPrimarySiteRole(site.roles);
  if (roleBadgeText) {
    const badge = document.createElement('span');
    badge.className = 'options__site-role';
    badge.textContent = roleBadgeText;
    meta.appendChild(badge);
  }

  const countryBadge = document.createElement('span');
  countryBadge.className = 'options__site-country';
  countryBadge.title = countryMeta.label;
  countryBadge.setAttribute('aria-label', countryMeta.label);
  countryBadge.appendChild(createSiteCountryFlag(site.country));
  meta.appendChild(countryBadge);

  info.appendChild(meta);

  item.appendChild(checkbox);
  item.appendChild(info);

  if (options.selected) {
    const controls = document.createElement('div');
    controls.className = 'options__site-controls';

    const moveUpBtn = document.createElement('button');
    moveUpBtn.type = 'button';
    moveUpBtn.className = 'options__site-move';
    moveUpBtn.dataset.direction = 'up';
    moveUpBtn.disabled = options.index === 0;
    moveUpBtn.title = t('options.sites.moveUpTitle', currentLanguage);
    moveUpBtn.setAttribute(
      'aria-label',
      t('options.sites.moveUpAriaLabel', currentLanguage, { site: siteLabel }),
    );
    moveUpBtn.appendChild(createArrowIcon('up'));
    moveUpBtn.addEventListener('click', () => {
      commitOrderChange(moveSelectedSite(siteOrder, selectedSites, site.id, 'up'), {
        siteId: site.id,
        direction: 'up',
      });
    });

    const moveDownBtn = document.createElement('button');
    moveDownBtn.type = 'button';
    moveDownBtn.className = 'options__site-move';
    moveDownBtn.dataset.direction = 'down';
    moveDownBtn.disabled = options.index === options.total - 1;
    moveDownBtn.title = t('options.sites.moveDownTitle', currentLanguage);
    moveDownBtn.setAttribute(
      'aria-label',
      t('options.sites.moveDownAriaLabel', currentLanguage, { site: siteLabel }),
    );
    moveDownBtn.appendChild(createArrowIcon('down'));
    moveDownBtn.addEventListener('click', () => {
      commitOrderChange(moveSelectedSite(siteOrder, selectedSites, site.id, 'down'), {
        siteId: site.id,
        direction: 'down',
      });
    });

    controls.appendChild(moveUpBtn);
    controls.appendChild(moveDownBtn);
    item.appendChild(controls);
  }

  return item;
}

function renderSitesList(): void {
  const { selected, unselected } = splitSitesBySelection(siteOrder, selectedSites);
  const filteredUnselected = filterSiteIds(unselected, {
    role: unselectedRoleFilter,
    country: unselectedCountryFilter,
  });
  const hasActiveFilters = unselectedRoleFilter !== 'all' || unselectedCountryFilter !== 'all';

  if (selectedSitesListEl) {
    selectedSitesListEl.textContent = '';
    const fragment = document.createDocumentFragment();
    for (let index = 0; index < selected.length; index++) {
      fragment.appendChild(
        createSiteItemElement(selected[index]!, {
          selected: true,
          index,
          total: selected.length,
        }),
      );
    }
    selectedSitesListEl.appendChild(fragment);
  }

  if (selectedSitesCountEl) {
    selectedSitesCountEl.textContent = String(selected.length);
  }
  if (selectedSitesEmptyEl) {
    selectedSitesEmptyEl.hidden = selected.length > 0;
  }

  if (unselectedSitesListEl) {
    unselectedSitesListEl.textContent = '';
    const fragment = document.createDocumentFragment();
    for (let index = 0; index < filteredUnselected.length; index++) {
      fragment.appendChild(
        createSiteItemElement(filteredUnselected[index]!, {
          selected: false,
          index,
          total: filteredUnselected.length,
        }),
      );
    }
    unselectedSitesListEl.appendChild(fragment);
  }

  if (unselectedSitesCountEl) {
    unselectedSitesCountEl.textContent = hasActiveFilters
      ? `${filteredUnselected.length} / ${unselected.length}`
      : String(unselected.length);
  }

  if (unselectedFilterResetBtn) {
    unselectedFilterResetBtn.hidden = !hasActiveFilters;
  }

  if (unselectedSitesEmptyEl) {
    if (unselected.length === 0) {
      unselectedSitesEmptyEl.textContent = t('options.sites.allSelectedEmpty', currentLanguage);
      unselectedSitesEmptyEl.hidden = false;
    } else if (filteredUnselected.length === 0) {
      unselectedSitesEmptyEl.textContent = t('options.sites.noFilterMatchEmpty', currentLanguage);
      unselectedSitesEmptyEl.hidden = false;
    } else {
      unselectedSitesEmptyEl.hidden = true;
    }
  }

  updateSitesCount();
}

selectedSitesListEl?.addEventListener('dragover', (event) => {
  if (!draggedSiteId) return;
  event.preventDefault();
  if (event.dataTransfer) {
    event.dataTransfer.dropEffect = 'move';
  }
});

selectedSitesListEl?.addEventListener('dragleave', (event) => {
  if (!draggedSiteId) return;
  const related = event.relatedTarget;
  if (related instanceof Node && selectedSitesListEl.contains(related)) {
    return;
  }
  const rect = selectedSitesListEl.getBoundingClientRect();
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

selectedSitesListEl?.addEventListener('drop', (event) => {
  if (!draggedSiteId) return;
  event.preventDefault();
  const sourceId = draggedSiteId;
  const target = dropTarget;
  clearDragState();

  if (target) {
    commitOrderChange(moveSiteRelative(siteOrder, sourceId, target.siteId, target.position));
  }
});

unselectedRoleFilterEl?.addEventListener('change', () => {
  const value = unselectedRoleFilterEl.value;
  if (value === 'all' || value === 'cinema' || value === 'tracker' || value === 'database') {
    unselectedRoleFilter = value;
  } else {
    unselectedRoleFilter = 'all';
  }
  renderSitesList();
});

unselectedCountryFilterEl?.addEventListener('change', () => {
  const value = unselectedCountryFilterEl.value;
  if (value === 'all' || getAvailableSiteCountries(currentLanguage).includes(value as SiteCountry)) {
    unselectedCountryFilter = value as SiteCountryFilter;
  } else {
    unselectedCountryFilter = 'all';
  }
  renderSitesList();
});

unselectedFilterResetBtn?.addEventListener('click', () => {
  unselectedRoleFilter = 'all';
  unselectedCountryFilter = 'all';
  if (unselectedRoleFilterEl) unselectedRoleFilterEl.value = 'all';
  if (unselectedCountryFilterEl) unselectedCountryFilterEl.value = 'all';
  renderSitesList();
});

async function loadLanguageSetting(): Promise<void> {
  try {
    const lang = await getLanguage();
    applyLanguage(lang);
  } catch {
    applyLanguage(detectBrowserLanguage());
  }
}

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

async function loadShowMissingLinksSetting(): Promise<void> {
  if (!showMissingLinksToggleEl) return;
  try {
    showMissingLinksToggleEl.checked = await getShowMissingLinks();
  } catch {
    showMissingLinksToggleEl.checked = DEFAULT_SHOW_MISSING_LINKS;
  }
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
    setStatus(t('options.debug.copied', currentLanguage, { count: entries.length }));
  } catch {
    setStatus(t('options.debug.copyFailed', currentLanguage));
  }
}

async function handleClearDebugLogs(): Promise<void> {
  if (!clearDebugLogsBtn) return;
  clearDebugLogsBtn.disabled = true;
  try {
    const removed = await clearDebugLogs();
    renderDebugLogs([]);
    setStatus(t('options.debug.cleared', currentLanguage, { count: removed }));
  } catch {
    setStatus(t('options.debug.clearFailed', currentLanguage));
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
      cacheStatsState = 'loaded';
      cachedValidCount = response.stats.valid;
    } else {
      cacheStatsState = 'unavailable';
    }
  } catch {
    cacheStatsState = 'unavailable';
  }
  renderCacheCount();
}

async function handleClearCache(): Promise<void> {
  if (!clearCacheBtn) return;
  clearCacheBtn.disabled = true;
  setStatus(t('options.cache.clearing', currentLanguage));
  try {
    const response = (await chrome.runtime.sendMessage({
      type: 'CLEAR_CACHE',
    })) as ClearCacheResponse;
    if (response?.ok) {
      setStatus(t('options.cache.cleared', currentLanguage, { count: response.removed }));
      await loadCacheStats();
    } else {
      setStatus(t('options.cache.clearFailed', currentLanguage));
    }
  } catch {
    setStatus(t('options.cache.clearError', currentLanguage));
  } finally {
    clearCacheBtn.disabled = false;
  }
}

languageSelectEl?.addEventListener('change', async () => {
  const nextLanguage = normalizeLanguage(languageSelectEl.value);
  try {
    const saved = await setLanguage(nextLanguage);
    applyLanguage(saved);
    setStatus(t('options.language.saved', saved));
  } catch {
    setStatus(t('options.saveSettingFailed', currentLanguage));
  }
});

showMissingLinksToggleEl?.addEventListener('change', async () => {
  const nextValue = Boolean(showMissingLinksToggleEl.checked);
  try {
    await setShowMissingLinks(nextValue);
    setStatus(
      t(
        nextValue ? 'options.sites.showMissingEnabled' : 'options.sites.showMissingDisabled',
        currentLanguage,
      ),
    );
  } catch {
    setStatus(t('options.saveSettingFailed', currentLanguage));
  }
});

autoTrackToggleEl?.addEventListener('change', async () => {
  const nextValue = Boolean(autoTrackToggleEl.checked);
  try {
    await setAutoTrackEnabled(nextValue);
    setStatus(
      t(nextValue ? 'options.tracking.enabled' : 'options.tracking.disabled', currentLanguage),
    );
  } catch {
    setStatus(t('options.saveSettingFailed', currentLanguage));
  }
});

debugModeToggleEl?.addEventListener('change', async () => {
  const nextValue = Boolean(debugModeToggleEl.checked);
  try {
    debugModeEnabled = await setDebugModeEnabled(nextValue);
    updateDebugLogsVisibility();
    setStatus(
      t(nextValue ? 'options.debug.enabled' : 'options.debug.disabled', currentLanguage),
    );
  } catch {
    setStatus(t('options.saveSettingFailed', currentLanguage));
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
  if (changes[LANGUAGE_STORAGE_KEY]) {
    const nextVal = changes[LANGUAGE_STORAGE_KEY].newValue;
    applyLanguage(
      typeof nextVal === 'string' ? normalizeLanguage(nextVal) : detectBrowserLanguage(),
    );
  }
  if (changes[DEBUG_LOGS_STORAGE_KEY]) {
    void loadDebugLogs();
  }
  if (changes[AUTO_TRACK_STORAGE_KEY]) {
    void loadAutoTrackSetting();
  }
  if (changes[SHOW_MISSING_LINKS_STORAGE_KEY]) {
    void loadShowMissingLinksSetting();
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

initLanguageOptions();
renderCountryFilterOptions();
void (async () => {
  await loadLanguageSetting();
  await Promise.all([
    loadSiteSettings(),
    loadShowMissingLinksSetting(),
    loadAutoTrackSetting(),
    loadDebugModeSetting(),
    loadDebugLogs(),
    loadCacheStats(),
  ]);
})();
