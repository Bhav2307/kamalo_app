import React, {memo, useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {Animated, Image, NativeScrollEvent, NativeSyntheticEvent, Pressable, ScrollView, StyleSheet, useWindowDimensions, View} from 'react-native';
import type {HeroSlide} from '../../data/catalog';
import {colors, radius, size, space} from '../../theme';
import {useStill} from '../../hooks/useStill';
import {useTranslate} from '../../hooks/language';
import {Button, glassStyles, Gradient, Text} from '../atoms';
import {BannerArt, hasBannerArt} from '../atoms/ProductArt';

const STAY = 4200;
export interface Props {slides: HeroSlide[]; onPress: (s: HeroSlide) => void; /** False while another screen covers the banner. */ visible: boolean}

/** The shape of the banners that are made for the app: 1024 by 500. Such an image is shown whole. */
const IMAGE_SHAPE = 1024 / 500;
/** The strip below an image: a small button and the space around it. */
const STRIP = size.buttonSm + 2 * space.md;
export const bannerWidth = (screen: number): number => Math.min(screen, size.maxWidth) - 2 * space.lg;
export const bannerHeight = (width: number): number => Math.round(width / IMAGE_SHAPE) + STRIP;

type Move = Animated.AnimatedInterpolation<number>;
/** An image mostly has its own words in it, so nothing is written over it but the tag. Without an image, or when it does not load, the banner is a text with a drawing. */
const Slide = memo(({slide: h, width, onPress, move}: {slide: HeroSlide; width: number; onPress: (s: HeroSlide) => void; /** The depth effect while swiping. */ move?: Move}) => {
  const t = useTranslate();
  const [broken, setBroken] = useState<string | null>(null);
  const open = () => onPress(h);
  const tag = h.tag ? <View style={styles.tag}><Text variant="dock" color="white">{h.tag}</Text></View> : null;
  const shift = move && {transform: [{translateX: move}]};
  if (h.image && h.image !== broken) {
    const image = h.image;
    return (
      <Pressable accessible={false} onPress={open} style={[styles.card, glassStyles.surface, glassStyles.solid, {minHeight: bannerHeight(width)}]}>
        <View style={{height: Math.round(width / IMAGE_SHAPE)}}>
          <Image source={{uri: image}} style={styles.image} resizeMode="cover" accessibilityLabel={h.h} onError={() => setBroken(image)} />
          {tag ? <View style={[styles.corner, styles.dark]}>{tag}</View> : null}
        </View>
        <View style={styles.footer}>
          <View style={styles.grow}>
            {h.eb ? <Text variant="tiny" color="copperHi" numberOfLines={1}>{h.eb.toUpperCase()}</Text> : null}
            {h.h ? <Text variant="label" numberOfLines={1}>{h.h}</Text> : null}
            {h.p ? <Text variant="small" color="muted" numberOfLines={2}>{h.p}</Text> : null}
          </View>
          <Button small label={h.cta} onPress={open} />
        </View>
      </Pressable>
    );
  }
  const title = t(h.h);
  const art = hasBannerArt(h.art);
  return (
    <Pressable accessible={false} onPress={open} style={styles.fill}>
      <Gradient name={h.g} decorated style={[styles.hero, {minHeight: bannerHeight(width)}]}>
        {art ? (
          <>
            <View style={styles.glow} />
            <Animated.View pointerEvents="none" style={[styles.art, shift]}><BannerArt art={h.art!} s={size.bannerArt} /></Animated.View>
          </>
        ) : null}
        <View style={styles.between}><Text variant="eyebrow" color="white" style={styles.grow}>{h.eb.toUpperCase()}</Text>{tag}</View>
        <View style={[styles.words, art && styles.beside]}>
          {/* A translation has its own line breaks. */}
          <Text raw variant="h2" color="white">{title === h.h ? h.lines ?? h.h : title}</Text>
          {h.p ? <Text color="white">{h.p}</Text> : null}
        </View>
        <Button small label={h.cta} onPress={open} style={styles.start} />
      </Gradient>
    </Pressable>
  );
});

/**
 * Banners to swipe through, which also move by themselves. The slides, their depth effect and the dots follow the scroll
 * position on the UI thread, so nothing renders while they move. A copy of the first slide at the end makes it a round.
 */
export const HeroCarousel = memo(({slides, onPress, visible}: Props) => {
  const win = useWindowDimensions();
  const still = useStill();
  const width = bannerWidth(win.width);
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
              <Slide slide={h} width={width} onPress={onPress} move={still ? undefined : near(i, space.xxxl * 2, 0, -space.xxxl * 2)} />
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
  fill: {flex: 1},
  grow: {flex: 1},
  card: {flex: 1, borderRadius: radius.lg, overflow: 'hidden'},
  image: {width: '100%', height: '100%'},
  corner: {position: 'absolute', top: space.md, right: space.md, borderRadius: radius.pill},
  dark: {backgroundColor: colors.overlay},
  footer: {flexGrow: 1, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.sm},
  hero: {flex: 1, borderRadius: radius.lg, padding: space.lg, gap: space.sm, overflow: 'hidden'},
  between: {flexDirection: 'row', justifyContent: 'space-between', gap: space.sm},
  words: {flexGrow: 1, gap: space.xs},
  /** Leaves room for the drawing. */
  beside: {paddingRight: size.bannerArt - space.lg},
  art: {position: 'absolute', right: space.sm, bottom: space.sm},
  /** A soft light behind the drawing. */
  glow: {position: 'absolute', right: -space.xxxl, bottom: -space.xxxl, width: size.bannerArt + 2 * space.xxxl, height: size.bannerArt + 2 * space.xxxl, borderRadius: radius.pill, backgroundColor: colors.tag},
  start: {alignSelf: 'flex-start'},
  tag: {backgroundColor: colors.tag, borderRadius: radius.pill, paddingHorizontal: space.sm + space.xxs, justifyContent: 'center'},
  dots: {flexDirection: 'row', justifyContent: 'center', gap: space.xs},
  dot: {width: size.dotLine, height: space.xs, borderRadius: radius.pill, backgroundColor: colors.dotOff},
});
