import React, {useEffect, useRef} from 'react';
import {Animated, Easing, Pressable, StyleSheet, View} from 'react-native';
import {radius, size, space} from '../../theme';
import {glassStyles, Icon, IconName, Text} from '../atoms';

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

export const BottomTabBar = ({items, active, onPress, bottomInset, visible = true}: Props) => (
  <>
  <View pointerEvents="none" style={[styles.fade, glassStyles.dockFade, {height: bottomInset + size.tabBar}]} />
  <View style={[styles.bar, glassStyles.dock, {bottom: bottomInset + space.md}]}>
    {items.map(i => {
      const on = i.key === active;
      const centre = i.key === 'Scan';
      return (
        <Pressable key={i.key} accessibilityRole="tab" accessibilityLabel={i.label} accessibilityState={{selected: on}} onPress={() => onPress(i.key)}
          style={[styles.item, centre && styles.centre, on && glassStyles.dockOn]}>
          {centre
            ? <View><Pulse run={visible} /><View style={[styles.scan, glassStyles.scan]}><Icon name={i.icon} color="ink" size={size.iconLg} /></View></View>
            : <Icon name={i.icon} color={on ? 'cream' : 'muted'} size={size.icon + space.xxs} />}
          <Text variant="dock" color={on ? 'cream' : 'muted'} numberOfLines={1}>{i.label}</Text>
          {on ? <View style={[styles.mark, glassStyles.mark]} /> : null}
        </Pressable>
      );
    })}
  </View>
  </>
);
const styles = StyleSheet.create({
  fade: {position: 'absolute', left: space.none, right: space.none, bottom: space.none},
  bar: {position: 'absolute', left: space.xl, right: space.xl, height: size.tabBar, flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.sm, borderRadius: radius.pill},
  item: {flex: 1, height: size.tabItem, borderRadius: radius.xl, alignItems: 'center', justifyContent: 'center', gap: space.xs},
  centre: {flex: 1.15, height: undefined, marginTop: -space.xxxl},
  scan: {width: size.scanButton, height: size.scanButton, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center'},
  pulse: {position: 'absolute', width: size.scanButton, height: size.scanButton, borderRadius: radius.pill},
  mark: {position: 'absolute', bottom: space.xxs, width: space.md, height: space.xxs + size.border, borderRadius: radius.pill},
});
