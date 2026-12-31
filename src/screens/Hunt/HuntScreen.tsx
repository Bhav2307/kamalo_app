import React, {memo, useCallback, useDeferredValue, useEffect, useState} from 'react';
import {StyleSheet, View} from 'react-native';
import {useFocusEffect, useNavigation} from '@react-navigation/native';
import {Button, holdLights, Icon, IconBox, ProgressBar, Text} from '../../components/atoms';
import {Card, EmptyState, ErrorState, ListItem, Section, Skeleton, Stat, StatRow} from '../../components/molecules';
import {ScreenLayout} from '../../components/templates/ScreenLayout';
import {getPaths} from '../../features/hunt/api';
import {stepLink} from '../../features/hunt/links';
import {spinState} from '../../features/hunt/selectors';
import {loadHunt, spin} from '../../features/hunt/thunks';
import type {Hunt, HuntPath, SpinResult} from '../../features/hunt/types';
import {useAppDispatch, useAppSelector, useT, useToast} from '../../hooks';
import {openLink} from '../../navigation/openLink';
import type {ScreenProps} from '../../navigation/types';
import {colors, radius, size, space} from '../../theme';
import {days as inDays, fmt, fmtDate, inr} from '../../utils/format';
import {ClueCard} from './ClueCard';
import {SpinWheel} from './SpinWheel';

const Goal = memo(({goal}: {goal: Hunt['goal']}) => (
  <Section title="Daily goal">
    <Card>
      <Text color="muted">{goal.rewarded ? `Daily goal complete · ${fmt(goal.coins)} Coins added` : `${goal.completed}/${goal.total} done · complete all for ${fmt(goal.coins)} Coins`}</Text>
      <ProgressBar pct={goal.total ? (goal.completed / goal.total) * 100 : 0} />
      {goal.steps.map(s => {
        const link = s.done ? undefined : stepLink(s.id);
        return <ListItem key={s.id} title={s.title} left={<IconBox name={s.done ? 'check' : 'target'} tone={s.done ? 'good' : 'muted'} s={size.iconBox - space.sm} round />} onPress={link && (() => openLink(link))} />;
      })}
    </Card>
  </Section>
));

const LETTERS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
/** The date has no time, so it is read as a plain day and not moved to the time zone of the phone. */
const letterOf = (date: string): string => {const [y, m, d] = date.split('-').map(Number); return LETTERS[new Date(y, m - 1, d).getDay()] ?? '';};
const Week = memo(({week, streak, day}: {week: Hunt['week']; streak: Hunt['streak']; day: string}) => (
  <Section title="This week">
    <Card>
      <StatRow><Stat plain label="Your streak" value={inDays(streak.count)} tone="copperDot" /><Stat plain label="Best streak" value={inDays(streak.max)} /></StatRow>
      {streak.today ? null : <Text variant="small" color="muted">Make a payment today to keep your streak.</Text>}
      <View style={styles.week}>
        {week.days.map(d => (
          <View key={d.date} style={styles.day}>
            <View style={[styles.dot, d.paid && styles.paid, d.date === day && styles.today]}>{d.paid ? <Icon name="check" color="ink" size={size.iconSm} /> : null}</View>
            <Text variant="tiny" color={d.date === day ? 'copperHi' : 'muted'}>{letterOf(d.date)}</Text>
          </View>
        ))}
      </View>
      <Text color="muted">{week.done ? 'Weekly goal reached' : `Pay on ${week.goal} days this week for ${fmt(week.coins)} Coins`}</Text>
    </Card>
  </Section>
));

const Wheel = memo(({data}: {data: Hunt['spin']}) => {
  const dispatch = useAppDispatch();
  const toast = useToast();
  /** What the wheel looked like when it was started. The fresh numbers arrive while it is still turning. */
  const [turning, setTurning] = useState<Hunt['spin'] | null>(null);
  const [result, setResult] = useState<SpinResult | null>(null);
  const [ended, setEnded] = useState(false);
  const {slices, needed, paidToday} = turning ?? data;
  const state = spinState(turning ?? data);
  const start = async () => {
    setTurning(data); setResult(null); setEnded(false);
    const res = await dispatch(spin());
    if (spin.fulfilled.match(res)) {setResult(res.payload); return;}
    setTurning(null);
    toast(res.payload ?? 'Something went wrong');
  };
  const stop = useCallback(() => {setTurning(null); setEnded(true);}, []);
  if (!slices.length) {return null;}
  const left = Math.max(1, needed - paidToday);
  return (
    <Section title="Spin the wheel">
      <Card>
        <SpinWheel slices={slices} stop={result} onStop={stop} />
        {ended && result ? <Text variant="h3" center color={result.coins ? 'copperHi' : 'text'}>{result.coins ? `You won ${fmt(result.coins)} Coins` : result.label || 'Better luck next time'}</Text> : null}
        {state === 'free' ? <Text color="muted" center>This is a practice spin. Later, {needed} payments in a day unlock your daily spin.</Text> : null}
        {state === 'locked' ? <Text color="muted" center>{left === 1 ? 'Make 1 more payment today to spin' : `Make ${left} more payments today to spin`}</Text> : null}
        {state === 'used' ? <Text color="muted" center>You have used your spin today. Come back tomorrow.</Text> : null}
        <Button label={state === 'free' ? 'Practice spin' : 'SPIN'} loading={!!turning} disabled={state === 'locked' || state === 'used'} onPress={start} />
      </Card>
    </Section>
  );
});

