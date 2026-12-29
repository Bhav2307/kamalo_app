import React, {memo} from 'react';
import {ScrollView, StyleSheet, View} from 'react-native';
import {BRANDS} from '../../data/catalog';
import {Booster, Offer, Product} from '../../types/models';
import {radius, size, space} from '../../theme';
import {fmt, inr} from '../../utils/format';
import {BrandTile, Button, glassStyles, Gradient, Icon, Text, Touch} from '../atoms';
import {Card} from '../molecules';

export const OfferRow = memo(({offer: o, onPress}: {offer: Offer; onPress: (o: Offer) => void}) => (
  <Card style={styles.row}>
    <BrandTile id={o.id} />
    <View style={styles.grow}>
      <Text variant="label">{BRANDS[o.id].n}</Text>
      <Text variant="small" color="muted">Spend {inr(o.spend)} · Save {inr(o.save)}</Text>
      <Text variant="small" color="copper">Earn {fmt(o.coins)} Coins{o.partner ? ' · Sponsored' : ''}</Text>
    </View>
    <Button small label={o.cta} onPress={() => onPress(o)} />
  </Card>
));
export const OfferList = ({offers, onPress}: {offers: Offer[]; onPress: (o: Offer) => void}) => (
  <View style={styles.list}>{offers.map(o => <OfferRow key={o.id} offer={o} onPress={onPress} />)}</View>
);
export const BoosterCarousel = ({items, onPress}: {items: Booster[]; onPress: (b: Booster) => void}) => (
  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bleed} contentContainerStyle={styles.strip}>
    {items.map(b => (
      <Touch key={b.title} to={0.97} accessibilityLabel={b.title} onPress={() => onPress(b)}>
        <Gradient name="violet" decorated style={styles.booster}>
          <Text variant="h2" color="white">{b.mult}</Text>
          <Text variant="title" color="white">{b.title}</Text>
          <Text variant="small" color="white">{BRANDS[b.id].n} · spend {inr(b.spend)}, earn {fmt(b.coins)}</Text>
          <Text variant="tiny" color="white">Ends in {b.ends} {b.ends === 1 ? 'day' : 'days'}</Text>
          <Button small label={b.cta} onPress={() => onPress(b)} />
        </Gradient>
      </Touch>
    ))}
  </ScrollView>
);
export const ProductList = ({products, onPress}: {products: Product[]; onPress: (p: Product) => void}) => (
  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bleed} contentContainerStyle={styles.strip}>
    {products.map(p => (
      <Card key={p.n} style={styles.product}>
        <View style={[styles.art, glassStyles.surface]}><Icon name="box" color="copper" size={size.coinLg} /></View>
        <Text variant="bodyBold" numberOfLines={2}>{p.n}</Text>
        <Text variant="title">{inr(p.p)} <Text variant="small" color="faint">{inr(p.m)}</Text></Text>
        <Text variant="small" color="copper">+{fmt(p.c)} Coins</Text>
        <Button small label="BUY NOW" onPress={() => onPress(p)} />
      </Card>
    ))}
  </ScrollView>
);
const styles = StyleSheet.create({
  list: {gap: space.sm + space.xxs},
  row: {flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, borderRadius: radius.md},
  grow: {flex: 1},
  bleed: {marginHorizontal: -space.lg, overflow: 'visible'},
  strip: {gap: space.md, paddingHorizontal: space.lg},
  booster: {width: size.offerCard, borderRadius: radius.lg, padding: space.lg, gap: space.xs},
  product: {width: size.productCard, padding: space.md, borderRadius: radius.lg},
  art: {height: size.scratch, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center'},
});
