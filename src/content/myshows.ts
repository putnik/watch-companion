import {
  DEFAULT_ENABLED_SITES,
  getSitesForHost,
  type SiteId,
} from '../shared/settings.ts';
import type { ExternalIds } from '../shared/types.ts';

export type MyShowsPageKind = 'show' | 'movie';

export interface ParsedMyShowsPath {
  kind: MyShowsPageKind;
  myshowsId?: string;
}

export interface MyShowsTabsTarget {
  tabsList: HTMLElement;
  headerBlock: HTMLElement;
  insertAfterTab: HTMLElement;
  nativeTabs: HTMLElement[];
  templateTab: HTMLElement;
  counterTemplate?: HTMLElement;
  activeTab?: HTMLElement;
  activeClassNames: string[];
  activeChildClassNames: string[];
  usesAriaSelected: boolean;
}

export interface MyShowsPageContext {
  kind: MyShowsPageKind;
  target: MyShowsTabsTarget;
  ids: ExternalIds;
  isAnime: boolean;
  searchTitle: string;
  signature: string;
}

const MYSHOWS_TAB_PATTERNS: readonly RegExp[] = [
  /^описание$/i,
  /^description$/i,
  /^overview$/i,
  /^акт[её]ры$/i,
  /^actors?$/i,
  /^cast$/i,
  /^новости$/i,
  /^news$/i,
  /^лучшие серии$/i,
  /^best episodes$/i,
];

const DESCRIPTION_TAB_PATTERN = /^(?:описание|description|overview)$/i;

export function parseMyShowsPath(pathname: string): ParsedMyShowsPath | null {
  const showMatch = pathname.match(/^\/view\/(\d+)\/?$/);
  if (showMatch?.[1]) {
    return { kind: 'show', myshowsId: showMatch[1] };
  }

  const movieMatch = pathname.match(/^\/movies?\/(\d+)\/?$/);
  if (movieMatch?.[1]) {
    return { kind: 'movie' };
  }

  return null;
}

export function extractExternalIdsFromHrefs(hrefs: Iterable<string>): ExternalIds {
  const ids: ExternalIds = {};

  for (const href of hrefs) {
    if (!ids.imdbId) {
      const imdbMatch = href.match(/imdb\.com\/title\/(tt\d+)/i);
      if (imdbMatch?.[1]) {
        ids.imdbId = imdbMatch[1].toLowerCase();
      }
    }

    if (!ids.kinopoiskId) {
      const kpMatch = href.match(/kinopoisk\.ru\/(?:film|series)\/(\d+)/i);
      if (kpMatch?.[1]) {
        ids.kinopoiskId = kpMatch[1];
      }
    }
  }

  return ids;
}

export function normalizeMyShowsTabLabel(text: string): string {
  return text
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\s+\d+(?:[.,]\d+)?[kкmм]?$/i, '')
    .trim();
}

export function isMyShowsTabLabel(text: string): boolean {
  const normalized = normalizeMyShowsTabLabel(text);
  if (!normalized || normalized.length > 30) {
    return false;
  }
  return MYSHOWS_TAB_PATTERNS.some((pattern) => pattern.test(normalized));
}

export function isAnimeGenreText(text: string): boolean {
  const normalized = text.trim().toLowerCase();
  return normalized === 'аниме' || normalized === 'anime';
}

export function isAnimeGenreHref(href: string): boolean {
  return /\/g-anime(?:\/|$|\?)/i.test(href) || /[?&]genres=anime(?:&|$)/i.test(href);
}

