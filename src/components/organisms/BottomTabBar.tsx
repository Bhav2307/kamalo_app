import React, {useEffect, useMemo, useRef, useState} from 'react';
import {Animated, Easing, StyleSheet, View} from 'react-native';
import {radius, size, space} from '../../theme';
import {useStill} from '../../hooks/useStill';
import {glassStyles, Icon, IconName, Text, Touch} from '../atoms';

export interface TabItem {key: string; label: string; icon: IconName}
export interface Props {items: TabItem[]; active: string; onPress: (key: string) => void; bottomInset: number; /** False while another screen covers the tabs. */ visible?: boolean}
/** Room a tab screen leaves below its content, without the system inset. */
export const DOCK_SPACE = size.tabBar + space.xxxl + space.md;

/** The glow that spreads from the scan button. It runs on the UI thread, and only while the dock can be seen. */
const Pulse = ({run}: {run: boolean}) => {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!run) {return;}
    const a = Animated.loop(Animated.sequence([
      Animated.timing(v, {toValue: 1, duration: 2240, easing: Easing.out(Easing.ease), useNativeDriver: true}),
      Animated.delay(960),
    ]));
    a.start();
    return () => {a.stop(); v.setValue(0);};
  }, [run, v]);
  return (
    <Animated.View pointerEvents="none" style={[styles.pulse, glassStyles.pulse, {
      opacity: v.interpolate({inputRange: [0, 1], outputRange: [1, 0]}), transform: [{scale: v.interpolate({inputRange: [0, 1], outputRange: [1, 1.5]})}],
    }]} />
  );
};

/** The scan item is this much wider than the others. */
const CENTRE = 1.15;
const isCentre = (i: TabItem) => i.key === 'Scan';
const spring = (v: Animated.Value, toValue: number, damping: number, stiffness: number) =>
  Animated.spring(v, {toValue, damping, stiffness, mass: 0.8, useNativeDriver: true, isInteraction: false});

/** The icon of a tab. It lifts and grows with a small bounce when its tab opens. */
const TabIcon = ({icon, on, still}: {icon: IconName; on: boolean; still: boolean}) => {
  const v = useRef(new Animated.Value(on ? 1 : 0)).current;
  useEffect(() => {
    if (still) {v.setValue(on ? 1 : 0); return;}
    const a = spring(v, on ? 1 : 0, 10, 240);
    a.start();
    return () => a.stop();
  }, [on, still, v]);
  const move = useMemo(() => ({transform: [
    {translateY: v.interpolate({inputRange: [0, 1], outputRange: [0, -space.xxs]})},
    {scale: v.interpolate({inputRange: [0, 1], outputRange: [1, 1.14]})},
  ]}), [v]);
  return <Animated.View style={move}><Icon name={icon} color={on ? 'cream' : 'muted'} size={size.icon + space.xxs} /></Animated.View>;
};

/** The glass behind the open tab. One view slides between the tabs. `at` counts in tab widths, so a new screen width needs no new animation. */
const Highlight = ({at, width, still}: {at: number; width: number; still: boolean}) => {
  const v = useRef(new Animated.Value(at)).current;
  useEffect(() => {
    if (still) {v.setValue(at); return;}
    const a = spring(v, at, 22, 220);
    a.start();
    return () => a.stop();
  }, [at, still, v]);
  const move = useMemo(() => ({transform: [{translateX: v.interpolate({inputRange: [0, 1], outputRange: [0, width]})}]}), [v, width]);
  return (
    <Animated.View pointerEvents="none" style={[styles.slider, {width}, move]}>
      <View style={[styles.glass, glassStyles.dockOn]}><View style={[styles.mark, glassStyles.mark]} /></View>
    </Animated.View>
  );
};

export const BottomTabBar = ({items, active, onPress, bottomInset, visible = true}: Props) => {
  const still = useStill();
  const [row, setRow] = useState(0);
  const enter = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const a = spring(enter, 1, 16, 150);
    a.start();
    return () => a.stop();
  }, [enter]);
  const rise = useMemo(() => ({transform: [{translateY: enter.interpolate({inputRange: [0, 1], outputRange: [size.tabBar * 2, 0]})}]}), [enter]);

  const share = (list: TabItem[]) => list.reduce((sum, i) => sum + (isCentre(i) ? CENTRE : 1), 0);
  const index = items.findIndex(i => i.key === active);
  const slides = row > 0 && index >= 0 && !isCentre(items[index]);
  return (
    <>
      <View pointerEvents="none" style={[styles.fade, glassStyles.dockFade, {height: bottomInset + size.tabBar}]} />
      <Animated.View style={[styles.bar, glassStyles.dock, {bottom: bottomInset + space.md}, !still && rise]}>
        <View style={styles.row} onLayout={e => setRow(e.nativeEvent.layout.width)}>
          {slides ? <Highlight at={share(items.slice(0, index))} width={row / share(items)} still={still} /> : null}
          {items.map(i => {
            const on = i.key === active;
            const centre = isCentre(i);
            return (
              <Touch key={i.key} to={0.9} accessibilityRole="tab" accessibilityLabel={i.label} accessibilityState={{selected: on}} onPress={() => onPress(i.key)}
                style={[styles.item, centre && styles.centre]}>
                {centre
                  ? <View><Pulse run={visible && !still} /><View style={[styles.scan, glassStyles.scan]}><Icon name={i.icon} color="ink" size={size.iconLg} /></View></View>
                  : <TabIcon icon={i.icon} on={on} still={still} />}
                <Text variant="dock" color={on ? 'cream' : 'muted'} numberOfLines={1}>{i.label}</Text>
              </Touch>
            );
          })}
        </View>
      </Animated.View>
    </>
  );
};
const styles = StyleSheet.create({
  fade: {position: 'absolute', left: space.none, right: space.none, bottom: space.none},
  bar: {position: 'absolute', left: space.xl, right: space.xl, height: size.tabBar, paddingHorizontal: space.sm, borderRadius: radius.pill},
  row: {flex: 1, flexDirection: 'row', alignItems: 'center'},
  slider: {position: 'absolute', left: space.none, top: space.none, bottom: space.none, justifyContent: 'center'},
  glass: {height: size.tabItem, borderRadius: radius.xl, alignItems: 'center'},
  item: {flex: 1, height: size.tabItem, borderRadius: radius.xl, alignItems: 'center', justifyContent: 'center', gap: space.xs},
  centre: {flex: CENTRE, height: undefined, marginTop: -space.xxxl},
  scan: {width: size.scanButton, height: size.scanButton, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center'},
  pulse: {position: 'absolute', width: size.scanButton, height: size.scanButton, borderRadius: radius.pill},
  mark: {position: 'absolute', bottom: space.xxs, width: space.md, height: space.xxs + size.border, borderRadius: radius.pill},
});
