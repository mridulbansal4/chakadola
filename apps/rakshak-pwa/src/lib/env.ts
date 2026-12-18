/** Runtime environment helpers: online state, URL params (deep link + judge/test hooks). */
import { useEffect, useState } from 'react';
import { LANGS, type Lang } from '../clinical/atls_offline';

const params = new URLSearchParams(typeof location !== 'undefined' ? location.search : '');

/** ?fast=1 shortens the 15 s cancel window to 1 s (judge demo / e2e test hook). */
export const FAST_MODE = params.get('fast') === '1';
export const CANCEL_WINDOW_S = FAST_MODE ? 1 : 15;

/** Dispatch deep link: /?incident=<uuid>&lang=or (LOCALIZATION.md §2). */
export const DEEP_LINK_INCIDENT = params.get('incident');
export const DEEP_LINK_LANG: Lang | null = LANGS.includes(params.get('lang') as Lang) ? (params.get('lang') as Lang) : null;

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function useOnline(): boolean {
  const [on, setOn] = useState(() => navigator.onLine);
  useEffect(() => {
    const up = () => setOn(true);
    const down = () => setOn(false);
    window.addEventListener('online', up);
    window.addEventListener('offline', down);
    return () => {
      window.removeEventListener('online', up);
      window.removeEventListener('offline', down);
    };
  }, []);
  return on;
}

/** Automation (Playwright/WebDriver) must not launch the OS SMS handler. */
export const UNDER_AUTOMATION = typeof navigator !== 'undefined' && navigator.webdriver === true;
