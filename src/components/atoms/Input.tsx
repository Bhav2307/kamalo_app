import React from 'react';
import {StyleSheet, TextInput, TextInputProps} from 'react-native';
import {useTranslate} from '../../hooks/language';
import {glassStyles} from './Glass';
import {colors, families, font, radius, size, space} from '../../theme';

export interface InputProps extends TextInputProps {invalid?: boolean}
export const Input = ({invalid, style, multiline, placeholder, accessibilityLabel, ...rest}: InputProps) => {
  const t = useTranslate();
  return (
    <TextInput placeholderTextColor={colors.faint} multiline={multiline} {...rest} placeholder={placeholder && t(placeholder)} accessibilityLabel={accessibilityLabel && t(accessibilityLabel)}
      style={[styles.input, glassStyles.surface, multiline && styles.area, invalid && styles.invalid, style]} />
  );
};
const styles = StyleSheet.create({
  input: {
    height: size.input, borderRadius: radius.md,
    color: colors.text, paddingHorizontal: space.lg, fontFamily: families.medium, fontSize: font.bodyLg,
  },
  area: {height: size.scratch, textAlignVertical: 'top', paddingTop: space.md},
  invalid: {borderColor: colors.bad},
});
