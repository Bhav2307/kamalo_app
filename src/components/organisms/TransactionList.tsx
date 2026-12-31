import React, {memo} from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {Transaction, TxStatus} from '../../types/models';
import {size, space, Tone} from '../../theme';
import {fmt, fmtDateTime, money, paidTotal} from '../../utils/format';
import {isConfirming} from '../../features/orders/selectors';
import {Badge, BrandTile, IconBox, Text} from '../atoms';
import {Card} from '../molecules';

const statusLabel: Record<TxStatus, [string, Tone]> = {
  success: ['Success', 'good'], refund_pending: ['Refund pending', 'warn'], refunded: ['Refunded', 'sky'], failed: ['Failed', 'bad'], checking: ['Confirming', 'warn'],
};
/** A paid recharge or bill is only a success once the operator says so. */
export const statusOf = (t: Transaction): [string, Tone] =>
  isConfirming(t) ? statusLabel.checking
    // The server says refunded as soon as it has started the refund of a trip.
    : t.kind === 'travel' && t.status === 'refunded' ? ['Refund started', 'sky'] : t.status === 'success' && t.provider === 'failed' ? statusLabel.refund_pending : statusLabel[t.status];
export const TransactionRow = memo(({item: t, onPress}: {item: Transaction; onPress: (id: string) => void}) => (
  <Pressable accessibilityRole="button" accessibilityLabel={t.title} onPress={() => onPress(t.id)}>
    <Card style={styles.row}>
      {t.kind === 'travel' ? <IconBox name="plane" tone="sky" s={size.tile} /> : <BrandTile id={t.brand} s={size.tile} />}
      <View style={styles.grow}>
        <Text variant="label" numberOfLines={1}>{t.title}</Text>
        <Text variant="small" color="muted">{fmtDateTime(t.ts)} · {t.method}</Text>
        <View style={styles.tags}>
          <Badge label={statusOf(t)[0]} tone={statusOf(t)[1]} />
          {t.status === 'success' && t.coins ? <Text variant="small" color="copper">+{fmt(t.coins)} Coins</Text> : null}
        </View>
      </View>
      <Text variant="title" style={styles.amount}>{money(paidTotal(t))}</Text>
    </Card>
  </Pressable>
));
/** For a few rows inside a page. A whole page of them uses ListLayout with TransactionRow. */
export const TransactionList = ({items, onPress}: {items: Transaction[]; onPress: (id: string) => void}) => (
  <View style={styles.list}>{items.map(t => <TransactionRow key={t.id} item={t} onPress={onPress} />)}</View>
);
const styles = StyleSheet.create({
  list: {gap: space.md},
  row: {flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md},
  grow: {flex: 1, gap: size.border},
  amount: {alignSelf: 'flex-start'},
  tags: {flexDirection: 'row', alignItems: 'center', gap: space.sm},
});
