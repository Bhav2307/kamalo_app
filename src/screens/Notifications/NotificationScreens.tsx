import React, {useState} from 'react';
import {Button, Text} from '../../components/atoms';
import {Card, ChipRow, EmptyState, ListItem} from '../../components/molecules';
import {ScreenLayout} from '../../components/templates/ScreenLayout';
import {authActions} from '../../features/auth/slice';
import {selectNotices} from '../../features/notifications/selectors';
import {noticeActions} from '../../features/notifications/slice';
import {notify} from '../../features/notifications/thunks';
import {useAppDispatch, useAppSelector, useT} from '../../hooks';
import type {ScreenProps} from '../../navigation/types';
import {openLink} from '../../navigation/openLink';
import {fmtDateTime} from '../../utils/format';
import {NotifCat} from '../../types/models';

const ICONS = {offers: 'bolt', coins: 'star', payments: 'wallet', auto: 'auto'} as const;

export const NotificationsScreen = ({navigation}: ScreenProps<'Notifications'>) => {
  const t = useT();
  const dispatch = useAppDispatch();
  const all = useAppSelector(selectNotices);
  const [filter, setFilter] = useState('All');
  const list = all.filter(n => filter === 'All' || n.cat === filter.toLowerCase());
  return (
    <ScreenLayout title={t('Notifications')} onBack={() => navigation.goBack()} action={<Button variant="link" label="Mark all read" onPress={() => dispatch(noticeActions.markAllRead())} />}>
      <ChipRow options={['All', 'Offers', 'Coins', 'Payments', 'Auto']} value={filter} onChange={setFilter} />
      {list.length ? <Card>{list.map(n => (
        <ListItem key={n.id} icon={ICONS[n.cat]} tone="pink" title={n.title} sub={`${n.body}\n${fmtDateTime(n.ts)}`}
          right={n.read ? <Text> </Text> : <Text color="copper">●</Text>}
          onPress={() => {dispatch(noticeActions.markRead(n.id)); if (n.link) {openLink(n.link);}}} />
      ))}</Card> : <EmptyState text="Nothing here yet." />}
      <Button variant="ghost" label="Notification settings" onPress={() => navigation.navigate('NotificationSettings')} />
    </ScreenLayout>
  );
};

export const NotificationSettingsScreen = ({navigation}: ScreenProps<'NotificationSettings'>) => {
  const dispatch = useAppDispatch();
  const prefs = useAppSelector(s => s.auth.prefs);
  const items: [NotifCat, string, string][] = [['offers', 'Offers', 'Deals and boosters'], ['coins', 'Coins', 'Earned and expiring'], ['payments', 'Payments', 'Success, failure, refunds'], ['auto', 'Auto', 'Before every auto-debit']];
  return (
    <ScreenLayout title="Notification settings" onBack={() => navigation.goBack()}>
      <Card>{items.map(([k, title, sub]) => <ListItem key={k} icon={ICONS[k]} tone="amber" title={title} sub={sub} toggle={prefs[k]} onPress={() => dispatch(authActions.togglePref(k))} />)}</Card>
      <Button label="Send a test notification" onPress={() => dispatch(notify({cat: 'offers', title: 'Test notification', body: 'Notifications are working.'}))} />
    </ScreenLayout>
  );
};
