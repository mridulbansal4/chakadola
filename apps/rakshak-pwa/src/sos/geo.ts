/** Geolocation with hard timeout + last-known fallback (coarse location only, never persisted remotely). */
export interface GeoFix {
  lat: number;
  lon: number;
  accuracyM: number | null;
  fix: boolean;
  source: 'gps' | 'last-known' | 'none';
}

const LAST_KEY = 'chakadola:last-fix';

export function getFix(timeoutMs = 4000): Promise<GeoFix> {
  const fallback = (): GeoFix => {
    try {
      const raw = localStorage.getItem(LAST_KEY);
      if (raw) {
        const j = JSON.parse(raw) as { lat: number; lon: number };
        return { lat: j.lat, lon: j.lon, accuracyM: null, fix: false, source: 'last-known' };
      }
    } catch {
      /* ignore */
    }
    return { lat: 0, lon: 0, accuracyM: null, fix: false, source: 'none' };
  };
  if (!('geolocation' in navigator)) return Promise.resolve(fallback());
  return new Promise((resolve) => {
    let done = false;
    const finish = (f: GeoFix) => {
      if (!done) {
        done = true;
        resolve(f);
      }
    };
    const timer = setTimeout(() => finish(fallback()), timeoutMs);
    navigator.geolocation.getCurrentPosition(
      (p) => {
        clearTimeout(timer);
        const f: GeoFix = { lat: p.coords.latitude, lon: p.coords.longitude, accuracyM: p.coords.accuracy, fix: true, source: 'gps' };
        try {
          localStorage.setItem(LAST_KEY, JSON.stringify({ lat: f.lat, lon: f.lon }));
        } catch {
          /* ignore */
        }
        finish(f);
      },
      () => {
        clearTimeout(timer);
        finish(fallback());
      },
      { enableHighAccuracy: true, maximumAge: 15000, timeout: timeoutMs },
    );
  });
}
