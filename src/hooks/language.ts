import {createContext, useCallback, useContext} from 'react';
import type {Lang} from '../types/models';
import {translate} from '../utils/i18n';

/** The language of the shared components. App.tsx sets it from the store. */
export const LanguageContext = createContext<Lang>('en');
/** For components that do not know the store. Screens can use `useT`. */
export const useTranslate = () => {
  const lang = useContext(LanguageContext);
  return useCallback((text: string) => translate(text, lang), [lang]);
};
