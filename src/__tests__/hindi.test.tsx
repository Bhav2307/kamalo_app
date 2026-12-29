import React from 'react';
import {act, create, ReactTestRenderer} from 'react-test-renderer';
import {Button, Text} from '../components/atoms';
import {SearchBar} from '../components/molecules';
import {LanguageContext} from '../hooks/language';
import hi from '../assets/hi.json';
import {translate} from '../utils/i18n';

const shown = (node: React.ReactElement, lang: 'en' | 'hi') => {
  let r!: ReactTestRenderer;
  act(() => {r = create(<LanguageContext.Provider value={lang}>{node}</LanguageContext.Provider>);});
  return JSON.stringify(r.toJSON());
};

describe('Hindi', () => {
  it('finds texts whatever their capital letters', () => {
    expect(translate('ADD MONEY', 'hi')).toBe('पैसे जोड़ें');
    expect(translate('Add money', 'en')).toBe('Add money');
  });
  it('keeps the numbers in a phrase', () => {
    expect(translate('4,020 Coins expire in 71 days', 'hi')).toBe('4,020 कॉइन्स 71 दिन में खत्म होंगे');
    expect(translate('You have ₹792.03', 'hi')).toBe('आपके पास ₹792.03 हैं');
    expect(translate('PVR INOX · save ₹50 · 800 Coins', 'hi')).toBe('PVR INOX · ₹50 बचाएं · 800 कॉइन्स');
  });
  it('translates the parts of a line one by one', () => {
    expect(translate('Paid · PVR INOX Gift Card ₹500', 'hi')).toBe('भुगतान हुआ · PVR INOX गिफ्ट कार्ड ₹500');
  });
  it('leaves names and unknown texts alone', () => {
    expect(translate('Sharma Kirana Store', 'hi')).toBe('Sharma Kirana Store');
    expect(translate('12,660', 'hi')).toBe('12,660');
  });
  it('fills every gap of every translation', () => {
    for (const [key, to] of Object.entries(hi)) {
      const holes = (key.match(/\{n?\}/g) ?? []).map((_, i) => `{${i}}`);
      expect([key, [...new Set(to.match(/\{\d\}/g) ?? [])].sort()]).toEqual([key, holes]);
    }
  });
  it('translates the pieces of a text as one phrase', () => {
    expect(shown(<Text>Earn {'2,000'} Coins</Text>, 'hi')).toContain('2,000 कॉइन्स कमाएं');
    expect(shown(<Text>Coins <Text>· ₹127</Text></Text>, 'hi')).toContain('कॉइन्स ');
  });
  it('covers buttons and search fields, but not what a person wrote', () => {
    expect(shown(<Button label="Continue" onPress={() => {}} />, 'hi')).toContain('आगे बढ़ें');
    expect(shown(<SearchBar placeholder="Search billers" />, 'hi')).toContain('बिलर खोजें');
    expect(shown(<Text raw>Home</Text>, 'hi')).toContain('Home');
    expect(shown(<Text>Home</Text>, 'en')).toContain('Home');
  });
});
