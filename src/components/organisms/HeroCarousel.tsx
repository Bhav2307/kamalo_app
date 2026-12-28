import React, {memo, useCallback, useEffect, useMemo, useRef} from 'react';
import {Animated, NativeScrollEvent, NativeSyntheticEvent, Pressable, ScrollView, StyleSheet, useWindowDimensions, View} from 'react-native';
import type {HeroSlide} from '../../data/catalog';
import {colors, radius, size, space} from '../../theme';
import {useStill} from '../../hooks/useStill';
import {Button, glassStyles, Gradient, Text} from '../atoms';

const STAY = 4200;
export interface Props {slides: HeroSlide[]; onPress: (s: HeroSlide) => void; /** False while another screen covers the banner. */ visible: boolean}

/**
 * Banners to swipe through, which also move by themselves. The slides, their depth effect and the dots follow the scroll
 * position on the UI thread, so nothing renders while they move. A copy of the first slide at the end makes it a round.
 */
export const HeroCarousel = memo(({slides, onPress, visible}: Props) => {
  const win = useWindowDimensions();
  const still = useStill();
  const width = Math.min(win.width, size.maxWidth) - 2 * space.lg;
  const step = width + space.md;
  const n = slides.length;
  const x = useRef(new Animated.Value(0)).current;
  const list = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const page = useRef(0);
  const timer = useRef<ReturnType<typeof setInterval>>(undefined);

  const show = useCallback((to: number, animated = true) => {page.current = to; list.current?.scrollTo({x: to * step, animated});}, [step]);
  const pause = useCallback(() => clearInterval(timer.current), []);
  const play = useCallback(() => {
    pause();
    if (!visible || still || n < 2) {return;}
    timer.current = setInterval(() => {
      if (page.current >= n) {show(0, false);}
      show(page.current + 1);
    }, STAY);
  }, [visible, still, n, show, pause]);
  useEffect(() => {play(); return pause;}, [play, pause]);
  const settle = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    page.current = Math.round(e.nativeEvent.contentOffset.x / step);
    if (n > 1 && page.current >= n) {show(0, false);}
  };

  const onScroll = useMemo(() => Animated.event([{nativeEvent: {contentOffset: {x}}}], {useNativeDriver: true}), [x]);
  const near = useCallback((i: number, side: number, middle: number, other = side) =>
    x.interpolate({inputRange: [(i - 1) * step, i * step, (i + 1) * step], outputRange: [side, middle, other], extrapolate: 'clamp'}), [x, step]);
  const dot = (i: number) => (i > 0 || n < 2 ? near(i, 0, 1)
    : x.interpolate({inputRange: n > 2 ? [0, step, (n - 1) * step, n * step] : [0, step, 2 * step], outputRange: n > 2 ? [1, 0, 0, 1] : [1, 0, 1], extrapolate: 'clamp'}));

  return (
    <View style={styles.gap}>
      <Animated.ScrollView ref={list} horizontal showsHorizontalScrollIndicator={false} style={styles.bleed} contentContainerStyle={styles.strip}
        snapToInterval={step} decelerationRate="fast" disableIntervalMomentum scrollEventThrottle={16} onScroll={onScroll}
        onScrollBeginDrag={pause} onScrollEndDrag={play} onMomentumScrollEnd={settle}>
        {(n > 1 ? [...slides, slides[0]] : slides).map((h, i) => {
          const copy = i === n;
          return (
            <Animated.View key={copy ? 'copy' : h.k} accessibilityElementsHidden={copy} importantForAccessibility={copy ? 'no-hide-descendants' : 'auto'}
              style={[{width}, !still && {transform: [{scale: near(i, 0.93, 1)}]}]}>
              <Gradient name={h.g} decorated style={styles.hero}>
                <View style={styles.between}><Text variant="eyebrow" color="white">{h.eb.toUpperCase()}</Text>{h.tag ? <View style={styles.tag}><Text variant="dock" color="white">{h.tag}</Text></View> : null}</View>
                <Animated.View style={[styles.gap, !still && {transform: [{translateX: near(i, space.xxxl * 2, 0, -space.xxxl * 2)}]}]}>
                  <Text variant="h2" color="white">{h.h}</Text>
                  <Text color="white">{h.p}</Text>
                </Animated.View>
                <Button small label={`${h.cta} →`} onPress={() => onPress(h)} style={styles.start} />
              </Gradient>
            </Animated.View>
          );
        })}
      </Animated.ScrollView>
      <View style={styles.dots}>
        {slides.map((h, i) => (
          <Pressable key={h.k} accessibilityRole="button" accessibilityLabel={`Banner ${i + 1}`} hitSlop={space.md} onPress={() => {show(i); play();}} style={styles.dot}>
            <Animated.View style={[styles.dot, glassStyles.lens, {opacity: dot(i)}]} />
          </Pressable>
        ))}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  gap: {gap: space.sm},
  bleed: {marginHorizontal: -space.lg, overflow: 'visible'},
  strip: {gap: space.md, paddingHorizontal: space.lg},
  hero: {flex: 1, borderRadius: radius.lg, padding: space.lg, gap: space.sm, minHeight: size.hero, overflow: 'hidden'},
  between: {flexDirection: 'row', justifyContent: 'space-between'},
  start: {alignSelf: 'flex-start'},
  tag: {backgroundColor: colors.tag, borderRadius: radius.pill, paddingHorizontal: space.sm + space.xxs, justifyContent: 'center'},
  dots: {flexDirection: 'row', justifyContent: 'center', gap: space.xs},
  dot: {width: size.dotLine, height: space.xs, borderRadius: radius.pill, backgroundColor: colors.dotOff},
});
