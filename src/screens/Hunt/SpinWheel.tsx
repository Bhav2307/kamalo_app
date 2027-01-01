import React, {memo, useEffect, useMemo, useRef} from 'react';
import {Animated, Easing, StyleSheet, useWindowDimensions, View} from 'react-native';
import Svg, {Circle, G, Path, Text as SvgText} from 'react-native-svg';
import {useT} from '../../hooks';
import {useStill} from '../../hooks/useStill';
import {colors, families, font, size, space} from '../../theme';
import {fmt} from '../../utils/format';

/** `text` is for a wheel that does not pay Coins. */
export interface WheelSlice {coins: number; color: string | null; text?: string}

const R = size.wheel / 2;
const RIM = space.xs;
const TURNS = 5;
const SPIN_MS = 4200;
const PALETTE = [colors.violet, colors.teal, colors.pink, colors.amber, colors.sky, colors.lime];

/** Degrees clockwise from the top, where the pointer is. */
const point = (deg: number, r: number) => {
  const a = ((deg - 90) * Math.PI) / 180;
  return `${(R + r * Math.cos(a)).toFixed(2)} ${(R + r * Math.sin(a)).toFixed(2)}`;
};
const wedge = (from: number, to: number) => `M${R} ${R}L${point(from, R - RIM)}A${R - RIM} ${R - RIM} 0 ${to - from > 180 ? 1 : 0} 1 ${point(to, R - RIM)}Z`;
/** The angle to turn to next, so that the middle of `slice` stops under the pointer after some full turns. */
export const angleFor = (slice: number, count: number, now: number): number => {
  const rest = 360 - ((slice + 0.5) * 360) / count;
  return now + TURNS * 360 + ((rest - (now % 360) + 360) % 360);
};

/** Dark letters on a light slice, white ones on a dark slice. The colour can come from the server. */
export const inkOn = (fill: string): string => {
  const hex = /^#([0-9a-f]{6})$/i.exec(fill)?.[1];
  if (!hex) {return colors.white;}
  const [r, g, b] = [0, 2, 4].map(i => parseInt(hex.slice(i, i + 2), 16));
  return r * 0.299 + g * 0.587 + b * 0.114 > 140 ? colors.bg : colors.white;
};
/** The page and the card around the wheel. */
const AROUND = 2 * (space.lg + space.lg + size.border);

const Face = memo(({slices, width}: {slices: WheelSlice[]; width: number}) => {
  const t = useT();
  const step = 360 / slices.length;
  return (
    <Svg width={width} height={width} viewBox={`0 0 ${size.wheel} ${size.wheel}`}>
      <Circle cx={R} cy={R} r={R} fill={colors.copper} />
      {slices.map((s, i) => {
        const fill = s.color ?? PALETTE[i % PALETTE.length];
        return slices.length === 1 ? <Circle key={i} cx={R} cy={R} r={R - RIM} fill={fill} /> : <Path key={i} d={wedge(i * step, (i + 1) * step)} fill={fill} stroke={colors.bg} strokeWidth={size.border} />;
      })}
      {slices.map((s, i) => (
        <G key={i} rotation={(i + 0.5) * step} origin={`${R}, ${R}`}>
          <SvgText x={R} y={R * 0.32} textAnchor="middle" fill={inkOn(s.color ?? PALETTE[i % PALETTE.length])} fontFamily={families.bold} fontSize={s.coins || s.text ? font.h3 : font.small}>{s.text ?? (s.coins ? fmt(s.coins) : t('No Coins'))}</SvgText>
        </G>
      ))}
      <Circle cx={R} cy={R} r={space.xl} fill={colors.copper} /><Circle cx={R} cy={R} r={space.md} fill={colors.bg} />
    </Svg>
  );
});

/** Turns to `stop.slice` each time `stop` changes, and then calls `onStop`. The server has picked the slice before. */
export const SpinWheel = ({slices, stop, onStop}: {slices: WheelSlice[]; stop: {slice: number} | null; onStop: () => void}) => {
  const still = useStill();
  const width = Math.min(size.wheel, useWindowDimensions().width - AROUND);
  const angle = useRef(0);
  const v = useRef(new Animated.Value(0)).current;
  const done = useRef(onStop);
  done.current = onStop;
  const count = slices.length;
  useEffect(() => {
    if (!stop) {return;}
    // A slice the wheel does not have: the result is shown without a turn.
    if (stop.slice < 0 || stop.slice >= count) {done.current(); return;}
    const to = angleFor(stop.slice, count, angle.current);
    angle.current = to;
    if (still) {v.setValue(to); done.current(); return;}
    const a = Animated.timing(v, {toValue: to, duration: SPIN_MS, easing: Easing.out(Easing.cubic), useNativeDriver: true, isInteraction: false});
    a.start(({finished}) => {if (finished) {v.setValue(to); done.current();}});
    return () => a.stop();
    // Only a new result turns the wheel.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stop]);
  const move = useMemo(() => ({transform: [{rotate: v.interpolate({inputRange: [0, 360], outputRange: ['0deg', '360deg']})}]}), [v]);
  return (
    <View style={[styles.box, {width}]} accessible accessibilityRole="image" accessibilityLabel="Spin wheel">
      <Animated.View style={move}><Face slices={slices} width={width} /></Animated.View>
      <Svg width={space.xxxl} height={space.xxl} style={[styles.pointer, {left: width / 2 - space.lg}]}><Path d={`M0 0H${space.xxxl}L${space.lg} ${space.xxl}Z`} fill={colors.white} stroke={colors.bg} strokeWidth={size.border * 2} /></Svg>
    </View>
  );
};
const styles = StyleSheet.create({
  box: {alignSelf: 'center', paddingTop: space.sm},
  pointer: {position: 'absolute', top: 0},
});
