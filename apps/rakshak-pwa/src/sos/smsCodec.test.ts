import { describe, expect, it } from 'vitest';
import { crc16CcittFalse, decodeSosSms, encodeSosSms, SMS_MAX_CHARS, smsUri, SOS_FLAGS } from './smsCodec';

describe('CHK1 SMS codec', () => {
  it('CRC-16/CCITT-FALSE matches the catalogue check value', () => {
    expect(crc16CcittFalse('123456789')).toBe(0x29b1);
    expect(crc16CcittFalse('')).toBe(0xffff);
  });

  it('encodes a field-realistic NH-16 frame within one SMS segment', () => {
    const body = encodeSosSms({
      lat: 19.92143,
      lon: 85.39421,
      peakG: 9.47,
      flags: SOS_FLAGS.CANCEL_WINDOW_ELAPSED | SOS_FLAGS.VELOCITY_COLLAPSE,
      unixTs: 1797691500,
    });
    expect(body.startsWith('CHK1|19.92143|85.39421|9.5|05|1797691500|')).toBe(true);
    expect(body.length).toBeLessThanOrEqual(SMS_MAX_CHARS);
    expect(/^[\x20-\x7e]+$/.test(body)).toBe(true);
  });

  it('CRC covers everything before the last pipe and round-trips', () => {
    const body = encodeSosSms({ lat: -12.5, lon: 179.99999, peakG: 6.5, flags: 0xff, unixTs: 1 });
    const cut = body.lastIndexOf('|');
    expect(parseInt(body.slice(cut + 1), 16)).toBe(crc16CcittFalse(body.slice(0, cut)));
    const d = decodeSosSms(body);
    expect(d.crcOk).toBe(true);
    expect(d.lat).toBeCloseTo(-12.5, 5);
    expect(d.flags).toBe(0xff);
  });

  it('detects tampering via CRC', () => {
    const body = encodeSosSms({ lat: 20.1, lon: 85.8, peakG: 8, flags: 1, unixTs: 1797691500 });
    expect(decodeSosSms(body.replace('20.10000', '20.10001')).crcOk).toBe(false);
  });

  it('worst-case extreme values still fit in 160 chars', () => {
    const body = encodeSosSms({ lat: -90, lon: -180, peakG: 12345, flags: 0xfff, unixTs: 99999999999 });
    expect(body.length).toBeLessThanOrEqual(SMS_MAX_CHARS);
    expect(decodeSosSms(body).peakG).toBe(999.9);
  });

  it('builds a url-encoded sms:112 URI', () => {
    const body = encodeSosSms({ lat: 20, lon: 85, peakG: 7, flags: 1, unixTs: 10 });
    const uri = smsUri(body);
    expect(uri.startsWith('sms:112?body=CHK1%7C')).toBe(true);
    expect(decodeURIComponent(uri.split('body=')[1] ?? '')).toBe(body);
  });
});
