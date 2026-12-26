import React, {useState} from 'react';
import {StyleSheet, View} from 'react-native';
import {Badge, Button, Input, Text} from '../../components/atoms';
import {Band, Card, ChipRow, EmptyState, ListItem, Row, SearchBar, FormField} from '../../components/molecules';
import {ScreenLayout} from '../../components/templates/ScreenLayout';
import {FAQ, TICKET_TOPICS} from '../../data/catalog';
import {selectSupport} from '../../features/support/selectors';
import {supportActions} from '../../features/support/slice';
import {chatReply, raiseTicket} from '../../features/support/thunks';
import {useAppDispatch, useAppSelector, useT} from '../../hooks';
import type {ScreenProps} from '../../navigation/types';
import {colors, radius, size, space} from '../../theme';
import {fmtDate} from '../../utils/format';
import {messages} from '../../utils/validators';
import {store} from '../../app/store';

export const HelpScreen = ({navigation}: ScreenProps<'Help'>) => {
  const t = useT();
  const {tickets} = useAppSelector(selectSupport);
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const list = FAQ.filter(f => f.join(' ').toLowerCase().includes(q.toLowerCase()));
  return (
    <ScreenLayout title={t('Help and support')} onBack={() => navigation.goBack()}>
      <Band g="teal" eyebrow="We are here 24x7" title="How can we help?" text="Search, chat with us, or raise a ticket." />
      <SearchBar placeholder="Search for help" value={q} onChangeText={setQ} />
      {q ? null : <ChipRow scroll={false} options={TICKET_TOPICS} value="" onChange={v => setQ(v.split(' ')[0])} />}
      <Card>{list.length ? list.map(([, question, answer]) => (
        <ListItem key={question} title={question} sub={open === question ? answer : undefined} onPress={() => setOpen(open === question ? null : question)} />
      )) : <Text color="muted">No answers match. Try chatting with us.</Text>}</Card>
      <Button label="Chat with us" icon="chat" onPress={() => navigation.navigate('Chat')} />
      <Button variant="ghost" label="Raise a ticket" onPress={() => navigation.navigate('TicketForm')} />
      {tickets.length ? <Button variant="ghost" label={`My tickets (${tickets.length})`} onPress={() => navigation.navigate('Tickets')} /> : null}
      <Card><Text variant="title">Grievance officer</Text><Row label="Email" value="grievance@kamalo.example" /><Row label="Hours" value="Mon to Sat, 9 AM to 6 PM" /></Card>
    </ScreenLayout>
  );
};

export const ChatScreen = ({navigation}: ScreenProps<'Chat'>) => {
  const dispatch = useAppDispatch();
  const {chat} = useAppSelector(selectSupport);
  const [text, setText] = useState('');
  const send = (q: string) => {
    if (!q.trim()) {return;}
    dispatch(supportActions.say({me: true, t: q.trim()}));
    setText('');
    setTimeout(() => dispatch(supportActions.say({me: false, t: chatReply(q, store.getState())})), 1100);
  };
  return (
    <ScreenLayout title="Chat with KAMALO" onBack={() => navigation.goBack()} footer={
      <View style={styles.composer}>
        <Input accessibilityLabel="Type your question" placeholder="Type your question" value={text} onChangeText={setText} onSubmitEditing={() => send(text)} style={styles.grow} />
        <Button label="Send" onPress={() => send(text)} />
      </View>
    }>
      <View style={styles.bot}><Text>Hi! I'm the KAMALO assistant. Ask me about payments, refunds, Coins or Auto KAMALO.</Text></View>
      {chat.map((m, i) => <View key={i} style={m.me ? styles.me : styles.bot}><Text color={m.me ? 'ink' : 'text'}>{m.t}</Text></View>)}
      <ChipRow scroll={false} options={['Where is my refund?', 'Coins not credited', 'Cancel Auto KAMALO', 'Talk to an agent']} value="" onChange={send} />
    </ScreenLayout>
  );
};

export const TicketFormScreen = ({navigation}: ScreenProps<'TicketForm'>) => {
  const dispatch = useAppDispatch();
  const orders = useAppSelector(s => s.orders.items);
  const {status, error} = useAppSelector(selectSupport);
  const [cat, setCat] = useState(TICKET_TOPICS[0]);
  const [order, setOrder] = useState('None');
  const [desc, setDesc] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const submit = async () => {
    if (desc.trim().length < 10) {setProblem(messages.ticket); return;}
    const res = await dispatch(raiseTicket({cat, order: order === 'None' ? '' : order, desc: desc.trim()}));
    if (raiseTicket.fulfilled.match(res)) {setDone(res.payload.id);}
  };
  return (
    <ScreenLayout title="Raise a ticket" onBack={() => navigation.goBack()}>
      {done ? (
        <><Card><Text variant="h2" color="good">Ticket raised</Text><Text color="muted">{done}</Text></Card><Button label="View my tickets" onPress={() => navigation.replace('Tickets')} /></>
      ) : (
        <>
          <Text variant="small" color="muted">Topic</Text>
          <ChipRow scroll={false} options={TICKET_TOPICS} value={cat} onChange={setCat} />
          <Text variant="small" color="muted">Order (optional)</Text>
          <ChipRow options={['None', ...Array.from(new Set(orders.map(o => o.title))).slice(0, 5)]} value={order} onChange={setOrder} />
          <FormField label="Description" multiline value={desc} error={problem} onChangeText={v => {setDesc(v); setProblem(null);}} />
          {error ? <Text color="bad">{error}</Text> : null}
          <Button label="Submit ticket" loading={status === 'loading'} onPress={submit} />
        </>
      )}
    </ScreenLayout>
  );
};

export const TicketsScreen = ({navigation}: ScreenProps<'Tickets'>) => {
  const {tickets} = useAppSelector(selectSupport);
  return (
    <ScreenLayout title="My tickets" onBack={() => navigation.goBack()}>
      {tickets.length ? tickets.map(x => (
        <Card key={x.id}><Text variant="bodyBold">{x.id} · {x.cat}</Text><Text color="muted">{x.desc}</Text><Text variant="small" color="faint">{fmtDate(x.ts)}</Text><Badge label={x.status} tone="sky" /></Card>
      )) : <EmptyState text="No open tickets" />}
    </ScreenLayout>
  );
};
const styles = StyleSheet.create({
  composer: {flexDirection: 'row', gap: space.sm, padding: space.md, borderTopWidth: size.border, borderTopColor: colors.line},
  grow: {flex: 1},
  me: {alignSelf: 'flex-end', maxWidth: '85%', backgroundColor: colors.copperHi, borderRadius: radius.md, padding: space.md},
  bot: {alignSelf: 'flex-start', maxWidth: '85%', backgroundColor: colors.surfaceRaised, borderRadius: radius.md, padding: space.md},
});
