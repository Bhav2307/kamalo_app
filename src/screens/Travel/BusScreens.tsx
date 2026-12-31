import React, {memo, useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {useFocusEffect} from '@react-navigation/native';
import {Badge, Button, Chip, glassStyles, Text} from '../../components/atoms';
import {Card, ChipRow, EmptyState, ErrorState, FormField, ListItem, Row, Skeleton} from '../../components/molecules';
import {DateTimeField} from '../../components/organisms/DateTimePicker';
import {ListLayout} from '../../components/templates/ListLayout';
import {ScreenLayout} from '../../components/templates/ScreenLayout';
import {bookBus, getBusCities, getSeats, searchBuses} from '../../features/travel/api';
import {arrangeBuses, arrivesNextDay, BUS_SORTS, BusSort, busTime, isAge, MAX_SEATS, seatGender, toDecks} from '../../features/travel/buses';
import {duration, SEARCH_MS} from '../../features/travel/flights';
import type {Bus, BusStop, City, Found, Gender, Seat, SeatMap} from '../../features/travel/types';
import {useToast} from '../../hooks';
import {searchAgain} from '../../navigation/openTrip';
import type {ScreenProps} from '../../navigation/types';
import {ApiError} from '../../services/apiClient';
import {colors, radius, size, space} from '../../theme';
import {digits, fmtDate, isoDate, money} from '../../utils/format';
import {isDeliveryName, messages} from '../../utils/validators';
import {CityPicker} from './CityPicker';
import {ContactCard, tidy, useContact} from './contact';

const DAYS_AHEAD = 90;
const today = () => {const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate());};
const dayText = (day: string) => fmtDate(Date.parse(`${day}T00:00:00`));
const times = (b: Bus) => `${busTime(b.departure)} – ${busTime(b.arrival)}${arrivesNextDay(b.departure, b.arrival) ? ' (+1)' : ''}`;
const isOver = (e: unknown) => e instanceof ApiError && e.status === 410;

export const BusSearchScreen = ({navigation, route}: ScreenProps<'BusSearch'>) => {
  const {from, to} = route.params ?? {};
  const [date, setDate] = useState<Date | null>(null);
  const [error, setError] = useState<{place?: string; date?: string}>({});
  const last = useMemo(() => {const d = today(); d.setDate(d.getDate() + DAYS_AHEAD); return d;}, []);
  const pick = (field: 'from' | 'to') => () => {setError({}); navigation.navigate('BusCityPick', {field});};
  const search = () => {
    const found = {
      ...(!from || !to ? {place: messages.busPlaces} : from.id === to.id ? {place: messages.flightSamePlace} : {}),
      // The screen may have been open since yesterday.
      ...(!date || date < today() ? {date: messages.travelDate} : {}),
    };
    setError(found);
    if (!from || !to || !date || Object.keys(found).length) {return;}
    navigation.navigate('BusResults', {from, to, date: isoDate(date)});
  };
  return (
    <ScreenLayout title="Search buses" onBack={() => navigation.goBack()}>
      <Card>
        <ListItem icon="bus" tone="lime" title="Leaving from" sub={from?.name ?? 'Choose a city'} onPress={pick('from')} />
        <ListItem icon="target" tone="violet" title="Going to" sub={to?.name ?? 'Choose a city'} onPress={pick('to')} />
        {from || to ? <Button variant="link" icon="auto" label="Swap" onPress={() => {setError({}); navigation.setParams({from: to, to: from});}} /> : null}
      </Card>
      {error.place ? <Text color="bad">{error.place}</Text> : null}
      <DateTimeField label="Travel date" value={date} error={error.date} minimumDate={today()} maximumDate={last} onChange={d => {setDate(d); setError({});}} />
      <Button label="Search buses" icon="search" onPress={search} />
    </ScreenLayout>
  );
};

export const BusCityPickScreen = ({navigation, route}: ScreenProps<'BusCityPick'>) => {
  const {field} = route.params;
  const pick = useCallback((city: City) => navigation.popTo('BusSearch', {[field]: city}, {merge: true}), [navigation, field]);
  return <CityPicker title={field === 'from' ? 'Leaving from' : 'Going to'} icon="bus" tone="lime" fetch={getBusCities} onPick={pick} onBack={() => navigation.goBack()} />;
};

