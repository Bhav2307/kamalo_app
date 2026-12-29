import {createAsyncThunk} from '@reduxjs/toolkit';
import type {RootState} from '../../app/store';
import {balance, RULES} from '../../utils/rules';
import {messages} from '../../utils/validators';
import {ordersActions} from '../orders/slice';
import {toTransaction} from '../sync/mappers';
import {syncFromServer} from '../sync/thunks';
import {ApiError} from '../../services/apiClient';
import {CoinTransferInput, redeemVoucher, sendCoinTransfer} from './api';

/** The voucher, its code and the Coins are the server's. Returns the id of the new order, or an empty string when the server did not say which one it is. */
export const redeem = createAsyncThunk<string, {brand: string; value: number}, {state: RootState}>(
  'rewards/redeem',
  async ({brand, value}, {dispatch, getState}) => {
    if (balance(getState().rewards.ledger) < value * RULES.coinsPerRupee) {throw new Error('Not enough Coins');}
    const res = await redeemVoucher(brand, value);
    const known = new Set(getState().orders.items.map(o => o.id));
    if (res.order) {dispatch(ordersActions.upsert(toTransaction(res.order)));}
    await dispatch(syncFromServer());
    return res.order?.id ?? getState().orders.items.find(o => o.kind === 'giftcard' && !known.has(o.id))?.id ?? '';
  },
);

/** `unclear` means that no answer came back, so the Coins may have been sent all the same. */
export interface TransferFailure {message: string; unclear: boolean}
export const transferCoins = createAsyncThunk<void, CoinTransferInput, {state: RootState; rejectValue: TransferFailure}>(
  'rewards/transfer',
  async (input, {dispatch, rejectWithValue}) => {
    try {
      await sendCoinTransfer(input);
    } catch (e) {
      const unclear = !(e instanceof ApiError) || e.status === 0 || e.status >= 500;
      return rejectWithValue({unclear, message: unclear ? messages.transferUnknown : (e as Error).message});
    }
    await dispatch(syncFromServer());
  },
);
