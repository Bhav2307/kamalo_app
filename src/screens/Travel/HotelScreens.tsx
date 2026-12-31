import React, {memo, useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {Badge, Button, Chip, Text} from '../../components/atoms';
import {Card, ChipRow, EmptyState, ErrorState, ListItem, Row, SearchBar, Skeleton} from '../../components/molecules';
import {DateTimeField} from '../../components/organisms/DateTimePicker';
import {ListLayout} from '../../components/templates/ListLayout';
import {ScreenLayout} from '../../components/templates/ScreenLayout';
import {bookHotel, getHotelCities, searchHotels} from '../../features/travel/api';
import {policyLines} from '../../features/travel/details';
import {ADULT_TITLES, SEARCH_MS} from '../../features/travel/flights';
import {arrangeHotels, CHILD_AGES, CHILD_TITLES, HOTEL_SORTS, HotelSort, MAX_CHILDREN, MAX_HOTEL_ADULTS, MAX_NIGHTS, nights, nightsText, partyText} from '../../features/travel/hotels';
import type {City, Found, Hotel, HotelOffer, HotelSearch, Title} from '../../features/travel/types';
import {useAppSelector} from '../../hooks';
import {searchAgain} from '../../navigation/openTrip';
import type {ScreenProps} from '../../navigation/types';
import {ApiError} from '../../services/apiClient';
import {size, space} from '../../theme';
import {fmtDate, isoDate, money} from '../../utils/format';
import {messages} from '../../utils/validators';
import {CityPicker} from './CityPicker';
import {ContactCard, tidy, useContact} from './contact';
import {newPerson, ownPerson, Person, PersonCard, personError} from './person';

const DAYS_AHEAD = 330;
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const today = () => addDays(new Date(), 0);
const dayText = (day: string) => fmtDate(Date.parse(`${day}T00:00:00`));
const stayText = (s: HotelSearch) => `${dayText(s.checkIn)} – ${dayText(s.checkOut)}`;
const lengthOf = (s: HotelSearch) => nights(s.checkIn, s.checkOut);
const ADULTS = Array.from({length: MAX_HOTEL_ADULTS}, (_, i) => String(i + 1));
const CHILDREN = Array.from({length: MAX_CHILDREN + 1}, (_, i) => String(i));
const AGES = CHILD_AGES.map(String);

export const HotelSearchScreen = ({navigation, route}: ScreenProps<'HotelSearch'>) => {
  const city = route.params?.city;
  const [checkIn, setCheckIn] = useState<Date | null>(null);
  const [checkOut, setCheckOut] = useState<Date | null>(null);
  const [adults, setAdults] = useState('2');
  /** One entry for each child. Empty until an age is chosen. */
  const [ages, setAges] = useState<string[]>([]);
  const [error, setError] = useState<{city?: string; checkIn?: string; checkOut?: string; ages?: string}>({});
  const last = useMemo(() => addDays(today(), DAYS_AHEAD), []);
  const arrive = (d: Date) => {
    setCheckIn(d);
    // A check-out that no longer fits is asked for again.
    setCheckOut(out => (out && out > d && out <= addDays(d, MAX_NIGHTS) ? out : null));
    setError({});
  };
  const search = () => {
    const found = {
      ...(city ? {} : {city: messages.hotelCity}),
      // The screen may have been open since yesterday.
      ...(!checkIn || checkIn < today() ? {checkIn: messages.hotelCheckIn} : {}),
      ...(!checkOut || (checkIn && checkOut <= checkIn) ? {checkOut: messages.hotelCheckOut} : {}),
      ...(ages.some(a => !a) ? {ages: messages.hotelAges} : {}),
    };
    setError(found);
    if (!city || !checkIn || !checkOut || Object.keys(found).length) {return;}
    navigation.navigate('HotelResults', {search: {cityId: city.id, cityName: city.name, checkIn: isoDate(checkIn), checkOut: isoDate(checkOut), adults: Number(adults), childrenAges: ages.map(Number)}});
  };
  return (
    <ScreenLayout title="Search hotels" onBack={() => navigation.goBack()}>
      <Card><ListItem icon="bed" tone="violet" title="City" sub={city?.name ?? 'Choose a city'} onPress={() => {setError({}); navigation.navigate('HotelCityPick');}} /></Card>
      {error.city ? <Text color="bad">{error.city}</Text> : null}
      <DateTimeField label="Check-in" value={checkIn} error={error.checkIn} minimumDate={today()} maximumDate={last} onChange={arrive} />
      <DateTimeField label="Check-out" value={checkOut} error={error.checkOut} disabled={!checkIn} minimumDate={addDays(checkIn ?? today(), 1)} maximumDate={addDays(checkIn ?? today(), MAX_NIGHTS)} onChange={d => {setCheckOut(d); setError({});}} />
      <Text variant="small" color="muted">Adults</Text>
      <ChipRow options={ADULTS} value={adults} onChange={setAdults} />
      <Text variant="small" color="muted">Children (up to 17 years)</Text>
      <ChipRow options={CHILDREN} value={String(ages.length)} onChange={v => {setAges(list => Array.from({length: Number(v)}, (_, i) => list[i] ?? '')); setError({});}} />
      {ages.map((age, i) => (
        <Card key={i}>
          <Text variant="small" color="muted">Age of child {i + 1} at check-in</Text>
          <ChipRow options={AGES} value={age} onChange={v => {setAges(list => list.map((a, k) => (k === i ? v : a))); setError({});}} />
        </Card>
      ))}
      {error.ages ? <Text color="bad">{error.ages}</Text> : null}
      <Button label="Search hotels" icon="search" onPress={search} />
    </ScreenLayout>
  );
};

export const HotelCityPickScreen = ({navigation}: ScreenProps<'HotelCityPick'>) => {
  const pick = useCallback((city: City) => navigation.popTo('HotelSearch', {city}, {merge: true}), [navigation]);
  return <CityPicker title="City" icon="bed" tone="violet" fetch={getHotelCities} onPick={pick} onBack={() => navigation.goBack()} />;
};

const HotelRow = memo(({item: h, stay, onPick}: {item: Hotel; stay: string; onPick: (h: Hotel) => void}) => (
  <Pressable accessibilityRole="button" accessibilityLabel={h.name} onPress={() => onPick(h)}>
    <Card>
      <Text raw variant="title">{h.name}</Text>
      <View style={styles.between}><Text variant="h3">From {money(h.minPrice)}</Text><Text variant="small" color="muted">{stay}</Text></View>
      <View style={styles.tags}>
        <Badge label={h.offers.length === 1 ? '1 room choice' : `${h.offers.length} room choices`} tone="sky" />
        {h.offers.some(o => o.refundable) ? <Badge label="Refundable" tone="good" /> : null}
      </View>
    </Card>
  </Pressable>
));
const hotelKey = (h: Hotel) => `${h.code}|${h.offers[0].id}`;

export const HotelResultsScreen = ({navigation, route}: ScreenProps<'HotelResults'>) => {
  const {search} = route.params;
  const [found, setFound] = useState<(Found<Hotel> & {until: number}) | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sort, setSort] = useState<HotelSort>('Cheapest');
  const [refundable, setRefundable] = useState(false);
  const [name, setName] = useState('');
  const read = useRef(0);
  const load = useCallback(async () => {
    const mine = ++read.current;
    setFound(null);
    setError(null);
    const until = Date.now() + SEARCH_MS;
    try {
      const res = await searchHotels(search);
      if (mine === read.current) {setFound({...res, until});}
    } catch (e) {if (mine === read.current) {setError((e as Error).message || messages.unknown);}}
  }, [search]);
  /** An answer that arrives after this is not used. */
  const drop = useCallback(() => {read.current++;}, []);
  useEffect(() => {load(); return drop;}, [load, drop]);
  const list = useMemo(() => (found ? arrangeHotels(found.items, sort, {refundable, name}) : []), [found, sort, refundable, name]);
  const pick = useCallback((hotel: Hotel) => {
    if (!found) {return;}
    // The server has forgotten an old search, so the hotels are asked for again.
    if (Date.now() >= found.until) {load(); return;}
    navigation.navigate('HotelOffers', {search, searchId: found.searchId, until: found.until, hotel});
  }, [found, load, navigation, search]);
  const stay = nightsText(lengthOf(search));
  const row = useCallback(({item}: {item: Hotel}) => <HotelRow item={item} stay={stay} onPick={pick} />, [stay, pick]);
  return (
    <ListLayout title={search.cityName} onBack={() => navigation.goBack()} data={list} keyOf={hotelKey} renderItem={row} gap="md"
      empty={error ? <ErrorState title="Could not search hotels" text={error} onRetry={load} /> : !found ? <><Skeleton height={size.hero} /><Text color="muted" center>Asking the hotels. This can take a moment.</Text></>
        : found.items.length ? <EmptyState text="No hotels match these filters." action="Show all hotels" onAction={() => {setRefundable(false); setName('');}} />
        : <EmptyState text="No hotels for these dates." action="Change search" onAction={() => navigation.goBack()} />}>
      <Text color="muted">{stayText(search)} · {partyText(search.adults, search.childrenAges.length)}</Text>
      {found?.items.length ? (
        <>
          <SearchBar placeholder="Search by hotel name" value={name} onChangeText={setName} autoCorrect={false} />
          <View style={styles.tags}>{HOTEL_SORTS.map(s => <Chip key={s} label={s} on={s === sort} onPress={() => setSort(s)} />)}<Chip label="Refundable" on={refundable} onPress={() => setRefundable(!refundable)} /></View>
          <Text variant="small" color="muted">{messages.hotelPrice}</Text>
        </>
      ) : null}
    </ListLayout>
  );
};

