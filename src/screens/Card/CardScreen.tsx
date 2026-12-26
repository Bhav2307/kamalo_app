import React, {useEffect, useState} from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {Button, Gradient, Text} from '../../components/atoms';
import {Band, Card, ListItem, PinPad, Row} from '../../components/molecules';
import {ScreenLayout} from '../../components/templates/ScreenLayout';
import {cardActions} from '../../features/card/slice';
import {applyCard, changeCardLimit, loadCardSecrets, setCardControl} from '../../features/card/thunks';
import {notify} from '../../features/notifications/thunks';
import {useAppDispatch, useAppSelector, useToast} from '../../hooks';
import type {ScreenProps} from '../../navigation/types';
import {radius, size, space} from '../../theme';
import {copy} from '../../utils/clipboard';
import {inr} from '../../utils/format';

export const CardScreen = ({navigation}: ScreenProps<'Card'>) => {
  const dispatch = useAppDispatch();
  const toast = useToast();
  const kyc = useAppSelector(s => s.auth.kyc);
  const name = useAppSelector(s => s.auth.name);
  const card = useAppSelector(s => s.card);
  const [shown, setShown] = useState(false);
  const [askPin, setAskPin] = useState(false);
  const [pin, setPin] = useState('');
  const [back, setBack] = useState(false);
  useEffect(() => {
    if (!shown) {return;}
    const t = setTimeout(() => setShown(false), 15000);
    return () => {clearTimeout(t); dispatch(cardActions.clearSecrets());};
  }, [shown, dispatch]);
  const apply = async () => {
    const res = await dispatch(applyCard());
    if (applyCard.fulfilled.match(res)) {
      dispatch(notify({cat: 'payments', title: 'Your card is ready', body: 'Your KAMALO virtual card is active. Earn Coins on every swipe.', link: {screen: 'Card'}}));
    }
  };
  if (kyc !== 'full') {
    return (
      <ScreenLayout title="KAMALO Prepaid Card" onBack={() => navigation.goBack()}>
        <Card><Text variant="h3" center>Full KYC needed</Text><Text color="muted" center>The KAMALO Prepaid Card needs full KYC (Aadhaar and a selfie). It takes about 2 minutes.</Text><Button label="Complete KYC" onPress={() => navigation.navigate('Kyc')} /></Card>
      </ScreenLayout>
    );
  }
  return (
    <ScreenLayout title="KAMALO Prepaid Card" onBack={() => navigation.goBack()}>
      {card.status !== 'active' ? (
        <>
          <Band g="night" eyebrow="Virtual RuPay card" title="Everyday payments + rewards" text="Free virtual card, ready in seconds." />
          {card.error ? <Text color="bad">{card.error}</Text> : null}
          <Button label="Get my virtual card · free" loading={card.request === 'loading'} onPress={apply} />
        </>
      ) : (
        <>
          <Pressable accessibilityRole="button" accessibilityLabel="Flip card" onPress={() => setBack(!back)}>
            <Gradient name={card.frozen ? 'silver' : 'night'} decorated style={styles.plastic}>
              <Text variant="title" color="white">KAMALO · RuPay</Text>
              {back ? <><Text variant="h3" color="white">CVV {shown ? card.cvv : '•••'}</Text><Text color="white">Virtual card. Do not share your CVV.</Text></>
                : <><Text variant="h3" color="white">{shown ? card.num : `•••• •••• •••• ${card.last4 ?? card.num?.slice(-4)}`}</Text>
                  <View style={styles.between}><Text color="white">{name || 'KAMALO USER'}</Text><Text color="white">{card.exp}</Text></View></>}
            </Gradient>
          </Pressable>
          {askPin ? <PinPad length={4} value={pin} onChange={setPin} onSubmit={async () => {setAskPin(false); setPin(''); await dispatch(loadCardSecrets()); setShown(true);}} /> : null}
          <Button variant="ghost" label="Show details" onPress={() => setAskPin(true)} />
          <Button variant="ghost" label="Copy number" onPress={async () => {copy(card.num ?? (await dispatch(loadCardSecrets())) ?? ''); toast('Card number copied');}} />
          <Card>
            <ListItem icon="snow" tone="sky" title="Freeze card" sub="Block all payments instantly" toggle={card.frozen}
              onPress={() => {dispatch(setCardControl('frozen')); toast(card.frozen ? 'Card unfrozen' : 'Card frozen. No payments will go through.');}} />
            <ListItem icon="globe" tone="teal" title="Online payments" toggle={card.online} onPress={() => dispatch(setCardControl('online'))} />
            <ListItem icon="store" tone="lime" title="POS machines" toggle={card.pos} onPress={() => dispatch(setCardControl('pos'))} />
            <ListItem icon="wifi" tone="violet" title="Tap to pay" toggle={card.contactless} onPress={() => dispatch(setCardControl('contactless'))} />
          </Card>
          <Card>
            <Row label="Monthly limit" value={inr(card.limit)} />
            <View style={styles.between}>
              <Button small variant="ghost" label="−5,000" onPress={() => dispatch(changeCardLimit(card.limit - 5000))} />
              <Button small variant="ghost" label="−1,000" onPress={() => dispatch(changeCardLimit(card.limit - 1000))} />
              <Button small variant="ghost" label="+1,000" onPress={() => dispatch(changeCardLimit(card.limit + 1000))} />
              <Button small variant="ghost" label="+5,000" onPress={() => dispatch(changeCardLimit(card.limit + 5000))} />
            </View>
          </Card>
          <Button label="Load card from wallet" onPress={() => navigation.navigate('Wallet')} />
        </>
      )}
    </ScreenLayout>
  );
};
const styles = StyleSheet.create({
  plastic: {borderRadius: radius.lg, padding: space.xl, gap: space.lg, minHeight: size.hero, justifyContent: 'space-between'},
  between: {flexDirection: 'row', justifyContent: 'space-between'},
});
