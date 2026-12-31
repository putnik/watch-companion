import { DEFAULT_LANGUAGE, t, type Language } from '../shared/i18n.ts';
import type { TrackerSyncResult } from '../shared/types.ts';
import { buildMyShowsUrl } from '../shared/urls.ts';

const TOAST_AUTO_DISMISS_MS = 6500;

let activeToastEl: HTMLElement | null = null;
let dismissTimer: number | null = null;

function clearActiveToast(): void {
  if (dismissTimer !== null) {
    window.clearTimeout(dismissTimer);
    dismissTimer = null;
  }
  if (activeToastEl) {
    activeToastEl.remove();
    activeToastEl = null;
  }
}

function getTrackerLoginUrl(tracker: TrackerSyncResult['tracker']): string {
  switch (tracker) {
    case 'myshows':
      return 'https://myshows.me/';
  }
}

export function pickPrimaryNotification(
  results: readonly TrackerSyncResult[],
  lang: Language = DEFAULT_LANGUAGE,
): {
  tone: 'success' | 'warning' | 'info';
  title: string;
  detail: string;
  href?: string;
} | null {
  const marked = results.find((r) => r.status === 'marked');
  if (marked) {
    const epPart = [marked.episodeLabel, marked.episodeTitle].filter(Boolean).join(' — ');
    return {
      tone: 'success',
      title: t('toast.marked.title', lang, { tracker: marked.trackerLabel }),
      detail: epPart || t('toast.marked.detailFallback', lang),
      ...(marked.episodeUrl ? { href: marked.episodeUrl } : {}),
    };
  }

  const authRequired = results.find((r) => r.status === 'auth_required');
  if (authRequired) {
    return {
      tone: 'warning',
      title: t('toast.authRequired.title', lang, { tracker: authRequired.trackerLabel }),
      detail: t('toast.authRequired.detail', lang),
      href: getTrackerLoginUrl(authRequired.tracker),
    };
  }

  const notMatched = results.find((r) => r.status === 'not_matched');
  if (notMatched) {
    return {
      tone: 'info',
      title: t('toast.notMatched.title', lang, { tracker: notMatched.trackerLabel }),
      detail: t('toast.notMatched.detail', lang),
    };
  }

  const errored = results.find((r) => r.status === 'error');
  if (errored) {
    return {
      tone: 'warning',
      title: t('toast.error.title', lang, { tracker: errored.trackerLabel }),
      detail: errored.error || t('toast.error.detailFallback', lang),
    };
  }

  return null;
}

export function showTrackSyncToast(
  results: readonly TrackerSyncResult[],
  options?: {
    fallbackShowId?: string | null;
    language?: Language;
  },
): void {
  const lang = options?.language ?? DEFAULT_LANGUAGE;
  const fallbackShowId = options?.fallbackShowId;
  const notification = pickPrimaryNotification(results, lang);
  if (!notification) return;

  requestAnimationFrame(() => {
    clearActiveToast();

    const container = document.createElement('div');
    container.className = `watchcompanion-toast watchcompanion-toast--${notification.tone}`;
    container.dataset.watchcompanion = 'toast';
    container.setAttribute('role', 'status');
    container.setAttribute('aria-live', 'polite');

    const body = document.createElement('div');
    body.className = 'watchcompanion-toast__body';

    const titleEl = document.createElement('div');
    titleEl.className = 'watchcompanion-toast__title';
    titleEl.textContent = notification.title;
    body.appendChild(titleEl);

    const targetHref =
      notification.href ?? (fallbackShowId ? buildMyShowsUrl(fallbackShowId) : undefined);

    if (targetHref) {
      const link = document.createElement('a');
      link.className = 'watchcompanion-toast__detail watchcompanion-toast__link';
      link.href = targetHref;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.textContent = notification.detail;
      body.appendChild(link);
    } else {
      const detailEl = document.createElement('div');
      detailEl.className = 'watchcompanion-toast__detail';
      detailEl.textContent = notification.detail;
      body.appendChild(detailEl);
    }

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'watchcompanion-toast__close';
    closeBtn.setAttribute('aria-label', t('toast.closeAriaLabel', lang));
    closeBtn.textContent = '×';
    closeBtn.addEventListener('click', () => {
      clearActiveToast();
    });

    container.appendChild(body);
    container.appendChild(closeBtn);

    const scheduleDismiss = (): void => {
      if (dismissTimer !== null) {
        window.clearTimeout(dismissTimer);
      }
      dismissTimer = window.setTimeout(() => {
        clearActiveToast();
      }, TOAST_AUTO_DISMISS_MS);
    };

    container.addEventListener('mouseenter', () => {
      if (dismissTimer !== null) {
        window.clearTimeout(dismissTimer);
        dismissTimer = null;
      }
    });
    container.addEventListener('mouseleave', scheduleDismiss);

    document.body?.appendChild(container);
    activeToastEl = container;
    scheduleDismiss();
  });
}