export function detectAnimeGenreInDocument(doc: Document): boolean {
  const infoTables = doc.querySelectorAll('.InfoTable');
  for (const table of infoTables) {
    const genreLinks = table.querySelectorAll<HTMLAnchorElement>('a[href]');
    for (const link of genreLinks) {
      const href = link.getAttribute('href') ?? '';
      if (isAnimeGenreHref(href)) {
        return true;
      }
      if (isAnimeGenreText(link.textContent ?? '')) {
        return true;
      }
    }

    const rows = table.querySelectorAll('.InfoRow');
    for (const row of rows) {
      const titleText = row.querySelector('.InfoRow__title')?.textContent ?? '';
      if (!/жанр|genre/i.test(titleText)) continue;
      const valueText = row.querySelector('.InfoRow__value')?.textContent ?? '';
      const tokens = valueText.split(/[,/•·]+/);
      if (tokens.some((token) => isAnimeGenreText(token))) {
        return true;
      }
    }
  }

  return false;
}

export function extractSearchTitle(doc: Document): string {
  const originalTitle = doc.querySelector('.ShowDetails-original')?.textContent?.trim();
  if (originalTitle) return originalTitle;

  const headingTitle =
    doc.querySelector('h1.title__main-text')?.textContent?.trim() ||
    doc.querySelector('h1')?.textContent?.trim();
  if (headingTitle) return headingTitle;

  return doc.title.replace(/\s*\(\d{4}\).*$/, '').trim();
}

function isVisibleElement(el: HTMLElement): boolean {
  if (el.hidden) return false;
  const win = el.ownerDocument?.defaultView;
  if (win && typeof win.getComputedStyle === 'function') {
    const style = win.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden') {
      return false;
    }
  }
  if (typeof el.getBoundingClientRect === 'function') {
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) {
      return false;
    }
  }
  return true;
}

function findCounterElementInTab(tab: HTMLElement): HTMLElement | undefined {
  const descendants = tab.querySelectorAll<HTMLElement>('span, sup, small, div, b, strong');
  for (const el of descendants) {
    if (el.children.length > 0) continue;
    const text = (el.textContent ?? '').trim();
    if (/^\d+(?:[.,]\d+)?[kкmм]?$/i.test(text)) {
      return el;
    }
  }
  return undefined;
}

function hasExplicitActiveMarker(el: HTMLElement): boolean {
  if (el.getAttribute('aria-selected') === 'true' || el.getAttribute('aria-current') === 'true') {
    return true;
  }
  const cls = typeof el.className === 'string' ? el.className : '';
  if (/(?:^|[-_\s])(?:active|selected|current)(?:[-_\s]|$)/i.test(cls)) {
    return true;
  }
  const firstChild = el.firstElementChild;
  if (firstChild instanceof HTMLElement) {
    if (
      firstChild.getAttribute('aria-selected') === 'true' ||
      firstChild.getAttribute('aria-current') === 'true'
    ) {
      return true;
    }
    const childCls = typeof firstChild.className === 'string' ? firstChild.className : '';
    if (/(?:^|[-_\s])(?:active|selected|current)(?:[-_\s]|$)/i.test(childCls)) {
      return true;
    }
  }
  return false;
}

function diffClassLists(activeEl: Element | null, inactiveEl: Element | null): string[] {
  if (!activeEl || !inactiveEl) return [];
  const inactiveClasses = new Set(Array.from(inactiveEl.classList));
  return Array.from(activeEl.classList).filter(
    (cls) => !inactiveClasses.has(cls) && !cls.startsWith('watchcompanion-'),
  );
}

