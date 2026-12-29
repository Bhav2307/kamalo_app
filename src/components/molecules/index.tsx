import React, {memo, ReactNode, useEffect, useMemo, useRef, useState} from 'react';
import {Animated, Easing, Pressable, ScrollView, StyleProp, StyleSheet, TextInput, TextInputProps, View, ViewStyle} from 'react-native';
import {colors, families, font, GradientName, radius, size, space, Tone} from '../../theme';
import {useTranslate} from '../../hooks/language';
import {useStill} from '../../hooks/useStill';
import {Button, Chip, CountUp, glassStyles, Gradient, Icon, IconBox, IconName, Input, Text, Toggle, Touch} from '../atoms';
import type {TextColor} from '../atoms/Text';
import type {InputProps} from '../atoms/Input';

export const Card = ({children, style, onPress}: {children: ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void}) => {
  // The caller's style comes last, so a warning border still shows on glass.
  const look = [styles.card, glassStyles.surface, style];
  return onPress
    ? <Pressable accessibilityRole="button" onPress={onPress} style={look}>{children}</Pressable>
    : <View style={look}>{children}</View>;
};

/** One row of a long card. Together the rows of a list look like one Card, and each can be drawn on its own. */
export const CardRow = ({first, last, children}: {first: boolean; last: boolean; children: ReactNode}) => (
  <View style={[styles.cardRow, glassStyles.row, first && styles.cardTop, last && styles.cardEnd]}>{children}</View>
);

export const Section = ({title, action, onAction, children}: {title?: string; action?: string; onAction?: () => void; children: ReactNode}) => (
  <View style={styles.section}>
    {title ? (
      <View style={styles.between}>
        <Text variant="h3">{title}</Text>
        {action && onAction ? <Button variant="link" label={action} onPress={onAction} /> : null}
      </View>
    ) : null}
    {children}
  </View>
);

export const Band = ({g, eyebrow, title, format = String, text, children}: {g: GradientName; eyebrow: string; /** A number counts up to its value. */ title: string | number; /** How a number is written. */ format?: (n: number) => string; text?: string; children?: ReactNode}) => (
  <Gradient name={g} decorated style={styles.band}>
    <Text variant="eyebrow" color="white">{eyebrow.toUpperCase()}</Text>
    {typeof title === 'number' ? <CountUp variant="h2" color="white" value={title} format={format} /> : <Text variant="h2" color="white">{title}</Text>}
    {text ? <Text color="white">{text}</Text> : null}
    {children}
  </Gradient>
);

export const Row = ({label, value, tone = 'text'}: {label: string; value: string; tone?: TextColor}) => (
  <View style={styles.kv}><Text color="muted">{label}</Text><Text variant="bodyBold" color={tone} style={styles.right}>{value}</Text></View>
);

export interface ListItemProps {
  title: string; sub?: string; icon?: IconName; tone?: Tone; left?: ReactNode; right?: ReactNode; toggle?: boolean; onPress?: () => void;
  /** The title is a short call to action, such as USE NOW. */ accent?: boolean;
  /** The row gives way under the finger. */ springy?: boolean;
}
export const ListItem = ({springy, ...item}: ListItemProps) => {
  const {title, onPress} = item;
  const t = useTranslate();
  const press = {accessibilityRole: 'button', accessibilityLabel: t(title), onPress, disabled: !onPress, style: styles.item} as const;
  return springy ? <Touch to={0.97} {...press}><ItemBody {...item} /></Touch> : <Pressable {...press}><ItemBody {...item} /></Pressable>;
};
const ItemBody = ({title, sub, icon, tone = 'copper', left, right, toggle, onPress, accent}: Omit<ListItemProps, 'springy'>) => (
  <>
    {left ?? (icon ? <IconBox name={icon} tone={tone} /> : null)}
    <View style={styles.grow}>
      {accent ? <Text variant="eyebrow" color="copperHi">{title}</Text> : <Text variant="bodyBold">{title}</Text>}
      {sub ? <Text variant="small" color="muted">{sub}</Text> : null}
    </View>
    {right ?? (toggle !== undefined ? <View pointerEvents="none"><Toggle on={toggle} /></View> : onPress ? <Icon name="right" color="faint" size={size.iconSm} /> : null)}
  </>
);