const Squad = memo(({squad}: {squad: Hunt['squad']}) => (
  <Section title="Squad reward">
    <Card>
      <Text color="muted">{squad.done ? 'Squad goal reached' : `${squad.paid}/${squad.goal} friends paid this week · ${fmt(squad.coins)} Coins`}</Text>
      <ProgressBar pct={squad.goal ? (squad.paid / squad.goal) * 100 : 0} />
      <Button variant="ghost" label="INVITE FRIENDS" onPress={() => openLink({screen: 'ReferSheet'})} />
    </Card>
  </Section>
));

/** Silver and Gold paths. Nothing is shown until the admin switches them on. */
const Paths = memo(() => {
  const [paths, setPaths] = useState<HuntPath[]>([]);
  useEffect(() => {
    let current = true;
    getPaths().then(p => {if (current) {setPaths(p);}}, () => {});
    return () => {current = false;};
  }, []);
  return paths.length ? (
    <Section title="Paths">
      {paths.map(p => (
        <Card key={p.id}>
          <Text variant="title">{p.title}</Text>{p.text ? <Text color="muted">{p.text}</Text> : null}
          {p.goal !== null && p.progress !== null ? <><Text>{fmt(p.progress)} / {fmt(p.goal)}</Text><ProgressBar pct={(p.progress / p.goal) * 100} /></> : null}
        </Card>
      ))}
    </Section>
  ) : null;
});

const Cards = memo(({cards, minAmount}: {cards: Hunt['cards']; minAmount: number}) => {
  const nav = useNavigation();
  return (
    <Section title="Cards to open">
      <Card>
        {cards.length ? cards.map(c => (
          <ListItem key={c.id} springy icon="gift" tone="amber" title={c.title} sub={c.expires ? `Open before ${fmtDate(c.expires)}` : 'Tap to open'} onPress={() => nav.navigate('HuntCard', {id: c.id})} />
        )) : <Text color="muted">Pay {inr(minAmount)} or more to get a scratch card.</Text>}
      </Card>
    </Section>
  );
});

const Links = memo(() => {
  const nav = useNavigation();
  return (
    <Card>
      <ListItem icon="gift" tone="pink" title="Past rewards" onPress={() => nav.navigate('HuntRewards')} />
      <ListItem icon="star" tone="amber" title="Leaderboard" sub="This week's ranking" onPress={() => nav.navigate('HuntLeaders')} />
    </Card>
  );
});

export const HuntScreen = ({navigation}: ScreenProps<'Hunt'>) => {
  const t = useT();
  const dispatch = useAppDispatch();
  const hunt = useAppSelector(s => s.hunt.data);
  const error = useAppSelector(s => s.hunt.error);
  const [refreshing, setRefreshing] = useState(false);
  // Also after a payment, a card or an invite, when the user comes back here.
  useFocusEffect(useCallback(() => {dispatch(loadHunt());}, [dispatch]));
  // Still lights: the phone draws only when something changes, and scrolling has the whole frame for itself.
  useFocusEffect(useCallback(() => holdLights(), []));
  /** The top of the page comes with the first frame and the rest right after it, so the screen opens faster. */
  const all = useDeferredValue(true, false);
  const refresh = async () => {setRefreshing(true); await dispatch(loadHunt()); setRefreshing(false);};
  return (
    <ScreenLayout title={t('KAMALO Treasure Hunt')} onBack={() => navigation.goBack()} onRefresh={refresh} refreshing={refreshing}>
      {!hunt ? (error ? <ErrorState title="Could not load the treasure hunt" text={error} onRetry={refresh} /> : <><Skeleton height={size.hero} /><Skeleton height={size.hero} /></>)
        : !hunt.enabled ? <EmptyState text="The treasure hunt is closed right now." /> : (
          <>
            <Goal goal={hunt.goal} />
            <Cards cards={hunt.cards} minAmount={hunt.minAmount} />
            {hunt.clue ? <ClueCard clue={hunt.clue} onGo={openLink} /> : null}
            {all ? (
              <>
                <Wheel data={hunt.spin} />
                <Week week={hunt.week} streak={hunt.streak} day={hunt.day} />
                <Squad squad={hunt.squad} />
                <Paths />
                <Links />
              </>
            ) : null}
          </>
        )}
    </ScreenLayout>
  );
};
const styles = StyleSheet.create({
  week: {flexDirection: 'row', justifyContent: 'space-between'},
  day: {alignItems: 'center', gap: space.xs},
  dot: {width: size.dotLine, height: size.dotLine, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.dotOff},
  paid: {backgroundColor: colors.copper},
  today: {borderWidth: size.border * 2, borderColor: colors.copperHi},
});
