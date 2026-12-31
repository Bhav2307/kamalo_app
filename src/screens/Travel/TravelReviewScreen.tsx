import React, {useCallback, useRef, useState} from 'react';
import {useFocusEffect} from '@react-navigation/native';
import {Button, Text} from '../../components/atoms';
import {Card, ErrorState} from '../../components/molecules';
import {ScreenLayout} from '../../components/templates/ScreenLayout';
import {getTrip} from '../../features/travel/api';
import {openTrip, searchAgain} from '../../navigation/openTrip';
import type {ScreenProps} from '../../navigation/types';
import type {PayRequest} from '../../types/models';
import {fmt, money} from '../../utils/format';
import {messages} from '../../utils/validators';
import {Facts, HoldTimer, HotelTerms} from './parts';

/** The fixed price, before payment. The amount is the one of the booking, never that of the search. */
export const TravelReviewScreen = ({navigation, route}: ScreenProps<'TravelReview'>) => {
  const {trip} = route.params;
  const till = trip.expiresAt ?? 0;
  const [over, setOver] = useState(() => till <= Date.now());
  const end = useCallback(() => setOver(true), []);
  /** After the payment sheet has been open the trip may be paid. Until that is known, there is no Pay button. */
  const [check, setCheck] = useState<'ready' | 'busy' | 'error'>('ready');
  const read = useRef(0);
  const recheck = useCallback(async () => {
    const mine = ++read.current;
    setCheck('busy');
    try {
      const now = await getTrip(trip.id);
      if (mine !== read.current) {return;}
      if (now.status === 'draft') {setCheck('ready');} else {openTrip({id: trip.id, trip: now});}
    } catch {if (mine === read.current) {setCheck('error');}}
  }, [trip.id]);
  const opened = useRef(false);
  useFocusEffect(useCallback(() => {
    if (opened.current) {recheck();}
    opened.current = true;
    // An answer that arrives after the user has left must not move them.
    return () => {read.current++;};
  }, [recheck]));

  const pay = () => {
    if (Date.now() >= till) {end(); return;}
    const request: PayRequest = {kind: 'travel', title: trip.title, brand: null, amount: trip.amount, coins: trip.coinsToEarn, noCoins: true, server: {purpose: 'travel', travel_id: trip.id}};
    setCheck('busy');
    navigation.navigate('Payment', {request});
  };
  return (
    <ScreenLayout title="Review your trip" onBack={() => navigation.goBack()}>
      <Card>
        <Text variant="title" raw>{trip.title}</Text>
        <Text variant="big">{money(trip.amount)}</Text>
        {over ? <Text color="bad">{messages.travelExpired}</Text> : <HoldTimer till={till} onEnd={end} />}
        {trip.coinsToEarn ? <Text color="copperHi">You will earn {fmt(trip.coinsToEarn)} Coins</Text> : null}
        <Text variant="small" color="muted">{messages.travelFee}</Text>
        <Facts details={trip.details} />
      </Card>
      {trip.type === 'hotel' ? <HotelTerms trip={trip} /> : null}
      {check === 'error' ? <ErrorState title="Could not check this trip" text={messages.travelRecheck} onRetry={recheck} />
        : over && check === 'ready' ? <Button label="Search again" onPress={searchAgain} />
        : <Button label={`PAY ${money(trip.amount)}`} loading={check === 'busy'} disabled={over} onPress={pay} />}
    </ScreenLayout>
  );
};
