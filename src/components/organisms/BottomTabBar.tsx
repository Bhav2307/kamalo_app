import React from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {colors, radius, size, space} from '../../theme';
import {Gradient, Icon, IconName, Text} from '../atoms';

export interface TabItem {key: string; label: string; icon: IconName}
export interface Props {items: TabItem[]; active: string; onPress: (key: string) => void; bottomInset: number}

export const BottomTabBar = ({items, active, onPress, bottomInset}: Props) => (
  <View style={[styles.bar, {paddingBottom: bottomInset}]}>
    {items.map(i => {
      const on = i.key === active;
      const centre = i.key === 'Scan';
      return (
        <Pressable key={i.key} accessibilityRole="tab" accessibilityLabel={i.label} accessibilityState={{selected: on}} onPress={() => onPress(i.key)} style={styles.item}>
          {centre
            ? <Gradient name="copper" style={styles.scan}><Icon name={i.icon} color="ink" size={size.iconLg} /></Gradient>
            : <Icon name={i.icon} color={on ? 'copperHi' : 'faint'} />}
          <Text variant="tiny" color={on ? 'copperHi' : 'muted'}>{i.label}</Text>
        </Pressable>
      );
    })}
  </View>
);
const styles = StyleSheet.create({
  bar: {flexDirection: 'row', backgroundColor: colors.surface, borderTopWidth: size.border, borderTopColor: colors.lineStrong},
  item: {flex: 1, height: size.tabBar, alignItems: 'center', justifyContent: 'center', gap: space.xxs},
  scan: {width: size.scanButton, height: size.scanButton, borderRadius: radius.pill, marginTop: -space.xxxl, alignItems: 'center', justifyContent: 'center'},
});
