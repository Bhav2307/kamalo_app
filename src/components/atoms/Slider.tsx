import React, {useMemo, useRef, useState} from 'react';
import {PanResponder, StyleSheet, View} from 'react-native';
import {useTranslate} from '../../hooks/language';
import {radius, size} from '../../theme';
import {glassStyles} from './Glass';

/** About a hundred stops, each a round number: 1, 2 or 5 and zeros. */
export const sliderStep = (min: number, max: number): number => {
  const raw = (max - min) / 100;
  if (raw <= 1) {return 1;}
  const power = 10 ** Math.floor(Math.log10(raw));
  return power * (raw >= 5 * power ? 5 : raw >= 2 * power ? 2 : 1);
};
/** The nearest stop. Both ends can be reached, even when they are not round. */
const snap = (v: number, min: number, max: number): number => {
  const step = sliderStep(min, max);
  return Math.max(min, Math.min(max, Math.round(v / step) * step));
};

export const Slider = ({label, value, min, max, onChange}: {label: string; value: number; min: number; max: number; onChange: (v: number) => void}) => {
  const t = useTranslate();
  const [width, setWidth] = useState(0);
  const now = useRef({width, min, max, value, onChange});
  now.current = {width, min, max, value, onChange};
  const pan = useMemo(() => {
    let from = 0;
    const move = (x: number) => {
      const n = now.current;
      if (!n.width) {return;}
      const way = Math.max(0, Math.min(1, (x - size.knob / 2) / (n.width - size.knob)));
      const next = way === 1 ? n.max : snap(n.min + way * (n.max - n.min), n.min, n.max);
      if (next !== n.value) {n.onChange(next);}
    };
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > Math.abs(g.dy),
      // A finger that goes up or down scrolls the page.
      onPanResponderTerminationRequest: (_, g) => Math.abs(g.dy) > Math.abs(g.dx),
      onPanResponderGrant: e => {from = e.nativeEvent.locationX;},
      onPanResponderMove: (_, g) => {if (Math.abs(g.dx) > Math.abs(g.dy)) {move(from + g.dx);}},
      // A tap moves the knob there.
      onPanResponderRelease: (_, g) => {if (Math.abs(g.dx) < 4 && Math.abs(g.dy) < 4) {move(from);}},
    });
  }, []);
  const part = max > min ? Math.max(0, Math.min(1, (value - min) / (max - min))) : 0;
  const left = part * Math.max(0, width - size.knob);
  const nudge = (way: 1 | -1) => onChange(way > 0 && value + sliderStep(min, max) >= max ? max : snap(value + way * sliderStep(min, max), min, max));
  return (
    <View accessible accessibilityRole="adjustable" accessibilityLabel={t(label)} accessibilityValue={{min, max, now: value}} accessibilityActions={[{name: 'increment'}, {name: 'decrement'}]}
      onAccessibilityAction={e => nudge(e.nativeEvent.actionName === 'increment' ? 1 : -1)} onLayout={e => setWidth(e.nativeEvent.layout.width)} style={styles.box} {...pan.panHandlers}>
      <View pointerEvents="none" style={[styles.track, glassStyles.track]}><View style={[styles.bar, glassStyles.bar, {width: left + size.knob / 2}]} /></View>
      <View pointerEvents="none" style={[styles.knob, glassStyles.copper, {left}]} />
    </View>
  );
};

const styles = StyleSheet.create({
  box: {height: size.back, justifyContent: 'center'},
  track: {height: size.progress, borderRadius: radius.pill, overflow: 'hidden'},
  bar: {height: '100%', borderRadius: radius.pill},
  knob: {position: 'absolute', width: size.knob, height: size.knob, borderRadius: radius.pill},
});
