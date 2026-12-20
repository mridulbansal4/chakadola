import { describe, expect, it } from 'vitest';
import { parseEnvParams, resolveInitialTab } from './env';

describe('parseEnvParams', () => {
  it('defaults cleanly when query string is empty', () => {
    expect(parseEnvParams('')).toEqual({
      fastMode: false,
      cancelWindowS: 15,
      embedMode: false,
      deepLinkIncident: null,
      deepLinkLang: null,
      deepLinkTheme: null,
      deepLinkTab: null,
    });
  });

  it('parses embed, fast, theme, tab, lang and incident flags', () => {
    const id = '0193d9c4-0000-7000-8000-000000000001';
    expect(parseEnvParams(`?embed=1&fast=1&theme=night-command&tab=rahveer&lang=ta&incident=${id}`)).toEqual({
      fastMode: true,
      cancelWindowS: 1,
      embedMode: true,
      deepLinkIncident: id,
      deepLinkLang: 'ta',
      deepLinkTheme: 'night-command',
      deepLinkTab: 'rahveer',
    });
  });

  it('ignores invalid lang, theme, and tab values', () => {
    const parsed = parseEnvParams('?lang=fr&theme=neon&tab=unknown');
    expect(parsed.deepLinkLang).toBeNull();
    expect(parsed.deepLinkTheme).toBeNull();
    expect(parsed.deepLinkTab).toBeNull();
  });

  it('extracts incident UUID and demo slugs from ?incident_id= and /r/{id} or /i/{id} dispatch paths (API-06)', () => {
    const id = '0193d9c4-0000-7000-8000-000000000009';
    expect(parseEnvParams(`?incident_id=${id}&lang=or`).deepLinkIncident).toBe(id);
    expect(parseEnvParams('?lang=or', `/r/${id}`).deepLinkIncident).toBe(id);
    expect(parseEnvParams('', `/i/${id}/`).deepLinkIncident).toBe(id);
    expect(resolveInitialTab(parseEnvParams('?lang=or', `/r/${id}`))).toBe('coach');
    const demo = parseEnvParams('?lang=or', '/r/demo-inc');
    expect(demo.deepLinkIncident).toBe('demo-inc');
    expect(resolveInitialTab(demo)).toBe('coach');
  });
});

describe('resolveInitialTab', () => {
  const validUuid = '0193d9c4-0000-7000-8000-000000000001';

  it('respects explicit tab param over everything', () => {
    expect(resolveInitialTab({ deepLinkTab: 'rahveer', embedMode: true, deepLinkIncident: validUuid })).toBe('rahveer');
  });

  it('defaults embedded phone demos to Crash SOS even when an incident is passed', () => {
    expect(resolveInitialTab({ deepLinkTab: null, embedMode: true, deepLinkIncident: validUuid })).toBe('sos');
  });

  it('opens standalone dispatch links with a valid UUID directly on Coach', () => {
    expect(resolveInitialTab({ deepLinkTab: null, embedMode: false, deepLinkIncident: validUuid })).toBe('coach');
    expect(resolveInitialTab({ deepLinkTab: null, embedMode: false, deepLinkIncident: 'not-a-uuid' })).toBe('sos');
  });
});
