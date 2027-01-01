import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { createSiteCountryFlag, createSiteIcon } from '../src/content/icons.ts';
import { buildLinkDescriptors } from '../src/content/ui.ts';
import {
  EXTRA_FILM_SITES,
  buildExtraFilmSiteSearchUrl,
  formatFilmSiteUrl,
  getExtraFilmSite,
  isExtraFilmSiteId,
} from '../src/shared/film-sites.ts';
import {
  DEFAULT_ENABLED_SITES,
  SUPPORTED_SITES,
  getSiteCountryMeta,
  getSiteLabel,
} from '../src/shared/settings.ts';
import {
  EMPTY_LOOKUP_RESULT,
  buildExtraFilmSitesSparqlQuery,
  buildLookupCacheKey,
  parseExtraFilmSitesSparqlResponse,
  queryWikidataQLever,
} from '../src/shared/sparql.ts';

test('EXTRA_FILM_SITES catalog has valid definitions, URL templates, and no collisions with defaults', () => {
  assert.equal(EXTRA_FILM_SITES.length, 187);

  const seenIds = new Set<string>();
  const seenProps = new Set<string>();
  const defaultSet = new Set<string>(DEFAULT_ENABLED_SITES);

  for (const site of EXTRA_FILM_SITES) {
    assert.ok(!seenIds.has(site.id), `Duplicate extra site ID: ${site.id}`);
    seenIds.add(site.id);
    assert.ok(!defaultSet.has(site.id), `Extra site should be disabled by default: ${site.id}`);
    assert.ok(isExtraFilmSiteId(site.id));
    assert.equal(getExtraFilmSite(site.id), site);
    assert.ok(site.nameEn.trim().length > 0);
    assert.ok(site.nameRu.trim().length > 0);
    assert.ok(site.roles.length > 0);
    assert.ok(/^https?:\/\//.test(site.homepage), `Invalid homepage for ${site.id}: ${site.homepage}`);
    assert.ok(site.properties.length > 0);

    for (const prop of site.properties) {
      assert.match(prop.property, /^P\d+$/);
      assert.ok(!seenProps.has(prop.property), `Duplicate property ${prop.property}`);
      seenProps.add(prop.property);
      assert.ok(prop.urlTemplate.includes('$1'), `Missing $1 in ${prop.property}`);
      const sample = formatFilmSiteUrl(prop.urlTemplate, '12345');
      assert.ok(sample && /^https?:\/\//.test(sample), `Failed to format ${prop.property}`);
    }

    const searchUrl = buildExtraFilmSiteSearchUrl(site, 'Inception');
    assert.ok(/^https?:\/\//.test(searchUrl), `Invalid search URL for ${site.id}: ${searchUrl}`);

    const countryMeta = getSiteCountryMeta(site.country, 'en');
    assert.ok(countryMeta.label.length > 0);
    assert.ok(countryMeta.flag.length > 0);
    assert.equal(getSiteLabel(site.id, 'en'), site.nameEn);
    assert.equal(getSiteLabel(site.id, 'ru'), site.nameRu);
  }

  // Merged site pairs are configured in primary -> fallback order
  assert.deepEqual(
    getExtraFilmSite('filmweb_pl')?.properties.map((p) => p.property),
    ['P3995', 'P5032'],
  );
  assert.deepEqual(
    getExtraFilmSite('cinematografo')?.properties.map((p) => p.property),
    ['P11346', 'P4786'],
  );
  assert.deepEqual(
    getExtraFilmSite('primevideo')?.properties.map((p) => p.property),
    ['P14440', 'P8055'],
  );
  assert.deepEqual(
    getExtraFilmSite('appletv')?.properties.map((p) => p.property),
    ['P9586', 'P6398'],
  );
  assert.deepEqual(
    getExtraFilmSite('danskefilm')?.properties.map((p) => p.property),
    ['P3785', 'P3787', 'P4021'],
  );
  assert.deepEqual(
    getExtraFilmSite('kmdb')?.properties.map((p) => p.property),
    ['P3704', 'P3750'],
  );

  // Deprecated/archived, formatterless, 18+, and unavailable properties are excluded
  for (const excludedProp of [
    'P2631', 'P4438', 'P5098', 'P7970', 'P12279', 'P14869', 'P14964', 'P15089', 'P12654',
    'P9283', 'P3203', 'P7177', 'P8958', 'P3367', 'P3906', 'P11283', 'P2400', 'P6458', 'P10185', 'P7340', 'P7523',
  ]) {
    assert.ok(!seenProps.has(excludedProp), `Expected ${excludedProp} to be excluded`);
  }

  // Newly added custom SVG & NFI icons are wired properly
  assert.equal(getExtraFilmSite('cinemabelgica')?.icon.file, 'cinemabelgica.svg');
  assert.equal(getExtraFilmSite('filmarchiv_hu')?.icon.file, 'filmarchiv_hu.png');
  assert.equal(getExtraFilmSite('icaa')?.icon.file, 'icaa.svg');
  assert.equal(getExtraFilmSite('shanghai_library')?.icon.file, 'shanghai_library.svg');
  assert.equal(getExtraFilmSite('sundance_archive')?.icon.file, 'sundance_archive.svg');
  assert.equal(getExtraFilmSite('sfdb')?.icon.file, 'sfdb.svg');

  assert.equal(SUPPORTED_SITES.length, 16 + EXTRA_FILM_SITES.length);
});

test('formatFilmSiteUrl encodes paths, query parameters, URNs, and blocks unsafe values', () => {
  assert.equal(
    formatFilmSiteUrl('https://www.netflix.com/title/$1', '70131314'),
    'https://www.netflix.com/title/70131314',
  );
  assert.equal(
    formatFilmSiteUrl('https://www.filmweb.pl/$1', 'film/Incepcja-2010-500891'),
    'https://www.filmweb.pl/film/Incepcja-2010-500891',
  );
  assert.equal(
    formatFilmSiteUrl('https://play.hbomax.com/$1', 'feature/urn:hbo:feature:GXdbR_gOXWJuAuwEAACVH'),
    'https://play.hbomax.com/feature/urn:hbo:feature:GXdbR_gOXWJuAuwEAACVH',
  );
  assert.equal(
    formatFilmSiteUrl('https://cbfcindia.gov.in/cbfcAdmin/search-result.php?recid=$1', 'abc+123='),
    'https://cbfcindia.gov.in/cbfcAdmin/search-result.php?recid=abc%2B123%3D',
  );
  assert.equal(
    formatFilmSiteUrl('http://www.skcinema.sk/arl-sfu/sk/detail/?idx=sfu_un_cat-0*$1', '0123456'),
    'http://www.skcinema.sk/arl-sfu/sk/detail/?idx=sfu_un_cat-0*0123456',
  );

  // Reject unsafe / traversal / empty values
  assert.equal(formatFilmSiteUrl('https://www.netflix.com/title/$1', '   '), null);
  assert.equal(formatFilmSiteUrl('https://www.netflix.com/title/$1', '../etc/passwd'), null);
  assert.equal(formatFilmSiteUrl('https://www.netflix.com/title/$1', '123<script>'), null);
});

test('SPARQL dynamically fetches enabled extra film sites via VALUES query with priority resolution', async () => {
  // Without extra sites, cache key is unchanged
  assert.equal(buildLookupCacheKey({ imdbId: 'tt1375666' }), 'imdb=tt1375666');
  assert.equal(
    buildLookupCacheKey({ imdbId: 'tt1375666' }, ['netflix', 'filmaffinity', 'netflix', 'imdb']),
    'imdb=tt1375666&extra=filmaffinity,netflix',
  );

  const extraQuery = buildExtraFilmSitesSparqlQuery('Q25188', ['primevideo', 'filmaffinity']);
  assert.ok(extraQuery);
  assert.match(extraQuery, /VALUES \?prop \{ wdt:P480 wdt:P14440 wdt:P8055 \}/);
  assert.match(extraQuery, /wd:Q25188 \?prop \?val/);

  // Primary property (P14440) beats fallback (P8055) at the same level;
  // direct property (P8055) beats parent primary property (P14440).
  const parsedSameLevel = parseExtraFilmSitesSparqlResponse(
    {
      results: {
        bindings: [
          {
            level: { type: 'literal', value: '0:direct' },
            prop: { type: 'uri', value: 'http://www.wikidata.org/prop/direct/P8055' },
            val: { type: 'literal', value: 'B0047WJ11G' },
          },
          {
            level: { type: 'literal', value: '0:direct' },
            prop: { type: 'uri', value: 'http://www.wikidata.org/prop/direct/P14440' },
            val: { type: 'literal', value: '0Q3D02A8F9K5J7M2N4P6R8T1V3' },
          },
          {
            level: { type: 'literal', value: '1:parent' },
            prop: { type: 'uri', value: 'http://www.wikidata.org/prop/direct/P480' },
            val: { type: 'literal', value: '971380' },
          },
        ],
      },
    },
    ['primevideo', 'filmaffinity'],
  );
  assert.deepEqual(parsedSameLevel, {
    filmaffinity: {
      id: '971380',
      url: 'https://www.filmaffinity.com/en/film971380.html',
      property: 'P480',
    },
    primevideo: {
      id: '0Q3D02A8F9K5J7M2N4P6R8T1V3',
      url: 'https://www.primevideo.com/detail/0Q3D02A8F9K5J7M2N4P6R8T1V3',
      property: 'P14440',
    },
  });

  // End-to-end queryWikidataQLever executes second query only when extraSiteIds are provided
  const bodies: string[] = [];
  const mockFetch = (async (_input: string | URL | Request, init?: RequestInit) => {
    const body = String(init?.body ?? '');
    bodies.push(body);
    if (bodies.length === 1) {
      return new Response(
        JSON.stringify({
          results: {
            bindings: [
              {
                item: { type: 'uri', value: 'http://www.wikidata.org/entity/Q25188' },
                matchedBy: { type: 'literal', value: '2:imdb' },
                imdbId: { type: 'literal', value: 'tt1375666' },
              },
            ],
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/sparql-results+json' } },
      );
    }
    return new Response(
      JSON.stringify({
        results: {
          bindings: [
            {
              level: { type: 'literal', value: '0:direct' },
              prop: { type: 'uri', value: 'http://www.wikidata.org/prop/direct/P1874' },
              val: { type: 'literal', value: '70131314' },
            },
          ],
        },
      }),
      { status: 200, headers: { 'Content-Type': 'application/sparql-results+json' } },
    );
  }) as typeof fetch;

  const res = await queryWikidataQLever({ imdbId: 'tt1375666' }, mockFetch, 5000, ['netflix']);
  assert.equal(bodies.length, 2);
  assert.equal(res.wikidataId, 'Q25188');
  assert.deepEqual(res.extraLinks, {
    netflix: {
      id: '70131314',
      url: 'https://www.netflix.com/title/70131314',
      property: 'P1874',
    },
  });
});

test('UI link descriptors and icons support extra film sites, anime gating, and cinema rules', () => {
  const result = {
    ...EMPTY_LOOKUP_RESULT,
    wikidataId: 'Q25188',
    wikidataUrl: 'https://www.wikidata.org/wiki/Q25188',
    extraLinks: {
      netflix: {
        id: '70131314',
        url: 'https://www.netflix.com/title/70131314',
        property: 'P1874',
      },
      kinorium: {
        id: '472809',
        url: 'https://kinorium.com/472809/',
        property: 'P8847',
      },
    },
  };

  const linksRu = buildLinkDescriptors(result, {
    isAnime: false,
    searchTitle: 'Inception',
    enabledSites: ['netflix', 'kinorium', 'filmaffinity', 'ann'],
    showMissingLinks: true,
    language: 'ru',
  });

  // ANN is animeOnly so missing search link is hidden on non-anime pages
  assert.deepEqual(
    linksRu.map((l) => ({ kind: l.kind, href: l.href, title: l.title, isMissing: l.isMissing })),
    [
      {
        kind: 'netflix',
        href: 'https://www.netflix.com/title/70131314',
        title: 'Netflix',
        isMissing: false,
      },
      {
        kind: 'kinorium',
        href: 'https://kinorium.com/472809/',
        title: 'Кинориум',
        isMissing: false,
      },
      {
        kind: 'filmaffinity',
        href: 'https://www.filmaffinity.com/en/search.php?stext=Inception',
        title: 'Не привязано к FilmAffinity — искать «Inception»',
        isMissing: true,
      },
    ],
  );

  // Verify custom icons and country badges render valid SVG trees
  class MockSvg {
    readonly tagName: string;
    readonly attrs = new Map<string, string>();
    readonly children: MockSvg[] = [];
    textContent = '';
    constructor(tag: string) {
      this.tagName = tag;
    }
    setAttribute(k: string, v: string) {
      this.attrs.set(k, v);
    }
    getAttribute(k: string) {
      return this.attrs.get(k) ?? null;
    }
    appendChild(c: MockSvg) {
      this.children.push(c);
      return c;
    }
  }

  const prevDoc = globalThis.document;
  (
    globalThis as unknown as {
      document: {
        createElement: (tag: string) => MockSvg & { className: string };
        createElementNS: (ns: string, tag: string) => MockSvg;
      };
    }
  ).document = {
    createElement: (tag) => Object.assign(new MockSvg(tag), { className: '' }),
    createElementNS: (_ns, tag) => new MockSvg(tag),
  };

  try {
    const sitesDir = path.resolve(process.cwd(), 'public/icons/sites');
    for (const site of EXTRA_FILM_SITES) {
      const icon = createSiteIcon(site.id) as unknown as MockSvg & {
        src?: string;
        className?: string;
      };
      if (site.icon.file) {
        assert.equal(icon.tagName, 'img');
        assert.ok(icon.src?.endsWith(`icons/sites/${site.icon.file}`));
        assert.ok(
          fs.existsSync(path.join(sitesDir, site.icon.file)),
          `Missing favicon asset public/icons/sites/${site.icon.file}`,
        );
      } else if (site.icon.custom) {
        assert.equal(icon.tagName, 'svg');
        assert.ok(icon.getAttribute('viewBox'));
        assert.ok(icon.children.length > 0, `Empty custom SVG for ${site.id}`);
        assert.match(icon.getAttribute('class') ?? '', /watchcompanion-provider__icon--themed/);
      } else {
        assert.equal(icon.tagName, 'svg');
        assert.ok(icon.getAttribute('viewBox'));
        assert.ok(icon.children.length > 0, `Empty SVG for ${site.id}`);
        assert.equal(icon.children[0]?.getAttribute('fill'), '#6B7280');
      }
    }

    const frFlag = createSiteCountryFlag('FR') as unknown as MockSvg & { className: string };
    assert.equal(frFlag.tagName, 'span');
    assert.match(frFlag.className, /options__country-flag--fr/);
    assert.equal(frFlag.textContent, '🇫🇷');
  } finally {
    (globalThis as unknown as { document: typeof prevDoc }).document = prevDoc;
  }
});
