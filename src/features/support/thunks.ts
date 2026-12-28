import {createAsyncThunk} from '@reduxjs/toolkit';
import type {AppDispatch} from '../../app/store';
import {api} from '../../services/apiClient';
import {endpoints} from '../../services/endpoints';
import {supportActions} from './slice';
import {createTicket} from './api';

export const raiseTicket = createAsyncThunk('support/raise', async (t: {cat: string; order: string; desc: string}) => {
  const res = await createTicket(t.cat, t.order, t.desc);
  return {...t, id: res.id ?? res.ticket_id ?? '', ts: Date.now(), status: 'Open' as const};
});

/** The answer comes from the server's assistant. */
export const askAssistant = (q: string) => async (dispatch: AppDispatch) => {
  dispatch(supportActions.say({me: true, t: q}));
  let reply: string;
  try {reply = (await api.post<{reply: string}>(endpoints.chat, {message: q})).reply;} catch (e) {
    reply = `I could not answer that: ${(e as Error).message}. Please try again or raise a ticket.`;
  }
  dispatch(supportActions.say({me: false, t: reply}));
};
