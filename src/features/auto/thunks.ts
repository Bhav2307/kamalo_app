import {createAsyncThunk} from '@reduxjs/toolkit';
import type {AppDispatch, RootState} from '../../app/store';
import {pushToServer} from '../sync/push';
import {toMandate} from '../sync/mappers';
import {approveMandate, cancelMandate, mandateIntent, setMandateOn} from './api';
import {autoActions} from './slice';

/** The server first creates the mandate ("awaiting approval"). The user's PIN has been taken by the time this runs, so it is approved at once. */
export const createMandate = createAsyncThunk('auto/create', async ({purpose, amount}: {purpose: string; amount: number}) => {
  const intent = await mandateIntent(purpose, amount);
  if (!intent?.id) {throw new Error('Could not set up AutoPay. Please try again.');}
  return toMandate(await approveMandate(intent.id));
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