function detectActiveTabStyling(nativeTabs: readonly HTMLElement[]): {
  activeTab?: HTMLElement;
  templateTab: HTMLElement;
  activeClassNames: string[];
  activeChildClassNames: string[];
  usesAriaSelected: boolean;
} {
  let activeTab = nativeTabs.find((tab) => hasExplicitActiveMarker(tab));

  // If no explicit active keyword was found, find the unique tab carrying an extra class.
  if (!activeTab && nativeTabs.length >= 2) {
    const classCounts = new Map<string, number>();
    for (const tab of nativeTabs) {
      for (const cls of Array.from(tab.classList)) {
        if (cls.startsWith('watchcompanion-')) continue;
        classCounts.set(cls, (classCounts.get(cls) ?? 0) + 1);
      }
    }
    activeTab = nativeTabs.find((tab) =>
      Array.from(tab.classList).some((cls) => classCounts.get(cls) === 1),
    );
  }

  const inactiveTabs = nativeTabs.filter((tab) => tab !== activeTab);
  const inactiveTab =
    inactiveTabs.find((tab) => Boolean(findCounterElementInTab(tab))) ??
    inactiveTabs[0] ??
    activeTab ??
    nativeTabs[0]!;
  const resolvedActive = activeTab ?? nativeTabs[0];

  const activeClassNames =
    resolvedActive && resolvedActive !== inactiveTab
      ? diffClassLists(resolvedActive, inactiveTab)
      : [];

  const activeChildClassNames =
    resolvedActive && resolvedActive !== inactiveTab
      ? diffClassLists(resolvedActive.firstElementChild, inactiveTab.firstElementChild)
      : [];

  const usesAriaSelected = nativeTabs.some((tab) => tab.hasAttribute('aria-selected'));

  return {
    activeTab: resolvedActive,
    templateTab: inactiveTab,
    activeClassNames,
    activeChildClassNames,
    usesAriaSelected,
  };
}

function isLikelyTabPanelElement(el: HTMLElement, tabsRect: DOMRect | null): boolean {
  if (!isVisibleElement(el)) return false;

  if (typeof el.getBoundingClientRect === 'function') {
    const rect = el.getBoundingClientRect();
    // Ignore decorative underlines, hairlines, borders, and empty spacers.
    if (rect.height < 20 || rect.width < 40) {
      return false;
    }
    // Tab content panel must sit below the tab bar (not side-by-side inside the header row).
    if (tabsRect && tabsRect.height > 0 && rect.top < tabsRect.bottom - 12) {
      return false;
    }
  }

  const text = (el.textContent ?? '').trim();
  if (text.length > 0) return true;
  return Boolean(el.querySelector('img, svg, ul, ol, table, p, article, section, a, button'));
}

export function findNativeTabPanels(
  headerBlock: HTMLElement,
  tabsList: HTMLElement,
): HTMLElement[] {
  const tabsRect =
    typeof tabsList.getBoundingClientRect === 'function'
      ? tabsList.getBoundingClientRect()
      : null;

  const parent = headerBlock.parentElement;
  const isDedicatedTabsWrapper = Boolean(
    parent && !parent.querySelector('h1, .RatingProviders, .InfoTable'),
  );

  const panels: HTMLElement[] = [];
  let sibling = headerBlock.nextElementSibling;
  while (sibling) {
    if (
      sibling instanceof HTMLElement &&
      !sibling.hasAttribute('data-watchcompanion') &&
      isLikelyTabPanelElement(sibling, tabsRect)
    ) {
      panels.push(sibling);
      if (!isDedicatedTabsWrapper) {
        break;
      }
    }
    sibling = sibling.nextElementSibling;
  }

  return panels;
}

function findHeaderBlockForTabsList(tabsList: HTMLElement): HTMLElement {
  let current = tabsList;
  const doc = tabsList.ownerDocument;
  const tabsRect =
    typeof tabsList.getBoundingClientRect === 'function'
      ? tabsList.getBoundingClientRect()
      : null;

  // Climb wrapper divs (e.g. scroll/header containers) until we reach the block whose sibling is
  // the actual tab content panel positioned below the tab bar.
  for (let depth = 0; depth < 5; depth++) {
    let sibling = current.nextElementSibling;
    while (sibling) {
      if (
        sibling instanceof HTMLElement &&
        !sibling.hasAttribute('data-watchcompanion') &&
        isLikelyTabPanelElement(sibling, tabsRect)
      ) {
        return current;
      }
      sibling = sibling.nextElementSibling;
    }

    const parent = current.parentElement;
    if (!parent || parent === doc.body || parent === doc.documentElement) {
      break;
    }
    if (parent.querySelector('h1, .RatingProviders, .InfoTable')) {
      break;
    }
    current = parent;
  }

  return tabsList;
}

