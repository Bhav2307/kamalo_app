import React from 'react';
import {StyleSheet, TextInput, TextInputProps} from 'react-native';
import {colors, families, font, radius, size, space} from '../../theme';

export interface InputProps extends TextInputProps {invalid?: boolean}
export const Input = ({invalid, style, multiline, ...rest}: InputProps) => (
  <TextInput placeholderTextColor={colors.faint} multiline={multiline} {...rest}
    style={[styles.input, multiline && styles.area, invalid && styles.invalid, style]} />
);
const styles = StyleSheet.create({
  input: {
    height: size.input, borderRadius: radius.sm, borderWidth: size.border, borderColor: colors.lineStrong, backgroundColor: colors.surface,
    color: colors.text, paddingHorizontal: space.md, fontFamily: families.medium, fontSize: font.bodyLg,
  },
  area: {height: size.scratch, textAlignVertical: 'top', paddingTop: space.md},
  invalid: {borderColor: colors.bad},
});
