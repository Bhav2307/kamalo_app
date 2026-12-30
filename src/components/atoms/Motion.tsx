import React, {createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState} from 'react';
import {Animated, Easing, LayoutChangeEvent, Pressable, PressableProps, StyleProp, useWindowDimensions, ViewStyle} from 'react-native';
import {size} from '../../theme';
import {glassStyles} from './Glass';
import {useStill} from '../../hooks/useStill';
import {Coin} from './Misc';
import {Text, AppTextProps} from './Text';

/** All movement here runs on the UI thread. Only CountUp works in JS, because it changes a text, and it stops by itself. */

/** How far a screen is scrolled. ScreenLayout provides it when `motion` is set. */
export const ScrollMotion = createContext<Animated.Value | null>(null);

/** Header and dock hide this much of the page, so a block below this line cannot be seen yet. */
const HIDDEN = size.header * 2;
const REVEAL = 140;
/**
 * Lets a block of a scrolling page rise into view. Blocks on the first page come in one after the other.
 * Blocks further down follow the scroll position. Use it as a direct child of the page. On tab screens the
 * room for the dock lets the last block scroll far enough. On other screens, leave the blocks in the last 180dp of the page
 * without it, or they stay half visible.
 * `delay` replaces the wait before a block of the first page comes in, for content that answers a tap.
 */
export const Reveal = ({children, style, delay}: {children: ReactNode; style?: StyleProp<ViewStyle>; delay?: number}) => {
  const scrollY = useContext(ScrollMotion);
  const still = useStill();
  const {height} = useWindowDimensions();
  const enter = useRef(new Animated.Value(0)).current;
  const [y, setY] = useState<number | null>(null);
  const onLayout = useCallback((e: LayoutChangeEvent) => {setY(Math.round(e.nativeEvent.layout.y));}, []);
  const from = y === null ? 0 : y - height + HIDDEN;
  const below = from > 0;
  const enters = y !== null && !below;
  const wait = delay ?? Math.min(420, Math.max(0, y ?? 0) * 0.6);
  useEffect(() => {
    if (enters) {Animated.timing(enter, {toValue: 1, duration: 520, delay: wait, easing: Easing.out(Easing.cubic), useNativeDriver: true, isInteraction: false}).start();}
    // `wait` counts only for the first run. A block that moves later must not start again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enters, enter]);
  const move = useMemo(() => {
    const shown = below && scrollY
      ? scrollY.interpolate({inputRange: [from, from + REVEAL], outputRange: [0, 1], extrapolate: 'clamp'})
      : enter.interpolate({inputRange: [0, 1], outputRange: [0, 1]});
    return {
      opacity: shown,
      transform: [{translateY: shown.interpolate({inputRange: [0, 1], outputRange: [36, 0]})}],
    };
  }, [scrollY, below, from, enter]);
  return <Animated.View onLayout={onLayout} style={[style, scrollY && !still && move]}>{children}</Animated.View>;
};

/**
 * Comes into view once, when it is first drawn. It does not follow the scroll position, so it works on every page and in
 * lists. `rise` is how far it moves up; with 0 it only fades. Without a `delay` it is there at once.
 */
export const Enter = ({children, delay, rise = 36, style}: {children: ReactNode; delay: number | null; rise?: number; style?: StyleProp<ViewStyle>}) => {
  const still = useStill();
  // Decided once: a change of `delay` must not start it again.
  const [wait] = useState(delay);
  const v = useRef(new Animated.Value(wait === null ? 1 : 0)).current;
  useEffect(() => {
    if (wait === null) {return;}
    const a = Animated.timing(v, {toValue: 1, duration: 520, delay: wait, easing: Easing.out(Easing.cubic), useNativeDriver: true, isInteraction: false});
    a.start();
    return () => a.stop();
  }, [v, wait]);
  const move = useMemo(() => ({opacity: v, transform: [{translateY: v.interpolate({inputRange: [0, 1], outputRange: [rise, 0]})}]}), [v, rise]);
  return <Animated.View style={[style, !still && wait !== null && move]}>{children}</Animated.View>;
};

/** Small items that pop up one after the other. */
export const Pop = ({index, children, style}: {index: number; children: ReactNode; style?: StyleProp<ViewStyle>}) => {
  const still = useStill();
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.spring(v, {toValue: 1, delay: 260 + index * 45, damping: 11, stiffness: 170, mass: 0.7, useNativeDriver: true, isInteraction: false}).start();
  }, [v, index]);
  return <Animated.View style={[style, !still && {transform: [{scale: v.interpolate({inputRange: [0, 1], outputRange: [0.5, 1]})}]}]}>{children}</Animated.View>;
};