export const Stat = ({label, value, format = String, tone = 'text', plain}: {label: string; /** A number counts up to its value. */ value: string | number; /** How a number is written. */ format?: (n: number) => string; tone?: TextColor; /** Only an outline, for use inside a card. */ plain?: boolean}) => (
  <View style={[styles.stat, !plain && glassStyles.surface]}>
    <Text variant="small" color="muted">{label}</Text>
    {typeof value === 'number' ? <CountUp variant="stat" color={tone} value={value} format={format} /> : <Text variant="stat" color={tone}>{value}</Text>}
  </View>
);
export const StatRow = ({children}: {children: ReactNode}) => <View style={styles.statRow}>{children}</View>;

export const FormField = ({label, error, ...input}: {label: string; error?: string | null} & InputProps) => (
  <View style={styles.field}>
    <Text variant="small" color="muted">{label}</Text>
    <Input accessibilityLabel={label} invalid={!!error} {...input} />
    {error ? <Text variant="small" color="bad">{error}</Text> : null}
  </View>
);

export const SearchBar = ({placeholder, ...props}: TextInputProps) => {
  const t = useTranslate();
  return (
    <View style={[styles.search, glassStyles.surface]}>
      <Icon name="search" color="muted" />
      <TextInput placeholderTextColor={colors.muted} style={styles.searchInput} {...props} placeholder={placeholder && t(placeholder)} />
    </View>
  );
};

/** A chip whose copper glass fades in on the UI thread when it is picked. Only the chips that change are drawn again. */
const LiveChip = memo(({label, on, onChange}: {label: string; on: boolean; onChange: (v: string) => void}) => {
  const still = useStill();
  const v = useRef(new Animated.Value(on ? 1 : 0)).current;
  useEffect(() => {
    if (still) {v.setValue(on ? 1 : 0); return;}
    const a = Animated.timing(v, {toValue: on ? 1 : 0, duration: 200, easing: Easing.out(Easing.quad), useNativeDriver: true, isInteraction: false});
    a.start();
    return () => a.stop();
  }, [on, still, v]);
  return (
    <Touch to={0.92} accessibilityState={{selected: on}} onPress={() => onChange(label)} style={[styles.liveChip, glassStyles.surface]}>
      <Animated.View pointerEvents="none" style={[styles.chipLens, glassStyles.lens, {opacity: v}]} />
      <Text variant="chip" color={on ? 'ink' : 'soft'}>{label}</Text>
    </Touch>
  );
});

export const ChipRow = ({options, value, onChange, scroll = true, live}: {options: string[]; value: string; onChange: (v: string) => void; scroll?: boolean; /** Animates the pick. Pass an `onChange` that stays the same. */ live?: boolean}) => {
  const chips = options.map(o => (live
    ? <LiveChip key={o} label={o} on={o === value} onChange={onChange} />
    : <Chip key={o} label={o} on={o === value} onPress={() => onChange(o)} />));
  return scroll
    ? <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bleed} contentContainerStyle={[styles.chips, styles.bleedIn]}>{chips}</ScrollView>
    : <View style={[styles.chips, styles.wrap]}>{chips}</View>;
};

/** The glass behind the picked segment. One view slides between the segments. `at` counts in segments. */
const SegmentLens = ({at, width}: {at: number; width: number}) => {
  const still = useStill();
  const v = useRef(new Animated.Value(at)).current;
  useEffect(() => {
    if (still) {v.setValue(at); return;}
    const a = Animated.spring(v, {toValue: at, damping: 22, stiffness: 260, mass: 0.8, useNativeDriver: true, isInteraction: false});
    a.start();
    return () => a.stop();
  }, [at, still, v]);
  const move = useMemo(() => ({transform: [{translateX: v.interpolate({inputRange: [0, 1], outputRange: [0, width]})}]}), [v, width]);
  return <Animated.View pointerEvents="none" style={[styles.segLens, glassStyles.lens, {width}, move]} />;
};

