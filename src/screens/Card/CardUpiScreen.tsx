import React, {useEffect, useState} from 'react';
import {AppState, Linking} from 'react-native';
import {Button, Text} from '../../components/atoms';
import {Card} from '../../components/molecules';
import {ScreenLayout} from '../../components/templates/ScreenLayout';
import {getUpiResult, launchUpi} from '../../features/card/api';
import type {UpiResult, UpiStatus} from '../../features/card/types';
import type {ScreenProps} from '../../navigation/types';
import {fmtDateTime} from '../../utils/format';
import {messages} from '../../utils/validators';

const RESULT: Record<UpiStatus, [string, 'good' | 'bad' | 'text']> = {
  success: ['Payment successful', 'good'],
  failed: ['Payment failed', 'bad'],
  cancelled: ['Payment cancelled', 'text'],
  pending: ['Checking your payment', 'text'],
  unknown: ['Not confirmed yet', 'text'],
};
/** A payment without a final answer is asked about this often by itself. After that the user can ask. */
const ASK_MS = 3000;
const ASK_TIMES = 10;

/** UPI from the card happens in the Zokudo app. This screen opens it, and asks the server about the payment the app came back with. */
export const CardUpiScreen = ({navigation, route}: ScreenProps<'CardUpi'>) => {
  const {returned, requestId} = route.params ?? {};
  const [opening, setOpening] = useState(false);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<UpiResult | null>(null);
  const [opened, setOpened] = useState(!!returned);
  /** Goes up to ask again. */
  const [round, setRound] = useState(0);
  useEffect(() => {
    if (!requestId) {return;}
    let live = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const ask = async (times: number) => {
      let got: UpiResult = {status: 'unknown', ts: null};
      let problem: string | null = null;
      try {got = await getUpiResult(requestId);} catch (e) {problem = (e as Error).message;}
      if (!live) {return;}
      setResult(got);
      setError(problem);
      if (got.status === 'pending' && times < ASK_TIMES) {timer = setTimeout(() => ask(times + 1), ASK_MS);} else {setChecking(false);}
    };
    setChecking(true);
    ask(1);
    return () => {live = false; clearTimeout(timer);};
  }, [requestId, round]);
  useEffect(() => {
    if (!requestId) {return;}
    const sub = AppState.addEventListener('change', state => {if (state === 'active') {setRound(r => r + 1);}});
    return () => sub.remove();
  }, [requestId]);
  const open = async () => {
    if (opening) {return;}
    setOpening(true);
    setError(null);
    // The next payment gets its own ID. The answer about the last one must not be shown for it.
    setResult(null);
    setChecking(false);
    navigation.setParams({returned: undefined, requestId: undefined});
    try {
      const link = await launchUpi();
      setOpened(true);
      await Linking.openURL(link).catch(() => {setOpened(false); throw new Error(messages.zokudoApp);});
    } catch (e) {setError((e as Error).message);}
    setOpening(false);
  };
  // Back without an ID, for example by switching apps: there is nothing to ask about.
  const shown: UpiStatus | null = requestId ? result?.status ?? 'pending' : opened && !opening ? 'unknown' : null;
  const final = shown === 'success' || shown === 'failed' || shown === 'cancelled';
  return (
    <ScreenLayout title="Pay by UPI" onBack={() => navigation.goBack()}>
      <Card><Text color="muted">You pay in the app of our card partner Zokudo, with the money on your card. Then you come back here.</Text></Card>
      {shown ? (
        <Card>
          <Text variant="h3" color={RESULT[shown][1]}>{RESULT[shown][0]}</Text>
          {final && result?.ts ? <Text color="muted">{fmtDateTime(result.ts)}</Text> : null}
          {final ? null : <Text color="muted">{messages.upiUnknown}</Text>}
        </Card>
      ) : null}
      {error ? <Text color="bad">{error}</Text> : null}
      {requestId && !final ? <Button label="Check again" loading={checking} onPress={() => setRound(round + 1)} /> : null}
      <Button variant={shown && !final ? 'ghost' : 'primary'} label="Open the Zokudo app" loading={opening} disabled={checking} onPress={open} />
      <Button variant="link" label="Card transactions" onPress={() => navigation.navigate('CardTransactions')} />
    </ScreenLayout>
  );
};
