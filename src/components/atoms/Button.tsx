import React from 'react';
import {ActivityIndicator, Pressable, StyleProp, StyleSheet, View, ViewStyle} from 'react-native';
import {colors, radius, size, space} from '../../theme';
import {Gradient} from './Gradient';
import {Icon, IconName} from './Icon';
import {Text} from './Text';

export interface ButtonProps {
  label: string; onPress: () => void; variant?: 'primary' | 'ghost' | 'link'; small?: boolean; disabled?: boolean;
  loading?: boolean; icon?: IconName; style?: StyleProp<ViewStyle>; testID?: string;
}
export const Button = ({label, onPress, variant = 'primary', small, disabled, loading, icon, style, testID}: ButtonProps) => {
  const ink = variant === 'primary' ? 'ink' : variant === 'link' ? 'copperHi' : 'text';
  const body = (
    <View style={styles.row}>
      {loading ? <ActivityIndicator color={colors[ink]} /> : null}
      {icon && !loading ? <Icon name={icon} color={ink} size={size.iconSm} /> : null}
      <Text variant="button" color={ink}>{label}</Text>
    </View>
  );
  const shape = [styles.base, small && styles.small, variant === 'ghost' && styles.ghost, variant === 'link' && styles.link];
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} disabled={disabled || loading} onPress={onPress}
      style={({pressed}) => [style, (pressed || disabled) && styles.dim]}>
      {variant === 'primary' ? <Gradient name="copper" style={shape}>{body}</Gradient> : <View style={shape}>{body}</View>}
    </Pressable>
  );
};
const styles = StyleSheet.create({
  base: {height: size.button, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.xl},
  small: {height: size.buttonSm, paddingHorizontal: space.lg},
  ghost: {borderWidth: size.border, borderColor: colors.lineStrong},
  link: {height: size.buttonSm, paddingHorizontal: space.sm},
  row: {flexDirection: 'row', alignItems: 'center', gap: space.sm},
  dim: {opacity: 0.6},
});
