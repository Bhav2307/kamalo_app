import React, {useCallback, useState} from 'react';
import {useFocusEffect} from '@react-navigation/native';
import {IconName, Text} from '../../components/atoms';
import {Card, Row} from '../../components/molecules';
import {policyLines, readable, tripFacts} from '../../features/travel/details';
import type {TravelType, Trip, TripStatus} from '../../features/travel/types';
import type {Tone} from '../../theme';
import {clock} from '../../utils/format';
import {messages} from '../../utils/validators';

export const TRAVEL_ICON: Record<TravelType, IconName> = {flight: 'plane', bus: 'bus', hotel: 'bed'};
export const TRIP_LABEL: Record<TripStatus, [string, Tone]> = {
  draft: ['Not paid', 'muted'], queued: ['Confirming', 'warn'], pending: ['Confirming', 'warn'], confirmed: ['Booked', 'good'], failed: ['Not booked', 'bad'],
  cancelling: ['Cancelling', 'warn'], cancelled: ['Cancelled', 'sky'], unknown: ['Checking', 'warn'],
};

const secondsTo = (till: number) => Math.max(0, Math.ceil((till - Date.now()) / 1000));
/** Draws only itself each second. `onEnd` must stay the same. */
export const HoldTimer = ({till, onEnd}: {till: number; onEnd: () => void}) => {
  const [left, setLeft] = useState(() => secondsTo(till));
  useFocusEffect(useCallback(() => {
    const tick = () => {const s = secondsTo(till); setLeft(s); if (!s) {onEnd();}};
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [till, onEnd]));
  return <Text color={left <= 60 ? 'warn' : 'muted'}>Price held for {clock(left)}</Text>;
};

export const Facts = ({details}: {details: Record<string, unknown>}) => <>{tripFacts(details).map(([label, value]) => <Row key={label} label={label} value={value} />)}</>;

const Terms = ({title, lines, empty, own}: {title: string; lines: string[]; empty?: string; /** The app's own words, which it can translate. */ own?: boolean}) => (lines.length || empty ? (
  <Card>
    <Text variant="title">{title}</Text>
    {lines.length ? lines.map((l, i) => <Text key={i} raw={!own} variant="small" color="soft">{l}</Text>) : <Text variant="small" color="muted">{empty}</Text>}
  </Card>
) : null);
export const CancellationTerms = ({trip}: {trip: Trip}) => <Terms own title="Cancellation policy" lines={policyLines(trip.details.cancellation_policies)} empty={messages.travelNoPolicy} />;
/** Everything the guest must know before paying for a hotel. */
export const HotelTerms = ({trip}: {trip: Trip}) => (
  <>
    <Terms title="To pay at the hotel" lines={readable(trip.details.supplements)} />
    <CancellationTerms trip={trip} />
    <Terms title="Hotel conditions" lines={readable(trip.details.rate_conditions)} />
  </>
);