export const Segmented = ({options, value, onChange, slide}: {options: string[]; value: string; onChange: (v: string) => void; /** The glass slides to the new pick. */ slide?: boolean}) => {
  const [row, setRow] = useState(0);
  const at = options.indexOf(value);
  // Until the row is measured, the picked segment draws the glass itself, so the first frame is complete.
  const slides = !!slide && row > 0 && at >= 0;
  return (
    <View style={styles.segment} onLayout={slide ? e => setRow(e.nativeEvent.layout.width - 2 * (size.border + space.xs)) : undefined}>
      {slides ? <SegmentLens at={at} width={row / options.length} /> : null}
      {options.map(o => (
        <Pressable key={o} accessibilityRole="tab" accessibilityState={{selected: o === value}} onPress={() => onChange(o)} style={[styles.segItem, !slides && o === value && glassStyles.lens]}>
          <Text variant="button" color={o === value ? 'ink' : 'soft'}>{o}</Text>
        </Pressable>
      ))}
    </View>
  );
};

export const EmptyState = ({text, action, onAction}: {text: string; action?: string; onAction?: () => void}) => (
  <View style={styles.empty}>
    <Icon name="box" color="faint" size={size.iconBox} />
    <Text color="muted" center>{text}</Text>
    {action && onAction ? <Button small label={action} onPress={onAction} /> : null}
  </View>
);
export const ErrorState = ({title, text, onRetry}: {title: string; text: string; onRetry: () => void}) => (
  <Card style={styles.error}>
    <IconBox name="wifi" tone="rose" />
    <View style={styles.grow}><Text variant="bodyBold">{title}</Text><Text variant="small" color="muted">{text}</Text></View>
    <Button small label="Retry" onPress={onRetry} />
  </Card>
);
export const Skeleton = ({height = size.iconBox}: {height?: number}) => {
  const o = useRef(new Animated.Value(0.4)).current;
  useEffect(() => {
    const a = Animated.loop(Animated.sequence([
      Animated.timing(o, {toValue: 1, duration: 600, useNativeDriver: true}),
      Animated.timing(o, {toValue: 0.4, duration: 600, useNativeDriver: true}),
    ]));
    a.start();
    return () => a.stop();
  }, [o]);
  return <Animated.View style={[styles.skeleton, {height, opacity: o}]} />;
};

/** One line of news that keeps passing by. The items are shown twice, so the end meets the start. */
export const Ticker = memo(({items, visible}: {items: string[]; visible: boolean}) => {
  const still = useStill();
  const x = useRef(new Animated.Value(0)).current;
  const [width, setWidth] = useState(0);
  const run = visible && !still && width > 0;
  useEffect(() => {
    if (!run) {return;}
    x.setValue(0);
    const a = Animated.loop(Animated.timing(x, {toValue: -width, duration: width * 32, easing: Easing.linear, useNativeDriver: true, isInteraction: false}));
    a.start();
    return () => a.stop();
  }, [run, width, x]);
  const row = (copy: boolean) => (
    <View key={copy ? 'copy' : 'row'} onLayout={copy ? undefined : e => setWidth(Math.round(e.nativeEvent.layout.width))} style={styles.news}
      accessibilityElementsHidden={copy} importantForAccessibility={copy ? 'no-hide-descendants' : 'auto'}>
      {items.map(i => <Text key={i} variant="small" color="soft"><Text variant="small" color="copperDot">● </Text>{i}</Text>)}
    </View>
  );
  return (
    <ScrollView horizontal scrollEnabled={still} showsHorizontalScrollIndicator={false} style={styles.bleed}>
      <Animated.View style={[styles.newsRow, {transform: [{translateX: x}]}]}>{row(false)}{still ? null : row(true)}</Animated.View>
    </ScrollView>
  );
});

export const PinPad = ({length, value, onChange, onSubmit}: {length: number; value: string; onChange: (v: string) => void; onSubmit: () => void}) => (
  <View>
    <View style={styles.dots}>{Array.from({length}, (_, i) => <View key={i} style={[styles.dot, i < value.length && styles.dotOn]} />)}</View>
    <View style={styles.pad}>
      {['1', '2', '3', '4', '5', '6', '7', '8', '9', '⌫', '0', '✓'].map(k => (
        <Pressable key={k} accessibilityRole="button" accessibilityLabel={k} style={styles.key}
          onPress={() => (k === '⌫' ? onChange(value.slice(0, -1)) : k === '✓' ? value.length === length && onSubmit() : value.length < length && onChange(value + k))}>
          <Text variant="h2">{k}</Text>
        </Pressable>
      ))}
    </View>
  </View>
);

