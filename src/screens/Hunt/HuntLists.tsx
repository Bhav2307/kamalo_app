import React, {memo, useCallback, useEffect, useState} from 'react';
import {ActivityIndicator} from 'react-native';
import {IconBox, Text} from '../../components/atoms';
import {CardRow, EmptyState, ErrorState, ListItem, Segmented} from '../../components/molecules';
import {ListLayout} from '../../components/templates/ListLayout';
import {getLeaders, getPastRewards} from '../../features/hunt/api';
import type {Leader, PastReward} from '../../features/hunt/types';
import {useT} from '../../hooks';
import type {ScreenProps} from '../../navigation/types';
import {colors, size} from '../../theme';
import {fmt, fmtDateTime} from '../../utils/format';

/** Loads a list when the screen opens. An answer for an earlier choice is dropped. `load` must stay the same between renders. */
const useList = <T, >(load: () => Promise<T[]>) => {
  const [turn, setTurn] = useState(0);
  const [state, setState] = useState<{items: T[] | null; error: string | null}>({items: null, error: null});
  useEffect(() => {
    let current = true;
    setState({items: null, error: null});
    load().then(items => {if (current) {setState({items, error: null});}}, e => {if (current) {setState({items: null, error: (e as Error).message});}});
    return () => {current = false;};
  }, [load, turn]);
  const retry = useCallback(() => setTurn(n => n + 1), []);
  const empty = (text: string) => (state.error ? <ErrorState title="Could not load this" text={state.error} onRetry={retry} /> : state.items ? <EmptyState text={text} /> : <ActivityIndicator color={colors.copperHi} />);
  return {items: state.items ?? [], empty};
};

const RewardRow = memo(({reward: r, first, last}: {reward: PastReward; first: boolean; last: boolean}) => (
  <CardRow first={first} last={last}>
    <ListItem icon={r.coins ? 'gift' : 'target'} tone={r.coins ? 'good' : 'muted'} title={r.title} sub={r.ts ? fmtDateTime(r.ts) : undefined} right={<Text variant="title" color={r.coins ? 'good' : 'muted'}>{r.coins ? '+' : ''}{fmt(r.coins)}</Text>} />
  </CardRow>
));
export const HuntRewardsScreen = ({navigation}: ScreenProps<'HuntRewards'>) => {
  const t = useT();
  const {items, empty} = useList(getPastRewards);
  return (
    <ListLayout title={t('Past rewards')} onBack={() => navigation.goBack()} data={items} keyOf={r => r.id}
      renderItem={({item, index}) => <RewardRow reward={item} first={index === 0} last={index === items.length - 1} />} empty={empty('No rewards yet. Your first card is one payment away.')} />
  );
};

const LeaderRow = memo(({leader: l, first, last}: {leader: Leader; first: boolean; last: boolean}) => (
  <CardRow first={first} last={last}>
    <ListItem left={l.rank <= 3 ? <IconBox name="star" tone={l.rank === 1 ? 'amber' : l.rank === 2 ? 'muted' : 'copper'} s={size.iconBox} /> : <IconBox name="user" tone="sky" s={size.iconBox} />}
      title={`${l.rank}. ${l.name}`} sub={l.me ? 'You' : undefined} right={<Text variant="title" color={l.me ? 'copperHi' : 'text'}>{fmt(l.coins)}</Text>} />
  </CardRow>
));
const EVERYONE = 'Everyone';
const everyone = () => getLeaders('all');
const friends = () => getLeaders('community');
export const HuntLeadersScreen = ({navigation}: ScreenProps<'HuntLeaders'>) => {
  const t = useT();
  const [scope, setScope] = useState(EVERYONE);
  const {items, empty} = useList(scope === EVERYONE ? everyone : friends);
  return (
    <ListLayout title={t('Leaderboard')} onBack={() => navigation.goBack()} data={items} keyOf={l => l.key}
      renderItem={({item, index}) => <LeaderRow leader={item} first={index === 0} last={index === items.length - 1} />} empty={empty('Nobody is on the list yet this week.')}>
      <Segmented options={[EVERYONE, 'My friends']} value={scope} onChange={setScope} slide />
    </ListLayout>
  );
};
