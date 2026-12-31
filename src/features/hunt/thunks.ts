import {createAsyncThunk} from '@reduxjs/toolkit';
import type {AppDispatch, RootState} from '../../app/store';
import {isUnclear} from '../../services/apiClient';
import {indiaDay} from '../../utils/format';
import {messages} from '../../utils/validators';
import {isNewest, outdate, startRead} from '../sync/order';
import {syncAfterPayment} from '../sync/thunks';
import {getHunt, openHuntCard, spinWheel} from './api';
import {huntActions} from './slice';
import type {OpenResult, SpinResult} from './types';

export const loadHunt = createAsyncThunk<void, void, {state: RootState}>('hunt/load', async (_, {dispatch, getState}) => {
  if (!getState().auth.token) {return;}
  const read = startRead();
  try {
    const hunt = await getHunt();
    if (getState().auth.token && isNewest('hunt', read)) {dispatch(huntActions.applyServer(hunt));}
  } catch (e) {
    if (getState().auth.token) {dispatch(huntActions.failed((e as Error).message || messages.unknown));}
  }
});

/** The goal, the spin and the streak start again at midnight in India. */
export const refreshHuntOnNewDay = () => (dispatch: AppDispatch, getState: () => RootState): void => {
  const day = getState().hunt.data?.day;
  if (day && day !== indiaDay()) {dispatch(loadHunt());}
};

type Config = {state: RootState; dispatch: AppDispatch; rejectValue: string};
/** After a refusal, or no answer at all, the hunt is read again before the user can try once more. */
const reread = async (e: unknown, unclear: string, dispatch: AppDispatch): Promise<string> => {
  outdate(['hunt'], startRead());
  await dispatch(loadHunt());
  return isUnclear(e) ? unclear : (e as Error).message;
};
export const spin = createAsyncThunk<SpinResult, void, Config>('hunt/spin', async (_, {dispatch, rejectWithValue}) => {
  try {
    const res = await spinWheel();
    dispatch(syncAfterPayment());
    return res;
  } catch (e) {return rejectWithValue(await reread(e, messages.spinUnknown, dispatch));}
});
export const openCard = createAsyncThunk<OpenResult, string, Config>('hunt/open', async (id, {dispatch, rejectWithValue}) => {
  try {
    const res = await openHuntCard(id);
    dispatch(syncAfterPayment());
    return res;
  } catch (e) {return rejectWithValue(await reread(e, messages.cardUnknown, dispatch));}
});
