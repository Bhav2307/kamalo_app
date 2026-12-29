import React, {ReactNode, useEffect, useRef, useState} from 'react';
import {Animated, Keyboard, Modal, NativeScrollEvent, NativeSyntheticEvent, Pressable, ScrollView, StyleSheet, View} from 'react-native';
import {useStill} from '../../hooks/useStill';
import {colors, radius, size, space} from '../../theme';
import {fmtDate, fmtTime, MONTHS} from '../../utils/format';
import {Button, glassStyles, Gradient, Icon, Text} from '../atoms';
import {Segmented} from '../molecules';

type DateView = 'day' | 'month' | 'year';

interface PickerOptions {
  /** Also asks for the time. Without it the result is midnight, local time, of the picked day. */
  withTime?: boolean;
  minimumDate?: Date;
  maximumDate?: Date;
  /** Where the calendar opens when there is no value yet. It is not picked for the user. */
  initialDate?: Date;
  /** Use "year" for dates far back, such as a date of birth: year, then month, then day. */
  startView?: 'day' | 'year';
}
export interface DateTimePickerProps extends PickerOptions {
  visible: boolean; title: string; value: Date | null; onConfirm: (d: Date) => void; onClose: () => void;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const HOURS = ['12', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11'];
const MINUTES = Array.from({length: 60}, (_, i) => String(i).padStart(2, '0'));
const ROW = size.iconBox;
/** Rows of the time wheel above and below the picked one. */
const WHEEL_SIDE = 2;
/** The same height for every view, so the card does not jump. */
const BODY = size.back + space.xxl + ROW * 6;

const dayKey = (d: Date) => d.getFullYear() * 10000 + d.getMonth() * 100 + d.getDate();
const monthKey = (d: Date) => d.getFullYear() * 12 + d.getMonth();
const yearsFromNow = (n: number) => {const d = new Date(); return new Date(d.getFullYear() + n, d.getMonth(), d.getDate());};
const inRows = <T, >(items: T[], cols: number): T[][] =>
  Array.from({length: Math.ceil(items.length / cols)}, (_, i) => items.slice(i * cols, (i + 1) * cols));
/** The days of a month in weeks from Sunday. Empty places are null. */
const weeksOf = (year: number, month: number): (Date | null)[][] => {
  const lead = new Date(year, month, 1).getDay();
  const days = new Date(year, month + 1, 0).getDate();
  const cells = Math.ceil((lead + days) / 7) * 7;
  return inRows(Array.from({length: cells}, (_, i) => (i < lead || i >= lead + days ? null : new Date(year, month, i - lead + 1))), 7);
};

const Cell = ({label, name, on, now, disabled, onPress}: {label: string; name?: string; on: boolean; /** Today, or the current month or year. */ now?: boolean; disabled?: boolean; onPress: () => void}) => (
  <Pressable accessibilityRole="button" accessibilityLabel={name ?? label} accessibilityState={{selected: on, disabled: !!disabled}} disabled={disabled} onPress={onPress} style={styles.slot}>
    <View style={[styles.cell, now && styles.now, on && glassStyles.lens, disabled && styles.dim]}>
      <Text variant="chip" color={on ? 'ink' : now ? 'copperHi' : 'text'}>{label}</Text>
    </View>
  </Pressable>
);

const Arrow = ({name, label, disabled, onPress}: {name: 'back' | 'right'; label: string; disabled: boolean; onPress: () => void}) => (
  <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{disabled}} disabled={disabled} onPress={onPress} hitSlop={space.xs} style={[styles.arrow, glassStyles.surface, disabled && styles.dim]}>
    <Icon name={name} size={size.iconSm} />
  </Pressable>
);

/** A column that turns under the finger and stops on a row. */
const Wheel = ({label, items, index, onChange}: {label: string; items: string[]; index: number; onChange: (i: number) => void}) => {
  const ref = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [start] = useState({x: 0, y: index * ROW});
  /** Only a finger may change the value, not the scroll events of the first layout. */
  const dragged = useRef(false);
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (!dragged.current) {return;}
    const i = Math.min(items.length - 1, Math.max(0, Math.round(e.nativeEvent.contentOffset.y / ROW)));
    if (i !== index) {onChange(i);}
  };
  const go = (i: number) => {
    if (i < 0 || i >= items.length) {return;}
    dragged.current = false;
    onChange(i);
    ref.current?.scrollTo({y: i * ROW, animated: true});
  };
  return (
    <View style={styles.wheel} accessible accessibilityRole="adjustable" accessibilityLabel={label} accessibilityValue={{text: items[index]}}
      accessibilityActions={[{name: 'increment'}, {name: 'decrement'}]} onAccessibilityAction={e => go(index + (e.nativeEvent.actionName === 'increment' ? 1 : -1))}>
      <ScrollView ref={ref} contentOffset={start} snapToInterval={ROW} decelerationRate="fast" showsVerticalScrollIndicator={false} scrollEventThrottle={16}
        onScrollBeginDrag={() => {dragged.current = true;}} onScroll={onScroll} contentContainerStyle={styles.wheelIn}>
        {items.map((item, i) => (
          <Pressable key={item} onPress={() => go(i)} style={styles.wheelRow}>
            <Text variant={i === index ? 'h2' : 'title'} color={i === index ? 'copperHi' : 'faint'}>{item}</Text>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
};

/** Mounted only while the picker is open, so each opening starts from the value of the field. */
const PickerCard = ({title, value, onConfirm, onClose, withTime, minimumDate, maximumDate, initialDate, startView = 'day'}: Omit<DateTimePickerProps, 'visible'>) => {
  const [min] = useState(() => minimumDate ?? yearsFromNow(-120));
  const [max] = useState(() => maximumDate ?? yearsFromNow(50));
  const [draft, setDraft] = useState(() => new Date(Math.min(max.getTime(), Math.max(min.getTime(), (value ?? initialDate ?? new Date()).getTime()))));
  const [picked, setPicked] = useState(!!value);
  /** The first day of the month on show. Turning pages does not change the picked day. */
  const [page, setPage] = useState(() => new Date(draft.getFullYear(), draft.getMonth(), 1));
  const [view, setView] = useState<DateView>(value ? 'day' : startView);
  const [tab, setTab] = useState<'Date' | 'Time'>('Date');
  const still = useStill();
  const enter = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.spring(enter, {toValue: 1, damping: 16, stiffness: 220, mass: 0.8, useNativeDriver: true, isInteraction: false}).start();
  }, [enter]);

  const year = page.getFullYear();
  const month = page.getMonth();
  const today = new Date();
  const onTime = tab === 'Time';
  const late = !!withTime && draft > max;
  const early = !!withTime && draft < min;
  const pickDay = (d: Date) => {
    setDraft(old => new Date(d.getFullYear(), d.getMonth(), d.getDate(), old.getHours(), old.getMinutes()));
    setPicked(true);
  };
  const pickYear = (y: number) => {
    // The first and last year may not have every month.
    const m = Math.min(monthKey(max), Math.max(monthKey(min), y * 12 + month));
    setPage(new Date(Math.floor(m / 12), m % 12, 1));
    setView('month');
  };
  const setTime = (change: (h: number, m: number) => [number, number]) =>
    setDraft(d => new Date(d.getFullYear(), d.getMonth(), d.getDate(), ...change(d.getHours(), d.getMinutes())));
  const confirm = () => {
    if (withTime && !onTime) {setTab('Time'); return;}
    onConfirm(withTime ? draft : new Date(draft.getFullYear(), draft.getMonth(), draft.getDate()));
  };

  let body: ReactNode;
  if (onTime) {
    const pm = draft.getHours() >= 12;
    body = (
      <View style={styles.time}>
        <View style={styles.wheels}>
          <View pointerEvents="none" style={[styles.band, glassStyles.surface]} />
          <Wheel label="Hour" items={HOURS} index={draft.getHours() % 12} onChange={i => setTime((h, m) => [i + (h >= 12 ? 12 : 0), m])} />
          <Text variant="h2" color="copperHi">:</Text>
          <Wheel label="Minute" items={MINUTES} index={draft.getMinutes()} onChange={i => setTime(h => [h, i])} />
        </View>
        <Segmented options={['AM', 'PM']} value={pm ? 'PM' : 'AM'} onChange={v => setTime((h, m) => [(h % 12) + (v === 'PM' ? 12 : 0), m])} />
        {late || early ? <Text variant="small" color="bad" center>{late ? `Choose ${fmtTime(max.getTime())} or earlier` : `Choose ${fmtTime(min.getTime())} or later`}</Text> : null}
      </View>
    );
  } else if (view === 'year') {
    const years = Array.from({length: max.getFullYear() - min.getFullYear() + 1}, (_, i) => min.getFullYear() + i);
    const row = Math.floor((year - min.getFullYear()) / 4);
    body = (
      <ScrollView contentOffset={{x: 0, y: Math.max(0, row - 2) * (ROW + space.sm)}} showsVerticalScrollIndicator={false} contentContainerStyle={styles.years}>
        {inRows(years, 4).map(r => (
          <View key={r[0]} style={styles.row}>
            {r.map(y => <Cell key={y} label={String(y)} on={picked && y === draft.getFullYear()} now={y === today.getFullYear()} onPress={() => pickYear(y)} />)}
            {Array.from({length: 4 - r.length}, (_, i) => <View key={`gap${i}`} style={styles.slot} />)}
          </View>
        ))}
      </ScrollView>
    );
  } else if (view === 'month') {
    body = (
      <View style={styles.months}>
        {inRows(MONTHS, 3).map((r, i) => (
          <View key={r[0]} style={styles.row}>
            {r.map((name, j) => {
              const first = new Date(year, i * 3 + j, 1);
              const key = monthKey(first);
              return <Cell key={name} label={name} name={`${name} ${year}`} on={picked && key === monthKey(draft)} now={key === monthKey(today)} disabled={key < monthKey(min) || key > monthKey(max)} onPress={() => {setPage(first); setView('day');}} />;
            })}
          </View>
        ))}
      </View>
    );
  } else {
    body = (
      <>
        <View style={styles.row}>{WEEKDAYS.map(d => <View key={d} style={styles.weekday}><Text variant="tiny" color="muted">{d}</Text></View>)}</View>
        {weeksOf(year, month).map((week, i) => (
          <View key={i} style={styles.row}>
            {week.map((d, j) => (d
              ? <Cell key={j} label={String(d.getDate())} name={fmtDate(d.getTime())} on={picked && dayKey(d) === dayKey(draft)} now={dayKey(d) === dayKey(today)} disabled={dayKey(d) < dayKey(min) || dayKey(d) > dayKey(max)} onPress={() => pickDay(d)} />
              : <View key={j} style={styles.slot} />))}
          </View>
        ))}
      </>
    );
  }

  return (
    <View style={styles.overlay}>
      <Pressable accessibilityRole="button" accessibilityLabel="Close" style={StyleSheet.absoluteFill} onPress={onClose} />
      <Animated.View accessibilityViewIsModal style={[styles.card, glassStyles.surface, glassStyles.solid, !still && {opacity: enter, transform: [{scale: enter.interpolate({inputRange: [0, 1], outputRange: [0.9, 1]})}]}]}>
        <Gradient name="copper" style={styles.head}>
          <Text variant="eyebrow" color="ink">{title.toUpperCase()}</Text>
          <Text variant="h2" color="ink">{picked ? `${WEEKDAYS[draft.getDay()]}, ${fmtDate(draft.getTime())}` : 'Choose a date'}</Text>
          {withTime ? <Text variant="title" color="ink">{fmtTime(draft.getTime())}</Text> : null}
        </Gradient>
        <View style={styles.inner}>
          {withTime ? <Segmented options={['Date', 'Time']} value={tab} onChange={v => setTab(v as 'Date' | 'Time')} /> : null}
          <View style={styles.body}>
            {onTime ? null : (
              <View style={styles.nav}>
                {view === 'day' ? <Arrow name="back" label="Previous month" disabled={monthKey(page) <= monthKey(min)} onPress={() => setPage(new Date(year, month - 1, 1))} /> : null}
                <Pressable accessibilityRole="button" accessibilityLabel={view === 'year' ? 'Back to calendar' : 'Choose year'} onPress={() => setView(view === 'year' ? 'day' : 'year')} style={styles.navTitle}>
                  <Text variant="title">{view === 'day' ? `${MONTHS[month]} ${year}` : view === 'month' ? String(year) : 'Choose year'}</Text>
                  {view === 'year' ? null : <View style={styles.down}><Icon name="right" color="copperHi" size={size.iconSm} /></View>}
                </Pressable>
                {view === 'day' ? <Arrow name="right" label="Next month" disabled={monthKey(page) >= monthKey(max)} onPress={() => setPage(new Date(year, month + 1, 1))} /> : null}
              </View>
            )}
            {body}
          </View>
          <View style={styles.foot}>
            <Button variant="link" label="Cancel" onPress={onClose} />
            <Button label={withTime && !onTime ? 'Set time' : 'Done'} disabled={!picked || (onTime ? late || early : view !== 'day')} onPress={confirm} style={styles.grow} />
          </View>
        </View>
      </Animated.View>
    </View>
  );
};

/** A calendar in a pop-up card. With `withTime` it also has a clock. */
export const DateTimePicker = ({visible, ...card}: DateTimePickerProps) => (
  <Modal visible={visible} transparent statusBarTranslucent navigationBarTranslucent animationType="fade" onRequestClose={card.onClose}>
    <PickerCard {...card} />
  </Modal>
);

export interface DateTimeFieldProps extends PickerOptions {label: string; value: Date | null; onChange: (d: Date) => void; placeholder?: string; error?: string | null; disabled?: boolean}
/** Looks like FormField, and opens the picker instead of the keyboard. */
export const DateTimeField = ({label, value, onChange, placeholder, error, disabled, ...options}: DateTimeFieldProps) => {
  const [open, setOpen] = useState(false);
  const {withTime} = options;
  const shown = value ? `${fmtDate(value.getTime())}${withTime ? `, ${fmtTime(value.getTime())}` : ''}` : null;
  const hint = placeholder ?? (withTime ? 'Choose date and time' : 'Choose a date');
  return (
    <View style={styles.field}>
      <Text variant="small" color="muted">{label}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityValue={{text: shown ?? hint}} accessibilityState={{disabled: !!disabled}} disabled={disabled}
        onPress={() => {Keyboard.dismiss(); setOpen(true);}} style={[styles.input, glassStyles.surface, !!error && styles.invalid, disabled && styles.dim]}>
        <Text variant="bodyBold" color={shown ? 'text' : 'faint'} numberOfLines={1} style={styles.grow}>{shown ?? hint}</Text>
        <Icon name="calendar" color="copperHi" />
      </Pressable>
      {error ? <Text variant="small" color="bad">{error}</Text> : null}
      <DateTimePicker {...options} visible={open} title={label} value={value} onClose={() => setOpen(false)} onConfirm={d => {setOpen(false); onChange(d);}} />
    </View>
  );
};

const styles = StyleSheet.create({
  overlay: {flex: 1, backgroundColor: colors.overlay, alignItems: 'center', justifyContent: 'center', padding: space.lg},
  card: {width: '100%', maxWidth: size.maxWidth, borderRadius: radius.xl, overflow: 'hidden'},
  head: {paddingHorizontal: space.xl, paddingVertical: space.lg},
  inner: {padding: space.lg, gap: space.md},
  body: {height: BODY},
  nav: {flexDirection: 'row', alignItems: 'center', height: size.back},
  navTitle: {flex: 1, height: size.back, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.xs},
  down: {transform: [{rotate: '90deg'}]},
  arrow: {width: size.chip, height: size.chip, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center'},
  row: {flexDirection: 'row'},
  weekday: {flex: 1, height: space.xxl, alignItems: 'center', justifyContent: 'center'},
  slot: {flex: 1, height: ROW, alignItems: 'center', justifyContent: 'center'},
  cell: {minWidth: size.chip, height: size.chip, paddingHorizontal: space.sm, borderRadius: radius.pill, borderWidth: size.border, borderColor: colors.transparent, alignItems: 'center', justifyContent: 'center'},
  now: {borderColor: colors.copper},
  dim: {opacity: 0.3},
  years: {gap: space.sm},
  months: {flex: 1, justifyContent: 'space-evenly'},
  time: {flex: 1, justifyContent: 'center', gap: space.md},
  wheels: {flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.lg, height: ROW * (WHEEL_SIDE * 2 + 1)},
  band: {position: 'absolute', left: 0, right: 0, top: ROW * WHEEL_SIDE, height: ROW, borderRadius: radius.sm},
  wheel: {width: size.avatar + space.lg, height: '100%'},
  wheelIn: {paddingVertical: ROW * WHEEL_SIDE},
  wheelRow: {height: ROW, alignItems: 'center', justifyContent: 'center'},
  foot: {flexDirection: 'row', alignItems: 'center', gap: space.md},
  grow: {flex: 1},
  field: {gap: space.xs},
  input: {flexDirection: 'row', alignItems: 'center', gap: space.sm, height: size.input, borderRadius: radius.md, paddingHorizontal: space.lg},
  invalid: {borderColor: colors.bad},
});
