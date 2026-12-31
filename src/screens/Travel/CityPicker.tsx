import React, {useCallback, useEffect, useState} from 'react';
import {IconName} from '../../components/atoms';
import {EmptyState, ErrorState, ListItem, SearchBar, Skeleton} from '../../components/molecules';
import {ListLayout} from '../../components/templates/ListLayout';
import type {City} from '../../features/travel/types';
import {useT} from '../../hooks';
import type {Tone} from '../../theme';
import {messages} from '../../utils/validators';

/** The server is asked once the user stops typing. */
const TYPING_MS = 350;
const MIN_LETTERS = 2;
const keyOf = (c: City) => c.id;
/** Finds a city on the server. `fetch` and `onPick` must stay the same. */
export const CityPicker = ({title, icon, tone, fetch, onPick, onBack}: {title: string; icon: IconName; tone: Tone; fetch: (q: string) => Promise<City[]>; onPick: (c: City) => void; onBack: () => void}) => {
  const t = useT();
  const [q, setQ] = useState('');
  const [tries, setTries] = useState(0);
  const [answer, setAnswer] = useState<{q: string; items: City[]; error: string | null} | null>(null);
  const asked = q.trim();
  useEffect(() => {
    if (asked.length < MIN_LETTERS) {return;}
    let current = true;
    const timer = setTimeout(async () => {
      let next = {q: asked, items: [] as City[], error: null as string | null};
      try {next = {...next, items: await fetch(asked)};} catch (e) {next = {...next, error: (e as Error).message || messages.unknown};}
      if (current) {setAnswer(next);}
    }, TYPING_MS);
    return () => {current = false; clearTimeout(timer);};
  }, [asked, tries, fetch]);
  const known = answer?.q === asked ? answer : null;
  const row = useCallback(({item: c}: {item: City}) => <ListItem icon={icon} tone={tone} title={c.name} onPress={() => onPick(c)} />, [icon, tone, onPick]);
  return (
    <ListLayout title={t(title)} onBack={onBack} data={asked.length < MIN_LETTERS ? [] : known?.items ?? []} keyOf={keyOf} renderItem={row}
      empty={asked.length < MIN_LETTERS ? <EmptyState text="Type the first letters of the city." /> : !known ? <Skeleton />
        : known.error ? <ErrorState title="Could not load the cities" text={known.error} onRetry={() => {setAnswer(null); setTries(n => n + 1);}} /> : <EmptyState text="No cities match." />}>
      <SearchBar placeholder="Search for a city" value={q} onChangeText={setQ} autoCorrect={false} />
    </ListLayout>
  );
};