/** Plays once each time `turn` changes, but not when the screen opens. */
const useReplay = (turn: number | string, play: (v: Animated.Value) => Animated.CompositeAnimation) => {
  const still = useStill();
  const v = useRef(new Animated.Value(1)).current;
  const before = useRef(turn);
  const how = useRef(play);
  useEffect(() => {
    if (before.current === turn) {return;}
    before.current = turn;
    if (still) {return;}
    v.setValue(0);
    const a = how.current(v);
    a.start();
    return () => {a.stop(); v.setValue(1);};
  }, [v, turn, still]);
  return v;
};
/** Shakes its content sideways each time `turn` changes, for something that was not accepted. */
export const Shake = ({turn, children}: {turn: number; children: ReactNode}) => {
  const v = useReplay(turn, x => Animated.timing(x, {toValue: 1, duration: 380, easing: Easing.linear, useNativeDriver: true, isInteraction: false}));
  const move = useMemo(() => ({transform: [{translateX: v.interpolate({inputRange: [0, 0.2, 0.4, 0.6, 0.8, 1], outputRange: [0, -8, 7, -5, 3, 0]})}]}), [v]);
  return <Animated.View style={move}>{children}</Animated.View>;
};
/** Swells for a moment each time `turn` changes, for a number that the user changes. */
export const Bump = ({turn, children}: {turn: number | string; children: ReactNode}) => {
  const v = useReplay(turn, x => Animated.spring(x, {toValue: 1, damping: 10, stiffness: 260, mass: 0.6, useNativeDriver: true, isInteraction: false}));
  const move = useMemo(() => ({transform: [{scale: v.interpolate({inputRange: [0, 1], outputRange: [1.45, 1]})}]}), [v]);
  return <Animated.View style={move}>{children}</Animated.View>;
};

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);
export interface TouchProps extends Omit<PressableProps, 'style' | 'children'> {children: ReactNode; style?: StyleProp<ViewStyle>; /** Size while pressed. */ to?: number}
/** A Pressable that gives way under the finger and springs back. */
export const Touch = ({children, style, to = 0.95, ...rest}: TouchProps) => {
  const v = useRef(new Animated.Value(1)).current;
  const go = (toValue: number) => {Animated.spring(v, {toValue, damping: 14, stiffness: 320, mass: 0.6, useNativeDriver: true, isInteraction: false}).start();};
  return <AnimatedPressable accessibilityRole="button" {...rest} onPressIn={() => go(to)} onPressOut={() => go(1)} style={[style, {transform: [{scale: v}]}]}>{children}</AnimatedPressable>;
};

const COUNT = 900;
/** A number that counts up to its value. Only this text renders while it counts. */
export const CountUp = ({value, format, ...text}: {value: number; format: (n: number) => string} & Omit<AppTextProps, 'children'>) => {
  const still = useStill();
  const [shown, setShown] = useState(0);
  const now = useRef(0);
  useEffect(() => {
    const from = now.current;
    if (still || from === value) {now.current = value; setShown(value); return;}
    let frame = 0;
    let begin = 0;
    const step = () => {
      const time = Date.now();
      begin = begin || time;
      const p = Math.min(1, (time - begin) / COUNT);
      // The last step shows the exact value, because an amount of money can have paise.
      now.current = p < 1 ? Math.round(from + (value - from) * (1 - (1 - p) ** 3)) : value;
      setShown(now.current);
      if (p < 1) {frame = requestAnimationFrame(step);}
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [value, still]);
  return <Text {...text} accessibilityLabel={format(value)}>{format(shown)}</Text>;
};

/** Turns its content once around when it appears and each time `turn` changes. */
export const Flip = ({turn, delay = 200, children}: {turn: number; delay?: number; children: ReactNode}) => {
  const still = useStill();
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (still) {return;}
    v.setValue(0);
    const a = Animated.timing(v, {toValue: 1, duration: 1300, delay, easing: Easing.out(Easing.cubic), useNativeDriver: true, isInteraction: false});
    a.start();
    return () => a.stop();
  }, [v, turn, still, delay]);
  const move = useMemo(() => ({transform: [{perspective: 600}, {rotateY: v.interpolate({inputRange: [0, 1], outputRange: ['0deg', '360deg']})}]}), [v]);
  return <Animated.View style={!still && move}>{children}</Animated.View>;
};
/** The coin turns once when it appears and each time `turn` changes. */
export const CoinFlip = ({s, turn}: {s: number; turn: number}) => <Flip turn={turn}><Coin s={s} /></Flip>;

/**
 * A band of light that crosses a card once when it appears and each time `turn` changes. Put it first inside a card that
 * has `overflow: 'hidden'`. It ends by itself, so a card that is not being looked at costs nothing.
 */
export const Shine = ({turn, delay = 500}: {turn: number; delay?: number}) => {
  const still = useStill();
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (still) {return;}
    v.setValue(0);
    const a = Animated.timing(v, {toValue: 1, duration: 1100, delay, easing: Easing.inOut(Easing.quad), useNativeDriver: true, isInteraction: false});
    a.start();
    return () => a.stop();
  }, [v, turn, still, delay]);
  const move = useMemo(() => ({transform: [{translateX: v.interpolate({inputRange: [0, 1], outputRange: [-SHINE, size.maxWidth + SHINE]})}, {skewX: '-20deg'}]}), [v]);
  return still ? null : <Animated.View pointerEvents="none" style={[shine, glassStyles.shine, move]} />;
};
const SHINE = size.hero / 2;
const shine: ViewStyle = {position: 'absolute', left: 0, top: 0, bottom: 0, width: SHINE};

/** Half a turn forward when `on` becomes true, and back when it becomes false. For icons that look the same upside down. */
export const HalfTurn = ({on, children}: {on: boolean; children: ReactNode}) => {
  const still = useStill();
  const v = useRef(new Animated.Value(on ? 1 : 0)).current;
  useEffect(() => {
    if (still) {v.setValue(on ? 1 : 0); return;}
    const a = Animated.timing(v, {toValue: on ? 1 : 0, duration: 520, easing: Easing.out(Easing.cubic), useNativeDriver: true, isInteraction: false});
    a.start();
    return () => a.stop();
  }, [on, still, v]);
  const move = useMemo(() => ({transform: [{rotate: v.interpolate({inputRange: [0, 1], outputRange: ['0deg', '180deg']})}]}), [v]);
  return <Animated.View style={move}>{children}</Animated.View>;
};
