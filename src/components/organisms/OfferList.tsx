import React, {memo} from 'react';
import {ScrollView, StyleSheet, View} from 'react-native';
import {BRANDS} from '../../data/catalog';
import {Booster, Offer, Product} from '../../types/models';
import {radius, size, space} from '../../theme';
import {fmt, inr, percentOff} from '../../utils/format';
import {BrandTile, Button, Coin, Gradient, Text, Touch} from '../atoms';
import {Card} from '../molecules';
import {PhotoTag, PriceLine, ProductPhoto} from '../molecules/ProductPhoto';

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
    {products.map(p => {
      const off = percentOff(p);
      return (
        <Card key={p.id ?? p.n} style={styles.product}>
          <Touch to={0.97} accessibilityLabel={p.n} onPress={() => onPress(p)}>
            <ProductPhoto image={p.image} art={p.art} name={p.n} height={size.productPhoto} tight={off > 0}>{off ? <PhotoTag gold label={`${off}% off`} /> : null}</ProductPhoto>
          </Touch>
          <View style={styles.info}>
            <Text variant="label" numberOfLines={2}>{p.n}</Text>
            <PriceLine price={p.p} was={p.m} />
            <View style={styles.coins}><Coin s={size.iconSm} /><Text variant="small" color="copper">+{fmt(p.c)} Coins</Text></View>
            <Button small style={styles.buy} label="BUY NOW" onPress={() => onPress(p)} />
          </View>
        </Card>
      );
    })}
  </ScrollView>
);
const styles = StyleSheet.create({
  list: {gap: space.sm + space.xxs},
  row: {flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, borderRadius: radius.md},
  grow: {flex: 1},
  bleed: {marginHorizontal: -space.lg, overflow: 'visible'},
  strip: {gap: space.md, paddingHorizontal: space.lg},
  booster: {width: size.offerCard, borderRadius: radius.lg, padding: space.lg, gap: space.xs},
  product: {width: size.productCard, padding: space.none, gap: space.none, borderRadius: radius.lg, overflow: 'hidden'},
  info: {flexGrow: 1, padding: space.md, gap: space.xs},
  coins: {flexDirection: 'row', alignItems: 'center', gap: space.xs},
  /** At the bottom of every card, however long its name is. */
  buy: {marginTop: 'auto', paddingTop: space.xs},
});