const roomsText = (o: HotelOffer) => o.rooms.join(', ');
const Policy = ({offer}: {offer: HotelOffer}) => {
  const lines = policyLines(offer.policies);
  return <>{(lines.length ? lines : [messages.hotelPolicyLater]).map((l, i) => <Text key={i} variant="small" color="muted">{l}</Text>)}</>;
};
export const HotelOffersScreen = ({navigation, route}: ScreenProps<'HotelOffers'>) => {
  const {search, searchId, until, hotel} = route.params;
  const [over, setOver] = useState(false);
  const pick = (offer: HotelOffer) => {
    if (Date.now() >= until) {setOver(true); return;}
    navigation.navigate('HotelGuests', {search, searchId, until, hotelName: hotel.name, offer});
  };
  return (
    <ScreenLayout title="Choose a room" onBack={() => navigation.goBack()}>
      <Card>
        <Text raw variant="title">{hotel.name}</Text>
        <Text color="muted">{stayText(search)} · {nightsText(lengthOf(search))}</Text>
        <Text color="muted">{partyText(search.adults, search.childrenAges.length)}</Text>
      </Card>
      <Text variant="small" color="muted">{messages.hotelPrice}</Text>
      {over ? <><Text color="bad" center>{messages.searchOver}</Text><Button label="Search again" onPress={searchAgain} /></> : hotel.offers.map((o, i) => (
        <Card key={o.id}>
          {o.rooms.length ? <Text raw variant="bodyBold">{roomsText(o)}</Text> : <Text variant="bodyBold">Room</Text>}
          <View style={styles.between}><Text variant="h3">{money(o.price)}</Text><Badge label={o.refundable ? 'Refundable' : 'Not refundable'} tone={o.refundable ? 'good' : 'muted'} /></View>
          <Policy offer={o} />
          <Button small label={hotel.offers.length > 1 ? `Choose room ${i + 1}` : 'Choose this room'} onPress={() => pick(o)} />
        </Card>
      ))}
    </ScreenLayout>
  );
};

