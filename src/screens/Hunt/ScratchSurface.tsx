import React, {ReactNode, useMemo, useRef, useState} from 'react';
import {LayoutChangeEvent, PanResponder, StyleSheet, View} from 'react-native';
import Svg, {Defs, LinearGradient, Mask, Path, Rect, Stop} from 'react-native-svg';
import {Text} from '../../components/atoms';
import {colors, gradients, radius, size, space} from '../../theme';

const BRUSH = 44;
const COLS = 8;
const ROWS = 5;
/** The rest of the cover goes away once this much of it is rubbed off. */
const ENOUGH = 0.45;

/**
 * A cover that the finger rubs off. `onStart` runs at the first touch, `onDone` once enough is gone.
 * What is below must not show the result before it is known.
 */
export const ScratchSurface = ({open, onStart, onDone, children}: {open: boolean; onStart: () => void; onDone: () => void; children: ReactNode}) => {
  const [width, setWidth] = useState(0);
  const [path, setPath] = useState('');
  const box = useRef(0);
  const seen = useRef(new Set<number>());
  const call = useRef({onStart, onDone});
  call.current = {onStart, onDone};
  const pan = useMemo(() => {
    let last = {x: 0, y: 0};
    let started = false;
    let done = false;
    const rub = (x: number, y: number) => {
      if (!box.current) {return;}
      const [cw, ch] = [box.current / COLS, size.scratchCard / ROWS];
      const reach = BRUSH / 2;
      for (let c = 0; c < COLS; c++) {
        for (let r = 0; r < ROWS; r++) {
          if (Math.abs((c + 0.5) * cw - x) < reach && Math.abs((r + 0.5) * ch - y) < reach) {seen.current.add(r * COLS + c);}
        }
      }
      if (!done && seen.current.size >= COLS * ROWS * ENOUGH) {done = true; call.current.onDone();}
    };
    let from = {x: 0, y: 0};
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponderCapture: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: e => {
        const {locationX: x, locationY: y} = e.nativeEvent;
        from = {x, y}; last = from;
        // A line of almost no length draws a round dot.
        setPath(p => `${p}M${x.toFixed(1)} ${y.toFixed(1)}l0.1 0`);
        rub(x, y);
        if (!started) {started = true; call.current.onStart();}
      },
      onPanResponderMove: (_, g) => {
        const x = from.x + g.dx;
        const y = from.y + g.dy;
        const way = Math.hypot(x - last.x, y - last.y);
        if (way < 5) {return;}
        // A fast finger skips cells, so the way between two points counts too.
        const steps = Math.ceil(way / (BRUSH / 2));
        for (let i = 1; i <= steps; i++) {rub(last.x + ((x - last.x) * i) / steps, last.y + ((y - last.y) * i) / steps);}
        last = {x, y};
        setPath(p => `${p}L${x.toFixed(1)} ${y.toFixed(1)}`);
      },
    });
  }, []);
  const onLayout = (e: LayoutChangeEvent) => {box.current = e.nativeEvent.layout.width; setWidth(e.nativeEvent.layout.width);};
  return (
    <View style={styles.box} onLayout={onLayout}>
      <View style={styles.below}>{children}</View>
      {open ? null : (
        <View testID="scratch-cover" style={StyleSheet.absoluteFill} {...pan.panHandlers}>
          <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            {width ? (
              <Svg width={width} height={size.scratchCard}>
                <Defs>
                  <LinearGradient id="cover" x1="0" y1="0" x2="1" y2="1">
                    <Stop offset="0" stopColor={gradients.copper[0]} /><Stop offset="0.55" stopColor={gradients.copper[1]} /><Stop offset="1" stopColor={gradients.copper[2]} />
                  </LinearGradient>
                  <Mask id="rubbed" x="0" y="0" width={width} height={size.scratchCard} maskUnits="userSpaceOnUse">
                    <Rect width={width} height={size.scratchCard} fill="white" />
                    {path ? <Path d={path} stroke="black" strokeWidth={BRUSH} strokeLinecap="round" strokeLinejoin="round" fill="none" /> : null}
                  </Mask>
                </Defs>
                <Rect width={width} height={size.scratchCard} fill="url(#cover)" mask="url(#rubbed)" />
              </Svg>
            ) : null}
          </View>
          {path ? null : <View pointerEvents="none" style={styles.hint}><Text variant="title" color="ink">Scratch here</Text></View>}
        </View>
      )}
    </View>
  );
};
const styles = StyleSheet.create({
  box: {height: size.scratchCard, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: colors.surfaceRaised},
  below: {...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', padding: space.md, gap: space.xs},
  hint: {...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center'},
});
