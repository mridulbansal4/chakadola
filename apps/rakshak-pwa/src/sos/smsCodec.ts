/**
 * CHK1 compact 2G SMS codec (API-03 Tier-2 fallback, MOBILE.md §5).
 *
 * Wire format (single GSM-7 segment, <= 160 chars, pure ASCII):
 *   CHK1|<lat>|<lon>|<peak_g>|<flags>|<unix_ts>|<crc16hex>
 * - lat/lon: decimal degrees, 5 dp (~1.1 m)
 * - peak_g: 1 dp
 * - flags: 2-hex-digit bitfield (see SOS_FLAGS)
 * - unix_ts: integer seconds UTC
 * - crc16hex: CRC-16/CCITT-FALSE over every character before the last '|', 4 upper-case hex
 */

export const SMS_MAX_CHARS = 160;
export const SMS_PREFIX = 'CHK1';
export const SMS_EMERGENCY_NUMBER = '112';

export const SOS_FLAGS = {
  CANCEL_WINDOW_ELAPSED: 0x01,
  TCN_MODEL: 0x02,
  VELOCITY_COLLAPSE: 0x04,
  ACOUSTIC_CONFIRMED: 0x08,
  NO_GPS_FIX: 0x10,
  MANUAL_TRIGGER: 0x20,
} as const;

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
  flags: number;
  unixTs: number;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}

export function encodeSosSms(p: SosSmsPayload): string {
  if (![p.lat, p.lon, p.peakG, p.unixTs].every(Number.isFinite)) throw new Error('non-finite SOS field');
  const lat = clamp(p.lat, -90, 90).toFixed(5);
  const lon = clamp(p.lon, -180, 180).toFixed(5);
  const g = clamp(p.peakG, 0, 999.9).toFixed(1);
  const flags = (p.flags & 0xff).toString(16).toUpperCase().padStart(2, '0');
  const ts = Math.max(0, Math.floor(p.unixTs)).toString();
  const head = [SMS_PREFIX, lat, lon, g, flags, ts].join('|');
  const crc = crc16CcittFalse(head).toString(16).toUpperCase().padStart(4, '0');
  const body = `${head}|${crc}`;
  if (body.length > SMS_MAX_CHARS) throw new Error(`CHK1 body too long: ${body.length}`);
  return body;
}

export interface DecodedSos extends SosSmsPayload {
  crcOk: boolean;
}

export function decodeSosSms(body: string): DecodedSos {
  const parts = body.trim().split('|');
  if (parts.length !== 7 || parts[0] !== SMS_PREFIX) throw new Error('not a CHK1 frame');
  const cut = body.trim().lastIndexOf('|');
  const head = body.trim().slice(0, cut);
  const crcOk = crc16CcittFalse(head) === parseInt(parts[6] ?? '', 16);
  return {
    lat: Number(parts[1]),
    lon: Number(parts[2]),
    peakG: Number(parts[3]),
    flags: parseInt(parts[4] ?? '0', 16),
    unixTs: Number(parts[5]),
    crcOk,
  };
}

/** RFC 5724 sms: URI. Android Chromium accepts `?body=`; iOS WebKit also tolerates it on iOS 15+. */
export function smsUri(body: string, to: string = SMS_EMERGENCY_NUMBER): string {
  return `sms:${to}?body=${encodeURIComponent(body)}`;
}
