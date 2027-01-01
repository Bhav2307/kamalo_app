import React, {memo, useCallback, useMemo, useState} from 'react';
import {StyleSheet, View} from 'react-native';
import {useFocusEffect, useNavigation} from '@react-navigation/native';
import {Button, glassStyles, holdLights, IconBox, Text} from '../../components/atoms';
import {Card, EmptyState, ErrorState, Row, Section, Skeleton} from '../../components/molecules';
import {ScreenLayout} from '../../components/templates/ScreenLayout';
import {selectLaunch} from '../../features/launch/selectors';
import {loadLaunch, spinForDiscount} from '../../features/launch/thunks';
import type {Launch, LaunchDraw, LaunchSpin} from '../../features/launch/types';
import {useAppDispatch, useAppSelector, useToast} from '../../hooks';
import type {ScreenProps} from '../../navigation/types';
import {radius, size, space} from '../../theme';
import {fmtDateTime, money} from '../../utils/format';
import {messages} from '../../utils/validators';
import {SpinWheel} from '../Hunt/SpinWheel';
import {LaunchClock, LaunchPhoto, LaunchPrice} from './parts';

const STATE_TEXT: Partial<Record<Launch['status'], string>> = {ended: 'This launch has ended.', drawn: 'This launch has ended.', off: 'This launch is not available right now.'};

const Product = memo(({launch: l, skew, hidePrice, onTime}: {launch: Launch; skew: number; /** The wheel is still turning to it. */ hidePrice: boolean; onTime: () => void}) => {
  const nav = useNavigation();
  const {product: p, me} = l;
  const live = l.status === 'live';
  const price = hidePrice ? p.price : me.price;
  const buy = () => nav.navigate('Payment', {request: {kind: 'product', title: p.name, brand: null, amount: me.price, coins: 0, picture: {image: p.image, art: p.art}, server: {purpose: 'product', product: p.id}}});
  return (
    <Card style={styles.product}>
      <LaunchPhoto launch={hidePrice ? {...l, me: {...me, spin: null}} : l} height={size.launchHero} />
      <View style={styles.body}>
        <Text variant="h2">{p.name}</Text>
        <LaunchPrice launch={l} hidden={hidePrice} variant="h2" />
        {live ? <LaunchClock key="end" till={l.endsAt} skew={skew} label="Ends in" onEnd={onTime} /> : l.status === 'upcoming' ? <LaunchClock key="start" till={l.startsAt} skew={skew} label="Starts in" onEnd={onTime} /> : <Text color="muted">{STATE_TEXT[l.status]}</Text>}
        {live && me.canSpin ? <Text color="muted">Spin the wheel first, so that you do not miss your discount.</Text> : null}
        {live ? <Button variant={me.canSpin ? 'ghost' : 'primary'} label={`BUY NOW · ${money(price)}`} disabled={hidePrice} onPress={buy} /> : null}
      </View>
    </Card>
  );
});

const resultText = (percent: number) => (percent ? `You won ${percent}% off` : 'No discount this time');
const rounded = (n: number) => Math.round(n * 10) / 10;

const Wheel = memo(({launch: l, turning, onTurning}: {launch: Launch; turning: boolean; onTurning: (on: boolean) => void}) => {
  const dispatch = useAppDispatch();
  const toast = useToast();
  const [result, setResult] = useState<LaunchSpin | null>(null);
  const faces = useMemo(() => l.slices.map(s => ({text: `${s.percent}%`, coins: 0, color: null})), [l.slices]);
  const start = async () => {
    onTurning(true); setResult(null);
    const res = await dispatch(spinForDiscount(l.id));
    if (spinForDiscount.fulfilled.match(res)) {setResult(res.payload); return;}
    onTurning(false);
    toast(res.payload ?? messages.unknown);
  };
  const stop = useCallback(() => onTurning(false), [onTurning]);
  const {spin, canSpin, discountUsed} = l.me;
  const spun = !turning && spin !== null;
  if (!faces.length) {return null;}
  return (
    <Section title="Spin for a discount">
      <Card>
        <SpinWheel slices={faces} stop={result} onStop={stop} />
        {spun ? <Text variant="h3" center color={spin ? 'copperHi' : 'text'}>{resultText(spin)}</Text> : null}
        {spun && spin ? <Text color="muted" center>{discountUsed ? 'You have used this discount.' : l.status === 'live' ? 'For one piece, in one order, until the launch ends.' : 'This discount can no longer be used.'}</Text> : null}
        {turning || canSpin ? <><Text color="muted" center>You can spin once.</Text><Button label="SPIN" loading={turning} onPress={start} /></> : null}
        {l.status === 'upcoming' ? <Text color="muted" center>You can spin when the launch starts.</Text> : null}
        <View style={styles.chances}>
          {l.slices.map((s, i) => <View key={i} style={[styles.chance, glassStyles.surface]}><Text variant="bodyBold">{s.percent ? `${s.percent}% off` : 'No discount'}</Text><Text variant="small" color="muted">{rounded(s.chance)}% chance</Text></View>)}
        </View>
      </Card>
    </Section>
  );
});

