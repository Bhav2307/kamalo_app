import React from 'react';
import {Image, Pressable, StyleSheet, View} from 'react-native';
import {BRANDS} from '../../data/catalog';
import {brandColors, colors, radius, size, space, Tone} from '../../theme';
import {Icon, IconName} from './Icon';
import {Gradient} from './Gradient';
import {Text} from './Text';

export const Coin = ({s = size.coin}: {s?: number}) => <Image source={require('../../assets/images/coin.png')} style={{width: s, height: s}} />;
export const Avatar = ({name}: {name: string}) => (
  <Gradient name="violet" style={styles.avatar}>
    <Text variant="title" color="white">{(name || 'KU').split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase()}</Text>
  </Gradient>
);
export const Divider = () => <View style={styles.divider} />;
export const BrandTile = ({id, s = size.iconBox}: {id: string | null; s?: number}) => (
  <View style={[styles.brand, {width: s, height: s, backgroundColor: (id && brandColors[id]) || colors.surfaceRaised}]}>
    {id && BRANDS[id] ? <Text variant="title" color="white">{BRANDS[id].i}</Text> : <Icon name="box" color="pink" />}
  </View>
);
export const IconBox = ({name, tone}: {name: IconName; tone: Tone}) => (
  <View style={styles.iconBox}><Icon name={name} color={tone} /></View>
);
export const Badge = ({label, tone = 'muted'}: {label: string; tone?: Tone}) => (
  <View style={[styles.badge, {borderColor: colors[tone]}]}><Text variant="tiny" color={tone}>{label}</Text></View>
);
export const Chip = ({label, on, onPress}: {label: string; on?: boolean; onPress: () => void}) => (
  <Pressable accessibilityRole="button" accessibilityState={{selected: !!on}} onPress={onPress} style={[styles.chip, on && styles.chipOn]}>
    <Text variant="bodyBold" color={on ? 'ink' : 'muted'}>{label}</Text>
  </Pressable>
);
export const Toggle = ({on, onPress, label}: {on: boolean; onPress?: () => void; label?: string}) => (
  <Pressable accessibilityRole="switch" accessibilityLabel={label} accessibilityState={{checked: on}} onPress={onPress}
    style={[styles.switch, on && styles.switchOn]}>
    <View style={[styles.knob, on && styles.knobOn]} />
  </Pressable>
);
export const ProgressBar = ({pct, tone = 'text'}: {pct: number; tone?: Tone | 'text'}) => (
  <View style={styles.track}><View style={[styles.fill, {width: `${Math.max(0, Math.min(100, pct))}%`, backgroundColor: colors[tone]}]} /></View>
);
export const Gap = ({h = space.md}: {h?: number}) => <View style={{height: h}} />;

const styles = StyleSheet.create({
  avatar: {width: size.avatar, height: size.avatar, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center'},
  divider: {height: size.border, backgroundColor: colors.line, marginVertical: space.sm},
  brand: {borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center'},
  iconBox: {width: size.iconBox, height: size.iconBox, borderRadius: radius.sm, backgroundColor: colors.surfaceRaised, alignItems: 'center', justifyContent: 'center'},
  badge: {borderWidth: size.border, borderRadius: radius.pill, paddingHorizontal: space.sm, paddingVertical: space.xxs, alignSelf: 'flex-start'},
  chip: {height: size.chip, paddingHorizontal: space.md, borderRadius: radius.pill, borderWidth: size.border, borderColor: colors.lineStrong, alignItems: 'center', justifyContent: 'center'},
  chipOn: {backgroundColor: colors.copperHi, borderColor: colors.copperHi},
  switch: {width: size.switchW, height: size.switchH, borderRadius: radius.pill, backgroundColor: colors.lineStrong, padding: space.xxs + size.border},
  switchOn: {backgroundColor: colors.good},
  knob: {width: size.knob, height: size.knob, borderRadius: radius.pill, backgroundColor: colors.white},
  knobOn: {alignSelf: 'flex-end'},
  track: {height: size.progress, borderRadius: radius.pill, backgroundColor: colors.surfaceRaised, overflow: 'hidden'},
  fill: {height: size.progress, borderRadius: radius.pill},
});
