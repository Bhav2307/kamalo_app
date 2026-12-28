import React from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {colors, radius, size, space} from '../../theme';
import {Coin, glassStyles, Icon, IconName, Text} from '../atoms';

export interface Props {
  coins: string; value: string; tier: string; unread: boolean;
  onSearch: () => void; onNotifications: () => void; onProfile: () => void; onCoins: () => void; onTier: () => void;
}
const Round = ({name, label, onPress, dot}: {name: IconName; label: string; onPress: () => void; dot?: boolean}) => (
  <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={[styles.round, glassStyles.surface]}>
    <Icon name={name} size={size.icon - space.xxs} />
    {dot ? <View style={styles.dot} /> : null}
  </Pressable>
);
export const Header = (p: Props) => (
  <View style={styles.wrap}>
    <View style={styles.row}>
      <Coin s={size.iconBox} />
      <Text variant="h2" style={styles.grow}>KAMAL<Text variant="h2" color="copperHi">O</Text></Text>
      <Round name="search" label="Search" onPress={p.onSearch} />
      <Round name="bell" label="Notifications" onPress={p.onNotifications} dot={p.unread} />
      <Round name="user" label="Profile" onPress={p.onProfile} />
    </View>
    <View style={styles.row}>
      <Pressable accessibilityRole="button" accessibilityLabel="Your Coins" onPress={p.onCoins} style={[styles.pill, glassStyles.surface, styles.coinPill]}>
        <Coin /><Text variant="title">{p.coins}</Text><Text variant="small" color="muted">Coins <Text variant="small" color="copperHi">· {p.value}</Text></Text>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="Silver progress" onPress={p.onTier} style={styles.pill}>
        <View style={styles.medal} /><Text variant="chip">{p.tier}</Text>
      </Pressable>
    </View>
  </View>
);
const styles = StyleSheet.create({
  wrap: {paddingHorizontal: space.lg, paddingVertical: space.sm, gap: space.sm},
  row: {flexDirection: 'row', alignItems: 'center', gap: space.sm},
  grow: {flex: 1},
  round: {width: size.chip, height: size.chip, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center'},
  dot: {position: 'absolute', top: space.sm, right: space.sm, width: size.dot, height: size.dot, borderRadius: radius.pill, backgroundColor: colors.bad},
  pill: {flexDirection: 'row', alignItems: 'center', gap: space.sm, height: size.chip, paddingHorizontal: space.md, borderRadius: radius.pill, borderWidth: size.border, borderColor: colors.lineStrong},
  coinPill: {borderColor: colors.copperLo, paddingLeft: space.xs + space.xxs},
  medal: {width: size.iconSm, height: size.iconSm, borderRadius: radius.pill, backgroundColor: colors.muted},
});
