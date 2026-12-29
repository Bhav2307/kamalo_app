import React, {Children, ReactNode, useContext} from 'react';
import {StyleProp, Text as RNText, TextProps, TextStyle} from 'react-native';
import {LanguageContext} from '../../hooks/language';
import {colors, Tone, hindiTypography, typography, TextVariant} from '../../theme';
import {translate} from '../../utils/i18n';

export type TextColor = Tone | 'text' | 'faint' | 'ink' | 'white' | 'copperHi' | 'soft' | 'cream' | 'copperDot';
export interface AppTextProps extends TextProps {variant?: TextVariant; color?: TextColor; center?: boolean; style?: StyleProp<TextStyle>; /** Text that a person wrote. It is never translated. */ raw?: boolean}

/** Joins the pieces of `Earn {n} Coins` before translating them, because the order of the words can change. */
const inLanguage = (children: ReactNode, lang: string): ReactNode => {
  if (typeof children === 'string') {return translate(children, lang);}
  const out: ReactNode[] = [];
  let line = '';
  const flush = () => {if (line) {out.push(translate(line, lang)); line = '';}};
  for (const child of Children.toArray(children)) {
    if (typeof child === 'string' || typeof child === 'number') {line += child;} else {flush(); out.push(child);}
  }
  flush();
  return out;
};

export const Text = ({variant = 'body', color = 'text', center, style, raw, children, ...rest}: AppTextProps) => {
  const lang = useContext(LanguageContext);
  return (
    <RNText {...rest} style={[typography[variant], lang === 'hi' && hindiTypography[variant], {color: colors[color]}, center && styles.center, style]}>
      {raw || lang === 'en' ? children : inLanguage(children, lang)}
    </RNText>
  );
};
const styles = {center: {textAlign: 'center'} as TextStyle};
