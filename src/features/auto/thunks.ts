import {createAsyncThunk} from '@reduxjs/toolkit';
import type {AppDispatch, RootState} from '../../app/store';
import {env} from '../../services/env';
import {fmtDate, inr, uid} from '../../utils/format';
import {DAY} from '../../utils/rules';
import {notify} from '../notifications/thunks';
import {pushToServer} from '../sync/push';
import {toMandate} from '../sync/mappers';
import {syncFromServer} from '../sync/thunks';
import {approveMandate, cancelMandate, mandateIntent, sendMandateAlert, setMandateOn} from './api';
import {autoActions} from './slice';

/** The server first creates the mandate ("awaiting approval"). The user's PIN has been taken by the time this runs, so it is approved at once. */
export const createMandate = createAsyncThunk('auto/create', async ({purpose, amount}: {purpose: string; amount: number}) => {
  const intent = await mandateIntent(purpose, amount);
  if (intent?.id) {return toMandate(await approveMandate(intent.id));}
  if (!env.useMock) {throw new Error('Could not set up AutoPay. Please try again.');}
  return {id: uid('UMN'), n: purpose, amt: amount, on: true, next: fmtDate(Date.now() + 5 * DAY), history: []};
});

export const toggleMandate = (id: string) => (dispatch: AppDispatch, getState: () => RootState) => {
  dispatch(autoActions.toggle(id));
  const m = getState().auto.mandates.find(x => x.id === id);
  if (m) {dispatch(pushToServer(() => setMandateOn(id, m.on)));}
};

export const removeMandate = (id: string) => (dispatch: AppDispatch) => {
  dispatch(autoActions.cancel(id));
  dispatch(pushToServer(() => cancelMandate(id)));
};

/** Asks the server to send the alert. Without a server the app writes the same alert into the inbox itself. */
export const sendPreDebitAlert = (id: string) => async (dispatch: AppDispatch, getState: () => RootState) => {
  const m = getState().auto.mandates.find(x => x.id === id);
  if (!m) {return;}
  if (env.useMock) {
    dispatch(notify({cat: 'auto', title: `${m.n} debit tomorrow`, body: `${inr(m.amt)} will be auto-paid.`}));
    return;
  }
  if (await dispatch(pushToServer(() => sendMandateAlert(id)))) {dispatch(syncFromServer());}
};
