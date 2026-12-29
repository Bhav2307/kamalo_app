import React, {memo, useCallback, useMemo, useState} from 'react';
import {Button, Text} from '../../components/atoms';
import {Card, CardRow, ChipRow, EmptyState, ListItem} from '../../components/molecules';
import {ListLayout} from '../../components/templates/ListLayout';
import {ScreenLayout} from '../../components/templates/ScreenLayout';
import {togglePref} from '../../features/auth/thunks';
import {selectNotices} from '../../features/notifications/selectors';
import {readAllNotices, readNotice} from '../../features/notifications/thunks';
import {useAppDispatch, useAppSelector, useT} from '../../hooks';
import type {ScreenProps} from '../../navigation/types';
import {openLink} from '../../navigation/openLink';
import {fmtDateTime} from '../../utils/format';
import {NotifCat, Notice} from '../../types/models';

const ICONS = {offers: 'bolt', coins: 'star', payments: 'wallet', auto: 'auto'} as const;

const NoticeRow = memo(({notice: n, first, last, onPress}: {notice: Notice; first: boolean; last: boolean; onPress: (n: Notice) => void}) => (
  <CardRow first={first} last={last}>
    <ListItem icon={ICONS[n.cat]} tone="pink" title={n.title} sub={`${n.body}\n${fmtDateTime(n.ts)}`}
      right={n.read ? <Text> </Text> : <Text color="copper">●</Text>} onPress={() => onPress(n)} />
  </CardRow>
));
const noticeKey = (n: Notice) => n.id;

export const NotificationsScreen = ({navigation}: ScreenProps<'Notifications'>) => {
  const t = useT();
  const dispatch = useAppDispatch();
  const all = useAppSelector(selectNotices);
  const [filter, setFilter] = useState('All');
  const list = useMemo(() => all.filter(n => filter === 'All' || n.cat === filter.toLowerCase()), [all, filter]);
  const open = useCallback((n: Notice) => {dispatch(readNotice(n.id)); if (n.link) {openLink(n.link);}}, [dispatch]);
  const count = list.length;
  const row = useCallback(({item, index}: {item: Notice; index: number}) => <NoticeRow notice={item} first={index === 0} last={index === count - 1} onPress={open} />, [count, open]);
  return (
    <ListLayout title={t('Notifications')} onBack={() => navigation.goBack()} action={<Button variant="link" label="Mark all read" onPress={() => dispatch(readAllNotices())} />}
      data={list} keyOf={noticeKey} renderItem={row} empty={<EmptyState text="Nothing here yet." />}
      after={<Button variant="ghost" label="Notification settings" onPress={() => navigation.navigate('NotificationSettings')} />}>
      <ChipRow options={['All', 'Offers', 'Coins', 'Payments', 'Auto']} value={filter} onChange={setFilter} />
    </ListLayout>
  );
};

export const NotificationSettingsScreen = ({navigation}: ScreenProps<'NotificationSettings'>) => {
  const dispatch = useAppDispatch();
  const prefs = useAppSelector(s => s.auth.prefs);
  const items: [NotifCat, string, string][] = [['offers', 'Offers', 'Deals and boosters'], ['coins', 'Coins', 'Earned and expiring'], ['payments', 'Payments', 'Success, failure, refunds'], ['auto', 'Auto', 'Before every auto-debit']];
  return (
    <ScreenLayout title="Notification settings" onBack={() => navigation.goBack()}>
      <Card>{items.map(([k, title, sub]) => <ListItem key={k} icon={ICONS[k]} tone="amber" title={title} sub={sub} toggle={prefs[k]} onPress={() => dispatch(togglePref(k))} />)}</Card>
    </ScreenLayout>
  );
};