const BusRow = memo(({item: b, onPick}: {item: Bus; onPick: (b: Bus) => void}) => {
  const full = b.seatsAvailable < 1;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${b.operator} ${busTime(b.departure)}`} accessibilityState={{disabled: full}} disabled={full} onPress={() => onPick(b)}>
      <Card style={full && styles.dim}>
        <View style={styles.between}><Text raw variant="bodyBold" style={styles.grow}>{b.operator}</Text><Text variant="title">From {money(b.fareMin)}</Text></View>
        <Text raw variant="small" color="soft">{b.busType}</Text>
        <Text raw variant="h3">{times(b)}</Text>
        <Text variant="small" color="muted">{duration(b.durationMin)}</Text>
        {b.amenities.length ? <Text raw variant="small" color="muted">{b.amenities.join(' · ')}</Text> : null}
        <View style={styles.tags}><Badge label={full ? 'Sold out' : `${b.seatsAvailable} seats left`} tone={full ? 'bad' : b.seatsAvailable <= 5 ? 'warn' : 'good'} /></View>
      </Card>
    </Pressable>
  );
});
const busKey = (b: Bus) => b.id;

export const BusResultsScreen = ({navigation, route}: ScreenProps<'BusResults'>) => {
  const {from, to, date} = route.params;
  const [found, setFound] = useState<(Found<Bus> & {until: number}) | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sort, setSort] = useState<BusSort>('Cheapest');
  const [ac, setAc] = useState(false);
  const [sleeper, setSleeper] = useState(false);
  const read = useRef(0);
  const load = useCallback(async () => {
    const mine = ++read.current;
    setFound(null);
    setError(null);
    const until = Date.now() + SEARCH_MS;
    try {
      const res = await searchBuses({sourceId: from.id, destinationId: to.id, date});
      if (mine === read.current) {setFound({...res, until});}
    } catch (e) {if (mine === read.current) {setError((e as Error).message || messages.unknown);}}
  }, [from.id, to.id, date]);
  /** An answer that arrives after this is not used. */
  const drop = useCallback(() => {read.current++;}, []);
  useEffect(() => {load(); return drop;}, [load, drop]);
  const list = useMemo(() => (found ? arrangeBuses(found.items, sort, {ac, sleeper}) : []), [found, sort, ac, sleeper]);
  const pick = useCallback((bus: Bus) => {
    if (!found) {return;}
    // The server has forgotten an old search, so the buses are asked for again.
    if (Date.now() >= found.until) {load(); return;}
    navigation.navigate('BusSeats', {searchId: found.searchId, until: found.until, date, bus});
  }, [found, load, navigation, date]);
  const row = useCallback(({item}: {item: Bus}) => <BusRow item={item} onPick={pick} />, [pick]);
  return (
    <ListLayout title={`${from.name} – ${to.name}`} onBack={() => navigation.goBack()} data={list} keyOf={busKey} renderItem={row} gap="md"
      empty={error ? <ErrorState title="Could not search buses" text={error} onRetry={load} /> : !found ? <><Skeleton height={size.hero} /><Text color="muted" center>Asking the bus operators. This can take a moment.</Text></>
        : found.items.length ? <EmptyState text="No buses match these filters." action="Show all buses" onAction={() => {setAc(false); setSleeper(false);}} />
        : <EmptyState text="No buses on this day." action="Change search" onAction={() => navigation.goBack()} />}>
      <Text color="muted">{dayText(date)}</Text>
      {found?.items.length ? (
        <View style={styles.tags}>
          {BUS_SORTS.map(s => <Chip key={s} label={s} on={s === sort} onPress={() => setSort(s)} />)}
          <Chip label="AC" on={ac} onPress={() => setAc(!ac)} /><Chip label="Sleeper" on={sleeper} onPress={() => setSleeper(!sleeper)} />
        </View>
      ) : null}
    </ListLayout>
  );
};

const SeatBox = memo(({seat, on, onPress}: {seat: Seat; on: boolean; onPress: (s: Seat) => void}) => (
  <Pressable accessibilityRole="button" accessibilityState={{selected: on, disabled: !seat.available}} disabled={!seat.available} onPress={() => onPress(seat)}
    accessibilityLabel={`Seat ${seat.no}, ${seat.available ? money(seat.fare) : 'taken'}${seat.ladies ? ', ladies only' : ''}`}
    style={[styles.seat, seat.sleeper && styles.berth, on ? glassStyles.lens : glassStyles.surface, seat.ladies && !on && styles.ladies, !seat.available && styles.taken]}>
    <Text raw variant="small" color={on ? 'ink' : seat.ladies ? 'pink' : 'text'} numberOfLines={1}>{seat.no}</Text>
    {seat.available ? <Text raw variant="small" color={on ? 'ink' : 'muted'} numberOfLines={1} adjustsFontSizeToFit>{money(seat.fare)}</Text> : null}
  </Pressable>
));

const Stops = ({title, stops, value, onPick}: {title: string; stops: BusStop[]; value: string; onPick: (id: string) => void}) => (
  <Card>
    <Text variant="title">{title}</Text>
    {stops.length ? stops.map(s => <ListItem key={s.id} icon={s.id === value ? 'check' : 'clock'} tone={s.id === value ? 'good' : 'muted'} title={s.name} sub={busTime(s.time)} right={<View />} onPress={() => onPick(s.id)} />)
      : <Text color="muted">{messages.busNoStops}</Text>}
  </Card>
);

export const BusSeatsScreen = ({navigation, route}: ScreenProps<'BusSeats'>) => {
  const {searchId, until, date, bus} = route.params;
  const toast = useToast();
  const [map, setMap] = useState<SeatMap | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [over, setOver] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const [boarding, setBoarding] = useState('');
  const [dropping, setDropping] = useState('');
  const read = useRef(0);
  const load = useCallback(async () => {
    const mine = ++read.current;
    setError(null);
    if (Date.now() >= until) {setOver(true); return;}
    try {
      const fresh = await getSeats(searchId, bus.id);
      if (mine !== read.current) {return;}
      setMap(fresh);
      // Someone else may have taken a seat meanwhile.
      setPicked(list => list.filter(no => fresh.seats.some(s => s.no === no && s.available)));
      const keep = (stops: BusStop[]) => (id: string) => (stops.some(s => s.id === id) ? id : stops.length === 1 ? stops[0].id : '');
      setBoarding(keep(fresh.boarding));
      setDropping(keep(fresh.dropping));
    } catch (e) {
      if (mine !== read.current) {return;}
      if (isOver(e)) {setOver(true);} else {setMap(null); setError((e as Error).message || messages.unknown);}
    }
  }, [searchId, until, bus.id]);
  const drop = useCallback(() => {read.current++;}, []);
  // Also on the way back from the passengers, because a seat that could not be booked is probably taken.
  useFocusEffect(useCallback(() => {load(); return drop;}, [load, drop]));
  const decks = useMemo(() => (map?.seats.length ? toDecks(map.seats) : []), [map]);
  const full = picked.length >= MAX_SEATS;
  const toggle = useCallback((s: Seat) => {
    if (full && !picked.includes(s.no)) {toast(messages.busMaxSeats); return;}
    setPicked(list => (list.includes(s.no) ? list.filter(no => no !== s.no) : [...list, s.no]));
  }, [full, picked, toast]);
  const chosen = picked.flatMap(no => map?.seats.find(s => s.no === no) ?? []);
  const next = () => {
    if (Date.now() >= until) {setOver(true); return;}
    if (!chosen.length) {toast(messages.busPickSeat); return;}
    if (!boarding || !dropping) {toast(messages.busPickStops); return;}
    navigation.navigate('BusPassengers', {searchId, until, date, bus, seats: chosen, boardingId: boarding, droppingId: dropping});
  };
  const box = (s: Seat) => <SeatBox key={s.no} seat={s} on={picked.includes(s.no)} onPress={toggle} />;
  return (
    <ScreenLayout title="Choose seats" onBack={() => navigation.goBack()}
      footer={map && decks.length && !over ? (
        <View style={styles.footer}>
          <Row label={chosen.length ? `Seats ${chosen.map(s => s.no).join(', ')}` : 'No seat chosen'} value={money(chosen.reduce((sum, s) => sum + s.fare, 0))} />
          <Button label="Continue" onPress={next} />
        </View>
      ) : undefined}>
      <Card><Text raw variant="title">{bus.operator}</Text><Text raw color="muted">{bus.busType}</Text><Text raw variant="bodyBold">{dayText(date)} · {times(bus)}</Text></Card>
      {over ? <><Text color="bad" center>{messages.searchOver}</Text><Button label="Search again" onPress={searchAgain} /></>
        : error ? <ErrorState title="Could not load the seats" text={error} onRetry={load} />
        : !map ? <Skeleton height={size.hero} />
        : !decks.length ? <EmptyState text="This bus has no seats to choose." action="Choose another bus" onAction={() => navigation.goBack()} /> : (
          <>
            <View style={styles.tags}><Badge label="Ladies only" tone="pink" /><Badge label="Faded: taken" /></View>
            {decks.map((d, i) => (
              <Card key={i}>
                {decks.length > 1 ? <Text variant="title">{d.name}</Text> : null}
                <Text variant="small" color="muted">Front of the bus</Text>
                {d.rows ? d.rows.map((r, y) => <View key={y} style={styles.seatRow}>{r.map((s, x) => (s ? box(s) : <View key={x} style={styles.gap} />))}</View>)
                  : <View style={styles.tags}>{d.seats.map(s => <View key={s.no} style={styles.loose}>{box(s)}</View>)}</View>}
              </Card>
            ))}
            <Stops title="Boarding point" stops={map.boarding} value={boarding} onPick={setBoarding} />
            <Stops title="Dropping point" stops={map.dropping} value={dropping} onPick={setDropping} />
          </>
        )}
    </ScreenLayout>
  );
};

interface Person {name: string; age: string; gender: Gender | ''}
const GENDERS: Gender[] = ['Male', 'Female'];
const personError = (p: Person, seat: Seat): string | null =>
  !isDeliveryName(tidy(p.name)) ? messages.busName : !isAge(p.age) ? messages.busAge : !seatGender(seat, p.gender) ? messages.busGender : null;

export const BusPassengersScreen = ({navigation, route}: ScreenProps<'BusPassengers'>) => {
  const {searchId, until, date, bus, seats, boardingId, droppingId} = route.params;
  const {contact, valid, form} = useContact();
  const [people, setPeople] = useState<Person[]>(() => seats.map(() => ({name: '', age: '', gender: ''})));
  /** Shown after the first try, and corrected while the user types. */
  const [tried, setTried] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [over, setOver] = useState(false);
  const [busy, setBusy] = useState(false);
  const clear = () => setError(null);
  const change = (at: number, part: Partial<Person>) => {setPeople(list => list.map((p, i) => (i === at ? {...p, ...part} : p))); clear();};
  const book = async () => {
    setTried(true);
    clear();
    if (Date.now() >= until) {setOver(true); return;}
    if (!valid || people.some((p, i) => personError(p, seats[i]))) {setError(messages.checkPassengers); return;}
    setBusy(true);
    try {
      const trip = await bookBus(searchId, bus.id, {boardingId, droppingId}, contact,
        people.map((p, i) => ({seat: seats[i].no, name: tidy(p.name), age: Number(p.age), gender: seatGender(seats[i], p.gender) as Gender})));
      // The user may have gone back while the operator was asked. The fixed price then ends by itself.
      if (navigation.isFocused()) {navigation.navigate('TravelReview', {trip});}
    } catch (e) {
      if (isOver(e)) {setOver(true);} else {setError((e as Error).message || messages.unknown);}
    }
    setBusy(false);
  };
  return (
    <ScreenLayout title="Passengers" onBack={() => navigation.goBack()}>
      <Card>
        <Text raw variant="title">{bus.operator}</Text>
        <Row label="Travel date" value={dayText(date)} />
        <Row label="Departure" value={busTime(bus.departure)} />
        <Row label="Fare" value={money(seats.reduce((sum, s) => sum + s.fare, 0))} />
        <Text variant="small" color="muted">{messages.farePreview}</Text>
      </Card>
      {people.map((p, i) => {
        const wrong = tried ? personError(p, seats[i]) : null;
        const label = people.length > 1 ? ` ${i + 1}` : '';
        return (
          <Card key={seats[i].no}>
            <Text variant="title">Seat {seats[i].no}</Text>
            <FormField label={`Name${label}`} value={p.name} autoCapitalize="words" autoCorrect={false} editable={!busy} onChangeText={name => change(i, {name})} />
            <FormField label={`Age${label}`} keyboardType="number-pad" maxLength={3} value={p.age} editable={!busy} onChangeText={v => change(i, {age: digits(v)})} />
            {seats[i].ladies ? <Text color="pink">{messages.busLadies}</Text>
              : <ChipRow scroll={false} options={GENDERS} value={p.gender} onChange={v => {if (!busy) {change(i, {gender: v as Gender});}}} />}
            {wrong ? <Text variant="small" color="bad">{wrong}</Text> : null}
          </Card>
        );
      })}
      <ContactCard form={form} tried={tried} busy={busy} onEdit={clear} />
      {error ? <Text color="bad">{error}</Text> : null}
      {over ? <><Text color="bad" center>{messages.searchOver}</Text><Button label="Search again" onPress={searchAgain} /></>
        : <Button label="Continue" loading={busy} onPress={book} />}
      <Text variant="small" color="muted" center>Nothing is charged yet.</Text>
    </ScreenLayout>
  );
};
const SEAT = size.iconBox;
const styles = StyleSheet.create({
  between: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: space.md},
  grow: {flex: 1},
  tags: {flexDirection: 'row', flexWrap: 'wrap', gap: space.sm},
  dim: {opacity: 0.5},
  footer: {padding: space.lg, gap: space.sm},
  seatRow: {flexDirection: 'row', gap: space.sm},
  seat: {flex: 1, minHeight: SEAT, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.xxs},
  berth: {minHeight: SEAT * 1.5},
  loose: {width: SEAT * 1.5, flexDirection: 'row'},
  gap: {flex: 1},
  ladies: {borderColor: colors.pink, borderWidth: size.border},
  taken: {opacity: 0.3},
});
