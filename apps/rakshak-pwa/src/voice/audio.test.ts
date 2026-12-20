import { afterEach, describe, expect, it, vi } from 'vitest';
import { P } from '../clinical/atls_offline';

describe('ATLS Tier-1/2/3 audio fallback chain (P0-04)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.resetModules();
    vi.unstubAllGlobals();
  });

  it('uses live gateway /api/v1/audio/{lang}/{id} fallback when local manifest is empty and device is online', async () => {
    const fetchCalls: string[] = [];
    vi.stubGlobal('navigator', { onLine: true });
    vi.stubGlobal('window', {});
    vi.stubGlobal(
      'URL',
      Object.assign(URL, {
        createObjectURL: () => 'blob:mock-wav',
        revokeObjectURL: () => undefined,
      }),
    );
    class MockAudio {
      onended: (() => void) | null = null;
      onerror: (() => void) | null = null;
      play() {
        queueMicrotask(() => this.onended?.());
        return Promise.resolve();
      }
      pause() {}
    }
    vi.stubGlobal('Audio', MockAudio);
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string | URL) => {
        const u = String(url);
        fetchCalls.push(u);
        if (u.endsWith('audio/manifest.json')) {
          return new Response('{}', { status: 200, headers: { 'content-type': 'application/json' } });
        }
        if (u.includes(`/api/v1/audio/or/${P.Q1}`)) {
          return new Response(new Uint8Array([82, 73, 70, 70]), { status: 200, headers: { 'content-type': 'audio/wav' } });
        }
        return new Response('not found', { status: 404 });
      }),
    );

    const { playPrompt } = await import('./audio');
    const tiers: string[] = [];
    const tier = await playPrompt('or', P.Q1, new AbortController().signal, (t) => tiers.push(t));
    expect(tier).toBe('cached-audio');
    expect(tiers).toContain('cached-audio');
    expect(fetchCalls.some((u) => u.includes(`/api/v1/audio/or/${P.Q1}`))).toBe(true);
  });

  it('falls back cleanly to text-only when offline and uncached without hanging', async () => {
    vi.stubGlobal('navigator', { onLine: false });
    vi.stubGlobal('window', {});
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('{}', { status: 200, headers: { 'content-type': 'application/json' } })),
    );

    const { playPrompt } = await import('./audio');
    const tier = await playPrompt('or', P.HELMET, new AbortController().signal);
    expect(tier).toBe('text-only');
  });

  it('counts bundled precached clips even when offline so CatalogNote never falsely reports 0/12', async () => {
    vi.stubGlobal('navigator', { onLine: false });
    vi.stubGlobal('window', {});
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        new Response(JSON.stringify({ or: { [P.Q1]: `audio/or/${P.Q1}.wav`, [P.HELMET]: `audio/or/${P.HELMET}.wav` } }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        }),
      ),
    );

    const { prefetchVoicePack } = await import('./audio');
    const ready = await prefetchVoicePack('or', [P.Q1, P.HELMET, P.Q2]);
    expect(ready).toBe(2);
  });
});
