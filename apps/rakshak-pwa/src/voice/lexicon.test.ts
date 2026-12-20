import { describe, expect, it } from 'vitest';
import { classifyUtterance, isCancelUtterance } from './lexicon';

describe('hands-free yes/no lexicon', () => {
  it.each([
    ['haan', 'YES'],
    ['ହଁ', 'YES'],
    ['ଆଜ୍ଞା', 'YES'],
    ['ରକ୍ତ ବାହାରୁଛି', 'YES'],
    ['ବେହୋସ୍', 'YES'],
    ['na', 'NO'],
    ['ନାହିଁ', 'NO'],
    ['ନାଇଁ', 'NO'],
    ['ନିଶ୍ୱାସ ନେଉନି', 'NO'],
    ['aamaa', 'YES'],
    ['ஆமாம்', 'YES'],
    ['illai', 'NO'],
    ['இல்லை', 'NO'],
    ['हाँ जी', 'YES'],
    ['nahin', 'NO'],
    ['ji nahin', 'NO'],
    ['Yes, he is', 'YES'],
    ['no!', 'NO'],
    ['phir se boliye', 'REPEAT'],
    ['ପୁଣି କୁହନ୍ତୁ', 'REPEAT'],
    ['ଆଉ ଥରେ କୁହନ୍ତୁ', 'REPEAT'],
    ['au thare', 'REPEAT'],
    ['the truck is red', 'UNCLEAR'],
    ['', 'UNCLEAR'],
  ])('%s -> %s', (utt, slot) => {
    expect(classifyUtterance(utt)).toBe(slot);
  });

  it('detects multilingual R-08 voice cancel phrases during the 15 s countdown', () => {
    expect(isCancelUtterance('ମୁଁ ସୁରକ୍ଷିତ ଅଛି')).toBe(true);
    expect(isCancelUtterance('ବାତିଲ୍ କରନ୍ତୁ')).toBe(true);
    expect(isCancelUtterance('நான் பாதுகாப்பாக உள்ளேன் ரத்து')).toBe(true);
    expect(isCancelUtterance('मैं सुरक्षित हूँ रद्द करें')).toBe(true);
    expect(isCancelUtterance('I am safe cancel')).toBe(true);
    expect(isCancelUtterance('the truck is red')).toBe(false);
  });
});
