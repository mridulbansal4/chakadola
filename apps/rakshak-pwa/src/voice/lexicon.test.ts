import { describe, expect, it } from 'vitest';
import { classifyUtterance } from './lexicon';

describe('hands-free yes/no lexicon', () => {
  it.each([
    ['haan', 'YES'],
    ['ହଁ', 'YES'],
    ['na', 'NO'],
    ['ନାହିଁ', 'NO'],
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
    ['the truck is red', 'UNCLEAR'],
    ['', 'UNCLEAR'],
  ])('%s -> %s', (utt, slot) => {
    expect(classifyUtterance(utt)).toBe(slot);
  });
});
