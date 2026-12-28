import {TextStyle} from 'react-native';
import {font, lineHeight} from './dimensions';

/** Font files live in android/app/src/main/assets/fonts, and the iOS project uses the same files. Baloo 2 for headings and Hind for text, as in the Liquid Glass design. */
export const families = {
  regular: 'Hind-Regular', medium: 'Hind-Medium', semi: 'Hind-SemiBold', bold: 'Hind-Bold',
  head: 'Baloo2-SemiBold', headBold: 'Baloo2-Bold', headHeavy: 'Baloo2-ExtraBold',
} as const;

const make = (family: string, key: keyof typeof font): TextStyle => ({fontFamily: family, fontSize: font[key], lineHeight: lineHeight[key]});

export const typography = {
  dock: make(families.head, 'dock'),
  tiny: make(families.medium, 'tiny'),
  small: make(families.regular, 'small'),
  body: make(families.regular, 'body'),
  bodyBold: make(families.semi, 'bodyLg'),
  /** Names in lists, chips, and small capitals above a heading. */
  label: make(families.head, 'bodyLg'),
  chip: make(families.head, 'body'),
  eyebrow: {...make(families.headBold, 'tiny'), letterSpacing: 1.3},
  button: {...make(families.headBold, 'body'), letterSpacing: 1.1},
  buttonSm: {...make(families.headBold, 'small'), letterSpacing: 0.8},
  title: make(families.head, 'title'),
  stat: make(families.headBold, 'stat'),
  h3: make(families.headBold, 'h3'),
  h2: make(families.headBold, 'h2'),
  big: make(families.headHeavy, 'big'),
  hero: {...make(families.headHeavy, 'hero'), letterSpacing: 6.4},
} as const;
export type TextVariant = keyof typeof typography;
