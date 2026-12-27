const SVG_NS = 'http://www.w3.org/2000/svg';

function createSvgElement<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attrs: Record<string, string>,
): SVGElementTagNameMap[K] {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [key, value] of Object.entries(attrs)) {
    el.setAttribute(key, value);
  }
  return el;
}

/**
 * Wikidata official barcode mark (red/green/blue Morse bars for "WIKI").
 */
export function createWikidataIcon(): SVGSVGElement {
  const svg = createSvgElement('svg', {
    viewBox: '0 0 24 16',
    width: '22',
    height: '15',
    'aria-hidden': 'true',
    class: 'watchcompanion-provider__icon watchcompanion-provider__icon--wikidata',
  });

  const bars: Array<[x: string, width: string, fill: string]> = [
    ['0.5', '1.4', '#990000'],
    ['2.6', '3.0', '#990000'],
    ['6.3', '3.0', '#990000'],
    ['10.0', '1.4', '#339966'],
    ['12.1', '1.4', '#339966'],
    ['14.2', '3.0', '#339966'],
    ['17.9', '1.4', '#006699'],
    ['20.0', '3.0', '#006699'],
  ];

  for (const [x, width, fill] of bars) {
    svg.appendChild(
      createSvgElement('rect', {
        x,
        y: '1',
        width,
        height: '14',
        rx: '0.4',
        fill,
      }),
    );
  }

  return svg;
}

/**
 * Crunchyroll circular orange emblem with iconic white crescent-eye cutout.
 */
export function createCrunchyrollIcon(): SVGSVGElement {
  const svg = createSvgElement('svg', {
    viewBox: '0 0 24 24',
    width: '19',
    height: '19',
    'aria-hidden': 'true',
    class: 'watchcompanion-provider__icon watchcompanion-provider__icon--crunchyroll',
  });

  // Orange badge background
  svg.appendChild(
    createSvgElement('circle', {
      cx: '12',
      cy: '12',
      r: '11.5',
      fill: '#F47521',
    }),
  );

  // Outer white ring segment (slightly offset like Crunchyroll's C-eye)
  svg.appendChild(
    createSvgElement('path', {
      d: 'M12.6 4.4a7.6 7.6 0 1 0 6.9 10.8 5.9 5.9 0 1 1-4.8-10.3 7.6 7.6 0 0 0-2.1-.5Z',
      fill: '#FFFFFF',
    }),
  );

  // Inner white eye circle with small orange notch
  svg.appendChild(
    createSvgElement('path', {
      d: 'M14.2 8.2a4.3 4.3 0 1 0 4.3 4.3 4.2 4.2 0 0 0-.3-1.6 2 2 0 1 1-2.4-2.4 4.2 4.2 0 0 0-1.6-.3Z',
      fill: '#FFFFFF',
    }),
  );

  return svg;
}

/**
 * MyShows TV emblem in official brand red.
 */
export function createMyShowsIcon(): SVGSVGElement {
  const svg = createSvgElement('svg', {
    viewBox: '0 0 24 24',
    width: '20',
    height: '20',
    'aria-hidden': 'true',
    class: 'watchcompanion-provider__icon watchcompanion-provider__icon--myshows',
  });

  svg.appendChild(
    createSvgElement('path', {
      d: 'M5.94 1.897c-.375.189-.81.117-1.14-.213-.421-.42-.421-1.01 0-1.431a1.14 1.14 0 0 1 1.432 0c.33.33.401.764.213 1.139l3.323 3.324.032.033a3.247 3.247 0 0 1 2.242-.875c.857 0 1.615.316 2.189.843v-.001l3.297-3.225c-.256-.395-.203-.879.156-1.238.421-.337 1.095-.337 1.432 0 .42.42.42 1.01 0 1.431-.297.297-.676.384-1.022.264L14.821 5.22a.524.524 0 0 1-.093.076c.327.482.539 1.06.598 1.692H8.842c0-.635.185-1.217.505-1.701a.48.48 0 0 1-.084-.067zM4.883 24C2.442 24 .421 21.979.421 19.537v-7.242c0-2.442 2.021-4.463 4.463-4.463h14.232c2.442 0 4.463 2.02 4.463 4.463v7.242c0 2.442-2.021 4.463-4.463 4.463ZM3.032 13.137v5.642c0 1.347 1.094 2.526 2.526 2.526h12.968c1.348 0 2.527-1.094 2.527-2.526v-5.642c0-1.348-1.095-2.526-2.527-2.526H5.558c-1.432 0-2.526 1.094-2.526 2.526z',
      fill: '#E02424',
    }),
  );

  return svg;
}

/**
 * IMDb signature yellow badge with bold black wordmark.
 */
export function createImdbIcon(): SVGSVGElement {
  const svg = createSvgElement('svg', {
    viewBox: '0 0 28 16',
    width: '24',
    height: '14',
    'aria-hidden': 'true',
    class: 'watchcompanion-provider__icon watchcompanion-provider__icon--imdb',
  });

  svg.appendChild(
    createSvgElement('rect', {
      x: '0',
      y: '0',
      width: '28',
      height: '16',
      rx: '2.5',
      fill: '#F5C518',
    }),
  );

  const label = createSvgElement('text', {
    x: '14',
    y: '11.6',
    'text-anchor': 'middle',
    fill: '#000000',
    'font-family': 'Arial Narrow, Impact, Arial, sans-serif',
    'font-weight': '900',
    'font-size': '10.2',
    'letter-spacing': '-0.3',
  });
  label.textContent = 'IMDb';
  svg.appendChild(label);

  return svg;
}

