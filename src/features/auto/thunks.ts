import {createAsyncThunk} from '@reduxjs/toolkit';
import type {AppDispatch, RootState} from '../../app/store';
import {ApiError} from '../../services/apiClient';
import type {Debit, Mandate} from '../../types/models';
import {getMandates} from '../sync/api';
import {pushToServer} from '../sync/push';
import {toMandate} from '../sync/mappers';
import {isNewest, outdate, startRead} from '../sync/order';
import {syncAfterPayment, syncNotices} from '../sync/thunks';
import {approveMandate, cancelMandate, mandateIntent, setMandateOn, testAlert, testRun} from './api';
import {autoActions} from './slice';
import type {MandateDraft, MandateFailure, MandateTerms} from './types';

const FAILED = 'Could not set up AutoPay. Please try again.';

/** The list holds only approved mandates, so it tells whether an approval without a clear answer went through. */
const findApproved = async (id: string): Promise<Mandate | null> => {
  try {
    const found = (await getMandates()).items.find(m => m.id === id);
    return found ? toMandate(found) : null;
  } catch {return null;}
};

/** Makes a mandate that waits for approval. The server's answer decides what the approval screen shows. */
export const startMandate = createAsyncThunk<MandateDraft, MandateTerms>('auto/start', async terms => {
  const made = await mandateIntent(terms);
  if (!made?.id) {throw new Error(FAILED);}
  const method = made.method === 'wallet' || made.method === 'upi' ? made.method : terms.method;
  return {id: made.id, method, amount: made.amount ?? terms.amount, max: made.max_amount ?? terms.max};
});

/** The user has agreed to the terms by the time this runs. The app never asks for a UPI PIN. It can be tried again with the same draft. */
export const confirmMandate = createAsyncThunk<Mandate, MandateDraft, {rejectValue: MandateFailure}>('auto/confirm', async (draft, {rejectWithValue}) => {
  try {
    const mandate = toMandate(await approveMandate(draft.id, draft.method === 'wallet'));
    outdate(['mandates'], startRead());
    return mandate;
  } catch (e) {
    const approved = await findApproved(draft.id);
    if (approved) {outdate(['mandates'], startRead()); return approved;}
    return rejectWithValue({message: (e as Error).message || FAILED, gone: e instanceof ApiError && [404, 409, 410].includes(e.status)});
  }
});

/** Test server only. */
export const sendTestAlert = createAsyncThunk<void, string, {state: RootState}>('auto/testAlert', async (id, {dispatch}) => {
  await testAlert(id);
  await dispatch(syncNotices());
});
/** Test server only: makes the next payment now. Returns null when nothing was settled, because the server will try again. */
export const runTestPayment = createAsyncThunk<Debit | null, string, {state: RootState}>('auto/testRun', async (id, {dispatch, getState}) => {
  const newest = () => getState().auto.mandates.find(m => m.id === id)?.history[0];
  const before = newest()?.ts;
  await testRun(id);
  const read = startRead();
  const {items} = await getMandates();
  if (getState().auth.token && isNewest('mandates', read)) {dispatch(autoActions.applyServer(items.map(toMandate)));}
  await Promise.all([dispatch(syncAfterPayment()), dispatch(syncNotices())]);
  const debit = newest();
  return debit && debit.ts !== before ? debit : null;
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
