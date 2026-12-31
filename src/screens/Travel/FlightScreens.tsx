import React, {memo, useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {Badge, Button, Chip, Text} from '../../components/atoms';
import {Card, ChipRow, EmptyState, ErrorState, ListItem, Row, SearchBar, Skeleton} from '../../components/molecules';
import {DateTimeField} from '../../components/organisms/DateTimePicker';
import {ListLayout} from '../../components/templates/ListLayout';
import {ScreenLayout} from '../../components/templates/ScreenLayout';
import {Airport, airport, findAirports} from '../../data/airports';
import {bookFlight, searchFlights} from '../../features/travel/api';
import {ADULT_TITLES, arrange, CABINS, duration, flightTime, landsLater, MAX_ADULTS, SEARCH_MS, Sort, SORTS, stopsText} from '../../features/travel/flights';
import type {CabinClass, Flight, Found, Title} from '../../features/travel/types';
import {useAppSelector, useT} from '../../hooks';
import {searchAgain} from '../../navigation/openTrip';
import type {ScreenProps} from '../../navigation/types';
import {ApiError} from '../../services/apiClient';
import {size, space} from '../../theme';
import {fmtDate, isoDate, money} from '../../utils/format';
import {messages} from '../../utils/validators';
import {ContactCard, tidy, useContact} from './contact';
import {newPerson, ownPerson, Person, PersonCard, personError} from './person';

const COUNTS = Array.from({length: MAX_ADULTS}, (_, i) => String(i + 1));
const CLASSES = Object.keys(CABINS) as CabinClass[];
const DAYS_AHEAD = 330;
const today = () => {const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate());};
const place = (code: string): string => airport(code)?.city ?? code;

export const FlightSearchScreen = ({navigation, route}: ScreenProps<'FlightSearch'>) => {
  const {origin, destination} = route.params ?? {};
  const [date, setDate] = useState<Date | null>(null);
  const [adults, setAdults] = useState('1');
  const [cabin, setCabin] = useState<CabinClass>('Economy');
  const [error, setError] = useState<{place?: string; date?: string}>({});
  const last = useMemo(() => {const d = today(); d.setDate(d.getDate() + DAYS_AHEAD); return d;}, []);
  const pick = (field: 'origin' | 'destination') => () => {setError({}); navigation.navigate('AirportPick', {field});};
  const show = (code?: string) => {const a = airport(code); return a ? `${a.city} (${a.code})` : 'Choose a city or airport';};
  const search = () => {
    const found = {
      ...(!origin || !destination ? {place: messages.flightPlaces} : origin === destination ? {place: messages.flightSamePlace} : {}),
      // The screen may have been open since yesterday.
      ...(!date || date < today() ? {date: messages.travelDate} : {}),
    };
    setError(found);
    if (!origin || !destination || !date || Object.keys(found).length) {return;}
    navigation.navigate('FlightResults', {search: {origin, destination, departDate: isoDate(date), adults: Number(adults), cabinClass: cabin}});
  };
  return (
    <ScreenLayout title="Search flights" onBack={() => navigation.goBack()}>
      <Card>
        <ListItem icon="plane" tone="sky" title="Flying from" sub={show(origin)} onPress={pick('origin')} />
        <ListItem icon="target" tone="violet" title="Flying to" sub={show(destination)} onPress={pick('destination')} />
        {origin || destination ? <Button variant="link" icon="auto" label="Swap" onPress={() => {setError({}); navigation.setParams({origin: destination, destination: origin});}} /> : null}
      </Card>
      {error.place ? <Text color="bad">{error.place}</Text> : null}
      <DateTimeField label="Travel date" value={date} error={error.date} minimumDate={today()} maximumDate={last} onChange={d => {setDate(d); setError({});}} />
      <Text variant="small" color="muted">Adults (12 years or older)</Text>
      <ChipRow options={COUNTS} value={adults} onChange={setAdults} />
      <Text variant="small" color="muted">{messages.adultsOnly}</Text>
      <Text variant="small" color="muted">Class</Text>
      <View style={styles.tags}>{CLASSES.map(c => <Chip key={c} label={CABINS[c]} on={c === cabin} onPress={() => setCabin(c)} />)}</View>
      <Button label="Search flights" icon="search" onPress={search} />
    </ScreenLayout>
  );
};

