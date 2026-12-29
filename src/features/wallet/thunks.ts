import {createAsyncThunk} from '@reduxjs/toolkit';
import type {RootState} from '../../app/store';
import {api, isUnclear} from '../../services/apiClient';
import {endpoints} from '../../services/endpoints';
import {messages} from '../../utils/validators';
import {getPassbook, getWallet} from '../sync/api';
import {toWallet, toWalletTxn} from '../sync/mappers';
import {isNewest, startRead} from '../sync/order';
import {syncAfterPayment} from '../sync/thunks';
import {walletActions} from './slice';

/** The wallet alone, for opening its screen. What cannot be loaded stays as it is on the device. */
export const loadWallet = createAsyncThunk<void, void, {state: RootState}>('wallet/load', async (_, {dispatch, getState}) => {
  const read = startRead();
  const [wallet, passbook] = await Promise.allSettled([getWallet(), getPassbook()]);
  // The user may have logged out in the meantime.
  if (!getState().auth.token || wallet.status !== 'fulfilled' || !isNewest('wallet', read)) {return;}
  dispatch(walletActions.applyServer(toWallet(wallet.value, passbook.status === 'fulfilled' ? passbook.value.map(toWalletTxn) : getState().wallet.txns)));
});

/** `unclear` means that no answer came back, so the money may have been sent all the same. */
export interface SendFailure {message: string; unclear: boolean}
/** `to` is a 10-digit number. A retry must carry the same `requestId`, so that the server does not send the money twice. */
export const sendMoney = createAsyncThunk<void, {to: string; amount: number; requestId: string}, {state: RootState; rejectValue: SendFailure}>(
  'wallet/send',
  async ({to, amount, requestId}, {dispatch, rejectWithValue}) => {
    try {
      await api.post(endpoints.walletSend, {to, amount, request_id: requestId});
    } catch (e) {
      const unclear = isUnclear(e);
      return rejectWithValue({unclear, message: unclear ? messages.sendUnknown : (e as Error).message});
    }
    // The answer is known, so the screen does not wait for the new numbers.
    dispatch(syncAfterPayment({confirmed: true}));
  },
);
