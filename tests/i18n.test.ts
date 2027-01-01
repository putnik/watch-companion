import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import { pickPrimaryNotification } from '../src/content/toast.ts';
import { buildLinkDescriptors } from '../src/content/ui.ts';
import { clearLookupCache, type StorageAreaLike } from '../src/shared/cache.ts';
import {
  DEFAULT_LANGUAGE,
  SUPPORTED_LANGUAGES,
  applyTranslations,
  detectBrowserLanguage,
  formatCacheEntryCount,
  normalizeLanguage,
  t,
} from '../src/shared/i18n.ts';
import { enMessages } from '../src/shared/locales/en.ts';
import { ruMessages } from '../src/shared/locales/ru.ts';
import {
  LANGUAGE_STORAGE_KEY,
  getLanguage,
  getSiteCountryMeta,
  getSiteLabel,
  initializeDefaultLanguage,
  setLanguage,
} from '../src/shared/settings.ts';
import { EMPTY_LOOKUP_RESULT } from '../src/shared/sparql.ts';

function createMemoryStorage(): StorageAreaLike {
  const store = new Map<string, unknown>();
  return {
    async get(keys) {
      if (keys == null) return Object.fromEntries(store.entries());
      const list = Array.isArray(keys) ? keys : [keys];
      const result: Record<string, unknown> = {};
      for (const key of list) {
        if (store.has(key)) result[key] = store.get(key);
      }
      return result;
    },
    async set(items) {
      for (const [k, v] of Object.entries(items)) store.set(k, v);
    },
    async remove(keys) {
      const list = Array.isArray(keys) ? keys : [keys];
      for (const key of list) store.delete(key);
    },
  };
}

test('language setting defaults to English, normalizes input, persists, and survives cache clear', async () => {
  const storage = createMemoryStorage();

  assert.equal(DEFAULT_LANGUAGE, 'en');
  assert.deepEqual(
    SUPPORTED_LANGUAGES.map((l) => l.code),
    ['en', 'ru'],
  );

  assert.equal(normalizeLanguage(undefined), 'en');
  assert.equal(normalizeLanguage('fr'), 'en');
  assert.equal(normalizeLanguage('RU'), 'ru');
  assert.equal(normalizeLanguage(' en '), 'en');

  assert.equal(await getLanguage(storage), 'en');
  assert.equal(await setLanguage('ru', storage), 'ru');
  assert.equal(await getLanguage(storage), 'ru');

  await clearLookupCache(storage);
  assert.equal(await getLanguage(storage), 'ru');

  assert.equal(await setLanguage('en', storage), 'en');
  assert.equal(await getLanguage(storage), 'en');
});

test('detectBrowserLanguage and initializeDefaultLanguage use browser UI language with English fallback', async () => {
  assert.equal(detectBrowserLanguage('ru'), 'ru');
  assert.equal(detectBrowserLanguage('ru-RU'), 'ru');
  assert.equal(detectBrowserLanguage('ru_RU'), 'ru');
  assert.equal(detectBrowserLanguage('en-US'), 'en');
  assert.equal(detectBrowserLanguage('en-GB'), 'en');
  assert.equal(detectBrowserLanguage('de-DE'), 'en');
  assert.equal(detectBrowserLanguage('ja'), 'en');
  assert.equal(detectBrowserLanguage(''), 'en');
  assert.equal(detectBrowserLanguage(null), 'en');

  // Reads chrome.i18n.getUILanguage() when available
  const prevChrome = (globalThis as unknown as { chrome?: unknown }).chrome;
  try {
    (globalThis as unknown as { chrome: unknown }).chrome = {
      i18n: { getUILanguage: () => 'ru-RU' },
    };
    assert.equal(detectBrowserLanguage(), 'ru');

    (globalThis as unknown as { chrome: unknown }).chrome = {
      i18n: { getUILanguage: () => 'fr-FR' },
    };
    assert.equal(detectBrowserLanguage(), 'en');
  } finally {
    if (prevChrome === undefined) {
      delete (globalThis as unknown as { chrome?: unknown }).chrome;
    } else {
      (globalThis as unknown as { chrome: unknown }).chrome = prevChrome;
    }
  }

  // Fresh install with Russian browser saves 'ru' and does not overwrite later user selection
  const ruStorage = createMemoryStorage();
  assert.equal(await getLanguage(ruStorage, 'ru-RU'), 'ru');
  assert.equal(await initializeDefaultLanguage(ruStorage, 'ru-RU'), 'ru');
  assert.deepEqual(await ruStorage.get(LANGUAGE_STORAGE_KEY), { [LANGUAGE_STORAGE_KEY]: 'ru' });

  await setLanguage('en', ruStorage);
  assert.equal(await initializeDefaultLanguage(ruStorage, 'ru-RU'), 'en');
  assert.equal(await getLanguage(ruStorage, 'ru-RU'), 'en');

  // Fresh install with unsupported browser locale falls back to 'en'
  const deStorage = createMemoryStorage();
  assert.equal(await initializeDefaultLanguage(deStorage, 'de-DE'), 'en');
  assert.deepEqual(await deStorage.get(LANGUAGE_STORAGE_KEY), { [LANGUAGE_STORAGE_KEY]: 'en' });
});

