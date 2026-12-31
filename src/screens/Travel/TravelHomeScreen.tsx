import React from 'react';
import {Band, Card, ListItem} from '../../components/molecules';
import {ScreenLayout} from '../../components/templates/ScreenLayout';
import {useT} from '../../hooks';
import type {ScreenProps} from '../../navigation/types';

export const TravelHomeScreen = ({navigation}: ScreenProps<'Travel'>) => {
  const t = useT();
  return (
    <ScreenLayout title={t('Travel')} onBack={() => navigation.goBack()}>
      <Band g="sky" eyebrow="Travel with KAMALO" title="Book a trip. Earn Coins." text="Flights, buses and hotels." />
      <Card>
        <ListItem icon="plane" tone="sky" title="Flights" sub="One way, within India" onPress={() => navigation.navigate('FlightSearch')} />
        <ListItem icon="bus" tone="lime" title="Buses" sub="Choose your own seats" onPress={() => navigation.navigate('BusSearch')} />
        <ListItem icon="bed" tone="pink" title="Hotels" sub="Pay for the whole stay" onPress={() => navigation.navigate('HotelSearch')} />
        <ListItem icon="receipt" tone="violet" title="My trips" sub="Bookings, status and vouchers" onPress={() => navigation.navigate('MyTrips')} />
      </Card>
    </ScreenLayout>
  );
};