export function findNextNativeElementSibling(el: HTMLElement): HTMLElement | null {
  let sibling = el.nextElementSibling;
  while (sibling) {
    if (sibling instanceof HTMLElement && !sibling.hasAttribute('data-watchcompanion')) {
      return sibling;
    }
    sibling = sibling.nextElementSibling;
  }
  return null;
}

export function findMyShowsTabsTarget(doc: Document): MyShowsTabsTarget | null {
  const candidates = doc.querySelectorAll<HTMLElement>(
    'button, a, li, [role="tab"], [class*="tab" i], [class*="Tab"], div, span',
  );

  const matchedLeaves: HTMLElement[] = [];
  for (const el of candidates) {
    if (el.children.length > 3) continue;
    if (el.closest('[data-watchcompanion], header, nav, footer, .InfoTable, .RatingProviders')) {
      continue;
    }
    const rawText = el.textContent ?? '';
    if (rawText.length > 45) continue;
    if (!isMyShowsTabLabel(rawText)) continue;
    if (!isVisibleElement(el)) continue;
    matchedLeaves.push(el);
  }

  // Keep only innermost matched elements so containers aren't counted as tabs.
  const leafTabs = matchedLeaves.filter(
    (el) => !matchedLeaves.some((other) => other !== el && el.contains(other)),
  );

  if (leafTabs.length === 0) {
    return null;
  }

  // Group matched leaves by candidate tablist containers (up to 4 levels up to support nested wrappers).
  const containerScores = new Map<
    HTMLElement,
    { matchedChildren: Set<HTMLElement>; hasDescription: boolean }
  >();

  for (const leaf of leafTabs) {
    let tabChild: HTMLElement = leaf;
    for (let level = 0; level < 4; level++) {
      const parent = tabChild.parentElement;
      if (!parent || parent === doc.body || parent === doc.documentElement) break;
      if (parent.closest('header, nav, footer')) break;
      if (parent.querySelector('h1, .RatingProviders, .InfoTable')) break;

      let entry = containerScores.get(parent);
      if (!entry) {
        entry = { matchedChildren: new Set<HTMLElement>(), hasDescription: false };
        containerScores.set(parent, entry);
      }
      entry.matchedChildren.add(tabChild);
      if (DESCRIPTION_TAB_PATTERN.test(normalizeMyShowsTabLabel(leaf.textContent ?? ''))) {
        entry.hasDescription = true;
      }

      tabChild = parent;
    }
  }

  interface ScoredContainer {
    container: HTMLElement;
    count: number;
    hasDescription: boolean;
    isExplicitTabList: boolean;
    hasActiveTab: boolean;
    hasPanelBelow: boolean;
    top: number;
    ratio: number;
    tabsScore: number;
  }

  const validContainers: ScoredContainer[] = [];

  for (const [container, info] of containerScores.entries()) {
    if (!isVisibleElement(container)) continue;

    const count = info.matchedChildren.size;
    // Require either 2+ recognized tabs OR "Описание" inside an explicit tablist/tabs container.
    const isExplicitTabList =
      container.getAttribute('role') === 'tablist' ||
      /tab/i.test(typeof container.className === 'string' ? container.className : '');
    if (count < 2 && !(info.hasDescription && isExplicitTabList)) {
      continue;
    }

    const directChildren = Array.from(container.children).filter(
      (c): c is HTMLElement =>
        c instanceof HTMLElement && !c.hasAttribute('data-watchcompanion') && isVisibleElement(c),
    );
    const ratio = directChildren.length > 0 ? count / directChildren.length : 0;
    const hasActiveTab = directChildren.some((c) => hasExplicitActiveMarker(c));
    const headerBlock = findHeaderBlockForTabsList(container);
    const hasPanelBelow = findNativeTabPanels(headerBlock, container).length > 0;
    const top =
      typeof container.getBoundingClientRect === 'function'
        ? container.getBoundingClientRect().top
        : 0;

    const tabsScore =
      (info.hasDescription ? 100 : 0) +
      count * 20 +
      (hasActiveTab ? 50 : 0) +
      (hasPanelBelow ? 40 : 0) +
      (isExplicitTabList ? 15 : 0) +
      Math.round(ratio * 10);

    validContainers.push({
      container,
      count,
      hasDescription: info.hasDescription,
      isExplicitTabList,
      hasActiveTab,
      hasPanelBelow,
      top,
      ratio,
      tabsScore,
    });
  }

  if (validContainers.length === 0) {
    return null;
  }

  // Pick the main tabs block (higher tabsScore; on ties, the lower one on the page).
  validContainers.sort((a, b) => {
    if (a.tabsScore !== b.tabsScore) return b.tabsScore - a.tabsScore;
    return b.top - a.top;
  });

  const bestEntry = validContainers[0]!;
  const bestTabsList = bestEntry.container;

  const nativeTabs = Array.from(bestTabsList.children).filter(
    (child): child is HTMLElement =>
      child instanceof HTMLElement &&
      !child.hasAttribute('data-watchcompanion') &&
      isVisibleElement(child),
  );

  if (nativeTabs.length === 0) {
    return null;
  }

  // Insert immediately after the last recognized tab among Описание / Актёры / Новости / Лучшие серии.
  let insertAfterTab = nativeTabs[nativeTabs.length - 1]!;
  for (const tab of nativeTabs) {
    if (isMyShowsTabLabel(tab.textContent ?? '')) {
      insertAfterTab = tab;
    }
  }

  const {
    activeTab,
    templateTab,
    activeClassNames,
    activeChildClassNames,
    usesAriaSelected,
  } = detectActiveTabStyling(nativeTabs);

  let counterTemplate: HTMLElement | undefined;
  for (const tab of nativeTabs) {
    const found = findCounterElementInTab(tab);
    if (found) {
      counterTemplate = found;
      break;
    }
  }

  const headerBlock = findHeaderBlockForTabsList(bestTabsList);

  return {
    tabsList: bestTabsList,
    headerBlock,
    insertAfterTab,
    nativeTabs,
    templateTab,
    counterTemplate,
    activeTab,
    activeClassNames,
    activeChildClassNames,
    usesAriaSelected,
  };
}

