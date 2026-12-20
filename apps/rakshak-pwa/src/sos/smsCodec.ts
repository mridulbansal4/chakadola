/**
 * CHK1 compact 2G SMS codec (API-03 Tier-2 fallback, MOBILE.md §5 & SEC-06).
 *
 * Canonical 8-field wire format matching `crates/chakadola-ingestor/src/sms_codec.rs` byte-for-byte
 * (single GSM-7 segment, <= 160 chars, pure ASCII):
 *   CHK1|<lat>|<lon>|<peak_g>|<tcn_pct>|<flags>|<unix_ts>|<crc16hex>
 * - lat/lon: signed decimal degrees, 5 dp (~1.1 m)
 * - peak_g: 0.0..200.0, 1 dp
 * - tcn_pct: 1D-TCN crash confidence 0..100 (integer percent)
 * - flags: 2-hex-digit bitfield 00..3F (see SOS_FLAGS)
 * - unix_ts: integer seconds UTC
 * - crc16hex: CRC-16/CCITT-FALSE over every character before the final '|', 4 upper-case hex digits
 */

export const SMS_MAX_CHARS = 160;
export const SMS_PREFIX = 'CHK1';
export const SMS_EMERGENCY_NUMBER = '112';

/**
 * Bitflags aligned byte-for-byte with `crates/chakadola-ingestor/src/sms_codec.rs`:
 *   0x01 = CANCEL_WINDOW_ELAPSED (FLAG_CANCEL_WINDOW_ELAPSED)
 *   0x02 = ACOUSTIC_CONFIRMED    (FLAG_ACOUSTIC_CRASH)
 *   0x04 = ROLLOVER_OR_COLLAPSE  (FLAG_ROLLOVER)
 *   0x08 = BYSTANDER             (FLAG_BYSTANDER)
 *   0x10 = OFFLINE_QUEUED        (FLAG_OFFLINE_QUEUED)
 *   0x20 = MANUAL_TRIGGER        (FLAG_MANUAL_SOS)
 */
export const SOS_FLAGS = {
  CANCEL_WINDOW_ELAPSED: 0x01,
  ACOUSTIC_CONFIRMED: 0x02,
  ROLLOVER_OR_COLLAPSE: 0x04,
  VELOCITY_COLLAPSE: 0x04,
  BYSTANDER: 0x08,
  OFFLINE_QUEUED: 0x10,
  MANUAL_TRIGGER: 0x20,
} as const;

export const SOS_FLAGS_MASK = 0x3f;

/** CRC-16/CCITT-FALSE: poly 0x1021, init 0xFFFF, no reflection, xorout 0. check("123456789") = 0x29B1 */
export function crc16CcittFalse(input: string): number {
  let crc = 0xffff;
  for (let i = 0; i < input.length; i++) {
    const code = input.charCodeAt(i);
    if (code > 0x7f) throw new Error('CHK1 body must be ASCII');
    crc ^= code << 8;
    for (let b = 0; b < 8; b++) {
      crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc;
}

export interface SosSmsPayload {
  lat: number;
  lon: number;
  peakG: number;
  /** Integer 0..100 percent crash confidence (defaults to 85 when omitted). */
  tcnPct?: number;
  flags: number;
  unixTs: number;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}

export function encodeSosSms(p: SosSmsPayload): string {
  const rawTcn = p.tcnPct ?? 85;
  if (![p.lat, p.lon, p.peakG, rawTcn, p.unixTs].every(Number.isFinite)) {
    throw new Error('non-finite SOS field');
  }
  const lat = clamp(p.lat, -90, 90).toFixed(5);
  const lon = clamp(p.lon, -180, 180).toFixed(5);
  const g = clamp(p.peakG, 0, 200).toFixed(1);
  const tcnPct = Math.round(clamp(rawTcn, 0, 100)).toString();
  const flags = (p.flags & SOS_FLAGS_MASK).toString(16).toUpperCase().padStart(2, '0');
  const ts = Math.max(0, Math.floor(p.unixTs)).toString();
  const head = [SMS_PREFIX, lat, lon, g, tcnPct, flags, ts].join('|');
  const crc = crc16CcittFalse(head).toString(16).toUpperCase().padStart(4, '0');
  const body = `${head}|${crc}`;
  if (body.length > SMS_MAX_CHARS) throw new Error(`CHK1 body too long: ${body.length}`);
  return body;
}

export interface DecodedSos {
  lat: number;
  lon: number;
  peakG: number;
  tcnPct: number;
  flags: number;
  unixTs: number;
  crcOk: boolean;
}

export function decodeSosSms(body: string): DecodedSos {
  const trimmed = body.trim();
  if (trimmed.length > SMS_MAX_CHARS) throw new Error('CHK1 body exceeds 160 chars');
  const parts = trimmed.split('|');
  if (parts.length !== 8 || parts[0] !== SMS_PREFIX || (parts[7]?.length ?? 0) !== 4) {
    throw new Error('not a CHK1 frame');
  }
  const cut = trimmed.lastIndexOf('|');
  const head = trimmed.slice(0, cut);
  const crcHex = parts[7] ?? '';
  const crcOk = /^[0-9A-Fa-f]{4}$/.test(crcHex) && crc16CcittFalse(head) === parseInt(crcHex, 16);
  const lat = Number(parts[1]);
  const lon = Number(parts[2]);
  const peakG = Number(parts[3]);
  const tcnPct = Number(parts[4]);
  const flags = /^[0-9A-Fa-f]{1,2}$/.test(parts[5] ?? '') ? parseInt(parts[5] ?? '0', 16) : NaN;
  const unixTs = Number(parts[6]);
  if (
    !Number.isFinite(lat) ||
    lat < -90 ||
    lat > 90 ||
    !Number.isFinite(lon) ||
    lon < -180 ||
    lon > 180 ||
    !Number.isFinite(peakG) ||
    peakG < 0 ||
    peakG > 200 ||
    !Number.isInteger(tcnPct) ||
    tcnPct < 0 ||
    tcnPct > 100 ||
    !Number.isInteger(flags) ||
    flags < 0 ||
    flags > SOS_FLAGS_MASK ||
    !Number.isInteger(unixTs)
  ) {
    throw new Error('invalid CHK1 field range');
  }
  return {
    lat,
    lon,
    peakG,
    tcnPct,
    flags,
    unixTs,
    crcOk,
  };
}

/** RFC 5724 sms: URI. Android Chromium accepts `?body=`; iOS WebKit also tolerates it on iOS 15+. */
export function smsUri(body: string, to: string = SMS_EMERGENCY_NUMBER): string {
  return `sms:${to}?body=${encodeURIComponent(body)}`;
}
