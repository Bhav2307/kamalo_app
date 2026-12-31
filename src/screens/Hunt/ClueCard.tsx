import React, {memo} from 'react';
import {Button, Text} from '../../components/atoms';
import {Card} from '../../components/molecules';
import {clueLink} from '../../features/hunt/links';
import type {Clue} from '../../features/hunt/types';
import type {LinkTarget} from '../../types/models';
import {fmtDateTime} from '../../utils/format';

/** The next action the server suggests, and another one for those who cannot do the first. */
export const ClueCard = memo(({clue, onGo}: {clue: Clue; onGo: (link: LinkTarget) => void}) => {
  const main = clueLink(clue.screen);
  const other = clue.alternate && clueLink(clue.alternate.screen);
  return (
    <Card>
      <Text variant="eyebrow" color="copperHi">YOUR NEXT CLUE</Text>
      {main ? <Button label={clue.text} onPress={() => onGo(main)} /> : <Text variant="title">{clue.text}</Text>}
      {!clue.alternate ? null : other ? <Button variant="ghost" label={clue.alternate.text} onPress={() => onGo(other)} /> : <Text>{clue.alternate.text}</Text>}
      <Text variant="small" color="muted">Do this in time and your next card can win more.</Text>
      {clue.expires ? <Text variant="small" color="amber">Until {fmtDateTime(clue.expires)}</Text> : null}
    </Card>
  );
});