const ADULT = Object.keys(ADULT_TITLES) as Title[];
export const HotelGuestsScreen = ({navigation, route}: ScreenProps<'HotelGuests'>) => {
  const {search, searchId, until, hotelName, offer} = route.params;
  const user = useAppSelector(s => s.auth.name);
  const {contact, valid, form} = useContact();
  const total = search.adults + search.childrenAges.length;
  /** The adults come first, because the server wants one at the top. */
  const [people, setPeople] = useState<Person[]>(() => Array.from({length: total}, (_, i) => (i === 0 ? ownPerson(user) : newPerson())));
  /** Shown after the first try, and corrected while the user types. */
  const [tried, setTried] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [over, setOver] = useState(false);
  const [busy, setBusy] = useState(false);
  const clear = () => setError(null);
  const book = async () => {
    setTried(true);
    clear();
    if (Date.now() >= until) {setOver(true); return;}
    if (!valid || people.some(personError)) {setError(messages.checkPassengers); return;}
    setBusy(true);
    try {
      const trip = await bookHotel(searchId, offer.id, contact, people.map((p, i) => ({title: p.title as Title, firstName: tidy(p.first), lastName: tidy(p.last), type: i < search.adults ? 'Adult' : 'Child'})));
      // The user may have gone back while the hotel was asked. The fixed price then ends by itself.
      if (navigation.isFocused()) {navigation.navigate('TravelReview', {trip});}
    } catch (e) {
      if (e instanceof ApiError && e.status === 410) {setOver(true);} else {setError((e as Error).message || messages.unknown);}
    }
    setBusy(false);
  };
  return (
    <ScreenLayout title="Guests" onBack={() => navigation.goBack()}>
      <Card>
        <Text raw variant="title">{hotelName}</Text>
        {offer.rooms.length ? <Text raw color="muted">{roomsText(offer)}</Text> : null}
        <Row label="Check-in" value={dayText(search.checkIn)} />
        <Row label="Check-out" value={dayText(search.checkOut)} />
        <Text variant="title">{money(offer.price)}</Text>
        <Text variant="small" color="muted">{messages.farePreview}</Text>
      </Card>
      <Text color="muted">{messages.passengerId}</Text>
      {people.map((p, i) => {
        const child = i - search.adults;
        return (
          <PersonCard key={i} heading={child < 0 ? `Adult ${i + 1}` : `Child ${child + 1} · age ${search.childrenAges[child]}`} label={total > 1 ? ` ${i + 1}` : ''} titles={child < 0 ? ADULT : CHILD_TITLES}
            person={p} tried={tried} busy={busy} onChange={part => {setPeople(l => l.map((x, k) => (k === i ? {...x, ...part} : x))); clear();}} />
        );
      })}
      <ContactCard form={form} tried={tried} busy={busy} onEdit={clear} />
      {error ? <Text color="bad">{error}</Text> : null}
      {over ? <><Text color="bad" center>{messages.searchOver}</Text><Button label="Search again" onPress={searchAgain} /></>
        : <><Text color="muted" center>{messages.hotelHold}</Text><Button label="Continue" loading={busy} onPress={book} /></>}
      <Text variant="small" color="muted" center>Nothing is charged yet.</Text>
    </ScreenLayout>
  );
};
const styles = StyleSheet.create({
  between: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: space.md},
  tags: {flexDirection: 'row', flexWrap: 'wrap', gap: space.sm},
});
