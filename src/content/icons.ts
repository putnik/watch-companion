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
 * Official Disney+ stylized "D" favicon mark (from disneyplus.com mask-icon-aurora.svg).
 */
export function createDisneyPlusIcon(): SVGSVGElement {
  const svg = createSvgElement('svg', {
    viewBox: '0 85 934 810',
    width: '22',
    height: '19',
    'aria-hidden': 'true',
    class: 'watchcompanion-provider__icon watchcompanion-provider__icon--disneyplus',
  });

  svg.appendChild(
    createSvgElement('path', {
      d: 'M433.802 153.894C352.636 130.651 222.842 99.7303 80.7805 138.064C54.3917 145.182 36.4689 156.96 23.9081 179.312C17.6461 190.479 11.8799 202.559 15.0201 214.878C17.7379 225.339 32.5207 229.015 44.3836 230.929C55.8057 232.751 81.68 234.128 88.6582 225.71C92.2944 221.305 92.386 208.93 73.435 204.9C66.4383 203.413 47.3952 202.743 45.9445 199.493C45.9445 199.493 46.6056 197.244 57.0543 193.972C61.6638 192.526 95.5263 178.422 188.042 181.451C298.059 185.036 394.155 211.106 495.78 251.592C595.218 291.207 706.96 362.853 772.503 448.159C797.294 480.434 828.069 533.464 832.13 578.114C841.954 686.552 737.281 778.059 524.757 770.72C488.434 769.458 444.29 760.742 444.29 760.742L439.88 551.393C439.88 551.393 529.806 550.704 629.23 583.819C637.694 586.642 646.196 592.233 646.969 600.54C647.518 606.933 642.541 612.414 636.942 617.357C626.639 626.459 612.464 630.419 609.343 634.284C607.083 637.07 607.065 641.325 610.004 643.666C617.477 649.518 635.82 653.497 648.197 652.4C673.265 650.151 689.94 635.491 702.536 616.278C715.959 595.803 723.599 543.737 652.183 510.534C559.869 467.593 439.219 475.675 439.219 475.675C439.219 475.675 438.597 447.287 437.348 428.39C435.273 397.396 426.787 336.471 398.875 318.911C393.77 315.734 387.507 315.363 383.983 320.173C378.566 327.328 373.24 354.587 372.064 361.665C361.56 425.045 362.111 481.884 361.56 482.683C361.248 483.055 360.918 483.368 360.477 483.703C359.375 484.409 292.66 492.474 228.259 520.696C202.55 531.959 165.786 552.287 154.639 578.449C140.26 612.207 165.547 649.164 208.243 690.082C244.4 724.735 297.71 761.21 337.21 780.087C347.273 784.898 359.1 790.827 359.1 790.827C359.1 790.827 361.652 815.016 363.709 828.992C371.128 879.365 409.087 872.025 419.553 869.869C436.559 866.357 439.825 854.911 442.176 841.646C443.462 834.399 442.931 823.92 442.931 823.92C442.931 823.92 468.638 829.919 485.902 833.096C536.106 842.481 590.648 844.097 637.916 837.575C826.968 811.431 874.603 721.315 889.662 697.252C915.83 655.41 971.342 538.835 804.124 365.791C765.927 326.25 655.507 217.366 433.765 153.876L433.802 153.894ZM184.149 625.513C177.281 618.339 171.992 610.573 173.608 601.191C175.151 592.141 192.67 584.15 201.521 581.515C286.802 556.075 359.081 554.775 359.081 554.775C359.081 554.775 358.402 585.733 358.255 617.04C357.979 676.349 359.522 736.549 359.522 736.549C359.522 736.549 263.333 708.198 184.149 625.494V625.513Z',
      fill: '#136878',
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
 * Official Kinopoisk emblem with brand #FF5500 -> #BBFF00 gradient:
 * - light variant (black circle + radial-gradient "К") for light backgrounds;
 * - dark variant (linear-gradient emblem with "К" cutout) for dark backgrounds.
 */
export function createKinopoiskIcon(): SVGSVGElement {
  const svg = createSvgElement('svg', {
    viewBox: '0 0 300 300',
    width: '20',
    height: '20',
    fill: 'none',
    'aria-hidden': 'true',
    class: 'watchcompanion-provider__icon watchcompanion-provider__icon--kinopoisk',
  });

  const defs = createSvgElement('defs', {});

  const clipPath = createSvgElement('clipPath', { id: 'watchcompanion-kp-clip' });
  clipPath.appendChild(createSvgElement('circle', { cx: '150', cy: '150', r: '150' }));
  defs.appendChild(clipPath);

  const lightGrad = createSvgElement('radialGradient', {
    id: 'watchcompanion-kp-grad-light',
    cx: '0',
    cy: '0',
    r: '1',
    gradientUnits: 'userSpaceOnUse',
    gradientTransform: 'translate(89.9999 45) rotate(45) scale(296.985)',
  });
  lightGrad.appendChild(createSvgElement('stop', { offset: '0.5', 'stop-color': '#FF5500' }));
  lightGrad.appendChild(createSvgElement('stop', { offset: '1', 'stop-color': '#BBFF00' }));
  defs.appendChild(lightGrad);

  const darkGrad = createSvgElement('linearGradient', {
    id: 'watchcompanion-kp-grad-dark',
    x1: '148.707',
    y1: '150',
    x2: '298.701',
    y2: '298.701',
    gradientUnits: 'userSpaceOnUse',
  });
  darkGrad.appendChild(createSvgElement('stop', { 'stop-color': '#FF5500' }));
  darkGrad.appendChild(createSvgElement('stop', { offset: '1', 'stop-color': '#BBFF00' }));
  defs.appendChild(darkGrad);

  svg.appendChild(defs);

  // Main version for white/light backgrounds
  const lightGroup = createSvgElement('g', {
    class: 'watchcompanion-kp-icon--light',
    'clip-path': 'url(#watchcompanion-kp-clip)',
  });
  lightGroup.appendChild(createSvgElement('circle', { cx: '150', cy: '150', r: '150', fill: '#000000' }));
  lightGroup.appendChild(
    createSvgElement('path', {
      d: 'M300 45L145.26 127.827L225.9 45H181.2L126.3 121.203V45H89.9999V255H126.3V178.92L181.2 255H225.9L147.354 174.777L300 255V216L160.776 160.146L300 169.5V130.5L161.658 139.494L300 84V45Z',
      fill: 'url(#watchcompanion-kp-grad-light)',
    }),
  );
  svg.appendChild(lightGroup);

  // Colored version for black/dark backgrounds
  const darkGroup = createSvgElement('g', {
    class: 'watchcompanion-kp-icon--dark',
    fill: 'url(#watchcompanion-kp-grad-dark)',
  });
  darkGroup.appendChild(
    createSvgElement('path', {
      d: 'M297.414 169.416L160.054 160.146L285.858 210.844C291.584 197.897 295.539 183.984 297.414 169.416Z',
    }),
  );
  darkGroup.appendChild(
    createSvgElement('path', {
      d: 'M269.205 239.454C241.988 276.198 198.425 300 149.327 300C66.8558 300 0 232.843 0 150C0 67.1573 66.8558 0 149.327 0C198.516 0 242.151 23.8911 269.357 60.7518L144.608 127.827L224.886 45H180.387L125.733 121.203V45H89.596V255H125.733V178.92L180.387 255H224.886L146.693 174.777L269.205 239.454Z',
    }),
  );
  darkGroup.appendChild(
    createSvgElement('path', {
      d: 'M285.858 89.1559L160.932 139.494L297.413 130.581C295.539 116.014 291.584 102.102 285.858 89.1559Z',
    }),
  );
  svg.appendChild(darkGroup);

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