test('all locale dictionaries have matching non-empty keys and cover all HTML data-i18n attributes', async () => {
  const enKeys = Object.keys(enMessages).sort();
  const ruKeys = Object.keys(ruMessages).sort();
  assert.deepEqual(ruKeys, enKeys);

  for (const key of enKeys as Array<keyof typeof enMessages>) {
    assert.ok(enMessages[key].trim().length > 0, `Empty EN message for ${key}`);
    assert.ok(ruMessages[key].trim().length > 0, `Empty RU message for ${key}`);
  }

  const rootDir = process.cwd();
  for (const relPath of ['public/options/options.html', 'public/popup/popup.html']) {
    const html = await fs.readFile(path.join(rootDir, relPath), 'utf8');
    const attrRegex = /data-i18n(?:-[a-z-]+)?="([^"]+)"/g;
    let match: RegExpExecArray | null;
    while ((match = attrRegex.exec(html)) !== null) {
      const key = match[1]!;
      assert.ok(
        key in enMessages,
        `Missing i18n key "${key}" referenced in ${relPath}`,
      );
    }
  }
});

test('manifest.json uses Chrome _locales with English as default_locale', async () => {
  const rootDir = process.cwd();
  const manifest = JSON.parse(
    await fs.readFile(path.join(rootDir, 'public/manifest.json'), 'utf8'),
  ) as Record<string, unknown>;
  assert.equal(manifest.default_locale, 'en');
  assert.equal(manifest.name, '__MSG_extName__');
  assert.equal(manifest.description, '__MSG_extDescription__');

  for (const locale of ['en', 'ru']) {
    const messages = JSON.parse(
      await fs.readFile(path.join(rootDir, `public/_locales/${locale}/messages.json`), 'utf8'),
    ) as Record<string, { message?: string }>;
    assert.ok(messages.extName?.message && messages.extName.message.length > 0);
    assert.ok(messages.extDescription?.message && messages.extDescription.message.length > 0);
  }
});

test('t() and formatCacheEntryCount() format English and Russian translations accurately', () => {
  assert.equal(t('options.pageTitle'), 'Settings — WatchCompanion');
  assert.equal(t('options.pageTitle', 'ru'), 'Настройки — WatchCompanion');
  assert.equal(
    t('options.cache.cleared', 'en', { count: 7 }),
    'Cache entries removed: 7',
  );
  assert.equal(
    t('options.cache.cleared', 'ru', { count: 7 }),
    'Удалено записей кеша: 7',
  );

  assert.equal(formatCacheEntryCount(0, 'en'), '0 entries');
  assert.equal(formatCacheEntryCount(1, 'en'), '1 entry');
  assert.equal(formatCacheEntryCount(2, 'en'), '2 entries');

  assert.equal(formatCacheEntryCount(0, 'ru'), '0 записей');
  assert.equal(formatCacheEntryCount(1, 'ru'), '1 запись');
  assert.equal(formatCacheEntryCount(2, 'ru'), '2 записи');
  assert.equal(formatCacheEntryCount(5, 'ru'), '5 записей');
  assert.equal(formatCacheEntryCount(21, 'ru'), '21 запись');
});

