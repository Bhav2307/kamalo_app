import {createAsyncThunk} from '@reduxjs/toolkit';
import type {RootState} from '../../app/store';
import {ApiError, isUnclear} from '../../services/apiClient';
import {uuid} from '../../utils/format';
import {messages} from '../../utils/validators';
import {loadWallet} from '../wallet/thunks';
import {createPrepaidCard, getPrepaid, orderPhysical, postCardAction, postLoad, registerPrepaid} from './api';
import {selectPhysical} from './selectors';
import {cardActions} from './slice';
import type {CardAction, DeliveryAddress, PrepaidHome, Registration} from './types';

export const loadPrepaid = createAsyncThunk<PrepaidHome, void, {state: RootState}>('card/home', async (_, {dispatch, getState}) => {
  const home = await getPrepaid();
  // The user may have logged out in the meantime.
  if (getState().auth.token) {dispatch(cardActions.setHome(home));}
  return home;
});

export const getPrepaidCard = createAsyncThunk<void, void, {state: RootState}>('card/get', async (_, {dispatch}) => {
  try {
    dispatch(cardActions.setHome(await createPrepaidCard()));
  } catch (e) {
    // The card may exist already, or the answer was lost. What the server shows now decides the screen.
    await dispatch(loadPrepaid());
    throw e;
  }
});

/** `field` is the input the server did not accept. `known` means that the user is registered already. */
export interface RegisterFailure {message: string; field?: string; known: boolean}
export const registerCard = createAsyncThunk<void, Registration, {state: RootState; rejectValue: RegisterFailure}>('card/register', async (input, {dispatch, rejectWithValue}) => {
  try {
    await registerPrepaid(input);
  } catch (e) {
    const field = e instanceof ApiError ? (e.data as {field?: unknown} | null | undefined)?.field : undefined;
    return rejectWithValue({message: (e as Error).message, known: e instanceof ApiError && e.status === 409, ...(typeof field === 'string' ? {field} : {})});
  }
  await dispatch(loadPrepaid());
});

export const orderPhysicalCard = createAsyncThunk<void, DeliveryAddress, {state: RootState; rejectValue: {message: string; field?: string}}>('card/physical', async (address, {dispatch, getState, rejectWithValue}) => {
  try {
    const card = await orderPhysical(address);
    if (getState().auth.token) {dispatch(cardActions.setPhysical(card));}
  } catch (e) {
    const unclear = isUnclear(e);
    // The order may have arrived although the answer did not, or it was placed before. The server knows.
    if (unclear || (e as ApiError).status === 409) {
      await dispatch(loadPrepaid());
      if (selectPhysical(getState())) {return;}
    }
    const field = e instanceof ApiError ? (e.data as {field?: unknown} | null | undefined)?.field : undefined;
    return rejectWithValue({message: unclear ? messages.physicalUnknown : (e as Error).message, ...(typeof field === 'string' ? {field} : {})});
  }
});

export interface LoadResult {status: 'SUCCESS' | 'PENDING' | 'FAILED'; message?: string}
/**
 * Moves money from the wallet to the card. The id is saved before the call and kept until the server gives a final
 * answer, also when the app closes. While one load is open, calling this again asks about that load and starts no other.
 */
export const loadCard = createAsyncThunk<LoadResult, number, {state: RootState}>('card/load', async (amount, {dispatch, getState}) => {
  const open = getState().card.pendingLoad;
  const load = open ?? {requestId: uuid(), amount};
  dispatch(cardActions.setPendingLoad(load));
  let result: LoadResult;
  try {
    const status = (await postLoad(load.requestId, load.amount))?.status;
    result = {status: status === 'SUCCESS' || status === 'FAILED' ? status : 'PENDING'};
  } catch (e) {
    const message = (e as Error).message;
    const refused = e instanceof ApiError && (e.data as {status?: unknown} | null | undefined)?.status === 'FAILED';
    if (!refused && isUnclear(e)) {
      result = {status: 'PENDING', message: messages.loadUnknown};
    } else if (!refused && open && (e as ApiError).status !== 422) {
      // Being asked to wait or to log in says nothing about the first try.
      result = {status: 'PENDING', message};
    } else {
      result = {status: 'FAILED', message};
    }
  }
  // Signing out has already cleared it.
  if (result.status !== 'PENDING' && getState().auth.token) {dispatch(cardActions.setPendingLoad(undefined));}
  dispatch(loadWallet());
  return result;
});

const STATUS_AFTER: Record<CardAction, string> = {lock: 'LOCKED', unlock: 'ACTIVE', block: 'BLOCKED'};
export const changeCard = createAsyncThunk<void, CardAction, {state: RootState}>('card/change', async (action, {dispatch, getState}) => {
  const wanted = STATUS_AFTER[action];
  try {
    await postCardAction(action);
  } catch (e) {
    // The answer may be lost, or the card may have changed elsewhere. If it is now as the user wanted, all is well.
    const read = await dispatch(loadPrepaid());
    if (loadPrepaid.fulfilled.match(read) && getState().card.home?.card?.status === wanted) {return;}
    throw e;
  }
  const home = getState().card.home;
  if (home?.card) {dispatch(cardActions.setHome({...home, card: {...home.card, status: wanted}}));}
  await dispatch(loadPrepaid());
});