const codeOf = (a: Airport) => a.code;
export const AirportPickScreen = ({navigation, route}: ScreenProps<'AirportPick'>) => {
  const {field} = route.params;
  const t = useT();
  const [q, setQ] = useState('');
  const list = useMemo(() => findAirports(q), [q]);
  const row = useCallback(({item: a}: {item: Airport}) => (
    <ListItem icon="plane" tone="sky" title={`${a.city} (${a.code})`} sub={a.name} onPress={() => navigation.popTo('FlightSearch', {[field]: a.code}, {merge: true})} />
  ), [navigation, field]);
  return (
    <ListLayout title={t(field === 'origin' ? 'Flying from' : 'Flying to')} onBack={() => navigation.goBack()} data={list} keyOf={codeOf} renderItem={row} empty={<EmptyState text="No airports match." />}>
      <SearchBar placeholder="City, airport or code" value={q} onChangeText={setQ} autoCorrect={false} />
    </ListLayout>
  );
};

const FlightRow = memo(({item: f, adults, onPick}: {item: Flight; adults: number; onPick: (f: Flight) => void}) => {
  const full = f.seatsLeft !== null && f.seatsLeft < adults;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${f.airline} ${f.flightNo}`} accessibilityState={{disabled: full}} disabled={full} onPress={() => onPick(f)}>
      <Card style={full && styles.dim}>
        <View style={styles.between}><Text raw variant="bodyBold">{f.airline} · {f.flightNo}</Text><Text variant="title">{money(f.price)}</Text></View>
        <Text raw variant="h3">{flightTime(f.depTime)} – {flightTime(f.arrTime)}{landsLater(f) ? ' (+1)' : ''}</Text>
        <Text variant="small" color="muted">{duration(f.durationMin)} · {stopsText(f.stops)}</Text>
        <View style={styles.tags}>
          <Badge label={f.refundable ? 'Refundable' : 'Not refundable'} tone={f.refundable ? 'good' : 'muted'} />
          {full ? <Badge label="Not enough seats" tone="bad" /> : f.seatsLeft !== null && f.seatsLeft <= 5 ? <Badge label={`${f.seatsLeft} left`} tone="warn" /> : null}
        </View>
      </Card>
    </Pressable>
  );
});
const idOf = (f: Flight) => f.id;

export const FlightResultsScreen = ({navigation, route}: ScreenProps<'FlightResults'>) => {
  const {search} = route.params;
  const [found, setFound] = useState<(Found<Flight> & {until: number}) | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sort, setSort] = useState<string>('Cheapest');
  const [nonStop, setNonStop] = useState(false);
  const read = useRef(0);
  const load = useCallback(async () => {
    const mine = ++read.current;
    setFound(null);
    setError(null);
    const until = Date.now() + SEARCH_MS;
    try {
      const res = await searchFlights(search);
      if (mine === read.current) {setFound({...res, until});}
    } catch (e) {if (mine === read.current) {setError((e as Error).message || messages.unknown);}}
  }, [search]);
  /** An answer that arrives after this is not used. */
  const drop = useCallback(() => {read.current++;}, []);
  useEffect(() => {load(); return drop;}, [load, drop]);
  const list = useMemo(() => (found ? arrange(found.items, sort as Sort, nonStop) : []), [found, sort, nonStop]);
  const pick = useCallback((flight: Flight) => {
    if (!found) {return;}
    // The server has forgotten an old search, so the fares are asked for again.
    if (Date.now() >= found.until) {load(); return;}
    navigation.navigate('FlightPassengers', {search, searchId: found.searchId, flight, until: found.until});
  }, [found, load, navigation, search]);
  const row = useCallback(({item}: {item: Flight}) => <FlightRow item={item} adults={search.adults} onPick={pick} />, [search.adults, pick]);
  return (
    <ListLayout title={`${place(search.origin)} – ${place(search.destination)}`} onBack={() => navigation.goBack()} data={list} keyOf={idOf} renderItem={row} gap="md"
      empty={error ? <ErrorState title="Could not search flights" text={error} onRetry={load} /> : !found ? <><Skeleton height={size.hero} /><Text color="muted" center>Asking the airlines. This can take a moment.</Text></>
        : found.items.length ? <EmptyState text="No non-stop flights." action="Show all flights" onAction={() => setNonStop(false)} />
        : <EmptyState text="No flights on this day." action="Change search" onAction={() => navigation.goBack()} />}>
      <Text color="muted">{fmtDate(Date.parse(`${search.departDate}T00:00:00`))} · {search.adults === 1 ? '1 adult' : `${search.adults} adults`} · {CABINS[search.cabinClass]}</Text>
      {found?.items.length ? (
        <>
          <View style={styles.tags}>{SORTS.map(s => <Chip key={s} label={s} on={s === sort} onPress={() => setSort(s)} />)}<Chip label="Non-stop" on={nonStop} onPress={() => setNonStop(!nonStop)} /></View>
          <Text variant="small" color="muted">{messages.farePreview}</Text>
        </>
      ) : null}
    </ListLayout>
  );
};

const TITLES = Object.keys(ADULT_TITLES) as Title[];

export const FlightPassengersScreen = ({navigation, route}: ScreenProps<'FlightPassengers'>) => {
  const {search, searchId, flight, until} = route.params;
  const user = useAppSelector(s => s.auth.name);
  const [people, setPeople] = useState<Person[]>(() => Array.from({length: search.adults}, (_, i) => (i === 0 ? ownPerson(user) : newPerson())));
  const {contact, valid, form} = useContact();
  /** Shown after the first try, and corrected while the user types. */
  const [tried, setTried] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [over, setOver] = useState(false);
  const [busy, setBusy] = useState(false);
  const change = (at: number, part: Partial<Person>) => {setPeople(list => list.map((p, i) => (i === at ? {...p, ...part} : p))); setError(null);};

  const book = async () => {
    setTried(true);
    setError(null);
    if (Date.now() >= until) {setOver(true); return;}
    if (!valid || people.some(personError)) {setError(messages.checkPassengers); return;}
    setBusy(true);
    try {
      const trip = await bookFlight(searchId, flight.id, contact, people.map(p => {
        const title = p.title as Title;
        return {title, firstName: tidy(p.first), lastName: tidy(p.last), gender: ADULT_TITLES[title]!};
      }));
      // The user may have gone back while the airline was asked. The fixed price then ends by itself.
      if (navigation.isFocused()) {navigation.navigate('TravelReview', {trip});}
    } catch (e) {
      if (e instanceof ApiError && e.status === 410) {setOver(true);} else {setError((e as Error).message || messages.unknown);}
    }
    setBusy(false);
  };
  return (
    <ScreenLayout title="Passengers" onBack={() => navigation.goBack()}>
      <Card>
        <Text raw variant="title">{place(search.origin)} – {place(search.destination)}</Text>
        <Row label={`${flight.airline} · ${flight.flightNo}`} value={`${flightTime(flight.depTime)} – ${flightTime(flight.arrTime)}`} />
        <Row label="Travel date" value={fmtDate(Date.parse(`${search.departDate}T00:00:00`))} />
        {/* Without a label: the airline does not say whether it is for one passenger or for all. */}
        <Text variant="title">{money(flight.price)}</Text>
        <Text variant="small" color="muted">{messages.farePreview}</Text>
      </Card>
      <Text color="muted">{messages.passengerId}</Text>
      {people.map((p, i) => (
        <PersonCard key={i} heading={`Adult ${i + 1}`} label={people.length > 1 ? ` ${i + 1}` : ''} titles={TITLES} person={p} tried={tried} busy={busy} onChange={part => change(i, part)} />
      ))}
      <ContactCard form={form} tried={tried} busy={busy} onEdit={() => setError(null)} />
      {error ? <Text color="bad">{error}</Text> : null}
      {over ? <><Text color="bad" center>{messages.searchOver}</Text><Button label="Search again" onPress={searchAgain} /></>
        : <Button label="Continue" loading={busy} onPress={book} />}
      <Text variant="small" color="muted" center>Nothing is charged yet.</Text>
    </ScreenLayout>
  );
};
const styles = StyleSheet.create({
  between: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: space.md},
  tags: {flexDirection: 'row', flexWrap: 'wrap', gap: space.sm},
  dim: {opacity: 0.5},
});
