import {
  getExtraFilmSite,
  type CustomFilmIconKind,
  type FilmSiteDefinition,
} from '../shared/film-sites.ts';
import {
  countryCodeToFlagEmoji,
  type SiteId,
} from '../shared/settings.ts';
import type { SiteCountry } from '../shared/types.ts';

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
 * Official Okko short emblem (letter "o" with three dots from okko.tv #okko-short).
 * Uses currentColor so CSS switches cleanly between black (light surface) and white (dark surface).
 */
export function createOkkoIcon(): SVGSVGElement {
  const svg = createSvgElement('svg', {
    viewBox: '0 0 32 32',
    width: '20',
    height: '20',
    'aria-hidden': 'true',
    class: 'watchcompanion-provider__icon watchcompanion-provider__icon--okko',
  });

  svg.appendChild(
    createSvgElement('path', {
      d: 'M15.99 7.32c-6.837 0-12.406 5.499-12.406 12.356S9.153 32 15.99 32s12.437-5.498 12.437-12.324S22.858 7.32 15.99 7.32m0 19.522c-3.805 0-6.93-3.367-6.93-7.166s3.125-7.197 6.93-7.197 6.961 3.367 6.961 7.197-3.125 7.166-6.961 7.166M8.874 5.467c1.485 0 2.723-1.235 2.723-2.749A2.724 2.724 0 0 0 8.874 0C7.39 0 6.121 1.236 6.121 2.718c0 1.483 1.237 2.75 2.753 2.75M23.106 5.467c1.485 0 2.722-1.235 2.722-2.749A2.724 2.724 0 0 0 23.106 0c-1.485 0-2.754 1.236-2.754 2.718 0 1.483 1.238 2.75 2.754 2.75M15.99 5.467c1.485 0 2.722-1.235 2.722-2.749A2.724 2.724 0 0 0 15.99 0c-1.485 0-2.754 1.236-2.754 2.718 0 1.483 1.238 2.75 2.754 2.75',
      fill: 'currentColor',
    }),
  );

  return svg;
}

/**
 * Official Plex golden chevron mark (derived from watch.plex.tv brand logo SVG).
 */
export function createPlexIcon(): SVGSVGElement {
  const svg = createSvgElement('svg', {
    viewBox: '0 0 24 24',
    width: '20',
    height: '20',
    'aria-hidden': 'true',
    class: 'watchcompanion-provider__icon watchcompanion-provider__icon--plex',
  });

  svg.appendChild(
    createSvgElement('path', {
      d: 'M12.1 22H5.16L11.9 12L5.16 2H12.1L18.84 12L12.1 22Z',
      fill: '#E5A00D',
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
 * Official IMDb yellow badge with black wordmark.
 */
export function createImdbIcon(): SVGSVGElement {
  const svg = createSvgElement('svg', {
    viewBox: '0 0 64 32',
    width: '26',
    height: '13',
    'aria-hidden': 'true',
    class: 'watchcompanion-provider__icon watchcompanion-provider__icon--imdb',
  });

  svg.appendChild(
    createSvgElement('rect', {
      x: '0',
      y: '0',
      width: '64',
      height: '32',
      rx: '4',
      fill: '#F5C518',
    }),
  );

  const wordmark = createSvgElement('g', {
    transform: 'translate(8, 7)',
    fill: '#000000',
    'fill-rule': 'nonzero',
  });

  wordmark.appendChild(
    createSvgElement('polygon', {
      points: '0 18 5 18 5 0 0 0',
    }),
  );

  const paths = [
    'M15.6725178,0 L14.5534833,8.40846934 L13.8582008,3.83502426 C13.65661,2.37009263 13.4632474,1.09175121 13.278113,0 L7,0 L7,18 L11.2416347,18 L11.2580911,6.11380679 L13.0436094,18 L16.0633571,18 L17.7583653,5.8517865 L17.7707076,18 L22,18 L22,0 L15.6725178,0 Z',
    'M24,18 L24,0 L31.8045586,0 C33.5693522,0 35,1.41994415 35,3.17660424 L35,14.8233958 C35,16.5777858 33.5716617,18 31.8045586,18 L24,18 Z M29.8322479,3.2395236 C29.6339219,3.13233348 29.2545158,3.08072342 28.7026524,3.08072342 L28.7026524,14.8914865 C29.4312846,14.8914865 29.8796736,14.7604764 30.0478195,14.4865461 C30.2159654,14.2165858 30.3021941,13.486105 30.3021941,12.2871637 L30.3021941,5.3078959 C30.3021941,4.49404499 30.272014,3.97397442 30.2159654,3.74371416 C30.1599168,3.5134539 30.0348852,3.34671372 29.8322479,3.2395236 Z',
    'M44.4299079,4.50685823 L44.749518,4.50685823 C46.5447098,4.50685823 48,5.91267586 48,7.64486762 L48,14.8619906 C48,16.5950653 46.5451816,18 44.749518,18 L44.4299079,18 C43.3314617,18 42.3602746,17.4736618 41.7718697,16.6682739 L41.4838962,17.7687785 L37,17.7687785 L37,0 L41.7843263,0 L41.7843263,5.78053556 C42.4024982,5.01015739 43.3551514,4.50685823 44.4299079,4.50685823 Z M43.4055679,13.2842155 L43.4055679,9.01907814 C43.4055679,8.31433946 43.3603268,7.85185468 43.2660746,7.63896485 C43.1718224,7.42607505 42.7955881,7.2893916 42.5316822,7.2893916 C42.267776,7.2893916 41.8607934,7.40047379 41.7816216,7.58767002 L41.7816216,9.01907814 L41.7816216,13.4207851 L41.7816216,14.8074788 C41.8721037,15.0130276 42.2602358,15.1274059 42.5316822,15.1274059 C42.8031285,15.1274059 43.1982131,15.0166981 43.281155,14.8074788 C43.3640968,14.5982595 43.4055679,14.0880581 43.4055679,13.2842155 Z',
  ];

  for (const d of paths) {
    wordmark.appendChild(createSvgElement('path', { d }));
  }

  svg.appendChild(wordmark);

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
 * Official TMDB stacked logo (blue_square_2) with mint-to-cyan linear gradient.
 */
export function createTmdbIcon(): SVGSVGElement {
  const svg = createSvgElement('svg', {
    viewBox: '0 0 185.04 133.4',
    width: '25',
    height: '18',
    'aria-hidden': 'true',
    class: 'watchcompanion-provider__icon watchcompanion-provider__icon--tmdb',
  });

  const defs = createSvgElement('defs', {});
  const grad = createSvgElement('linearGradient', {
    id: 'watchcompanion-tmdb-grad',
    x1: '0',
    y1: '66.7',
    x2: '185.04',
    y2: '66.7',
    gradientUnits: 'userSpaceOnUse',
  });
  grad.appendChild(createSvgElement('stop', { offset: '0', 'stop-color': '#90cea1' }));
  grad.appendChild(createSvgElement('stop', { offset: '0.56', 'stop-color': '#3cbec9' }));
  grad.appendChild(createSvgElement('stop', { offset: '1', 'stop-color': '#00b3e5' }));
  defs.appendChild(grad);
  svg.appendChild(defs);

  svg.appendChild(
    createSvgElement('path', {
      d: 'M51.06,66.7h0A17.67,17.67,0,0,1,68.73,49h-.1A17.67,17.67,0,0,1,86.3,66.7h0A17.67,17.67,0,0,1,68.63,84.37h.1A17.67,17.67,0,0,1,51.06,66.7Zm82.67-31.33h32.9A17.67,17.67,0,0,0,184.3,17.7h0A17.67,17.67,0,0,0,166.63,0h-32.9A17.67,17.67,0,0,0,116.06,17.7h0A17.67,17.67,0,0,0,133.73,35.37Zm-113,98h63.9A17.67,17.67,0,0,0,102.3,115.7h0A17.67,17.67,0,0,0,84.63,98H20.73A17.67,17.67,0,0,0,3.06,115.7h0A17.67,17.67,0,0,0,20.73,133.37Zm83.92-49h6.25L125.5,49h-8.35l-8.9,23.2h-.1L99.4,49H90.5Zm32.45,0h7.8V49h-7.8Zm22.2,0h24.95V77.2H167.1V70h15.35V62.8H167.1V56.2h16.25V49h-24ZM10.1,35.4h7.8V6.9H28V0H0V6.9H10.1ZM39,35.4h7.8V20.1H61.9V35.4h7.8V0H61.9V13.2H46.75V0H39Zm41.25,0h25V28.2H88V21h15.35V13.8H88V7.2h16.25V0h-24Zm-79,49H9V57.25h.1l9,27.15H24l9.3-27.15h.1V84.4h7.8V49H29.45l-8.2,23.1h-.1L13,49H1.2Zm112.09,49H126a24.59,24.59,0,0,0,7.56-1.15,19.52,19.52,0,0,0,6.35-3.37,16.37,16.37,0,0,0,4.37-5.5A16.91,16.91,0,0,0,146,115.8a18.5,18.5,0,0,0-1.68-8.25,15.1,15.1,0,0,0-4.52-5.53A18.55,18.55,0,0,0,133.07,99,33.54,33.54,0,0,0,125,98H113.29Zm7.81-28.2h4.6a17.43,17.43,0,0,1,4.67.62,11.68,11.68,0,0,1,3.88,1.88,9,9,0,0,1,2.62,3.18,9.87,9.87,0,0,1,1,4.52,11.92,11.92,0,0,1-1,5.08,8.69,8.69,0,0,1-2.67,3.34,10.87,10.87,0,0,1-4,1.83,21.57,21.57,0,0,1-5,.55H121.1Zm36.14,28.2h14.5a23.11,23.11,0,0,0,4.73-.5,13.38,13.38,0,0,0,4.27-1.65,9.42,9.42,0,0,0,3.1-3,8.52,8.52,0,0,0,1.2-4.68,9.16,9.16,0,0,0-.55-3.2,7.79,7.79,0,0,0-1.57-2.62,8.38,8.38,0,0,0-2.45-1.85,10,10,0,0,0-3.18-1v-.1a9.28,9.28,0,0,0,4.43-2.82,7.42,7.42,0,0,0,1.67-5,8.34,8.34,0,0,0-1.15-4.65,7.88,7.88,0,0,0-3-2.73,12.9,12.9,0,0,0-4.17-1.3,34.42,34.42,0,0,0-4.63-.32h-13.2Zm7.8-28.8h5.3a10.79,10.79,0,0,1,1.85.17,5.77,5.77,0,0,1,1.7.58,3.33,3.33,0,0,1,1.23,1.13,3.22,3.22,0,0,1,.47,1.82,3.63,3.63,0,0,1-.42,1.8,3.34,3.34,0,0,1-1.13,1.2,4.78,4.78,0,0,1-1.57.65,8.16,8.16,0,0,1-1.78.2H165Zm0,14.15h5.9a15.12,15.12,0,0,1,2.05.15,7.83,7.83,0,0,1,2,.55,4,4,0,0,1,1.58,1.17,3.13,3.13,0,0,1,.62,2,3.71,3.71,0,0,1-.47,1.95,4,4,0,0,1-1.23,1.3,4.78,4.78,0,0,1-1.67.7,8.91,8.91,0,0,1-1.83.2h-7Z',
      fill: 'url(#watchcompanion-tmdb-grad)',
    }),
  );

  return svg;
}

/**
 * Official Trakt.tv circlemark emblem.
 */
export function createTraktIcon(): SVGSVGElement {
  const svg = createSvgElement('svg', {
    viewBox: '0 0 48 48',
    width: '20',
    height: '20',
    'aria-hidden': 'true',
    class: 'watchcompanion-provider__icon watchcompanion-provider__icon--trakt',
  });

  svg.appendChild(
    createSvgElement('circle', {
      cx: '24',
      cy: '24',
      r: '24',
      fill: 'oklch(49% .217 289)',
    }),
  );

  const mark = createSvgElement('g', {
    transform: 'translate(9.6 9.6) scale(0.47213)',
    fill: 'none',
    stroke: '#ffffff',
    'stroke-width': '6',
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
  });

  mark.appendChild(
    createSvgElement('path', {
      d: 'M56.00 38.95A27.5 27.5 0 1 1 36.19 3.20',
    }),
  );

  mark.appendChild(
    createSvgElement('path', {
      d: 'M16.93 27.11L35.82 42.96M29.92 34.75L53.89 6.17M56.69 18.31L42.49 35.24M26.88 22.41L23.36 19.45',
    }),
  );

  svg.appendChild(mark);

  return svg;
}

/**
 * Official Letterboxd three-dot decal emblem on its dark #202830 disc with white overlap lenses.
 */
export function createLetterboxdIcon(): SVGSVGElement {
  const svg = createSvgElement('svg', {
    viewBox: '0 0 512 512',
    width: '20',
    height: '20',
    'aria-hidden': 'true',
    class: 'watchcompanion-provider__icon watchcompanion-provider__icon--letterboxd',
  });

  svg.appendChild(
    createSvgElement('circle', {
      cx: '256',
      cy: '256',
      r: '256',
      fill: '#202830',
    }),
  );

  svg.appendChild(
    createSvgElement('path', {
      fill: '#FFFFFF',
      d: 'M195.1 293.9c-6.9-11-10.9-24-10.9-37.9s4-26.9 10.9-37.9C202 229 206 242 206 256c0 13.9-4 26.9-10.9 37.9m121.8 0c-6.9-11-10.9-24-10.9-37.9s4-26.9 10.9-37.9c6.9 11 10.9 24 10.9 37.9s-4 26.9-10.9 37.9',
    }),
  );

  svg.appendChild(
    createSvgElement('path', {
      fill: '#00E054',
      'fill-rule': 'evenodd',
      d: 'M316.9 218.1c-12.7-20.3-35.2-33.7-60.9-33.7s-48.2 13.5-60.9 33.7C202 229 206 242 206 256c0 13.9-4 26.9-10.9 37.9c12.7 20.3 35.2 33.7 60.9 33.7s48.2-13.5 60.9-33.7c-6.9-11-10.9-24-10.9-37.9c0-14 4-27 10.9-37.9',
    }),
  );

  svg.appendChild(
    createSvgElement('path', {
      fill: '#40BCF4',
      'fill-rule': 'evenodd',
      d: 'M377.8 184.3c-25.7 0-48.2 13.5-60.9 33.7c6.9 11 10.9 24 10.9 37.9s-4 26.9-10.9 37.9c12.7 20.3 35.2 33.7 60.9 33.7c39.6 0 71.8-32.1 71.8-71.7c-.1-39.4-32.2-71.5-71.8-71.5',
    }),
  );

  svg.appendChild(
    createSvgElement('path', {
      fill: '#FF8000',
      'fill-rule': 'evenodd',
      d: 'M184.2 256c0-13.9 4-26.9 10.9-37.9c-12.7-20.3-35.2-33.7-60.9-33.7c-39.6 0-71.8 32.1-71.8 71.7s32.1 71.7 71.8 71.7c25.7 0 48.2-13.5 60.9-33.7c-6.9-11.2-10.9-24.2-10.9-38.1',
    }),
  );

  return svg;
}

/**
 * Official Rotten Tomatoes fresh tomato emblem (from rottentomatoes.com positive tomato SVG).
 */
export function createRottenTomatoesIcon(): SVGSVGElement {
  const svg = createSvgElement('svg', {
    viewBox: '0 0 80 80',
    width: '20',
    height: '20',
    'aria-hidden': 'true',
    class: 'watchcompanion-provider__icon watchcompanion-provider__icon--rottentomatoes',
  });

  const root = createSvgElement('g', { transform: 'translate(1.33, 0)' });

  const body = createSvgElement('g', { transform: 'translate(0, 16.27)' });
  body.appendChild(
    createSvgElement('path', {
      fill: '#FA320A',
      d: 'M77.0137759,27.0426556 C76.2423237,14.6741909 69.9521992,5.42041494 60.4876349,0.246970954 C60.5414108,0.548381743 60.273195,0.925145228 59.9678008,0.791701245 C53.7772614,-1.91634855 43.2753527,6.84780083 35.9365975,2.25825726 C35.9917012,3.90539419 35.6700415,11.940249 24.3515353,12.4063071 C24.0843154,12.4172614 23.9372614,12.1443983 24.1062241,11.9512033 C25.619917,10.2247303 27.1482158,5.85360996 24.9507054,3.5233195 C20.2446473,7.74041494 17.5117012,9.32746888 8.48829876,7.23319502 C2.71103734,13.2740249 -0.562655602,21.5419087 0.08,31.8413278 C1.39120332,52.86639 21.0848133,64.8846473 40.9165145,63.6471369 C60.746888,62.4106224 78.3253112,48.0677178 77.0137759,27.0426556',
    }),
  );
  root.appendChild(body);

  root.appendChild(
    createSvgElement('path', {
      fill: '#00912D',
      d: 'M40.8717012,11.4648963 C44.946722,10.49361 56.6678838,11.3702905 60.4232365,16.3518672 C60.6486307,16.6506224 60.3312863,17.2159336 59.9678008,17.0572614 C53.7772614,14.3492116 43.2753527,23.113361 35.9365975,18.5238174 C35.9917012,20.1709544 35.6700415,28.2058091 24.3515353,28.6718672 C24.0843154,28.6828216 23.9372614,28.4099585 24.1062241,28.2167635 C25.619917,26.4902905 27.1478838,22.1191701 24.9507054,19.7888797 C19.8243983,24.3827386 17.0453112,25.8589212 5.91900415,22.8514523 C5.55485477,22.753195 5.67900415,22.1679668 6.06639004,22.020249 C8.16929461,21.2165975 12.933444,17.6965975 17.4406639,16.1450622 C18.2987552,15.8499585 19.1541909,15.6209129 19.9890456,15.4878008 C15.02639,15.0443154 12.7893776,14.3541909 9.63286307,14.8302075 C9.28697095,14.8823237 9.05195021,14.479668 9.26639004,14.2034855 C13.5193361,8.7253112 21.3540249,7.07087137 26.1878838,9.98107884 C23.2082988,6.28912863 20.8743568,3.34473029 20.8743568,3.34473029 L26.4046473,0.203485477 C26.4046473,0.203485477 28.6894606,5.30821577 30.3518672,9.02340249 C34.4657261,2.94506224 42.119834,2.38406639 45.3536929,6.69676349 C45.5455602,6.95302905 45.3450622,7.31751037 45.0247303,7.30987552 C42.3926971,7.24580913 40.9434025,9.63983402 40.833527,11.4605809 L40.8717012,11.4648963',
    }),
  );

  svg.appendChild(root);
  return svg;
}

/**
 * Official Metacritic circular badge emblem (from metacritic.com header logo SVG).
 */
export function createMetacriticIcon(): SVGSVGElement {
  const svg = createSvgElement('svg', {
    viewBox: '0 0 40 40',
    width: '20',
    height: '20',
    'aria-hidden': 'true',
    class: 'watchcompanion-provider__icon watchcompanion-provider__icon--metacritic',
  });

  svg.appendChild(
    createSvgElement('path', {
      fill: '#000000',
      d: 'M36.978 19.49a17.49 17.49 0 1 1 0-.021',
    }),
  );

  svg.appendChild(
    createSvgElement('path', {
      fill: '#f2f2f2',
      d: 'm17.209 32.937 3.41-3.41-6.567-6.567c-.276-.276-.576-.622-.737-1.014-.369-.783-.53-2.004.369-2.903 1.106-1.106 2.58-.645 4.009.784l6.313 6.313 3.41-3.41-6.59-6.59c-.276-.276-.599-.691-.76-1.037-.438-.898-.415-2.027.392-2.834 1.129-1.129 2.603-.714 4.24.922l6.128 6.129 3.41-3.41L27.6 9.274c-3.364-3.364-6.52-3.249-8.686-1.083-.83.83-1.337 1.705-1.59 2.696a6.7 6.7 0 0 0-.092 2.81l-.046.047c-1.66-.691-3.549-.277-5 1.175-1.936 1.935-1.866 3.986-1.636 5.184l-.07.07-1.681-1.36-2.95 2.949c1.037.945 2.282 2.097 3.687 3.502z',
    }),
  );

  svg.appendChild(
    createSvgElement('path', {
      fill: '#ffbd3f',
      d: 'M19.982 0A20 20 0 1 0 40 20v-.024A20 20 0 0 0 19.982 0m-.091 4.274A15.665 15.665 0 0 1 35.57 19.921v.018A15.665 15.665 0 1 1 19.89 4.274Z',
    }),
  );

  return svg;
}

/**
 * Official TV Guide red rounded-square emblem (from Fandom/TV Guide network-link SVG).
 */
export function createTvGuideIcon(): SVGSVGElement {
  const svg = createSvgElement('svg', {
    viewBox: '0 0 60 60',
    width: '20',
    height: '20',
    'aria-hidden': 'true',
    class: 'watchcompanion-provider__icon watchcompanion-provider__icon--tvguide',
  });

  const group = createSvgElement('g', { fill: 'none', 'fill-rule': 'evenodd' });

  group.appendChild(
    createSvgElement('path', {
      fill: '#ffffff',
      d: 'M2 4h55v50H2z',
    }),
  );

  group.appendChild(
    createSvgElement('path', {
      fill: '#ec1c24',
      d: 'M44.164 33.581h-9.048l-8.13-22.103v4.568h-6.341v17.535h-7.196V16.046H7.073V9.761h27.438l5.13 16.035L44.77 9.76h8.157zm8.763 7.916H47.73v2.222h5.088v1.968H47.73v2.379h5.198v1.969h-7.435V39.528h7.435zm-14.425 8.538h-4.143V39.528h4.143c3.292 0 5.576 2.095 5.576 5.261s-2.284 5.246-5.576 5.246m-8.333 0h2.237V39.528h-2.237zm-1.951-4.206c0 2.615-1.544 4.395-4.741 4.395-3.198 0-4.742-1.796-4.742-4.38v-6.316h2.269v6.238c0 1.465.85 2.473 2.473 2.473s2.457-1.008 2.457-2.473v-6.238h2.284zm-11.08 2.426c-1.07 1.197-2.567 1.985-4.473 1.985-3.072 0-5.592-2.143-5.592-5.45 0-3.324 2.52-5.435 5.592-5.435 2.19 0 3.56 1.103 4.348 2.347l-1.86 1.008a2.98 2.98 0 0 0-2.488-1.37c-1.906 0-3.292 1.465-3.292 3.45 0 1.984 1.386 3.45 3.292 3.45.93 0 1.811-.41 2.237-.804v-1.26h-2.773v-1.953h5.01zM54 0H6C2.692 0 0 2.69 0 6v48c0 3.309 2.692 6 6 6h48c3.308 0 6-2.691 6-6V6c0-3.309-2.692-6-6-6',
    }),
  );

  group.appendChild(
    createSvgElement('path', {
      fill: '#ec1c24',
      d: 'M38.502 41.497h-1.906v6.569h1.906c2.079 0 3.292-1.497 3.292-3.277 0-1.858-1.134-3.292-3.292-3.292',
    }),
  );

  svg.appendChild(group);
  return svg;
}

/**
 * TVmaze favicon mark (retro TV with antennas and teal eyes, vectorized from favicon-192x192.png).
 */
export function createTvmazeIcon(): SVGSVGElement {
  const svg = createSvgElement('svg', {
    viewBox: '0 0 192 192',
    width: '20',
    height: '20',
    'aria-hidden': 'true',
    class: 'watchcompanion-provider__icon watchcompanion-provider__icon--tvmaze',
  });

  svg.appendChild(
    createSvgElement('path', {
      d: 'M31 13 L96 52 L161 13',
      fill: 'none',
      stroke: '#000000',
      'stroke-width': '15',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
    }),
  );

  svg.appendChild(
    createSvgElement('path', {
      d: 'M96 53.5 C144 53.5 167 57 171.5 72 C175.5 85 175.5 144 171.5 157 C167 172 144 175.5 96 175.5 C48 175.5 25 172 20.5 157 C16.5 144 16.5 85 20.5 72 C25 57 48 53.5 96 53.5 Z',
      fill: '#FFFFFF',
      stroke: '#000000',
      'stroke-width': '19',
      'stroke-linejoin': 'round',
    }),
  );

  svg.appendChild(
    createSvgElement('circle', {
      cx: '59',
      cy: '112',
      r: '21.5',
      fill: '#3C948B',
    }),
  );

  svg.appendChild(
    createSvgElement('circle', {
      cx: '133',
      cy: '112',
      r: '21.5',
      fill: '#3C948B',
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

function createCustomFilmSiteIcon(
  kind: CustomFilmIconKind,
  siteId: string,
): SVGSVGElement {
  const cls = `watchcompanion-provider__icon watchcompanion-provider__icon--${siteId}`;
  const svg = createSvgElement('svg', {
    viewBox: '0 0 20 20',
    width: '18',
    height: '18',
    'aria-hidden': 'true',
    class: cls,
  });

  switch (kind) {
    case 'netflix': {
      svg.appendChild(createSvgElement('rect', { x: '0', y: '0', width: '20', height: '20', rx: '4', fill: '#141414' }));
      svg.appendChild(createSvgElement('rect', { x: '5', y: '3.5', width: '3', height: '13', fill: '#B20710' }));
      svg.appendChild(createSvgElement('rect', { x: '12', y: '3.5', width: '3', height: '13', fill: '#B20710' }));
      svg.appendChild(createSvgElement('polygon', { points: '5,3.5 8,3.5 15,16.5 12,16.5', fill: '#E50914' }));
      return svg;
    }
    case 'primevideo': {
      svg.appendChild(createSvgElement('rect', { x: '0', y: '0', width: '20', height: '20', rx: '4', fill: '#00A8E1' }));
      const txt = createSvgElement('text', {
        x: '10',
        y: '10.6',
        'text-anchor': 'middle',
        fill: '#FFFFFF',
        'font-family': 'system-ui, -apple-system, Arial, sans-serif',
        'font-weight': '800',
        'font-size': '6.2',
      });
      txt.textContent = 'prime';
      svg.appendChild(txt);
      svg.appendChild(
        createSvgElement('path', {
          d: 'M4.2 13.3C7.2 15.6 12.6 15.6 15.8 13.1',
          fill: 'none',
          stroke: '#FFFFFF',
          'stroke-width': '1.6',
          'stroke-linecap': 'round',
        }),
      );
      svg.appendChild(
        createSvgElement('path', {
          d: 'M14.1 12.6L16.3 12.8L15.6 15',
          fill: 'none',
          stroke: '#FFFFFF',
          'stroke-width': '1.3',
          'stroke-linecap': 'round',
          'stroke-linejoin': 'round',
        }),
      );
      return svg;
    }
    case 'appletv': {
      svg.appendChild(createSvgElement('rect', { x: '0', y: '0', width: '20', height: '20', rx: '4.5', fill: '#111111' }));
      const txt = createSvgElement('text', {
        x: '10',
        y: '13.6',
        'text-anchor': 'middle',
        fill: '#FFFFFF',
        'font-family': 'system-ui, -apple-system, Arial, sans-serif',
        'font-weight': '700',
        'font-size': '10.5',
        'letter-spacing': '-0.3',
      });
      txt.textContent = 'tv';
      svg.appendChild(txt);
      return svg;
    }
    case 'hbomax': {
      svg.setAttribute('class', `${cls} watchcompanion-provider__icon--themed`);
      svg.appendChild(
        createSvgElement('path', {
          d: 'M10 .8a9.2 9.2 0 1 0 0 18.4 9.2 9.2 0 1 0 0-18.4zm0 4.4a4.8 4.8 0 1 0 0 9.6 4.8 4.8 0 1 0 0-9.6z',
          fill: 'currentColor',
          'fill-rule': 'evenodd',
        }),
      );
      svg.appendChild(createSvgElement('circle', { cx: '10', cy: '10', r: '3.3', fill: 'currentColor' }));
      return svg;
    }
    case 'bfi': {
      svg.setAttribute('viewBox', '-1 0 100 100');
      svg.setAttribute('class', `${cls} watchcompanion-provider__icon--themed`);
      svg.appendChild(
        createSvgElement('path', {
          d: 'M28 15.4c0-2-.8-3.1-1.9-3.7-.8-.5-1.7-.5-3.3-.5H19.8l-.1 8.9h3.1c3.1 0 5.2-1.6 5.2-4.6m-4.3 8.2h-4l-.1 9.6h3.8c3.3 0 6.1-1.4 6.1-4.9 0-3.2-2.8-4.7-5.8-4.7zM80.4 66.4c-.1 0-.2 0-.3 0a29.2 29.2 0 0 0 2.5-11.8c0-16.2-13.1-29.3-29.3-29.3-2.9 0-5.6 .4-8.2 1.2 .2-1.2 .3-2.5 .3-3.8C45.4 10.2 35.3 0 22.7 0 10.2 0 0 10.2 0 22.7c0 12.5 10.2 22.7 22.7 22.7 1 0 1.9-.1 2.9-.2a29.2 29.2 0 0 0-1.6 9.4c0 16.2 13.1 29.3 29.3 29.3 3.7 0 7.2-.7 10.4-1.9 0 .4-.1 .8-.1 1.2 0 9.3 7.5 16.8 16.8 16.8 9.3 0 16.8-7.5 16.8-16.8 0-9.3-7.5-16.8-16.8-16.8ZM24.2 36.6h-12.1v-3.4h2.9l.2-22.1h-3v-3.4h11.5c3 0 4.9 .3 6.7 1.6 1.4 1 2.6 3 2.6 5.4 0 3.3-2.1 6.3-5.7 6.6v.1c3.9 0 7.5 2.6 7.5 7 0 4.9-3.5 8.1-10.4 8.1Zm39.5 16v4.9H51.6l-.1 12.9h4.8v4.6h-14.9V70.3h3.9l.2-29.8h-4.5V36h27.3l.2 10.2h-5.2l-.3-5.7H51.7l-.1 12h12.1Zm20.9 23.1h-1.9v15.1h1.9v3.1h-8.3v-3.1h1.9V75.6h-1.9v-3.1h8.3v3.1Z',
          fill: 'currentColor',
        }),
      );
      return svg;
    }
    case 'paramountplus': {
      svg.appendChild(createSvgElement('rect', { x: '0', y: '0', width: '20', height: '20', rx: '4', fill: '#0064FF' }));
      svg.appendChild(createSvgElement('polygon', { points: '4.5,15.5 10,6.5 15.5,15.5', fill: '#FFFFFF' }));
      svg.appendChild(createSvgElement('polygon', { points: '8.2,15.5 10,11.2 11.8,15.5', fill: '#0064FF' }));
      svg.appendChild(
        createSvgElement('path', {
          d: 'M4.5 9.2A6.2 6.2 0 0 1 15.5 9.2',
          fill: 'none',
          stroke: '#FFFFFF',
          'stroke-width': '1.2',
          'stroke-dasharray': '1.4 1.6',
          'stroke-linecap': 'round',
        }),
      );
      return svg;
    }
    case 'tubi': {
      svg.appendChild(createSvgElement('rect', { x: '0', y: '0', width: '20', height: '20', rx: '4', fill: '#2B0E4E' }));
      const txt = createSvgElement('text', {
        x: '10',
        y: '12.8',
        'text-anchor': 'middle',
        fill: '#FFFF13',
        'font-family': 'system-ui, -apple-system, Arial, sans-serif',
        'font-weight': '900',
        'font-size': '7.8',
      });
      txt.textContent = 'tubi';
      svg.appendChild(txt);
      return svg;
    }
    case 'filmaffinity': {
      svg.appendChild(createSvgElement('rect', { x: '0', y: '0', width: '20', height: '20', rx: '4', fill: '#1A4B8C' }));
      svg.appendChild(
        createSvgElement('polygon', {
          points: '10,2.5 11.9,7.1 16.9,7.5 13.1,10.7 14.3,15.6 10,12.9 5.7,15.6 6.9,10.7 3.1,7.5 8.1,7.1',
          fill: '#FFD200',
        }),
      );
      return svg;
    }
    case 'allocine': {
      svg.appendChild(createSvgElement('rect', { x: '0', y: '0', width: '20', height: '20', rx: '4', fill: '#FECC00' }));
      svg.appendChild(createSvgElement('rect', { x: '2', y: '2', width: '16', height: '2.2', rx: '0.7', fill: '#111111' }));
      svg.appendChild(createSvgElement('rect', { x: '2', y: '15.8', width: '16', height: '2.2', rx: '0.7', fill: '#111111' }));
      const txt = createSvgElement('text', {
        x: '10',
        y: '13.2',
        'text-anchor': 'middle',
        fill: '#111111',
        'font-family': 'system-ui, -apple-system, Arial, sans-serif',
        'font-weight': '900',
        'font-size': '8.8',
      });
      txt.textContent = 'AC';
      svg.appendChild(txt);
      return svg;
    }
    case 'thetvdb': {
      svg.setAttribute('viewBox', '0 -23 100 100');
      svg.setAttribute('class', `${cls} watchcompanion-provider__icon--themed`);
      svg.appendChild(
        createSvgElement('path', {
          d: 'M0 5.1C0 1.8 3-.4 6.5 .1L52.1 6C54.2 6.3 55.8 8.5 55.8 11v6.2C51.9 19.8 49.4 24.1 49.4 29c0 4.9 2.5 9.2 6.4 11.7v2.8c0 2.4-1.6 4.6-3.7 4.9L11.6 53.9C8.1 54.4 5.1 52.2 5.1 48.9ZM19.7 10.8h-6v7.9H9.8v4.6h3.9V32c-.2 5.5 1.9 8 6.9 8h4.7v-4.5h-2.4c-2.7-.1-3.3-.9-3.2-4.5v-7.7h7.4L33.9 40h6.5l9.4-21.3h-6.3l-6.2 14.7-5.5-14.7H19.7Z',
          fill: '#6CD591',
        }),
      );
      svg.appendChild(
        createSvgElement('path', {
          d: 'M88.6 18.3c3.9 0 6.5 .9 8.5 3.1 1.6 1.8 2.5 4.4 2.5 7.3 0 4.2-1.7 7.4-4.8 9.3-2.1 1.3-3.8 1.6-7.8 1.6h-9.8V10.4h6.1v7.9Zm-5.3 16.8h4.4c3.6 0 5.7-2.4 5.7-6.3 0-4-1.9-6-5.7-6h-4.4ZM68 10.4h6v29.2H63.7c-4.3 0-6.3-.6-8.4-2.5-2.2-2-3.4-4.8-3.4-8.3 0-3.7 1.2-6.5 3.8-8.6 1.6-1.3 3.8-1.9 6.7-1.9H68Zm0 12.4h-4.3c-3.5 0-5.7 2.3-5.7 6 0 3.9 2.2 6.3 5.7 6.3H68Z',
          fill: 'currentColor',
        }),
      );
      return svg;
    }
    case 'filmweb': {
      svg.appendChild(createSvgElement('rect', { x: '0', y: '0', width: '20', height: '20', rx: '4', fill: '#FFC200' }));
      const txt = createSvgElement('text', {
        x: '10',
        y: '13.2',
        'text-anchor': 'middle',
        fill: '#111111',
        'font-family': 'system-ui, -apple-system, Arial, sans-serif',
        'font-weight': '900',
        'font-size': '8.6',
      });
      txt.textContent = 'FW';
      svg.appendChild(txt);
      return svg;
    }
    case 'kinorium': {
      svg.appendChild(createSvgElement('rect', { x: '0', y: '0', width: '20', height: '20', rx: '4', fill: '#1B1D24' }));
      svg.appendChild(
        createSvgElement('path', {
          d: 'M5.5 4.2V15.8M5.5 10L13.5 4.2M8.4 8L14.5 15.8',
          fill: 'none',
          stroke: '#FF5500',
          'stroke-width': '2.4',
          'stroke-linecap': 'round',
          'stroke-linejoin': 'round',
        }),
      );
      return svg;
    }
    case 'megogo': {
      svg.appendChild(createSvgElement('rect', { x: '0', y: '0', width: '20', height: '20', rx: '4', fill: '#111827' }));
      svg.appendChild(
        createSvgElement('path', {
          d: 'M4 14.5V5.5L10 11L16 5.5V14.5',
          fill: 'none',
          stroke: '#00C2A8',
          'stroke-width': '2.3',
          'stroke-linecap': 'round',
          'stroke-linejoin': 'round',
        }),
      );
      return svg;
    }
    case 'afisha': {
      svg.appendChild(createSvgElement('circle', { cx: '10', cy: '10', r: '9.5', fill: '#FF2E2E' }));
      const txt = createSvgElement('text', {
        x: '10',
        y: '13.8',
        'text-anchor': 'middle',
        fill: '#FFFFFF',
        'font-family': 'system-ui, -apple-system, Arial, sans-serif',
        'font-weight': '900',
        'font-size': '11.5',
      });
      txt.textContent = 'А';
      svg.appendChild(txt);
      return svg;
    }
    case 'filmru': {
      svg.appendChild(createSvgElement('rect', { x: '0', y: '0', width: '20', height: '20', rx: '4', fill: '#D9232E' }));
      svg.appendChild(
        createSvgElement('path', {
          d: 'M6 4.5H14.5V7.3H9V9.6H13.5V12.2H9V15.5H6V4.5Z',
          fill: '#FFFFFF',
        }),
      );
      return svg;
    }
    case 'criterion': {
      svg.appendChild(createSvgElement('rect', { x: '0', y: '0', width: '20', height: '20', rx: '4', fill: '#111111' }));
      svg.appendChild(
        createSvgElement('path', {
          d: 'M14.4 6.6A5.5 5.5 0 1 0 14.4 13.4',
          fill: 'none',
          stroke: '#FFFFFF',
          'stroke-width': '2.3',
          'stroke-linecap': 'round',
        }),
      );
      return svg;
    }
    case 'bluray': {
      svg.appendChild(createSvgElement('rect', { x: '0', y: '0', width: '20', height: '20', rx: '4', fill: '#0072CE' }));
      svg.appendChild(createSvgElement('circle', { cx: '10', cy: '10', r: '6.5', fill: 'none', stroke: '#FFFFFF', 'stroke-width': '1.7' }));
      svg.appendChild(createSvgElement('circle', { cx: '10', cy: '10', r: '2', fill: '#FFFFFF' }));
      return svg;
    }
    case 'mydramalist':
    case 'ann':
    case 'gog':
    case 'ign': {
      const palette: Record<typeof kind, { bg: string; label: string }> = {
        mydramalist: { bg: '#1675B6', label: 'MDL' },
        ann: { bg: '#2C5AA0', label: 'ANN' },
        gog: { bg: '#86328A', label: 'GOG' },
        ign: { bg: '#BF1313', label: 'IGN' },
      };
      const cfg = palette[kind];
      svg.appendChild(createSvgElement('rect', { x: '0', y: '0', width: '20', height: '20', rx: '4', fill: cfg.bg }));
      const txt = createSvgElement('text', {
        x: '10',
        y: '12.6',
        'text-anchor': 'middle',
        fill: '#FFFFFF',
        'font-family': 'Arial Narrow, system-ui, Arial, sans-serif',
        'font-weight': '900',
        'font-size': '7.4',
      });
      txt.textContent = cfg.label;
      svg.appendChild(txt);
      return svg;
    }
  }
}

function resolveSiteAssetUrl(assetPath: string): string {
  try {
    if (typeof chrome !== 'undefined' && typeof chrome.runtime?.getURL === 'function') {
      return chrome.runtime.getURL(assetPath);
    }
  } catch {
    // Fall back to relative path when chrome.runtime is unavailable
  }
  return `../${assetPath}`;
}

export function createFilmSiteBadgeIcon(
  site: FilmSiteDefinition,
): SVGSVGElement | HTMLImageElement {
  if (site.icon.file) {
    const img = document.createElement('img');
    img.src = resolveSiteAssetUrl(`icons/sites/${site.icon.file}`);
    img.width = 18;
    img.height = 18;
    img.alt = '';
    img.decoding = 'async';
    img.setAttribute('aria-hidden', 'true');
    img.className = `watchcompanion-provider__icon watchcompanion-provider__icon--favicon watchcompanion-provider__icon--${site.id}`;
    return img;
  }

  if (site.icon.custom) {
    return createCustomFilmSiteIcon(site.icon.custom, site.id);
  }

  const svg = createSvgElement('svg', {
    viewBox: '0 0 20 20',
    width: '18',
    height: '18',
    'aria-hidden': 'true',
    class: `watchcompanion-provider__icon watchcompanion-provider__icon--badge watchcompanion-provider__icon--${site.id}`,
  });

  svg.appendChild(
    createSvgElement('rect', {
      x: '0',
      y: '0',
      width: '20',
      height: '20',
      rx: '4.5',
      fill: '#6B7280',
    }),
  );

  svg.appendChild(
    createSvgElement('rect', {
      x: '0.4',
      y: '0.4',
      width: '19.2',
      height: '19.2',
      rx: '4.1',
      fill: 'none',
      stroke: '#FFFFFF',
      'stroke-opacity': '0.18',
      'stroke-width': '0.8',
    }),
  );

  const labelText = site.icon.text.slice(0, 3);
  const fontSize = labelText.length <= 1 ? '15.6' : labelText.length === 2 ? '13.6' : '11';
  const textAttrs: Record<string, string> = {
    x: '10',
    y: labelText.length <= 1 ? '15.6' : labelText.length === 2 ? '14.9' : '13.9',
    'text-anchor': 'middle',
    fill: site.icon.fg ?? '#FFFFFF',
    'font-family': 'Arial Narrow, Roboto Condensed, system-ui, -apple-system, Arial, sans-serif',
    'font-weight': '800',
    'font-size': fontSize,
    'letter-spacing': labelText.length >= 3 ? '-0.45' : '0',
  };
  if (labelText.length >= 3) {
    textAttrs.textLength = '16.8';
    textAttrs.lengthAdjust = 'spacingAndGlyphs';
  } else if (labelText.length === 2) {
    textAttrs.textLength = '15.2';
    textAttrs.lengthAdjust = 'spacingAndGlyphs';
  }
  const label = createSvgElement('text', textAttrs);
  label.textContent = labelText;
  svg.appendChild(label);

  return svg;
}

export function createSiteIcon(siteId: SiteId): SVGSVGElement | HTMLImageElement {
  switch (siteId) {
    case 'wikidata':
      return createWikidataIcon();
    case 'myshows':
      return createMyShowsIcon();
    case 'crunchyroll':
      return createCrunchyrollIcon();
    case 'disneyplus':
      return createDisneyPlusIcon();
    case 'okko':
      return createOkkoIcon();
    case 'plex':
      return createPlexIcon();
    case 'imdb':
      return createImdbIcon();
    case 'kinopoisk':
      return createKinopoiskIcon();
    case 'tmdb':
      return createTmdbIcon();
    case 'trakt':
      return createTraktIcon();
    case 'letterboxd':
      return createLetterboxdIcon();
    case 'rottentomatoes':
      return createRottenTomatoesIcon();
    case 'metacritic':
      return createMetacriticIcon();
    case 'tvguide':
      return createTvGuideIcon();
    case 'tvmaze':
      return createTvmazeIcon();
    case 'mal':
      return createMalIcon();
    default: {
      const extraSite = getExtraFilmSite(siteId);
      if (extraSite) {
        return createFilmSiteBadgeIcon(extraSite);
      }
      return createWikidataIcon();
    }
  }
}

/**
 * Compact globe icon (for global sites) or Unicode flag character for country-specific sites.
 */
export function createSiteCountryFlag(country: SiteCountry): SVGSVGElement | HTMLSpanElement {
  if (country === 'global') {
    const svg = createSvgElement('svg', {
      viewBox: '0 0 18 18',
      width: '16',
      height: '16',
      fill: 'none',
      'aria-hidden': 'true',
      class: 'options__country-flag options__country-flag--global',
    });

    svg.appendChild(
      createSvgElement('circle', {
        cx: '9',
        cy: '9',
        r: '7.5',
        fill: 'currentColor',
        'fill-opacity': '0.14',
        stroke: 'currentColor',
        'stroke-width': '1.25',
      }),
    );

    svg.appendChild(
      createSvgElement('ellipse', {
        cx: '9',
        cy: '9',
        rx: '3.6',
        ry: '7.5',
        stroke: 'currentColor',
        'stroke-width': '1.15',
      }),
    );

    svg.appendChild(
      createSvgElement('path', {
        d: 'M2.1 6.5H15.9M2.1 11.5H15.9M9 1.5V16.5',
        stroke: 'currentColor',
        'stroke-width': '1.1',
      }),
    );

    return svg;
  }

  const span = document.createElement('span');
  span.setAttribute('aria-hidden', 'true');
  span.className = `options__country-flag options__country-flag--emoji options__country-flag--${country.toLowerCase()}`;
  span.textContent = countryCodeToFlagEmoji(country);
  return span;
}