test('site labels, country labels, link descriptors, and toast notifications localize cleanly', () => {
  assert.equal(getSiteLabel('wikidata'), 'Wikidata');
  assert.equal(getSiteLabel('wikidata', 'ru'), 'Викиданные');
  assert.equal(getSiteLabel('kinopoisk'), 'Kinopoisk');
  assert.equal(getSiteLabel('kinopoisk', 'ru'), 'Кинопоиск');

  assert.equal(getSiteCountryMeta('global', 'en').filterLabel, 'Global');
  assert.equal(getSiteCountryMeta('global', 'ru').filterLabel, 'Глобальные');
  assert.equal(getSiteCountryMeta('RU', 'en').label, 'Russia');
  assert.equal(getSiteCountryMeta('RU', 'ru').label, 'Россия');

  const kpFallbackResult = {
    ...EMPTY_LOOKUP_RESULT,
    wikidataId: 'Q222',
    wikidataUrl: 'https://www.wikidata.org/wiki/Q222',
    kinopoiskId: '5260016',
    kinopoiskUrl: 'https://www.kinopoisk.ru/film/5260016/',
    matchedBy: 'kinopoisk' as const,
  };

  const enLinks = buildLinkDescriptors(kpFallbackResult, {
    isAnime: false,
    searchTitle: 'Frieren',
    enabledSites: ['wikidata', 'kinopoisk', 'imdb'],
    showMissingLinks: true,
    language: 'en',
  });
  assert.equal(
    enLinks[0]?.title,
    'Wikidata (Q222) — matched via Kinopoisk, missing MyShows (P12035) link',
  );
  assert.equal(enLinks[1]?.title, 'Kinopoisk');
  assert.equal(enLinks[1]?.ariaLabel, 'Open on Kinopoisk');
  assert.equal(enLinks[2]?.title, 'Not linked to IMDb — search "Frieren"');

  const ruLinks = buildLinkDescriptors(kpFallbackResult, {
    isAnime: false,
    searchTitle: 'Frieren',
    enabledSites: ['wikidata', 'kinopoisk', 'imdb'],
    showMissingLinks: true,
    language: 'ru',
  });
  assert.equal(
    ruLinks[0]?.title,
    'Викиданные (Q222) — найдено по Кинопоиску, нет связи MyShows (P12035)',
  );
  assert.equal(ruLinks[1]?.title, 'Кинопоиск');
  assert.equal(ruLinks[1]?.ariaLabel, 'Открыть на Кинопоиске');
  assert.equal(ruLinks[2]?.title, 'Не привязано к IMDb — искать «Frieren»');

  const toastEn = pickPrimaryNotification(
    [{ tracker: 'myshows', trackerLabel: 'MyShows', status: 'marked', episodeLabel: 'S1E1' }],
    'en',
  );
  assert.equal(toastEn?.title, 'MyShows: episode marked');

  const toastRu = pickPrimaryNotification(
    [{ tracker: 'myshows', trackerLabel: 'MyShows', status: 'marked', episodeLabel: 'S1E1' }],
    'ru',
  );
  assert.equal(toastRu?.title, 'MyShows: серия отмечена');
});

test('applyTranslations updates lang attribute, textContent, title, aria-label, and placeholder', () => {
  const attrs = new Map<string, string>();
  const textEl = { dataset: { i18n: 'options.subtitle' }, textContent: '' };
  const btnEl = {
    dataset: { i18nTitle: 'popup.settings', i18nAriaLabel: 'popup.settings' },
    title: '',
    setAttribute(name: string, value: string) {
      attrs.set(name, value);
    },
  };
  const inputEl = {
    dataset: { i18nPlaceholder: 'options.sites.filterSearchPlaceholder' },
    setAttribute(name: string, value: string) {
      attrs.set(name, value);
    },
  };
  const fakeDoc = {
    documentElement: { lang: 'en' },
    querySelectorAll(selector: string) {
      if (selector === '[data-i18n]') return [textEl];
      if (selector === '[data-i18n-title]') return [btnEl];
      if (selector === '[data-i18n-aria-label]') return [btnEl];
      if (selector === '[data-i18n-placeholder]') return [inputEl];
      return [];
    },
  } as unknown as Document;

  applyTranslations(fakeDoc, 'ru');
  assert.equal(fakeDoc.documentElement.lang, 'ru');
  assert.equal(textEl.textContent, 'Настройки расширения');
  assert.equal(btnEl.title, 'Настройки');
  assert.equal(attrs.get('aria-label'), 'Настройки');
  assert.equal(attrs.get('placeholder'), 'Название или адрес…');

  applyTranslations(fakeDoc, 'en');
  assert.equal(fakeDoc.documentElement.lang, 'en');
  assert.equal(textEl.textContent, 'Extension settings');
  assert.equal(btnEl.title, 'Settings');
  assert.equal(attrs.get('aria-label'), 'Settings');
  assert.equal(attrs.get('placeholder'), 'Name or URL…');
});
