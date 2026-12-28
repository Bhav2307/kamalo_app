import React from 'react';
import {StyleProp, Text as RNText, TextProps, TextStyle} from 'react-native';
import {colors, Tone, typography, TextVariant} from '../../theme';

export type TextColor = Tone | 'text' | 'faint' | 'ink' | 'white' | 'copperHi' | 'soft' | 'cream' | 'copperDot';
export interface AppTextProps extends TextProps {variant?: TextVariant; color?: TextColor; center?: boolean; style?: StyleProp<TextStyle>}

export const Text = ({variant = 'body', color = 'text', center, style, ...rest}: AppTextProps) => (
  <RNText {...rest} style={[typography[variant], {color: colors[color]}, center && styles.center, style]} />
);
const styles = {center: {textAlign: 'center'} as TextStyle};
