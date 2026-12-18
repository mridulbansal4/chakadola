/**
 * Prompt playback tiers (R-01: only catalog audio/text, never synthesised content beyond reading catalog text):
 *   1. bundled-audio  — pre-verified clip shipped in the precache (public/audio/<lang>/<id>.*)
 *   2. cached-audio   — clip from /api/v1/audio/{lang}/{protocol_id} previously stored in Cache Storage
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
      manifest = (await (await fetch(`${import.meta.env.BASE_URL}audio/manifest.json`)).json()) as typeof manifest;
    } catch {
      manifest = {};
    }
  }
  const rel = manifest?.[lang]?.[id];
  return rel ? `${import.meta.env.BASE_URL}${rel}` : null;
}

async function cachedBlob(url: string): Promise<Blob | null> {
  if (!('caches' in window)) return null;
  const res = await caches.match(url);
  return res && res.ok ? res.blob() : null;
}

function playBlob(blob: Blob, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const a = new Audio(url);
    const done = () => {
      URL.revokeObjectURL(url);
      resolve();
    };
    a.onended = done;
    a.onerror = () => reject(new Error('audio decode failed'));
    signal.addEventListener('abort', () => {
      a.pause();
      done();
    });
    a.play().catch(reject);
  });
}

function voiceFor(lang: Lang): SpeechSynthesisVoice | null {
  if (!('speechSynthesis' in window)) return null;
  return speechSynthesis.getVoices().find((v) => v.lang.toLowerCase().startsWith(lang)) ?? null;
}

function speak(text: string, voice: SpeechSynthesisVoice, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    const u = new SpeechSynthesisUtterance(text);
    u.voice = voice;
    u.lang = voice.lang;
    u.rate = 0.92;
    const t = setTimeout(resolve, 20000);
    u.onend = u.onerror = () => {
      clearTimeout(t);
      resolve();
    };
    signal.addEventListener('abort', () => {
      speechSynthesis.cancel();
      resolve();
    });
    speechSynthesis.speak(u);
  });
}

/** Plays one catalog prompt; resolves with the tier that served it. */
export async function playPrompt(lang: Lang, id: string, signal: AbortSignal): Promise<AudioTier> {
  try {
    const b = await bundledUrl(lang, id);
    const bundled = b ? ((await cachedBlob(b)) ?? (await fetch(b).then((r) => (r.ok ? r.blob() : null)))) : null;
    if (bundled) {
      await playBlob(bundled, signal);
      return 'bundled-audio';
    }
    const cached = await cachedBlob(apiAudioUrl(lang, id));
    if (cached) {
      await playBlob(cached, signal);
      return 'cached-audio';
    }
  } catch {
    /* fall through to TTS */
  }
  const v = voiceFor(lang);
  if (v) {
    await speak(textFor(id, lang), v, signal);
    return 'speech-synthesis';
  }
  return 'text-only';
}

/** Online: fetch the pre-verified clips for a language into Cache Storage for later offline use. */
export async function prefetchVoicePack(lang: Lang, ids: string[]): Promise<number> {
  if (!('caches' in window) || !navigator.onLine) return 0;
  const cache = await caches.open(AUDIO_CACHE);
  let n = 0;
  await Promise.all(
    ids.map(async (id) => {
      const url = apiAudioUrl(lang, id);
      if (await cache.match(url)) return void n++;
      try {
        const res = await fetch(url, { signal: AbortSignal.timeout(4000) });
        const ct = res.headers.get('content-type') ?? '';
        if (res.ok && /audio|ogg|opus|wav|octet/.test(ct)) {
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
