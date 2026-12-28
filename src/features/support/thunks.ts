import {createAsyncThunk} from '@reduxjs/toolkit';
import type {AppDispatch, RootState} from '../../app/store';
import {api} from '../../services/apiClient';
import {endpoints} from '../../services/endpoints';
import {env} from '../../services/env';
import {supportActions} from './slice';
import {DAY, balance} from '../../utils/rules';
import {fmt, fmtDate, inr} from '../../utils/format';
import {createTicket} from './api';

export const raiseTicket = createAsyncThunk('support/raise', async (t: {cat: string; order: string; desc: string}) => {
  const res = await createTicket(t.cat, t.order, t.desc);
  return {...t, id: res.id ?? res.ticket_id ?? '', ts: Date.now(), status: 'Open' as const};
});

/** Keyword replies, as in the original. No real assistant is behind it. */
export const chatReply = (text: string, state: RootState): string => {
  const q = text.toLowerCase();
  const pending = state.orders.items.find(t => t.status === 'refund_pending');
  if (q.includes('refund')) {
    return pending ? `Your refund of ${inr(pending.amount)} for ${pending.title} is in progress. It should reach your ${pending.method} by ${fmtDate(pending.ts + 5 * DAY)}.` : 'You have no pending refunds right now.';
  }
  if (q.includes('coin')) {return `You have ${fmt(balance(state.rewards.ledger))} Coins. Coins for partner offers credit within 48 hours of confirmation. Your Coin ledger shows every entry.`;}
  if (q.includes('auto') || q.includes('mandate')) {return 'Open Auto KAMALO, tap the mandate and choose Cancel. It stops future debits right away.';}
  if (q.includes('agent')) {return 'I am raising this for our team. Please use "Raise a ticket" so we can follow up.';}
  return 'I can help with payments, refunds, Coins and Auto KAMALO. You can also raise a ticket.';
};

/** The assistant answers by keyword on the server too. If the server cannot be reached the app answers with the same kind of rule. */
export const askAssistant = (q: string) => async (dispatch: AppDispatch, getState: () => RootState) => {
  dispatch(supportActions.say({me: true, t: q}));
  let reply: string | null = null;
  if (!env.useMock) {
    try {reply = (await api.post<{reply: string}>(endpoints.chat, {message: q})).reply;} catch (e) {reply = `I could not answer that: ${(e as Error).message}. Please try again or raise a ticket.`;}
  } else {
    await new Promise<void>(r => setTimeout(() => r(), 1100));
  }
  dispatch(supportActions.say({me: false, t: reply ?? chatReply(q, getState())}));
};
