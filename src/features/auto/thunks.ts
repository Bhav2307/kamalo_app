import {createAsyncThunk} from '@reduxjs/toolkit';
import type {AppDispatch, RootState} from '../../app/store';
import {ApiError} from '../../services/apiClient';
import {openMandateCheckout} from '../../services/razorpay';
import {colors} from '../../theme';
import type {Debit, Mandate} from '../../types/models';
import {noticeActions} from '../notifications/slice';
import {getMandates} from '../sync/api';
import {pushToServer} from '../sync/push';
import {toMandate} from '../sync/mappers';
import {isNewest, outdate, startRead} from '../sync/order';
import {syncAfterPayment, syncNotices} from '../sync/thunks';
import {approveMandate, cancelMandate, confirmUpi, getMandate, mandateIntent, setMandateOn, testAlert, testRun} from './api';
import {autoActions} from './slice';
import type {BankAnswer, MandateDraft, MandateFailure, MandateTerms} from './types';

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

const WAITING = 'AWAITING_APPROVAL';
const isApproved = (status: string) => status === 'ACTIVE' || status === 'PAUSED';

/**
 * The user has agreed to the terms by the time this runs. It can be tried again with the same draft.
 * Returns null when the bank still has to answer. Then only the server can say whether the mandate is active.
 */
export const confirmMandate = createAsyncThunk<Mandate | null, MandateDraft & {name: string}, {state: RootState; rejectValue: MandateFailure}>(
  'auto/confirm',
  async ({name, ...draft}, {dispatch, getState, rejectWithValue}) => {
    let unsure = false;
    try {
      const {razorpay, ...answer} = await approveMandate(draft.id, draft.method === 'wallet');
      if (razorpay) {
        const {phone, email} = getState().auth;
        const proof = await openMandateCheckout(razorpay, {description: `AutoPay · ${name}`, contact: phone, email: email || undefined, color: colors.copper})
          .catch(() => {unsure = true; throw new Error('UPI approval was not completed. Try again.');});
        // The bank has been asked. Remember the proof until the server has it, even if the app closes.
        dispatch(autoActions.setWaiting({id: draft.id, name, proof: {razorpay_payment_id: proof.razorpay_payment_id, razorpay_signature: proof.razorpay_signature}}));
        return null;
      }
      if (answer.status === WAITING) {dispatch(autoActions.setWaiting({id: draft.id, name})); return null;}
      outdate(['mandates'], startRead());
      return toMandate(answer);
    } catch (e) {
      const approved = await findApproved(draft.id);
      if (approved) {outdate(['mandates'], startRead()); return approved;}
      return rejectWithValue({message: (e as Error).message || FAILED, gone: e instanceof ApiError && [404, 409, 410].includes(e.status), unsure});
    }
  },
);

type Store = {dispatch: AppDispatch; getState: () => RootState};
/** The waiting screen and the return to the app can ask at the same moment. The proof is sent once. */
const asking = new Map<string, Promise<BankAnswer>>();
const askBank = async (id: string, {dispatch, getState}: Store): Promise<BankAnswer> => {
  const waiting = () => getState().auto.waiting?.find(w => w.id === id);
  let refused = false;
  const mine = waiting();
  if (mine?.proof) {
    try {await confirmUpi(id, mine.proof); dispatch(autoActions.setWaiting({id, name: mine.name}));} catch (e) {
      // Only a wrong proof or an unknown mandate can never succeed. Anything else is tried again later.
      refused = e instanceof ApiError && [400, 404, 422].includes(e.status);
    }
  }
  let status: string;
  try {
    const found = await getMandate(id);
    status = found.status;
    if (!getState().auth.token) {return 'waiting';}
    if (isApproved(status)) {
      outdate(['mandates'], startRead());
      dispatch(autoActions.upsert(toMandate(found)));
      dispatch(autoActions.endWaiting(id));
      return 'active';
    }
  } catch (e) {
    if (!(e instanceof ApiError && e.status === 404)) {return 'waiting';}
    status = '';
  }
  if (status === WAITING && !refused) {return 'waiting';}
  dispatch(autoActions.endWaiting(id));
  return 'failed';
};
/** Asks the server what the bank said. A lost network counts as still waiting. */
export const checkMandate = (id: string) => (dispatch: AppDispatch, getState: () => RootState): Promise<BankAnswer> => {
  const running = asking.get(id);
  if (running) {return running;}
  const next = askBank(id, {dispatch, getState}).finally(() => {asking.delete(id);});
  asking.set(id, next);
  return next;
};
/** The user says that they approved, but checkout gave no result. Asking for the approval again could charge them twice. */
export const waitForBank = (id: string, name: string) => (dispatch: AppDispatch) => {dispatch(autoActions.setWaiting({id, name}));};
/** For mandates that were left waiting: the app was closed, or the user went on to something else. */
export const resumeMandates = () => async (dispatch: AppDispatch, getState: () => RootState): Promise<void> => {
  if (!getState().auth.token) {return;}
  for (const {id, name} of getState().auto.waiting ?? []) {
    if ((await dispatch(checkMandate(id))) === 'failed') {dispatch(noticeActions.toast(`AutoPay for ${name} was not approved`));}
  }
};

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
