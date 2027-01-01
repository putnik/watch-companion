export const SHADOW_LINKS_CSS = `
:host {
  box-sizing: border-box;
}

.watchcompanion-provider {
  appearance: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 22px;
  min-height: 20px;
  margin: 0;
  padding: 1px 2px;
  border: none;
  border-radius: 4px;
  font: inherit;
  color: inherit;
  line-height: 1;
  box-sizing: border-box;
  text-decoration: none;
  transition: opacity 0.15s ease, transform 0.15s ease, filter 0.15s ease;
}

.watchcompanion-provider:hover {
  opacity: 0.85;
  transform: translateY(-1px);
}

.watchcompanion-provider:focus-visible {
  outline: 2px solid currentColor;
  outline-offset: 2px;
}

.watchcompanion-provider__icon {
  display: block;
  flex-shrink: 0;
}

.watchcompanion-provider__icon--favicon {
  width: 18px;
  height: 18px;
  object-fit: contain;
  border-radius: 3px;
}

.watchcompanion-provider__icon--okko,
.watchcompanion-provider__icon--themed {
  color: #000000;
}

:host-context(.dark-mode) .watchcompanion-provider__icon--okko,
.watchcompanion-cr-provider .watchcompanion-provider__icon--okko,
.watchcompanion-dp-provider .watchcompanion-provider__icon--okko,
.watchcompanion-okko-provider .watchcompanion-provider__icon--okko,
.watchcompanion-plex-provider .watchcompanion-provider__icon--okko,
.watchcompanion-imdb-provider .watchcompanion-provider__icon--okko,
.watchcompanion-kp-links--dark .watchcompanion-provider__icon--okko,
.watchcompanion-trakt-links--dark .watchcompanion-provider__icon--okko,
.watchcompanion-tvm-links--dark .watchcompanion-provider__icon--okko,
.watchcompanion-tmdb-provider .watchcompanion-provider__icon--okko,
.watchcompanion-lb-provider .watchcompanion-provider__icon--okko,
.watchcompanion-rt-provider .watchcompanion-provider__icon--okko,
:host-context(.dark-mode) .watchcompanion-provider__icon--themed,
.watchcompanion-cr-provider .watchcompanion-provider__icon--themed,
.watchcompanion-dp-provider .watchcompanion-provider__icon--themed,
.watchcompanion-okko-provider .watchcompanion-provider__icon--themed,
.watchcompanion-plex-provider .watchcompanion-provider__icon--themed,
.watchcompanion-imdb-provider .watchcompanion-provider__icon--themed,
.watchcompanion-kp-links--dark .watchcompanion-provider__icon--themed,
.watchcompanion-trakt-links--dark .watchcompanion-provider__icon--themed,
.watchcompanion-tvm-links--dark .watchcompanion-provider__icon--themed,
.watchcompanion-tmdb-provider .watchcompanion-provider__icon--themed,
.watchcompanion-lb-provider .watchcompanion-provider__icon--themed,
.watchcompanion-rt-provider .watchcompanion-provider__icon--themed {
  color: #ffffff;
}

.watchcompanion-kp-icon--dark {
  display: none;
}

:host-context(.dark-mode) .watchcompanion-kp-icon--light,
.watchcompanion-cr-provider .watchcompanion-kp-icon--light,
.watchcompanion-dp-provider .watchcompanion-kp-icon--light,
.watchcompanion-okko-provider .watchcompanion-kp-icon--light,
.watchcompanion-plex-provider .watchcompanion-kp-icon--light,
.watchcompanion-imdb-provider .watchcompanion-kp-icon--light,
.watchcompanion-trakt-links--dark .watchcompanion-kp-icon--light,
.watchcompanion-tvm-links--dark .watchcompanion-kp-icon--light,
.watchcompanion-tmdb-provider .watchcompanion-kp-icon--light,
.watchcompanion-lb-provider .watchcompanion-kp-icon--light,
.watchcompanion-rt-provider .watchcompanion-kp-icon--light {
  display: none;
}

:host-context(.dark-mode) .watchcompanion-kp-icon--dark,
.watchcompanion-cr-provider .watchcompanion-kp-icon--dark,
.watchcompanion-dp-provider .watchcompanion-kp-icon--dark,
.watchcompanion-okko-provider .watchcompanion-kp-icon--dark,
.watchcompanion-plex-provider .watchcompanion-kp-icon--dark,
.watchcompanion-imdb-provider .watchcompanion-kp-icon--dark,
.watchcompanion-trakt-links--dark .watchcompanion-kp-icon--dark,
.watchcompanion-tvm-links--dark .watchcompanion-kp-icon--dark,
.watchcompanion-tmdb-provider .watchcompanion-kp-icon--dark,
.watchcompanion-lb-provider .watchcompanion-kp-icon--dark,
.watchcompanion-rt-provider .watchcompanion-kp-icon--dark {
  display: inline;
}

.watchcompanion-provider--missing {
  filter: grayscale(1);
  opacity: 0.45;
}

.watchcompanion-provider--missing:hover {
  filter: grayscale(1);
  opacity: 0.8;
}

:host-context(.dark-mode) .watchcompanion-provider--missing {
  filter: grayscale(1) brightness(1.3);
  opacity: 0.5;
}

:host-context(.dark-mode) .watchcompanion-provider--missing:hover {
  filter: grayscale(1) brightness(1.4);
  opacity: 0.85;
}

.watchcompanion-ms-tabpanel__links {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.watchcompanion-ms-provider {
  width: 40px;
  height: 40px;
  padding: 0;
  border-radius: 8px;
  background: #f2f3f5;
  border: none;
  box-sizing: border-box;
  text-decoration: none;
  cursor: pointer;
  transition:
    background-color 0.15s ease,
    opacity 0.15s ease,
    transform 0.15s ease,
    filter 0.15s ease;
}

.watchcompanion-ms-provider:hover {
  background: #e5e7eb;
  opacity: 1;
  transform: scale(1.04);
}

.watchcompanion-ms-provider .watchcompanion-provider__icon--tmdb {
  filter: brightness(0.86) saturate(1.15);
}

.watchcompanion-ms-provider.watchcompanion-provider--missing {
  filter: none;
  opacity: 1;
}

.watchcompanion-ms-provider.watchcompanion-provider--missing .watchcompanion-provider__icon {
  filter: grayscale(1);
  opacity: 0.45;
  transition: opacity 0.15s ease, filter 0.15s ease;
}

.watchcompanion-ms-provider.watchcompanion-provider--missing:hover {
  filter: none;
  opacity: 1;
}

.watchcompanion-ms-provider.watchcompanion-provider--missing:hover .watchcompanion-provider__icon {
  filter: grayscale(1);
  opacity: 0.85;
}

:host-context(.dark-mode) .watchcompanion-ms-provider {
  background: rgba(255, 255, 255, 0.08);
}

:host-context(.dark-mode) .watchcompanion-ms-provider:hover {
  background: rgba(255, 255, 255, 0.16);
  opacity: 1;
}

:host-context(.dark-mode) .watchcompanion-ms-provider .watchcompanion-provider__icon--tmdb {
  filter: none;
}

:host-context(.dark-mode) .watchcompanion-ms-provider.watchcompanion-provider--missing {
  filter: none;
  opacity: 1;
}

:host-context(.dark-mode) .watchcompanion-ms-provider.watchcompanion-provider--missing .watchcompanion-provider__icon {
  filter: grayscale(1) brightness(1.3);
  opacity: 0.45;
}

:host-context(.dark-mode) .watchcompanion-ms-provider.watchcompanion-provider--missing:hover {
  filter: none;
  opacity: 1;
}

:host-context(.dark-mode) .watchcompanion-ms-provider.watchcompanion-provider--missing:hover .watchcompanion-provider__icon {
  filter: grayscale(1) brightness(1.45);
  opacity: 0.85;
}

.watchcompanion-cr-links,
.watchcompanion-dp-links,
.watchcompanion-plex-links,
.watchcompanion-imdb-links,
.watchcompanion-kp-links,
.watchcompanion-tmdb-links,
.watchcompanion-trakt-links,
.watchcompanion-lb-links,
.watchcompanion-rt-links,
.watchcompanion-mc-links,
.watchcompanion-tvg-links {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  width: 100%;
  box-sizing: border-box;
}

.watchcompanion-tvm-links {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  width: 100%;
  box-sizing: border-box;
}

.watchcompanion-lb-links {
  gap: 6px;
}

.watchcompanion-trakt-links {
  gap: var(--gap-xs, 8px);
}

.watchcompanion-plex-links {
  gap: var(--size-xs, 8px);
}

.watchcompanion-okko-links {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  width: 100%;
  box-sizing: border-box;
}

.watchcompanion-cr-links--inline,
.watchcompanion-dp-links--inline,
.watchcompanion-okko-links--inline,
.watchcompanion-plex-links--inline,
.watchcompanion-imdb-links--inline,
.watchcompanion-kp-links--inline,
.watchcompanion-tmdb-links--inline,
.watchcompanion-trakt-links--inline {
  display: inline-flex;
  width: auto;
}

.watchcompanion-cr-provider {
  width: 40px;
  height: 40px;
  padding: 0;
  border-radius: 2px;
  background: rgba(255, 255, 255, 0.08);
  border: none;
  box-sizing: border-box;
  text-decoration: none;
  cursor: pointer;
  transition:
    background-color 0.15s ease,
    opacity 0.15s ease,
    transform 0.15s ease,
    filter 0.15s ease;
}

.watchcompanion-cr-provider:hover {
  background: rgba(255, 255, 255, 0.18);
  opacity: 1;
  transform: scale(1.05);
}

.watchcompanion-cr-provider:focus-visible {
  outline: 2px solid rgba(255, 255, 255, 0.7);
  outline-offset: 2px;
}

.watchcompanion-cr-provider .watchcompanion-provider__icon--wikidata {
  width: 24px;
  height: 16px;
  filter: brightness(1.2);
}

.watchcompanion-cr-provider .watchcompanion-provider__icon--disneyplus,
.watchcompanion-okko-provider .watchcompanion-provider__icon--disneyplus,
.watchcompanion-plex-provider .watchcompanion-provider__icon--disneyplus,
.watchcompanion-imdb-provider .watchcompanion-provider__icon--disneyplus,
.watchcompanion-kp-links--dark .watchcompanion-provider__icon--disneyplus,
.watchcompanion-trakt-links--dark .watchcompanion-provider__icon--disneyplus,
.watchcompanion-tmdb-provider .watchcompanion-provider__icon--disneyplus,
:host-context(.dark-mode) .watchcompanion-provider__icon--disneyplus {
  filter: brightness(1.45);
}

.watchcompanion-cr-provider.watchcompanion-provider--missing {
  filter: none;
  opacity: 1;
}

.watchcompanion-cr-provider.watchcompanion-provider--missing .watchcompanion-provider__icon {
  filter: grayscale(1) brightness(1.35);
  opacity: 0.45;
  transition: opacity 0.15s ease, filter 0.15s ease;
}

.watchcompanion-cr-provider.watchcompanion-provider--missing:hover {
  filter: none;
  opacity: 1;
}

.watchcompanion-cr-provider.watchcompanion-provider--missing:hover .watchcompanion-provider__icon {
  filter: grayscale(1) brightness(1.5);
  opacity: 0.85;
}

.watchcompanion-dp-provider {
  width: 44px;
  height: 44px;
  padding: 0;
  border-radius: 50%;
  background: rgba(249, 249, 249, 0.12);
  border: none;
  backdrop-filter: blur(8px);
  box-sizing: border-box;
  text-decoration: none;
  cursor: pointer;
  transition:
    background-color 0.15s ease,
    opacity 0.15s ease,
    transform 0.15s ease,
    filter 0.15s ease;
}

.watchcompanion-dp-provider:hover {
  background: rgba(249, 249, 249, 0.24);
  opacity: 1;
  transform: scale(1.05);
}

.watchcompanion-dp-provider:focus-visible {
  outline: 2px solid rgba(249, 249, 249, 0.7);
  outline-offset: 2px;
}

.watchcompanion-dp-provider .watchcompanion-provider__icon--wikidata {
  width: 24px;
  height: 16px;
  filter: brightness(1.2);
}

.watchcompanion-dp-provider.watchcompanion-provider--missing {
  filter: none;
  opacity: 1;
}

.watchcompanion-dp-provider.watchcompanion-provider--missing .watchcompanion-provider__icon {
  filter: grayscale(1) brightness(1.35);
  opacity: 0.45;
  transition: opacity 0.15s ease, filter 0.15s ease;
}

.watchcompanion-dp-provider.watchcompanion-provider--missing:hover {
  filter: none;
  opacity: 1;
}

.watchcompanion-dp-provider.watchcompanion-provider--missing:hover .watchcompanion-provider__icon {
  filter: grayscale(1) brightness(1.5);
  opacity: 0.85;
}

.watchcompanion-okko-provider {
  width: var(--control-default-height, 52px);
  height: var(--control-default-height, 52px);
  padding: 0;
  border-radius: var(--control-default-radius, 12px);
  background: var(--color-component-control-fill-secondary-v2, rgba(139, 136, 146, 0.32));
  backdrop-filter: blur(8px);
  border: none;
  box-shadow: inset 0 0 0 1px
    var(--color-component-control-border-secondary-v2, rgba(139, 136, 146, 0));
  outline: 2px solid transparent;
  outline-offset: 2px;
  box-sizing: border-box;
  text-decoration: none;
  cursor: pointer;
  transition:
    outline-color 0.2s ease,
    opacity 0.15s ease,
    filter 0.15s ease;
}

.watchcompanion-okko-provider:hover {
  background:
    var(
      --color-fill-glassy-hover-focus-third-v2,
      linear-gradient(45deg, rgba(139, 136, 146, 0.32) 0%, rgba(188, 186, 193, 0.32) 100%)
    ),
    var(--color-component-control-fill-secondary-v2, rgba(139, 136, 146, 0.32));
  outline-color: var(--color-border-focus-v2, #4116c9);
  opacity: 1;
  transform: none;
}

.watchcompanion-okko-provider:active {
  opacity: 0.7;
  transition: opacity 0.3s ease;
}

.watchcompanion-okko-provider:focus-visible {
  background:
    var(
      --color-fill-glassy-hover-focus-third-v2,
      linear-gradient(45deg, rgba(139, 136, 146, 0.32) 0%, rgba(188, 186, 193, 0.32) 100%)
    ),
    var(--color-component-control-fill-secondary-v2, rgba(139, 136, 146, 0.32));
  outline: 2px solid var(--color-border-active-v2, rgba(255, 255, 255, 0.56));
  outline-offset: 2px;
}

.watchcompanion-okko-provider .watchcompanion-provider__icon--wikidata {
  width: 24px;
  height: 16px;
  filter: brightness(1.2);
}

.watchcompanion-okko-provider.watchcompanion-provider--missing {
  background: var(--color-component-control-fill-secondary-v2, rgba(139, 136, 146, 0.32));
  filter: none;
  opacity: 1;
}

.watchcompanion-okko-provider.watchcompanion-provider--missing .watchcompanion-provider__icon {
  filter: grayscale(1) brightness(1.35);
  opacity: 0.45;
  transition: opacity 0.15s ease, filter 0.15s ease;
}

.watchcompanion-okko-provider.watchcompanion-provider--missing:hover {
  background:
    var(
      --color-fill-glassy-hover-focus-third-v2,
      linear-gradient(45deg, rgba(139, 136, 146, 0.32) 0%, rgba(188, 186, 193, 0.32) 100%)
    ),
    var(--color-component-control-fill-secondary-v2, rgba(139, 136, 146, 0.32));
  outline-color: var(--color-border-focus-v2, #4116c9);
  filter: none;
  opacity: 1;
  transform: none;
}

.watchcompanion-okko-provider.watchcompanion-provider--missing:hover .watchcompanion-provider__icon {
  filter: grayscale(1) brightness(1.5);
  opacity: 0.85;
}

.watchcompanion-plex-provider {
  width: 40px;
  height: 40px;
  padding: 0;
  border-radius: var(--border-radius-max, 9999px);
  background: var(--color-background-control, rgba(255, 255, 255, 0.1));
  border: none;
  box-sizing: border-box;
  text-decoration: none;
  cursor: pointer;
  transition:
    background-color var(--duration-fast, 0.1s) ease-out,
    opacity 0.15s ease,
    transform var(--duration-fast, 0.1s) ease-out,
    filter 0.15s ease;
}

.watchcompanion-plex-provider--watch {
  border-radius: var(--border-radius-max, 9999px);
}

.watchcompanion-plex-provider--watch:hover {
  background: var(--color-background-control-focus, rgba(255, 255, 255, 0.2));
  opacity: 1;
  transform: scale(1.05);
}

.watchcompanion-plex-provider--watch:active {
  transform: scale(0.95);
}

.watchcompanion-plex-provider--app {
  border-radius: var(--border-radius-s, 4px);
}

.watchcompanion-plex-provider--app:hover {
  background: var(--color-background-control-focus, rgba(255, 255, 255, 0.18));
  opacity: 1;
  transform: none;
}

.watchcompanion-plex-provider:focus-visible {
  outline: none;
  box-shadow: 0 0 0 var(--size-focusRing, 2px) var(--color-keyboard-focus, #8af);
}

.watchcompanion-plex-provider .watchcompanion-provider__icon--wikidata {
  width: 24px;
  height: 16px;
  filter: brightness(1.2);
}

.watchcompanion-plex-provider.watchcompanion-provider--missing {
  background: var(--color-background-control, rgba(255, 255, 255, 0.1));
  filter: none;
  opacity: 1;
}

.watchcompanion-plex-provider.watchcompanion-provider--missing .watchcompanion-provider__icon {
  filter: grayscale(1) brightness(1.35);
  opacity: 0.45;
  transition: opacity 0.15s ease, filter 0.15s ease;
}

.watchcompanion-plex-provider--watch.watchcompanion-provider--missing:hover {
  background: var(--color-background-control-focus, rgba(255, 255, 255, 0.2));
  filter: none;
  opacity: 1;
  transform: scale(1.05);
}

.watchcompanion-plex-provider--app.watchcompanion-provider--missing:hover {
  background: var(--color-background-control-focus, rgba(255, 255, 255, 0.18));
  filter: none;
  opacity: 1;
  transform: none;
}

.watchcompanion-plex-provider.watchcompanion-provider--missing:hover .watchcompanion-provider__icon {
  filter: grayscale(1) brightness(1.5);
  opacity: 0.85;
}

.watchcompanion-imdb-provider {
  width: 40px;
  height: 40px;
  padding: 0;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.08);
  border: none;
  box-sizing: border-box;
  text-decoration: none;
  cursor: pointer;
  transition:
    background-color 0.15s ease,
    opacity 0.15s ease,
    transform 0.15s ease,
    filter 0.15s ease;
}

.watchcompanion-imdb-provider:hover {
  background: rgba(255, 255, 255, 0.16);
  opacity: 1;
  transform: scale(1.05);
}

.watchcompanion-imdb-provider:focus-visible {
  outline: 2px solid rgba(255, 255, 255, 0.7);
  outline-offset: 2px;
}

.watchcompanion-imdb-provider .watchcompanion-provider__icon--wikidata {
  width: 24px;
  height: 16px;
  filter: brightness(1.2);
}

.watchcompanion-imdb-provider.watchcompanion-provider--missing {
  background: rgba(255, 255, 255, 0.045);
  filter: none;
  opacity: 1;
}

.watchcompanion-imdb-provider.watchcompanion-provider--missing .watchcompanion-provider__icon {
  filter: grayscale(1) brightness(1.35);
  opacity: 0.45;
  transition: opacity 0.15s ease, filter 0.15s ease;
}

.watchcompanion-imdb-provider.watchcompanion-provider--missing:hover {
  background: rgba(255, 255, 255, 0.13);
  filter: none;
  opacity: 1;
}

.watchcompanion-imdb-provider.watchcompanion-provider--missing:hover .watchcompanion-provider__icon {
  filter: grayscale(1) brightness(1.5);
  opacity: 0.85;
}

.watchcompanion-kp-provider {
  width: 44px;
  height: 44px;
  padding: 0;
  border-radius: 50%;
  background: rgba(0, 0, 0, 0.05);
  border: none;
  box-sizing: border-box;
  text-decoration: none;
  cursor: pointer;
  transition:
    background-color 0.15s ease,
    opacity 0.15s ease,
    transform 0.15s ease,
    filter 0.15s ease;
}

.watchcompanion-kp-provider:hover {
  background: rgba(0, 0, 0, 0.1);
  opacity: 1;
  transform: scale(1.05);
}

.watchcompanion-kp-provider:focus-visible {
  outline: 2px solid rgba(0, 0, 0, 0.5);
  outline-offset: 2px;
}

.watchcompanion-kp-provider .watchcompanion-provider__icon--wikidata {
  width: 24px;
  height: 16px;
}

.watchcompanion-kp-provider .watchcompanion-provider__icon--tmdb {
  filter: brightness(0.86) saturate(1.15);
}

.watchcompanion-kp-provider.watchcompanion-provider--missing {
  background: rgba(0, 0, 0, 0.035);
  filter: none;
  opacity: 1;
}

.watchcompanion-kp-provider.watchcompanion-provider--missing .watchcompanion-provider__icon {
  filter: grayscale(1);
  opacity: 0.45;
  transition: opacity 0.15s ease, filter 0.15s ease;
}

.watchcompanion-kp-provider.watchcompanion-provider--missing:hover {
  background: rgba(0, 0, 0, 0.09);
  filter: none;
  opacity: 1;
}

.watchcompanion-kp-provider.watchcompanion-provider--missing:hover .watchcompanion-provider__icon {
  filter: grayscale(1);
  opacity: 0.85;
}

.watchcompanion-kp-links--dark .watchcompanion-kp-provider {
  background: rgba(255, 255, 255, 0.14);
  backdrop-filter: blur(8px);
}

.watchcompanion-kp-links--dark .watchcompanion-kp-provider:hover {
  background: rgba(255, 255, 255, 0.24);
}

.watchcompanion-kp-links--dark .watchcompanion-kp-provider:focus-visible {
  outline-color: rgba(255, 255, 255, 0.7);
}

.watchcompanion-kp-links--dark .watchcompanion-provider__icon--wikidata {
  filter: brightness(1.2);
}

.watchcompanion-kp-links--dark .watchcompanion-kp-provider .watchcompanion-provider__icon--tmdb {
  filter: none;
}

.watchcompanion-kp-links--dark .watchcompanion-kp-provider.watchcompanion-provider--missing {
  background: rgba(255, 255, 255, 0.08);
  filter: none;
  opacity: 1;
}

.watchcompanion-kp-links--dark .watchcompanion-kp-provider.watchcompanion-provider--missing .watchcompanion-provider__icon {
  filter: grayscale(1) brightness(1.35);
  opacity: 0.45;
}

.watchcompanion-kp-links--dark .watchcompanion-kp-provider.watchcompanion-provider--missing:hover {
  background: rgba(255, 255, 255, 0.18);
  filter: none;
  opacity: 1;
}

.watchcompanion-kp-links--dark .watchcompanion-kp-provider.watchcompanion-provider--missing:hover .watchcompanion-provider__icon {
  filter: grayscale(1) brightness(1.5);
  opacity: 0.85;
}

.watchcompanion-tmdb-provider {
  width: 46px;
  height: 46px;
  padding: 0;
  border-radius: 50%;
  background: rgb(var(--tmdbDarkBlue, 3, 37, 65));
  border: none;
  box-sizing: border-box;
  text-decoration: none;
  cursor: pointer;
  transition:
    background-color 0.15s ease,
    opacity 0.15s ease,
    transform 0.15s ease,
    filter 0.15s ease;
}

.watchcompanion-tmdb-provider:hover {
  background: rgb(8, 52, 90);
  opacity: 1;
  transform: scale(1.05);
}

.watchcompanion-tmdb-provider:focus-visible {
  outline: 2px solid rgb(var(--tmdbLightBlue, 1, 180, 228));
  outline-offset: 2px;
}

.watchcompanion-tmdb-provider .watchcompanion-provider__icon--wikidata {
  width: 24px;
  height: 16px;
  filter: brightness(1.25);
}

.watchcompanion-tmdb-provider .watchcompanion-provider__icon--disneyplus {
  filter: brightness(1.55);
}

.watchcompanion-tmdb-provider.watchcompanion-provider--missing {
  background: rgba(var(--tmdbDarkBlue, 3, 37, 65), 0.65);
  filter: none;
  opacity: 1;
}

.watchcompanion-tmdb-provider.watchcompanion-provider--missing .watchcompanion-provider__icon {
  filter: grayscale(1) brightness(1.35);
  opacity: 0.45;
  transition: opacity 0.15s ease, filter 0.15s ease;
}

.watchcompanion-tmdb-provider.watchcompanion-provider--missing:hover {
  background: rgb(var(--tmdbDarkBlue, 3, 37, 65));
  filter: none;
  opacity: 1;
}

.watchcompanion-tmdb-provider.watchcompanion-provider--missing:hover .watchcompanion-provider__icon {
  filter: grayscale(1) brightness(1.5);
  opacity: 0.85;
}

.watchcompanion-trakt-provider {
  width: 40px;
  height: 40px;
  padding: 0;
  border-radius: 50%;
  background: color-mix(in srgb, var(--color-foreground, #18171d) 7%, transparent);
  border: none;
  box-sizing: border-box;
  text-decoration: none;
  cursor: pointer;
  transition:
    background-color 0.15s ease,
    opacity 0.15s ease,
    transform 0.15s ease,
    filter 0.15s ease;
}

.watchcompanion-trakt-provider:hover {
  background: color-mix(in srgb, var(--color-foreground, #18171d) 14%, transparent);
  opacity: 1;
  transform: scale(1.05);
}

.watchcompanion-trakt-provider:active {
  transform: scale(0.96);
}

.watchcompanion-trakt-provider:focus-visible {
  outline: 2px solid var(--color-link-active, var(--color-foreground, currentColor));
  outline-offset: 2px;
}

.watchcompanion-trakt-provider .watchcompanion-provider__icon--wikidata {
  width: 24px;
  height: 16px;
}

.watchcompanion-trakt-provider .watchcompanion-provider__icon--tmdb {
  filter: brightness(0.86) saturate(1.15);
}

.watchcompanion-trakt-provider.watchcompanion-provider--missing {
  background: color-mix(in srgb, var(--color-foreground, #18171d) 4%, transparent);
  filter: none;
  opacity: 1;
}

.watchcompanion-trakt-provider.watchcompanion-provider--missing .watchcompanion-provider__icon {
  filter: grayscale(1);
  opacity: 0.45;
  transition: opacity 0.15s ease, filter 0.15s ease;
}

.watchcompanion-trakt-provider.watchcompanion-provider--missing:hover {
  background: color-mix(in srgb, var(--color-foreground, #18171d) 11%, transparent);
  filter: none;
  opacity: 1;
}

.watchcompanion-trakt-provider.watchcompanion-provider--missing:hover .watchcompanion-provider__icon {
  filter: grayscale(1);
  opacity: 0.85;
}

.watchcompanion-trakt-links--dark .watchcompanion-trakt-provider {
  background: color-mix(in srgb, var(--color-foreground, #ffffff) 10%, transparent);
}

.watchcompanion-trakt-links--dark .watchcompanion-trakt-provider:hover {
  background: color-mix(in srgb, var(--color-foreground, #ffffff) 18%, transparent);
}

.watchcompanion-trakt-links--dark .watchcompanion-provider__icon--wikidata {
  filter: brightness(1.2);
}

.watchcompanion-trakt-links--dark .watchcompanion-trakt-provider .watchcompanion-provider__icon--tmdb {
  filter: none;
}

.watchcompanion-trakt-links--dark .watchcompanion-trakt-provider.watchcompanion-provider--missing {
  background: color-mix(in srgb, var(--color-foreground, #ffffff) 6%, transparent);
  filter: none;
  opacity: 1;
}

.watchcompanion-trakt-links--dark .watchcompanion-trakt-provider.watchcompanion-provider--missing .watchcompanion-provider__icon {
  filter: grayscale(1) brightness(1.35);
  opacity: 0.45;
}

.watchcompanion-trakt-links--dark .watchcompanion-trakt-provider.watchcompanion-provider--missing:hover {
  background: color-mix(in srgb, var(--color-foreground, #ffffff) 14%, transparent);
  filter: none;
  opacity: 1;
}

.watchcompanion-trakt-links--dark .watchcompanion-trakt-provider.watchcompanion-provider--missing:hover .watchcompanion-provider__icon {
  filter: grayscale(1) brightness(1.5);
  opacity: 0.85;
}

.watchcompanion-lb-provider {
  width: 36px;
  height: 34px;
  padding: 0;
  border: none;
  border-radius: 3px;
  background: #283038;
  box-shadow: inset 0 1px rgba(255, 255, 255, 0.05);
  transition: background-color 0.12s ease;
}

.watchcompanion-lb-provider:hover,
.watchcompanion-lb-provider:active {
  background: #303840;
  opacity: 1;
  transform: none;
}

.watchcompanion-lb-provider:focus-visible {
  outline: 2px solid #40bcf4;
  outline-offset: 2px;
}

.watchcompanion-lb-provider .watchcompanion-provider__icon--wikidata {
  width: 22px;
  height: 15px;
  filter: brightness(1.2);
}

.watchcompanion-lb-provider .watchcompanion-provider__icon--disneyplus {
  filter: brightness(1.55);
}

.watchcompanion-lb-provider.watchcompanion-provider--missing {
  background: #283038;
  filter: none;
  opacity: 1;
}

.watchcompanion-lb-provider.watchcompanion-provider--missing .watchcompanion-provider__icon {
  filter: grayscale(1) brightness(1.3);
  opacity: 0.45;
  transition: opacity 0.12s ease, filter 0.12s ease;
}

.watchcompanion-lb-provider.watchcompanion-provider--missing:hover,
.watchcompanion-lb-provider.watchcompanion-provider--missing:active {
  background: #303840;
  filter: none;
  opacity: 1;
  transform: none;
}

.watchcompanion-lb-provider.watchcompanion-provider--missing:hover .watchcompanion-provider__icon,
.watchcompanion-lb-provider.watchcompanion-provider--missing:active .watchcompanion-provider__icon {
  filter: grayscale(1) brightness(1.5);
  opacity: 0.85;
}

.watchcompanion-rt-provider {
  width: 32px;
  height: 32px;
  padding: 0;
  border-radius: 20px;
  background: rgba(255, 255, 255, 0.12);
  border: 1px solid rgba(255, 255, 255, 0.72);
  transition:
    background-color 0.15s ease,
    border-color 0.15s ease;
}

.watchcompanion-rt-provider:hover {
  background: rgba(255, 255, 255, 0.24);
  border-color: #ffffff;
  opacity: 1;
  transform: none;
}

.watchcompanion-rt-provider:focus-visible {
  outline: 2px solid #ffffff;
  outline-offset: 2px;
}

.watchcompanion-rt-provider .watchcompanion-provider__icon {
  max-width: 20px;
  max-height: 18px;
}

.watchcompanion-rt-provider .watchcompanion-provider__icon--wikidata {
  width: 20px;
  height: 14px;
  filter: brightness(1.25);
}

.watchcompanion-rt-provider .watchcompanion-provider__icon--disneyplus {
  filter: brightness(1.65);
}

.watchcompanion-rt-provider.watchcompanion-provider--missing {
  background: rgba(255, 255, 255, 0.06);
  border-color: rgba(255, 255, 255, 0.35);
  filter: none;
  opacity: 1;
}

.watchcompanion-rt-provider.watchcompanion-provider--missing .watchcompanion-provider__icon {
  filter: grayscale(1) brightness(1.35);
  opacity: 0.48;
  transition: opacity 0.15s ease, filter 0.15s ease;
}

.watchcompanion-rt-provider.watchcompanion-provider--missing:hover {
  background: rgba(255, 255, 255, 0.2);
  border-color: rgba(255, 255, 255, 0.85);
  filter: none;
  opacity: 1;
  transform: none;
}

.watchcompanion-rt-provider.watchcompanion-provider--missing:hover .watchcompanion-provider__icon {
  filter: grayscale(1) brightness(1.55);
  opacity: 0.88;
}

.watchcompanion-mc-provider {
  width: 36px;
  height: 36px;
  padding: 0;
  border-radius: 5px;
  background: #ffffff;
  border: 1px solid #bfbfbf;
  transition:
    background-color 0.15s ease,
    border-color 0.15s ease;
}

.watchcompanion-mc-provider:hover {
  background: #f2f2f2;
  border-color: #666666;
  opacity: 1;
  transform: none;
}

.watchcompanion-mc-provider:active {
  background: #e8e8e8;
  border-color: #404040;
  transform: none;
}

.watchcompanion-mc-provider:focus-visible {
  outline: 2px solid #ffbd3f;
  outline-offset: 2px;
}

.watchcompanion-mc-provider .watchcompanion-provider__icon--tmdb {
  filter: brightness(0.86) saturate(1.15);
}

.watchcompanion-mc-provider.watchcompanion-provider--missing {
  background: #fafafa;
  border-color: #d8d8d8;
  filter: none;
  opacity: 1;
}

.watchcompanion-mc-provider.watchcompanion-provider--missing .watchcompanion-provider__icon {
  filter: grayscale(1);
  opacity: 0.45;
  transition: opacity 0.15s ease, filter 0.15s ease;
}

.watchcompanion-mc-provider.watchcompanion-provider--missing:hover {
  background: #f2f2f2;
  border-color: #666666;
  filter: none;
  opacity: 1;
  transform: none;
}

.watchcompanion-mc-provider.watchcompanion-provider--missing:hover .watchcompanion-provider__icon {
  filter: grayscale(1);
  opacity: 0.85;
}

.watchcompanion-tvg-provider {
  width: 36px;
  height: 36px;
  padding: 0;
  border-radius: 6px;
  background: #ffffff;
  border: 1px solid #d4d4d8;
  transition:
    background-color 0.15s ease,
    border-color 0.15s ease;
}

.watchcompanion-tvg-provider:hover {
  background: #f5f5f5;
  border-color: var(--color-primary, #e11d48);
  opacity: 1;
  transform: none;
}

.watchcompanion-tvg-provider:active {
  background: #ececec;
  border-color: var(--color-primary, #e11d48);
  transform: none;
}

.watchcompanion-tvg-provider:focus-visible {
  outline: 2px solid var(--color-primary, #e11d48);
  outline-offset: 2px;
}

.watchcompanion-tvg-provider .watchcompanion-provider__icon--tmdb {
  filter: brightness(0.86) saturate(1.15);
}

.watchcompanion-tvg-provider.watchcompanion-provider--missing {
  background: #fafafa;
  border-color: #e4e4e7;
  filter: none;
  opacity: 1;
}

.watchcompanion-tvg-provider.watchcompanion-provider--missing .watchcompanion-provider__icon {
  filter: grayscale(1);
  opacity: 0.45;
  transition: opacity 0.15s ease, filter 0.15s ease;
}

.watchcompanion-tvg-provider.watchcompanion-provider--missing:hover {
  background: #f5f5f5;
  border-color: var(--color-primary, #e11d48);
  filter: none;
  opacity: 1;
  transform: none;
}

.watchcompanion-tvg-provider.watchcompanion-provider--missing:hover .watchcompanion-provider__icon {
  filter: grayscale(1);
  opacity: 0.85;
}

.watchcompanion-tvm-provider {
  width: 40px;
  height: 40px;
  padding: 0;
  border-radius: 8px;
  background: transparent;
  border: 1px solid var(--tvm-neutral-border, rgba(148, 163, 184, 0.36));
  box-sizing: border-box;
  cursor: pointer;
  transition:
    background-color 0.15s ease,
    border-color 0.15s ease;
}

.watchcompanion-tvm-provider:hover {
  background: var(--tvm-neutral-muted-bg, rgba(148, 163, 184, 0.18));
  border-color: var(--tvm-neutral-border, rgba(148, 163, 184, 0.36));
  opacity: 1;
  transform: none;
}

.watchcompanion-tvm-provider:active {
  background: var(--tvm-neutral-muted-hover, rgba(148, 163, 184, 0.26));
  border-color: var(--tvm-neutral-border, rgba(148, 163, 184, 0.36));
  transform: none;
}

.watchcompanion-tvm-provider:focus-visible {
  outline: 2px solid var(--tvm-neutral-border, rgba(148, 163, 184, 0.52));
  outline-offset: 2px;
}

.watchcompanion-tvm-links--dark .watchcompanion-tvm-provider .watchcompanion-provider__icon--wikidata {
  width: 24px;
  height: 16px;
  filter: brightness(1.2);
}

.watchcompanion-tvm-links--light .watchcompanion-tvm-provider .watchcompanion-provider__icon--tmdb {
  filter: brightness(0.86) saturate(1.15);
}

.watchcompanion-tvm-provider.watchcompanion-provider--missing {
  background: transparent;
  border-color: var(--tvm-border, rgba(148, 163, 184, 0.18));
  filter: none;
  opacity: 1;
}

.watchcompanion-tvm-provider.watchcompanion-provider--missing .watchcompanion-provider__icon {
  filter: grayscale(1);
  opacity: 0.45;
  transition: opacity 0.15s ease, filter 0.15s ease;
}

.watchcompanion-tvm-links--dark .watchcompanion-tvm-provider.watchcompanion-provider--missing .watchcompanion-provider__icon {
  filter: grayscale(1) brightness(1.35);
}

.watchcompanion-tvm-provider.watchcompanion-provider--missing:hover {
  background: var(--tvm-neutral-muted-bg, rgba(148, 163, 184, 0.18));
  border-color: var(--tvm-neutral-border, rgba(148, 163, 184, 0.36));
  filter: none;
  opacity: 1;
  transform: none;
}

.watchcompanion-tvm-provider.watchcompanion-provider--missing:hover .watchcompanion-provider__icon {
  filter: grayscale(1);
  opacity: 0.85;
}

.watchcompanion-tvm-links--dark .watchcompanion-tvm-provider.watchcompanion-provider--missing:hover .watchcompanion-provider__icon {
  filter: grayscale(1) brightness(1.5);
}
`;

let cachedSheet: CSSStyleSheet | null = null;

function getShadowLinksStyleSheet(): CSSStyleSheet | null {
  if (cachedSheet) return cachedSheet;
  if (typeof CSSStyleSheet !== 'function') return null;
  try {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(SHADOW_LINKS_CSS);
    cachedSheet = sheet;
    return sheet;
  } catch {
    return null;
  }
}

export function applyShadowLinksStyles(shadowRoot: ShadowRoot): void {
  const sheet = getShadowLinksStyleSheet();
  if (sheet && Array.isArray(shadowRoot.adoptedStyleSheets)) {
    shadowRoot.adoptedStyleSheets = [sheet];
    return;
  }

  const styleEl = shadowRoot.ownerDocument.createElement('style');
  styleEl.textContent = SHADOW_LINKS_CSS;
  shadowRoot.appendChild(styleEl);
}