const Draw = memo(({draw: d, me, status}: {draw: LaunchDraw; me: Launch['me']; status: Launch['status']}) => (
  <Section title="Lucky draw">
    <Card>
      <View style={styles.prize}>
        <IconBox name="gift" tone="amber" s={size.coinLg} />
        <View style={styles.grow}><Text variant="small" color="muted">Prize</Text><Text variant="h3">{d.prize}</Text><Text variant="small" color="muted">{d.winners} {d.winners === 1 ? 'winner' : 'winners'}</Text></View>
      </View>
      {status === 'drawn' ? (
        <>
          {me.won ? <Text variant="h3" color="copperHi">You won the lucky draw!</Text> : me.entered ? <Text color="muted">You did not win this time.</Text> : null}
          {me.won ? <Text color="muted">Our team will contact you about your prize.</Text> : null}
          {d.drawnAt ? <Row label="Drawn on" value={fmtDateTime(d.drawnAt)} /> : null}
          {d.names.length ? <><Text variant="bodyBold">Winners</Text>{d.names.map((n, i) => <Text key={i} raw>{n}</Text>)}</> : <Text color="muted">There was no winner.</Text>}
        </>
      ) : (
        <>
          {me.entered ? <Text variant="bodyBold" color="good">You are in the lucky draw</Text>
            : status === 'live' || status === 'upcoming' ? <Text color="muted">Buy this product during the launch to enter. Each buyer is entered once.</Text> : null}
          {status === 'ended' ? <Text color="muted">The winners will be picked soon.</Text> : <Text variant="small" color="muted">Winners are picked after the launch ends. Refunded orders do not count.</Text>}
        </>
      )}
    </Card>
  </Section>
));

export const LaunchScreen = ({navigation, route}: ScreenProps<'Launch'>) => {
  const {id} = route.params;
  const dispatch = useAppDispatch();
  const launch = useAppSelector(useMemo(() => selectLaunch(id), [id]));
  const skew = useAppSelector(s => s.launch.skew);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  /** The result is known before the wheel stands, and must not be given away. */
  const [turning, setTurning] = useState(false);
  const load = useCallback(async () => {
    const res = await dispatch(loadLaunch(id));
    setError(loadLaunch.rejected.match(res) ? res.payload ?? messages.unknown : null);
  }, [dispatch, id]);
  // Also after a payment, when the user comes back here. The link of the picture is renewed too.
  useFocusEffect(useCallback(() => {load();}, [load]));
  useFocusEffect(useCallback(() => holdLights(), []));
  const refresh = async () => {setRefreshing(true); await load(); setRefreshing(false);};
  return (
    <ScreenLayout title={launch?.title || 'Product launch'} onBack={() => navigation.goBack()} onRefresh={refresh} refreshing={refreshing}>
      {launch ? (
        <>
          <Product launch={launch} skew={skew} hidePrice={turning} onTime={load} />
          {launch.status === 'live' || launch.status === 'upcoming' || launch.me.spin !== null ? <Wheel launch={launch} turning={turning} onTurning={setTurning} /> : null}
          {launch.draw ? <Draw draw={launch.draw} me={launch.me} status={launch.status} /> : null}
        </>
      ) : error === messages.launchGone ? <EmptyState text={error} action="Close" onAction={() => navigation.goBack()} />
        : error ? <ErrorState title="Could not load the launch" text={error} onRetry={refresh} /> : <><Skeleton height={size.hero} /><Skeleton height={size.hero} /></>}
    </ScreenLayout>
  );
};
const styles = StyleSheet.create({
  product: {padding: space.none, gap: space.none, overflow: 'hidden'},
  body: {padding: space.lg, gap: space.md},
  chances: {flexDirection: 'row', flexWrap: 'wrap', gap: space.sm},
  chance: {flexGrow: 1, flexBasis: '40%', alignItems: 'center', borderRadius: radius.sm, paddingVertical: space.sm},
  prize: {flexDirection: 'row', alignItems: 'center', gap: space.md},
  grow: {flex: 1},
});
