import React, {ReactNode, useState} from 'react';
import {Image, StyleProp, StyleSheet, View, ViewStyle} from 'react-native';
import {glassStyles, Icon, IconName, Text} from '../atoms';
import {ProductArt} from '../atoms/ProductArt';
import {colors, radius, size, space, TextVariant} from '../../theme';
import {money} from '../../utils/format';

export interface Picture {/** A signed link, which expires after an hour. */ image?: string | null; /** The server's name of a drawing. */ art?: string}

export const PhotoTag = ({label, icon, gold}: {label: string; icon?: IconName; gold?: boolean}) => (
  <View style={[styles.tag, gold ? glassStyles.lens : styles.dark]}>
    {icon ? <Icon name={icon} color="white" size={size.iconSm} /> : null}
    <Text variant="buttonSm" color={gold ? 'ink' : 'white'}>{label}</Text>
  </View>
);

/** A light panel, because product photos mostly have a white background. Without a photo, or when its link does not work, it shows a drawing. `children` are tags at its top. */
export const ProductPhoto = ({image, art, name, height, tight, style, children}: Picture & {name: string; height: number; /** A low photo starts under its tags. */ tight?: boolean; style?: StyleProp<ViewStyle>; children?: ReactNode}) => {
  const [broken, setBroken] = useState<string | null>(null);
  const shown = !!image && image !== broken;
  const top = tight ? space.xxxl + space.sm : space.sm;
  return (
    <View style={[styles.photo, shown ? styles.white : glassStyles.photo, {height, paddingTop: top}, style]}>
      {shown ? <Image source={{uri: image}} style={styles.image} resizeMode="contain" accessibilityLabel={name} onError={() => setBroken(image)} /> : <ProductArt art={art} s={height - top - space.sm} />}
      {children ? <View style={styles.tags}>{children}</View> : null}
    </View>
  );
};

/** What the user pays now, next to the higher price it replaces. */
export const PriceLine = ({price, was, variant = 'h3'}: {price: number; was: number; variant?: TextVariant}) => (
  <View style={styles.price}>
    <Text variant={variant} color="copperHi">{money(price)}</Text>
    {was > price ? <Text color="faint" style={styles.was}>{money(was)}</Text> : null}
  </View>
);
const styles = StyleSheet.create({
  photo: {alignItems: 'center', justifyContent: 'center', paddingBottom: space.sm, overflow: 'hidden'},
  white: {backgroundColor: colors.white},
  image: {width: '100%', height: '100%'},
  tags: {position: 'absolute', top: space.sm, left: space.sm, right: space.sm, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: space.xs},
  tag: {flexDirection: 'row', alignItems: 'center', gap: space.xs, borderRadius: radius.pill, paddingHorizontal: space.md, paddingVertical: space.xs},
  dark: {backgroundColor: colors.bg},
  price: {flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: space.sm},
  was: {textDecorationLine: 'line-through'},
});
