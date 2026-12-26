import {TextStyle} from 'react-native';
import {font, lineHeight} from './dimensions';

/** Font files live in android/app/src/main/assets/fonts. They are the fonts embedded in the original app. */
export const families = {
  regular: 'Mukta-Regular', medium: 'Mukta-Medium', semi: 'Mukta-SemiBold', bold: 'Mukta-Bold',
  head: 'Baloo2-SemiBold', headBold: 'Baloo2-Bold', headHeavy: 'Baloo2-ExtraBold',
} as const;

const make = (family: string, key: keyof typeof font): TextStyle => ({fontFamily: family, fontSize: font[key], lineHeight: lineHeight[key]});

export const typography = {
  tiny: make(families.medium, 'tiny'),
  small: make(families.regular, 'small'),
  body: make(families.regular, 'body'),
  bodyBold: make(families.semi, 'body'),
  button: make(families.headBold, 'bodyLg'),
  title: make(families.head, 'title'),
  h3: make(families.headBold, 'h3'),
  h2: make(families.headBold, 'h2'),
  big: make(families.headHeavy, 'big'),
} as const;
export type TextVariant = keyof typeof typography;
