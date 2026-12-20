/** Runtime environment helpers: online state, URL params (deep link + judge/test hooks). */
import { useEffect, useState } from 'react';
import { LANGS, type Lang } from '../clinical/atls_offline';

export type TabId = 'sos' | 'coach' | 'rahveer';
export type ThemeId = 'day-civic' | 'night-command';

const TABS: readonly TabId[] = ['sos', 'coach', 'rahveer'];
const THEMES: readonly ThemeId[] = ['day-civic', 'night-command'];

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const INCIDENT_SLUG_RE = /^[A-Za-z0-9_-]{3,64}$/;
const PATH_INCIDENT_RE = /^\/(?:r|i)\/([A-Za-z0-9_-]{3,64})(?:\/|$)/i;

export interface ParsedEnvParams {
  fastMode: boolean;
  cancelWindowS: number;
  embedMode: boolean;
  deepLinkIncident: string | null;
  deepLinkFromPath?: boolean;
  deepLinkLang: Lang | null;
  deepLinkTheme: ThemeId | null;
  deepLinkTab: TabId | null;
}

export function parseEnvParams(search: string, pathname = ''): ParsedEnvParams {
  const p = new URLSearchParams(search);
  const fastMode = p.get('fast') === '1';
  const rawLang = p.get('lang');
  const rawTheme = p.get('theme');
  const rawTab = p.get('tab');
  const pathMatch = PATH_INCIDENT_RE.exec(pathname);
  const queryIncident = p.get('incident') ?? p.get('incident_id');
  const candidate = queryIncident ?? pathMatch?.[1] ?? null;
  return {
    fastMode,
    cancelWindowS: fastMode ? 1 : 15,
    embedMode: p.get('embed') === '1',
    deepLinkIncident: candidate && INCIDENT_SLUG_RE.test(candidate) ? candidate : null,
    ...(pathMatch?.[1] ? { deepLinkFromPath: true } : {}),
    deepLinkLang: LANGS.includes(rawLang as Lang) ? (rawLang as Lang) : null,
    deepLinkTheme: THEMES.includes(rawTheme as ThemeId) ? (rawTheme as ThemeId) : null,
    deepLinkTab: TABS.includes(rawTab as TabId) ? (rawTab as TabId) : null,
  };
}

export function resolveInitialTab(
  parsed: Pick<ParsedEnvParams, 'deepLinkTab' | 'embedMode' | 'deepLinkIncident' | 'deepLinkFromPath'>,
): TabId {
  if (parsed.deepLinkTab) return parsed.deepLinkTab;
  if (parsed.embedMode) return 'sos';
  if (parsed.deepLinkIncident && (UUID_RE.test(parsed.deepLinkIncident) || parsed.deepLinkFromPath)) {
    return 'coach';
  }
  return 'sos';
}

const parsed = parseEnvParams(
  typeof location !== 'undefined' ? location.search : '',
  typeof location !== 'undefined' ? location.pathname : '',
);

/** ?fast=1 shortens the 15 s cancel window to 1 s (judge demo / e2e test hook). */
export const FAST_MODE = parsed.fastMode;
export const CANCEL_WINDOW_S = parsed.cancelWindowS;

/** ?embed=1 hides the standalone desktop phone bezel when hosted inside apps/web /bystander. */
export const EMBED_MODE = parsed.embedMode;

/** Dispatch deep link: /r/<id>?lang=or or /?incident=<uuid>&lang=or&tab=sos&theme=day-civic (LOCALIZATION.md §2). */
export const DEEP_LINK_INCIDENT = parsed.deepLinkIncident;
export const DEEP_LINK_FROM_PATH = Boolean(parsed.deepLinkFromPath);
export const DEEP_LINK_LANG: Lang | null = parsed.deepLinkLang;
export const DEEP_LINK_THEME: ThemeId | null = parsed.deepLinkTheme;
export const DEEP_LINK_TAB: TabId | null = parsed.deepLinkTab;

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
