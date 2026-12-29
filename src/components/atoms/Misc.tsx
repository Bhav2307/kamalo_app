import React, {useEffect, useMemo, useRef} from 'react';
import {Animated, Easing, Image, Pressable, StyleSheet, View} from 'react-native';
import {BRANDS} from '../../data/catalog';
import {brandColors, colors, font, radius, size, space, Tone} from '../../theme';
import {useStill} from '../../hooks/useStill';
import {Icon, IconName} from './Icon';
import {Gradient} from './Gradient';
import {glassStyles} from './Glass';
import {Text} from './Text';

export const Coin = ({s = size.coin}: {s?: number}) => <Image source={require('../../assets/images/coin.png')} style={{width: s, height: s}} />;
export const Avatar = ({name}: {name: string}) => (
  <Gradient name="violet" style={styles.avatar}>
    <Text variant="title" color="white">{(name || 'KU').split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase()}</Text>
  </Gradient>
);
export const Divider = () => <View style={styles.divider} />;
export const BrandTile = ({id, s = size.iconBox}: {id: string | null; s?: number}) => (
  <View style={[styles.brand, glassStyles.tile, {width: s, height: s, borderRadius: s * 0.3, backgroundColor: (id && brandColors[id]) || colors.surfaceRaised}]}>
    {id && BRANDS[id] ? <Text variant="title" color="white" style={s >= size.tile && styles.bigLetter}>{BRANDS[id].i}</Text> : <Icon name="box" color="pink" />}
  </View>
);
export const IconBox = ({name, tone, s = size.iconBox, round}: {name: IconName; tone: Tone; s?: number; round?: boolean}) => (
  <View style={[styles.iconBox, glassStyles.surface, {width: s, height: s, borderRadius: round ? radius.pill : s * 0.3}]}><Icon name={name} color={tone} size={s > size.iconBox ? size.icon + space.xxs : round ? size.iconSm : size.icon} /></View>
);
export const Badge = ({label, tone = 'muted'}: {label: string; tone?: Tone}) => (
  <View style={[styles.badge, {borderColor: colors[tone]}]}><Text variant="small" color={tone}>{label}</Text></View>
);
export const Chip = ({label, on, onPress}: {label: string; on?: boolean; onPress: () => void}) => (
  <Pressable accessibilityRole="button" accessibilityState={{selected: !!on}} onPress={onPress} style={[styles.chip, on ? glassStyles.lens : glassStyles.surface]}>
    <Text variant="chip" color={on ? 'ink' : 'soft'}>{label}</Text>
  </Pressable>
);
/** The knob slides and the colour fades in, both on the UI thread. */
const SlideKnob = ({on}: {on: boolean}) => {
  const still = useStill();
  const v = useRef(new Animated.Value(on ? 1 : 0)).current;
  useEffect(() => {
    if (still) {v.setValue(on ? 1 : 0); return;}
    const a = Animated.timing(v, {toValue: on ? 1 : 0, duration: 220, easing: Easing.out(Easing.cubic), useNativeDriver: true, isInteraction: false});
    a.start();
    return () => a.stop();
  }, [on, still, v]);
  const move = useMemo(() => ({transform: [{translateX: v.interpolate({inputRange: [0, 1], outputRange: [0, KNOB_WAY]})}]}), [v]);
  return (
    <>
      <Animated.View pointerEvents="none" style={[styles.switchFill, {opacity: v}]} />
      <Animated.View style={[styles.knob, move]} />
    </>
  );
};
export const Toggle = ({on, onPress, label, slide}: {on: boolean; onPress?: () => void; label?: string; /** The knob slides to its new side. */ slide?: boolean}) => (
  <Pressable accessibilityRole="switch" accessibilityLabel={label} accessibilityState={{checked: on}} onPress={onPress}
    style={[styles.switch, !slide && on && styles.switchOn]}>
    {slide ? <SlideKnob on={on} /> : <View style={[styles.knob, on && styles.knobOn]} />}
  </Pressable>
);
/** The bar slides to its new length. It stands still when the phone removes animations. */
export const ProgressBar = ({pct}: {pct: number}) => {
  const part = Math.max(0, Math.min(100, pct));
  const still = useStill();
  const before = useRef(0);
  const x = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const grown = part - before.current;
    before.current = part;
    if (still || grown <= 0) {x.setValue(0); return;}
    x.setValue((-size.maxWidth * grown) / 100);
    const a = Animated.timing(x, {toValue: 0, duration: 1000, delay: 200, easing: Easing.out(Easing.cubic), useNativeDriver: true, isInteraction: false});
    a.start();
    return () => a.stop();
  }, [part, still, x]);
  return (
    <View style={[styles.track, glassStyles.track]}><Animated.View style={[styles.fill, glassStyles.bar, {width: `${part}%`, transform: [{translateX: x}]}]} /></View>
  );
};
export const Gap = ({h = space.md}: {h?: number}) => <View style={{height: h}} />;

const SWITCH_PAD = space.xxs + size.border;
/** How far the knob of a switch travels. */
const KNOB_WAY = size.switchW - size.knob - 2 * SWITCH_PAD;
const styles = StyleSheet.create({
  avatar: {width: size.avatar, height: size.avatar, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center'},
  divider: {height: size.border, backgroundColor: colors.line, marginVertical: space.sm},
  brand: {alignItems: 'center', justifyContent: 'center'},
  iconBox: {alignItems: 'center', justifyContent: 'center'},
  bigLetter: {fontSize: font.h3 + space.xxs},
  badge: {borderWidth: size.border * 1.5, borderRadius: radius.pill, paddingHorizontal: space.md, paddingVertical: space.xxs, alignSelf: 'flex-start'},
  chip: {height: size.chip, paddingHorizontal: space.lg, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center'},
  switch: {width: size.switchW, height: size.switchH, borderRadius: radius.pill, backgroundColor: colors.lineStrong, padding: SWITCH_PAD},
  switchOn: {backgroundColor: colors.good},
  switchFill: {...StyleSheet.absoluteFill, borderRadius: radius.pill, backgroundColor: colors.good},
  knob: {width: size.knob, height: size.knob, borderRadius: radius.pill, backgroundColor: colors.white},
  knobOn: {alignSelf: 'flex-end'},
  track: {height: size.progress, borderRadius: radius.pill, overflow: 'hidden'},
  fill: {height: size.progress, borderRadius: radius.pill},
});