/**
 * Kinopoisk orange circular emblem with "К" rays.
 */
export function createKinopoiskIcon(): SVGSVGElement {
  const svg = createSvgElement('svg', {
    viewBox: '0 0 24 24',
    width: '20',
    height: '20',
    'aria-hidden': 'true',
    class: 'watchcompanion-provider__icon watchcompanion-provider__icon--kinopoisk',
  });

  svg.appendChild(
    createSvgElement('path', {
      d: 'M12.049 0C5.45 0 .104 5.373.104 12S5.45 24 12.049 24c3.928 0 7.414-1.904 9.592-4.844l-9.803-5.174l6.256 6.418h-3.559l-4.373-6.086V20.4h-2.89V3.6h2.89v6.095L14.535 3.6h3.559l-6.422 6.627l9.98-5.368C19.476 1.911 15.984 0 12.05 0zm10.924 7.133l-9.994 4.027l10.917-.713a12 12 0 0 0-.923-3.314z',
      fill: '#FF5500',
    }),
  );

  return svg;
}

/**
 * TMDB stacked square emblem in official navy, mint, and cyan colors.
 */
export function createTmdbIcon(): SVGSVGElement {
  const svg = createSvgElement('svg', {
    viewBox: '0 0 24 24',
    width: '21',
    height: '21',
    'aria-hidden': 'true',
    class: 'watchcompanion-provider__icon watchcompanion-provider__icon--tmdb',
  });

  svg.appendChild(
    createSvgElement('rect', {
      x: '0.75',
      y: '0.75',
      width: '22.5',
      height: '22.5',
      rx: '4.5',
      fill: '#0D253F',
      stroke: '#01B4E4',
      'stroke-width': '1.2',
    }),
  );

  const tm = createSvgElement('text', {
    x: '3',
    y: '10.6',
    fill: '#90CEA1',
    'font-family': 'Arial, sans-serif',
    'font-weight': '800',
    'font-size': '7.4',
    'letter-spacing': '-0.3',
  });
  tm.textContent = 'TM';
  svg.appendChild(tm);

  svg.appendChild(
    createSvgElement('rect', {
      x: '15.8',
      y: '5.1',
      width: '5.1',
      height: '5.2',
      rx: '2.6',
      fill: '#01B4E4',
    }),
  );

  svg.appendChild(
    createSvgElement('rect', {
      x: '3.1',
      y: '13.6',
      width: '5.1',
      height: '5.2',
      rx: '2.6',
      fill: '#90CEA1',
    }),
  );

  const db = createSvgElement('text', {
    x: '9.3',
    y: '18.9',
    fill: '#01B4E4',
    'font-family': 'Arial, sans-serif',
    'font-weight': '800',
    'font-size': '7.4',
    'letter-spacing': '-0.3',
  });
  db.textContent = 'DB';
  svg.appendChild(db);

  return svg;
}

/**
 * Trakt.tv purple rounded checkmark emblem.
 */
export function createTraktIcon(): SVGSVGElement {
  const svg = createSvgElement('svg', {
    viewBox: '0 0 24 24',
    width: '20',
    height: '20',
    'aria-hidden': 'true',
    class: 'watchcompanion-provider__icon watchcompanion-provider__icon--trakt',
  });

  svg.appendChild(
    createSvgElement('rect', {
      x: '1',
      y: '1',
      width: '22',
      height: '22',
      rx: '5',
      fill: '#9F42C6',
    }),
  );

  svg.appendChild(
    createSvgElement('path', {
      d: 'M6.5 12.7l3.6 3.6 7.4-8.1',
      fill: 'none',
      stroke: '#FFFFFF',
      'stroke-width': '2.7',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
    }),
  );

  return svg;
}

/**
 * MyAnimeList signature royal-blue badge with bold white "MAL" wordmark.
 */
export function createMalIcon(): SVGSVGElement {
  const svg = createSvgElement('svg', {
    viewBox: '0 0 28 16',
    width: '24',
    height: '14',
    'aria-hidden': 'true',
    class: 'watchcompanion-provider__icon watchcompanion-provider__icon--mal',
  });

  svg.appendChild(
    createSvgElement('rect', {
      x: '0',
      y: '0',
      width: '28',
      height: '16',
      rx: '2.5',
      fill: '#2E51A2',
    }),
  );

  const label = createSvgElement('text', {
    x: '14',
    y: '11.6',
    'text-anchor': 'middle',
    fill: '#FFFFFF',
    'font-family': 'Arial Narrow, Impact, Arial, sans-serif',
    'font-weight': '900',
    'font-size': '9.8',
    'letter-spacing': '0.2',
  });
  label.textContent = 'MAL';
  svg.appendChild(label);

  return svg;
}
