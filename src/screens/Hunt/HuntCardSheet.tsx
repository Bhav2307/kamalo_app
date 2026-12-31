import React, {useRef, useState} from 'react';
import {ActivityIndicator, View} from 'react-native';
import {Button, Coin, CountUp, Text} from '../../components/atoms';
import {SheetLayout} from '../../components/templates/SheetLayout';
import {openCard} from '../../features/hunt/thunks';
import type {OpenResult} from '../../features/hunt/types';
import {useAppDispatch, useAppSelector} from '../../hooks';
import {openLink} from '../../navigation/openLink';
import type {ScreenProps} from '../../navigation/types';
import {colors, size} from '../../theme';
import type {LinkTarget} from '../../types/models';
import {fmt} from '../../utils/format';
import {messages} from '../../utils/validators';
import {ClueCard} from './ClueCard';
import {ScratchSurface} from './ScratchSurface';

/** Opens one card. A scratch card is rubbed, a weekly or squad reward is claimed with a button. */
export const HuntCardSheet = ({navigation, route}: ScreenProps<'HuntCard'>) => {
  const {id} = route.params;
  const dispatch = useAppDispatch();
  const listed = useAppSelector(s => s.hunt.data?.cards.find(c => c.id === id));
  // An opened card leaves the list, so what it was is kept. A card straight from a payment may not be listed yet.
  const [card] = useState(listed);
  const scratch = !card || card.type === 'scratch';
  const [result, setResult] = useState<OpenResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [rubbed, setRubbed] = useState(false);
  const busy = useRef(false);
  const open = async () => {
    if (busy.current || result) {return;}
    busy.current = true;
    setError(null);
    const res = await dispatch(openCard(id));
    busy.current = false;
    if (openCard.fulfilled.match(res)) {setResult(res.payload);} else {setError(res.payload ?? 'Something went wrong');}
  };
  const reveal = () => {setRubbed(true); open();};
  const go = (link: LinkTarget) => {navigation.goBack(); openLink(link);};
  const shown = rubbed && !!result;
  const won = !result ? <ActivityIndicator color={colors.copperHi} /> : (
    <><Coin s={size.coinLg} /><CountUp variant="big" color="copperHi" value={result.coins} format={fmt} /><Text color="muted">Coins</Text></>
  );
  return (
    <SheetLayout onClose={() => navigation.goBack()}>
      <Text variant="h3" center>{shown ? `You won ${fmt(result.coins)} Coins` : card?.title ?? 'Scratch card'}</Text>
      {error ? (
        <><Text color="bad" center>{error}</Text>{error === messages.cardUnknown ? <Button label="Try again" onPress={reveal} /> : null}</>
      ) : scratch ? (
        <>
          <ScratchSurface open={shown} onStart={open} onDone={() => setRubbed(true)}>{won}</ScratchSurface>
          {rubbed ? null : <Button variant="link" label="Show without scratching" onPress={reveal} />}
        </>
      ) : rubbed ? <View style={styles.won}>{won}</View> : <Button label={card.coins ? `CLAIM ${fmt(card.coins)} COINS` : 'CLAIM'} onPress={reveal} />}
      {shown && result.clue ? <ClueCard clue={result.clue} onGo={go} /> : null}
      <Button variant={shown ? 'ghost' : 'link'} label={shown ? 'Done' : 'Later'} onPress={() => navigation.goBack()} />
    </SheetLayout>
  );
};
const styles = {won: {alignItems: 'center'}} as const;
