import React from 'react';
import {StyleSheet, View} from 'react-native';
import {Chip, Text} from '../../components/atoms';
import {Card, FormField} from '../../components/molecules';
import type {Title} from '../../features/travel/types';
import {space} from '../../theme';
import {isDeliveryName, messages} from '../../utils/validators';
import {tidy} from './contact';

/** A traveller as the form holds them. The server wants both names. */
export interface Person {title: Title | ''; first: string; last: string}
/** The first traveller is usually the user. */
export const ownPerson = (name: string): Person => {
  const names = tidy(name).split(' ');
  return names.length > 1 ? {title: '', first: names.slice(0, -1).join(' '), last: names[names.length - 1]} : {title: '', first: names[0], last: ''};
};
export const newPerson = (): Person => ({title: '', first: '', last: ''});
export const personError = (p: Person): string | null =>
  !p.title ? messages.passengerTitle : !isDeliveryName(tidy(p.first)) || !isDeliveryName(tidy(p.last)) ? messages.passengerName : null;

/** How the titles are written on screen. */
const TITLE_NAME: Record<Title, string> = {Mr: 'Mr', Mrs: 'Mrs', Ms: 'Ms', Miss: 'Miss', Mstr: 'Master'};
export const PersonCard = ({heading, label, titles, person: p, tried, busy, onChange}: {
  heading: string; /** Tells the fields of several people apart, such as " 2". */ label: string; titles: Title[]; person: Person; tried: boolean; busy: boolean; onChange: (part: Partial<Person>) => void;
}) => {
  const wrong = tried ? personError(p) : null;
  return (
    <Card>
      <Text variant="title">{heading}</Text>
      <View style={styles.row}>{titles.map(x => <Chip key={x} label={TITLE_NAME[x]} on={x === p.title} onPress={() => {if (!busy) {onChange({title: x});}}} />)}</View>
      <FormField label={`First name${label}`} value={p.first} autoCapitalize="words" autoCorrect={false} editable={!busy} onChangeText={first => onChange({first})} />
      <FormField label={`Last name${label}`} value={p.last} autoCapitalize="words" autoCorrect={false} editable={!busy} onChangeText={last => onChange({last})} />
      {wrong ? <Text variant="small" color="bad">{wrong}</Text> : null}
    </Card>
  );
};
const styles = StyleSheet.create({row: {flexDirection: 'row', flexWrap: 'wrap', gap: space.sm}});
