import React, {useCallback, useEffect, useRef, useState} from 'react';
import {StyleSheet, View} from 'react-native';
import {useFocusEffect} from '@react-navigation/native';
import {glassStyles, Text} from '../../components/atoms';
import {PhotoTag, PriceLine, ProductPhoto} from '../../components/molecules/ProductPhoto';
import type {Launch} from '../../features/launch/types';
import {radius, space, TextVariant} from '../../theme';
import {days, fmtDateTime, fmtTime} from '../../utils/format';

const two = (n: number) => String(n).padStart(2, '0');
/** What the boxes of the countdown hold. */
export const timeParts = (seconds: number): [string, string][] => [
  [String(Math.floor(seconds / 86400)), 'Days'], [two(Math.floor((seconds % 86400) / 3600)), 'Hours'], [two(Math.floor((seconds % 3600) / 60)), 'Min'], [two(seconds % 60), 'Sec'],
];

/** The offer and the time, short enough to sit on the photo. */
export const offerTag = ({status, maxPct, me}: Launch): string | null =>
  me.spin && !me.discountUsed && status === 'live' ? `You won ${me.spin}% off` : (status === 'live' || status === 'upcoming') && maxPct ? `Up to ${maxPct}% off` : null;
export const timeTag = ({status, startsAt, endsAt}: Launch, now: number): string => {
  if (status === 'upcoming') {return `Starts ${fmtDateTime(startsAt)}`;}
  if (status !== 'live') {return status === 'drawn' ? 'Winners announced' : 'Ended';}
  const left = Math.floor((endsAt - now) / 86400000);
  return left ? `Ends in ${days(left)}` : `Ends at ${fmtTime(endsAt)}`;
};

/** The server needs a moment to move the launch on. */
const AFTER_END_MS = 1000;
/** Counts in the time of the server. Only these boxes are drawn every second. */
export const LaunchClock = ({till, skew, label, onEnd}: {till: number; skew: number; label: string; onEnd: () => void}) => {
  const secondsLeft = useCallback(() => Math.max(0, Math.ceil((till - Date.now() - skew) / 1000)), [till, skew]);
  const [left, setLeft] = useState(secondsLeft);
  const end = useRef(onEnd);
  useEffect(() => {end.current = onEnd;});
  useFocusEffect(useCallback(() => {
    const tick = () => setLeft(secondsLeft());
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [secondsLeft]));
  const over = left === 0;
  useEffect(() => {
    if (!over) {return;}
    const timer = setTimeout(() => end.current(), AFTER_END_MS);
    return () => clearTimeout(timer);
  }, [over]);
  return (
    <View style={styles.clock}>
      <Text variant="small" color="muted">{label}</Text>
      <View style={styles.cells}>
        {timeParts(left).map(([n, unit]) => (
          <View key={unit} style={[styles.cell, glassStyles.surface]}><Text variant="stat" color="amber">{n}</Text><Text variant="tiny" color="muted">{unit}</Text></View>
        ))}
      </View>
    </View>
  );
};

export const LaunchPhoto = ({launch: l, height, time}: {launch: Launch; height: number; /** Shown on the right. */ time?: string}) => {
  const offer = offerTag(l);
  const {image, art, name} = l.product;
  return <ProductPhoto image={image} art={art} name={name} height={height} tight={!!time}>{offer ? <PhotoTag gold label={offer} /> : <View />}{time ? <PhotoTag icon="clock" label={time} /> : null}</ProductPhoto>;
};
export const LaunchPrice = ({launch: {product: p, me}, hidden, variant}: {launch: Launch; /** The wheel is still turning to the new price. */ hidden?: boolean; variant?: TextVariant}) => {
  const price = hidden ? p.price : me.price;
  return <PriceLine price={price} was={price < p.price ? p.price : p.oldPrice} variant={variant} />;
};
const styles = StyleSheet.create({
  clock: {gap: space.xs},
  cells: {flexDirection: 'row', gap: space.sm},
  cell: {flex: 1, alignItems: 'center', borderRadius: radius.sm, paddingVertical: space.sm},
});
