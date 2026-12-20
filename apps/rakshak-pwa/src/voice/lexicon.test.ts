import { describe, expect, it } from 'vitest';
import { classifyUtterance, isCancelUtterance } from './lexicon';

describe('hands-free yes/no lexicon (node-scoped symptom safety)', () => {
  it.each([
    ['haan', undefined, 'YES'],
    ['ହଁ', undefined, 'YES'],
    ['ଆଜ୍ଞା', undefined, 'YES'],
    ['na', undefined, 'NO'],
    ['ନାହିଁ', undefined, 'NO'],
    ['ନାଇଁ', undefined, 'NO'],
    ['aamaa', undefined, 'YES'],
    ['ஆமாம்', undefined, 'YES'],
    ['illai', undefined, 'NO'],
    ['இல்லை', undefined, 'NO'],
    ['हाँ जी', undefined, 'YES'],
    ['nahin', undefined, 'NO'],
    ['ji nahin', undefined, 'NO'],
    ['Yes, he is', undefined, 'YES'],
    ['no!', undefined, 'NO'],
    ['phir se boliye', undefined, 'REPEAT'],
    ['ପୁଣି କୁହନ୍ତୁ', undefined, 'REPEAT'],
    ['ଆଉ ଥରେ କୁହନ୍ତୁ', undefined, 'REPEAT'],
    ['au thare', undefined, 'REPEAT'],
    ['ନିଶ୍ୱାସ ନେଉନି', 'Q1_AIRWAY', 'NO'],
    ['ରକ୍ତ ବାହାରୁଛି', 'Q2_HEMORRHAGE', 'YES'],
    ['ବେହୋସ୍', 'Q3_UNCONSCIOUS', 'YES'],
    // Symptom words must NEVER invert Q1_AIRWAY ("breathing normally?")
    ['ବେହୋସ୍', 'Q1_AIRWAY', 'UNCLEAR'],
    ['ରକ୍ତ ବାହାରୁଛି', 'Q1_AIRWAY', 'UNCLEAR'],
    ['the truck is red', 'Q1_AIRWAY', 'UNCLEAR'],
    ['', undefined, 'UNCLEAR'],
  ])('%s (@%s) -> %s', (utt, node, slot) => {
    expect(classifyUtterance(utt, node)).toBe(slot);
  });

  it('detects explicit R-08 voice cancel phrases and rejects negated or distress utterances', () => {
    expect(isCancelUtterance('ମୁଁ ସୁରକ୍ଷିତ ଅଛି')).toBe(true);
    expect(isCancelUtterance('ବାତିଲ୍ କରନ୍ତୁ')).toBe(true);
    expect(isCancelUtterance('நான் பாதுகாப்பாக உள்ளேன் ரத்து')).toBe(true);
    expect(isCancelUtterance('मैं सुरक्षित हूँ रद्द करें')).toBe(true);
    expect(isCancelUtterance('I am safe cancel')).toBe(true);
    // Safety guardrails: distress / negation / bare "No" must NEVER cancel 108/112 SOS
    expect(isCancelUtterance('No, help!')).toBe(false);
    expect(isCancelUtterance('no')).toBe(false);
    expect(isCancelUtterance('I am not safe!')).toBe(false);
    expect(isCancelUtterance("Don't cancel")).toBe(false);
    expect(isCancelUtterance('मैं सुरक्षित नहीं हूँ')).toBe(false);
    expect(isCancelUtterance('ନିଶ୍ୱାସ ନେଉନି')).toBe(false);
    expect(isCancelUtterance('the truck is red')).toBe(false);
  });
});