export const OtpBoxes = ({value, onChange, invalid}: {value: string; onChange: (v: string) => void; invalid?: boolean}) => {
  const ref = useRef<React.ComponentRef<typeof TextInput>>(null);
  return (
    <Pressable onPress={() => ref.current?.focus()} style={styles.otpRow}>
      {Array.from({length: 6}, (_, i) => (
        <View key={i} style={[styles.otpBox, glassStyles.surface, invalid && styles.otpBad]}><Text variant="h2">{value[i] ?? ''}</Text></View>
      ))}
      <TextInput ref={ref} autoFocus accessibilityLabel="One-time code" keyboardType="number-pad" maxLength={6} value={value}
        onChangeText={t => onChange(t.replace(/\D/g, ''))} style={styles.hidden} />
    </Pressable>
  );
};

const styles = StyleSheet.create({
  card: {borderRadius: radius.xl, padding: space.lg, gap: space.sm},
  cardRow: {borderLeftWidth: size.border, borderRightWidth: size.border, paddingHorizontal: space.lg, paddingBottom: space.sm},
  cardTop: {borderTopWidth: size.border, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, paddingTop: space.lg},
  cardEnd: {borderBottomWidth: size.border, borderBottomLeftRadius: radius.xl, borderBottomRightRadius: radius.xl, paddingBottom: space.lg},
  section: {gap: space.md, marginTop: space.sm},
  between: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between'},
  band: {borderRadius: radius.lg, padding: space.xl, gap: space.xs},
  kv: {flexDirection: 'row', justifyContent: 'space-between', gap: space.md, paddingVertical: space.xs + space.xxs},
  right: {flexShrink: 1, textAlign: 'right'},
  item: {flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md},
  grow: {flex: 1},
  stat: {flex: 1, borderWidth: size.border, borderColor: colors.lineStrong, borderRadius: radius.md, padding: space.md},
  statRow: {flexDirection: 'row', gap: space.md},
  field: {gap: space.xs},
  search: {flexDirection: 'row', alignItems: 'center', gap: space.sm, height: size.input, borderRadius: radius.pill, paddingHorizontal: space.lg},
  searchInput: {flex: 1, color: colors.text, fontFamily: families.medium, fontSize: font.body},
  chips: {gap: space.sm, flexDirection: 'row'},
  wrap: {flexWrap: 'wrap'},
  // The row runs to the edges of the screen, and the glass shadows are not cut off.
  bleed: {marginHorizontal: -space.lg, overflow: 'visible'},
  bleedIn: {paddingHorizontal: space.lg},
  segment: {flexDirection: 'row', borderWidth: size.border, borderColor: colors.lineStrong, borderRadius: radius.xl, padding: space.xs},
  segItem: {flex: 1, height: size.iconBox, borderRadius: radius.lg, alignItems: 'center', justifyContent: 'center'},
  segLens: {position: 'absolute', left: space.xs, top: space.xs, height: size.iconBox, borderRadius: radius.lg},
  liveChip: {height: size.chip, paddingHorizontal: space.lg, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center'},
  /** Covers the border of the chip too. */
  chipLens: {position: 'absolute', left: -size.border, right: -size.border, top: -size.border, bottom: -size.border, borderRadius: radius.pill},
  empty: {alignItems: 'center', gap: space.md, paddingVertical: space.xxxl},
  error: {flexDirection: 'row', alignItems: 'center', gap: space.md},
  skeleton: {backgroundColor: colors.lineStrong, borderRadius: radius.md},
  newsRow: {flexDirection: 'row'},
  news: {flexDirection: 'row', gap: space.md, paddingLeft: space.md},
  dots: {flexDirection: 'row', justifyContent: 'center', gap: space.lg, marginVertical: space.lg},
  dot: {width: size.progress * 2, height: size.progress * 2, borderRadius: radius.pill, borderWidth: size.border, borderColor: colors.muted},
  dotOn: {backgroundColor: colors.copperHi, borderColor: colors.copperHi},
  pad: {flexDirection: 'row', flexWrap: 'wrap'},
  key: {width: '33.33%', height: size.pinKey, alignItems: 'center', justifyContent: 'center'},
  otpRow: {flexDirection: 'row', justifyContent: 'space-between', marginVertical: space.lg},
  otpBox: {width: size.otpBox, height: size.pinKey, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center'},
  otpBad: {borderColor: colors.bad},
  hidden: {position: 'absolute', opacity: 0, width: '100%', height: '100%'},
});
