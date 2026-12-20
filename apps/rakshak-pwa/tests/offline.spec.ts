import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';
import { BUILTIN_ENTRIES } from '../src/clinical/builtinCatalog';
import { decodeSosSms, SMS_MAX_CHARS } from '../src/sos/smsCodec';

const APP = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const ROOT = resolve(APP, '..', '..');
const SHOTS = resolve(ROOT, '.agent', 'screenshots');
// Catalog actually bundled by scripts/sync-assets.mjs (locked ai/prompts/atls_protocol.json when present).
const BUNDLED = JSON.parse(readFileSync(resolve(APP, 'src', 'clinical', 'generated', 'atls_locked.json'), 'utf8')) as {
  locked: boolean;
  entries: { id: string; text: Record<string, string> }[];
};
const odia = (id: string) => {
  const e = BUNDLED.locked ? BUNDLED.entries.find((x) => x.id === id) : undefined;
  return e?.text.or ?? BUILTIN_ENTRIES.find((x) => x.id === id)?.text.or ?? `missing ${id}`;
};

test('works fully offline after one online load: Odia ATLS coach, Ed25519 key, crash -> CHK1 SMS', async ({ page, context }) => {
  mkdirSync(SHOTS, { recursive: true });
  await context.grantPermissions(['geolocation']);
  await context.setGeolocation({ latitude: 19.92143, longitude: 85.39421, accuracy: 12 }); // NH-16 near Tangi
  const settle = () => page.waitForTimeout(500); // let 350 ms enter transitions finish before screenshots

  // 1. Load once online and wait for the service worker to precache + control the page.
  await page.goto('/');
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null, undefined, { timeout: 30_000 });

  // 2. Go offline and reload from the precache (fast=1 shortens the cancel window to 1 s).
  await context.setOffline(true);
  await page.goto('/?fast=1');
  await expect(page.getByTestId('net-badge')).toHaveText(/Offline/);

  // 3. ATLS voice coach in Odia: 4 questions in strict order -> handover node.
  await page.getByTestId('lang-or').click();
  await page.getByTestId('tab-coach').click();
  await page.getByTestId('start-coach').click();
  await expect(page.getByTestId('pinned-helmet')).toContainText(odia('ATLS_ACT_DO_NOT_REMOVE_HELMET'));
  await expect(page.getByTestId('prompt-ATLS_Q1_AIRWAY')).toHaveText(odia('ATLS_Q1_AIRWAY'));

  await page.getByTestId('ans-no').click(); // Q1 not breathing normally -> jaw thrust action
  await expect(page.getByTestId('prompt-ATLS_ACT_JAW_THRUST')).toBeVisible();
  await expect(page.getByTestId('prompt-ATLS_Q2_HEMORRHAGE')).toHaveText(odia('ATLS_Q2_HEMORRHAGE'));
  await page.getByTestId('ans-yes').click(); // Q2 spurting -> direct pressure
  await expect(page.getByTestId('prompt-ATLS_ACT_DIRECT_PRESSURE')).toBeVisible();
  await expect(page.getByTestId('prompt-ATLS_Q3_UNCONSCIOUS')).toBeVisible();
  await page.getByTestId('ans-yes').click(); // Q3 unconscious -> do-not-remove-helmet re-issued
  await expect(page.getByTestId('prompt-ATLS_ACT_DO_NOT_REMOVE_HELMET')).toBeVisible();
  await expect(page.getByTestId('prompt-ATLS_Q4_ENTRAPPED')).toBeVisible();
  await page.getByTestId('ans-no').click(); // Q4 not trapped
  await expect(page.getByTestId('handover')).toHaveText(odia('ATLS_DONE_HANDOVER'));
  await expect(page.getByTestId('server-mirror')).toContainText('offline');
  await expect(page.getByTestId('audio-tier')).not.toHaveText(/…/);
  await settle();
  await page.screenshot({ path: resolve(SHOTS, 'pwa-offline-odia-coach-handover.png'), fullPage: true });

  // 4. Zero-PII Rah-Veer: Ed25519 key generated on device, H(pk_B) shown, QR rendered.
  await page.getByTestId('tab-rahveer').click();
  await page.getByTestId('gen-key').click();
  await expect(page.getByTestId('pk-hash')).toHaveText(/^[0-9a-f]{64}$/);
  await expect(page.getByTestId('poa-qr')).toBeVisible();
  await settle();
  await page.screenshot({ path: resolve(SHOTS, 'pwa-offline-rahveer-qr.png'), fullPage: true });

  // 5. Crash detector: pothole rejected, crash detected -> 1 s cancel window -> offline CHK1 SMS URI.
  await page.getByTestId('tab-sos').click();
  await page.getByTestId('sim-pothole').click();
  await expect(page.getByTestId('detection-label')).toHaveText('POTHOLE_OR_SPEEDBUMP');
  await page.getByTestId('sim-crash').click();
  await expect(page.getByTestId('detection-label')).toHaveText('CRASH');
  const sms = page.getByTestId('sms-uri');
  await expect(sms).toBeVisible({ timeout: 15_000 });
  const href = (await sms.getAttribute('href')) ?? '';
  expect(href.startsWith('sms:112?body=CHK1%7C')).toBe(true);
  const body = decodeURIComponent(href.split('body=')[1] ?? '');
  expect(body.length).toBeLessThanOrEqual(SMS_MAX_CHARS);
  expect(body).toMatch(/^CHK1\|-?\d+\.\d{5}\|-?\d+\.\d{5}\|\d+\.\d\|\d{1,3}\|[0-9A-F]{2}\|\d+\|[0-9A-F]{4}$/);
  const decoded = decodeSosSms(body);
  expect(decoded.crcOk).toBe(true);
  expect(decoded.peakG).toBeGreaterThanOrEqual(6.5);
  expect(decoded.tcnPct).toBeGreaterThanOrEqual(50);
  expect(decoded.flags & 0x01).toBe(0x01); // cancel window elapsed
  expect(decoded.lat).toBeCloseTo(19.92143, 4); // geolocation works offline (GPS needs no network)
  await expect(page.getByTestId('sms-body')).toHaveText(body);
  await settle();
  await page.screenshot({ path: resolve(SHOTS, 'pwa-offline-crash-sms.png'), fullPage: true });
});
