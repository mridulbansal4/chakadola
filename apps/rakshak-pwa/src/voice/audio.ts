/**
 * Prompt playback tiers (R-01: only catalog audio/text, never synthesised content beyond reading catalog text):
 *   1. bundled-audio  — pre-verified clip shipped in the precache (public/audio/<lang>/<id>.*)
 *   2. cached-audio   — clip from /api/v1/audio/{lang}/{protocol_id} served from Cache Storage or live gateway HTTP
 *   3. speech-synthesis — browser TTS reading the catalog text with a matching-language voice
 *   4. text-only
 */
import { apiAudioUrl } from '../api/client';
import { textFor, type Lang } from '../clinical/atls_offline';

export type AudioTier = 'bundled-audio' | 'cached-audio' | 'speech-synthesis' | 'text-only';
export const AUDIO_CACHE = 'atls-audio';

let manifest: Record<string, Record<string, string>> | null = null;
async function bundledUrl(lang: Lang, id: string): Promise<string | null> {
  if (!manifest) {
    try {
      const res = await fetch(`${import.meta.env.BASE_URL}audio/manifest.json`);
      manifest = res.ok ? ((await res.json()) as typeof manifest) : {};
    } catch {
      manifest = {};
    }
  }
  const rel = manifest?.[lang]?.[id];
  return rel ? `${import.meta.env.BASE_URL}${rel}` : null;
}

async function cachedBlob(url: string): Promise<Blob | null> {
  if (typeof window === 'undefined' || !('caches' in window)) return null;
  const res = await caches.match(url);
  return res && res.ok ? res.blob() : null;
}

async function fetchLiveAudioBlob(url: string, signal: AbortSignal): Promise<Blob | null> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return null;
  const timeout = AbortSignal.timeout(3500);
  const combined = typeof AbortSignal.any === 'function' ? AbortSignal.any([signal, timeout]) : signal;
  const res = await fetch(url, { signal: combined });
  const ct = res.headers.get('content-type') ?? '';
  if (!res.ok || !/audio|ogg|opus|wav|octet/i.test(ct)) return null;
  if (typeof window !== 'undefined' && 'caches' in window) {
    try {
      const cache = await caches.open(AUDIO_CACHE);
      await cache.put(url, res.clone());
    } catch {
      /* ignore quota / private-mode cache write errors */
    }
  }
  return res.blob();
}

function playBlob(blob: Blob, signal: AbortSignal, onStart?: () => void): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      resolve();
      return;
    }
    const url = URL.createObjectURL(blob);
    const a = new Audio(url);
    let settled = false;
    const done = () => {
      if (settled) return;
      settled = true;
      URL.revokeObjectURL(url);
      resolve();
    };
    a.onended = done;
    a.onerror = () => {
      if (settled) return;
      settled = true;
      URL.revokeObjectURL(url);
      reject(new Error('audio decode failed'));
    };
    signal.addEventListener(
      'abort',
      () => {
        a.pause();
        done();
      },
      { once: true },
    );
    a.play()
      .then(() => {
        onStart?.();
      })
      .catch((err) => {
        if (settled) return;
        settled = true;
        URL.revokeObjectURL(url);
        reject(err instanceof Error ? err : new Error(String(err)));
      });
  });
}

function voiceFor(lang: Lang): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  return speechSynthesis.getVoices().find((v) => v.lang.toLowerCase().startsWith(lang)) ?? null;
}

function speak(text: string, voice: SpeechSynthesisVoice, signal: AbortSignal, onStart?: () => void): Promise<void> {
  return new Promise((resolve) => {
    if (signal.aborted) {
      resolve();
      return;
    }
    const u = new SpeechSynthesisUtterance(text);
    u.voice = voice;
    u.lang = voice.lang;
    u.rate = 0.92;
    const t = setTimeout(resolve, 20000);
    u.onstart = () => onStart?.();
    u.onend = u.onerror = () => {
      clearTimeout(t);
      resolve();
    };
    signal.addEventListener(
      'abort',
      () => {
        clearTimeout(t);
        speechSynthesis.cancel();
        resolve();
      },
      { once: true },
    );
    onStart?.();
    speechSynthesis.speak(u);
  });
}

/** Plays one catalog prompt; resolves with the tier that served it. */
export async function playPrompt(
  lang: Lang,
  id: string,
  signal: AbortSignal,
  onTier?: (tier: AudioTier) => void,
): Promise<AudioTier> {
  try {
    const b = await bundledUrl(lang, id);
    const bundled = b ? ((await cachedBlob(b)) ?? (await fetch(b, { signal }).then((r) => (r.ok ? r.blob() : null)))) : null;
    if (bundled) {
      await playBlob(bundled, signal, () => onTier?.('bundled-audio'));
      return 'bundled-audio';
    }
  } catch {
    /* fall through to cached / live gateway audio */
  }

  const remoteUrl = apiAudioUrl(lang, id);
  try {
    const cached = await cachedBlob(remoteUrl);
    if (cached) {
      await playBlob(cached, signal, () => onTier?.('cached-audio'));
      return 'cached-audio';
    }
  } catch {
    /* fall through to live HTTP audio */
  }

  try {
    const live = await fetchLiveAudioBlob(remoteUrl, signal);
    if (live) {
      await playBlob(live, signal, () => onTier?.('cached-audio'));
      return 'cached-audio';
    }
  } catch {
    /* fall through to TTS */
  }

  const v = voiceFor(lang);
  if (v) {
    await speak(textFor(id, lang), v, signal, () => onTier?.('speech-synthesis'));
    return 'speech-synthesis';
  }
  onTier?.('text-only');
  return 'text-only';
}

/** Online: fetch the pre-verified clips for a language into Cache Storage for later offline use. */
export async function prefetchVoicePack(lang: Lang, ids: string[]): Promise<number> {
  if (typeof window === 'undefined' || !('caches' in window) || !navigator.onLine) return 0;
  const cache = await caches.open(AUDIO_CACHE);
  let n = 0;
  await Promise.all(
    ids.map(async (id) => {
      const url = apiAudioUrl(lang, id);
      if (await cache.match(url)) return void n++;
      try {
        const res = await fetch(url, { signal: AbortSignal.timeout(4000) });
        const ct = res.headers.get('content-type') ?? '';
        if (res.ok && /audio|ogg|opus|wav|octet/i.test(ct)) {
          await cache.put(url, res);
          n++;
        }
      } catch {
        /* backend unavailable */
      }
    }),
  );
  return n;
}