export function extractMyShowsPageContext(
  doc: Document,
  pathname: string,
  enabledSites: readonly SiteId[] = DEFAULT_ENABLED_SITES,
): MyShowsPageContext | null {
  const parsedPath = parseMyShowsPath(pathname);
  if (!parsedPath) return null;

  const target = findMyShowsTabsTarget(doc);
  if (!target) return null;

  const ratingsContainer = doc.querySelector<HTMLElement>('.RatingProviders');
  const providerLinks = ratingsContainer
    ? ratingsContainer.querySelectorAll<HTMLAnchorElement>('a[href]:not([data-watchcompanion])')
    : [];
  const hrefs: string[] = [];
  for (const link of providerLinks) {
    const href = link.getAttribute('href') ?? link.href;
    if (href) hrefs.push(href);
  }

  const linkIds = extractExternalIdsFromHrefs(hrefs);
  const ids: ExternalIds = {
    ...(parsedPath.myshowsId ? { myshowsId: parsedPath.myshowsId } : {}),
    ...linkIds,
  };

  const isAnime = detectAnimeGenreInDocument(doc);
  const searchTitle = extractSearchTitle(doc);
  const hostSites = getSitesForHost(enabledSites, 'myshows');

  const signature = JSON.stringify({
    pathname,
    myshowsId: ids.myshowsId ?? '',
    imdbId: ids.imdbId ?? '',
    kinopoiskId: ids.kinopoiskId ?? '',
    isAnime,
    searchTitle,
    enabledSites: hostSites,
  });

  return {
    kind: parsedPath.kind,
    target,
    ids,
    isAnime,
    searchTitle,
    signature,
  };
}
