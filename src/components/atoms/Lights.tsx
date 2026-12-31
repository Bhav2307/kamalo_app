import React, {memo, useEffect, useMemo} from 'react';
import {AccessibilityInfo, Animated, Easing, StyleSheet, useWindowDimensions, View} from 'react-native';
import {size} from '../../theme';
import {glassStyles} from './Glass';

/** One full round of all lights. */
const ROUND = 24000;
const STEPS = 48;
/**
 * One clock for every screen, so the lights stay in place when the screen changes.
 * It runs on the UI thread and stops when no screen shows lights.
 */
const clock = new Animated.Value(0);
let users = 0;
let still = false;
/** How many open screens ask for lights that stand still. */
let holds = 0;
const run = (from: number) => {
  clock.setValue(from);
  Animated.timing(clock, {toValue: 1, duration: ROUND * (1 - from), easing: Easing.linear, useNativeDriver: true, isInteraction: false})
    .start(({finished}) => {if (finished && users > 0 && !holds) {run(0);}});
};
const start = () => {
  // The value arrives later, and by then a screen may have asked for still lights.
  if (users > 0 && !still && !holds) {clock.stopAnimation(v => {if (users > 0 && !still && !holds) {run(v < 1 ? v : 0);}});}
};
/**
 * Stops the lights where they are, for a screen with a lot to draw. Moving lights make the phone draw the whole screen again
 * for every frame, also when nobody touches it. Call what it returns to let them drift on from the same place.
 */
export const holdLights = (): (() => void) => {
  holds += 1;
  if (holds === 1) {clock.stopAnimation();}
  let held = true;
  return () => {
    if (!held) {return;}
    held = false;
    holds -= 1;
    if (!holds) {start();}
  };
};
/** Follows the "remove animations" setting of the phone. */
const setStill = (on: boolean) => {
  if (on === still) {return;}
  still = on;
  if (on) {clock.stopAnimation();} else {start();}
};

/** Turns the clock into a smooth wave. A whole number of waves per round makes the end meet the start. */
const wave = (waves: number, shift: number, reach: number) => {
  const inputRange = Array.from({length: STEPS + 1}, (_, i) => i / STEPS);
  return clock.interpolate({inputRange, outputRange: inputRange.map(t => reach * Math.sin(2 * Math.PI * (waves * t + shift)))});
};

/** x and y: the middle of the path, as a part of the screen. dx and dy: how far the light travels from it. */
const LIGHTS = [
  {look: glassStyles.lightCopper, x: 0.78, y: 0.16, dx: 0.34, dy: 0.12, wx: 1, wy: 2, shift: 0.1},
  {look: glassStyles.lightBlue, x: 0.18, y: 0.8, dx: 0.36, dy: 0.14, wx: 1, wy: 1, shift: 0.55},
  {look: glassStyles.lightRose, x: 0.6, y: 0.52, dx: 0.42, dy: 0.2, wx: 2, wy: 1, shift: 0.3},
] as const;

/** Soft lights that drift behind a screen. They are gradients with a soft edge, not a live blur, so moving them is cheap. */
export const Lights = memo(() => {
  const {width, height} = useWindowDimensions();
  useEffect(() => {
    users += 1;
    if (users === 1) {start();}
    AccessibilityInfo.isReduceMotionEnabled().then(setStill, () => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setStill);
    return () => {
      sub.remove();
      users -= 1;
      if (users === 0) {clock.stopAnimation();}
    };
  }, []);
  const lights = useMemo(() => LIGHTS.map(l => [styles.light, l.look, {
    left: width * l.x - size.light / 2, top: height * l.y - size.light / 2,
    transform: [{translateX: wave(l.wx, l.shift, width * l.dx)}, {translateY: wave(l.wy, l.shift + 0.25, height * l.dy)}],
  }]), [width, height]);
  return (
    <View pointerEvents="none" style={styles.fill}>
      {lights.map((style, i) => <Animated.View key={i} style={style} />)}
    </View>
  );
});

const styles = StyleSheet.create({
  fill: {...StyleSheet.absoluteFill, overflow: 'hidden'},
  light: {position: 'absolute', width: size.light, height: size.light},
});
