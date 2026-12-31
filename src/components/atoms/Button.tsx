import React from 'react';
import {ActivityIndicator, StyleProp, StyleSheet, View, ViewStyle} from 'react-native';
import {useTranslate} from '../../hooks/language';
import {colors, radius, size, space} from '../../theme';
import {glassStyles} from './Glass';
import {Icon, IconName} from './Icon';
import {Touch} from './Motion';
import {Text} from './Text';

export interface ButtonProps {
  label: string; onPress: () => void; variant?: 'primary' | 'ghost' | 'link'; small?: boolean; disabled?: boolean;
  loading?: boolean; icon?: IconName; style?: StyleProp<ViewStyle>; testID?: string;
}
export const Button = ({label, onPress, variant = 'primary', small, disabled, loading, icon, style, testID}: ButtonProps) => {
  const t = useTranslate();
  const primary = variant === 'primary';
  const link = variant === 'link';
  const ink = primary ? 'ink' : link ? 'copperHi' : 'cream';
  // A large button has its label on the left and an arrow on the right.
  const arrow = !small && !link;
  return (
    <Touch to={0.96} testID={testID} accessibilityLabel={t(label)} disabled={disabled || loading} onPress={onPress}
      style={[style, disabled && styles.dim]}>
      <View style={[styles.base, small && styles.small, link && styles.link, primary ? glassStyles.copper : !link && glassStyles.ghost, arrow && styles.wide]}>
        <View style={styles.row}>
          {loading ? <ActivityIndicator color={colors[ink]} /> : null}
          {icon && !loading ? <Icon name={icon} color={ink} size={size.iconSm} /> : null}
          <Text variant={small ? 'buttonSm' : link ? 'label' : 'button'} color={ink} style={[styles.label, primary && styles.caps]}>{label}</Text>
        </View>
        {arrow ? <View style={[styles.orb, primary ? glassStyles.orb : glassStyles.orbGhost]}><Icon name="arrow" color={ink} size={size.iconSm + space.xxs} /></View> : null}
      </View>
    </Touch>
  );
};
const styles = StyleSheet.create({
  // The least height: a long label, or large text on the phone, takes a second line and is not cut off.
  base: {minHeight: size.button, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.xl},
  small: {minHeight: size.buttonSm, paddingHorizontal: space.lg},
  link: {minHeight: size.buttonSm, paddingHorizontal: space.sm},
  wide: {flexDirection: 'row', justifyContent: 'space-between', gap: space.md, paddingLeft: space.xxl, paddingRight: space.xs + space.xxs},
  row: {flexDirection: 'row', alignItems: 'center', gap: space.sm, flexShrink: 1},
  // The space on the right: iOS measures spaced capitals a little too narrow and would cut the last letter off.
  label: {flexShrink: 1, paddingRight: space.xs},
  caps: {textTransform: 'uppercase'},
  orb: {width: size.orb, height: size.orb, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center'},
  dim: {opacity: 0.6},
});
