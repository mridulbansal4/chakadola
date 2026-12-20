import { describe, expect, it } from 'vitest';
import { crc16CcittFalse, decodeSosSms, encodeSosSms, SMS_MAX_CHARS, smsUri, SOS_FLAGS, SOS_FLAGS_MASK } from './smsCodec';

describe('CHK1 8-field SMS codec (SEC-06 wire parity with Rust sms_codec.rs)', () => {
  it('CRC-16/CCITT-FALSE matches the catalogue check value', () => {
    expect(crc16CcittFalse('123456789')).toBe(0x29b1);
    expect(crc16CcittFalse('')).toBe(0xffff);
  });

  it('matches Rust chakadola-ingestor sms_codec::encode byte-for-byte', () => {
    const body = encodeSosSms({
      lat: 19.85123,
      lon: 85.33012,
      peakG: 9.4,
      tcnPct: 87,
      flags: 0x03,
      unixTs: 1_797_606_000,
    });
    const head = 'CHK1|19.85123|85.33012|9.4|87|03|1797606000';
    const expectedCrc = crc16CcittFalse(head).toString(16).toUpperCase().padStart(4, '0');
    expect(body).toBe(`${head}|${expectedCrc}`);
    expect(body.split('|')).toHaveLength(8);
    expect(body.length).toBeLessThanOrEqual(SMS_MAX_CHARS);
    expect(/^[\x20-\x7e]+$/.test(body)).toBe(true);
  });

  it('encodes a field-realistic NH-16 frame within one SMS segment', () => {
    const body = encodeSosSms({
      lat: 19.92143,
      lon: 85.39421,
      peakG: 9.47,
      tcnPct: 94,
      flags: SOS_FLAGS.CANCEL_WINDOW_ELAPSED | SOS_FLAGS.VELOCITY_COLLAPSE,
      unixTs: 1797691500,
    });
    expect(body.startsWith('CHK1|19.92143|85.39421|9.5|94|05|1797691500|')).toBe(true);
    expect(body.length).toBeLessThanOrEqual(SMS_MAX_CHARS);
  });

  it('CRC covers everything before the last pipe and round-trips with masked flags (0..0x3F)', () => {
    const body = encodeSosSms({ lat: -12.5, lon: 179.99999, peakG: 6.5, tcnPct: 85, flags: 0xff, unixTs: 1 });
    const cut = body.lastIndexOf('|');
    expect(parseInt(body.slice(cut + 1), 16)).toBe(crc16CcittFalse(body.slice(0, cut)));
    const d = decodeSosSms(body);
    expect(d.crcOk).toBe(true);
    expect(d.lat).toBeCloseTo(-12.5, 5);
    expect(d.tcnPct).toBe(85);
    expect(d.flags).toBe(SOS_FLAGS_MASK);
  });

  it('detects tampering via CRC and rejects malformed shapes', () => {
    const body = encodeSosSms({ lat: 20.1, lon: 85.8, peakG: 8, tcnPct: 91, flags: 1, unixTs: 1797691500 });
    expect(decodeSosSms(body.replace('20.10000', '20.10001')).crcOk).toBe(false);
    expect(decodeSosSms(body.replace('|91|', '|92|')).crcOk).toBe(false);
    expect(() => decodeSosSms('CHK1|20.10000|85.80000|8.0|01|1797691500|ABCD')).toThrow(/not a CHK1 frame/);
  });

  it('clamps extreme values to Rust ingestor domain (peak_g <= 200.0, tcn_pct <= 100, <= 160 chars)', () => {
    const body = encodeSosSms({ lat: -90, lon: -180, peakG: 12345, tcnPct: 999, flags: 0xfff, unixTs: 99999999999 });
    expect(body.length).toBeLessThanOrEqual(SMS_MAX_CHARS);
    const d = decodeSosSms(body);
    expect(d.peakG).toBe(200.0);
    expect(d.tcnPct).toBe(100);
    expect(d.flags).toBe(0x3f);
  });

  it('builds a url-encoded sms:112 URI', () => {
    const body = encodeSosSms({ lat: 20, lon: 85, peakG: 7, flags: 1, unixTs: 10 });
    const uri = smsUri(body);
    expect(uri.startsWith('sms:112?body=CHK1%7C')).toBe(true);
    expect(decodeURIComponent(uri.split('body=')[1] ?? '')).toBe(body);
  });
});
