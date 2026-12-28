import {createAsyncThunk} from '@reduxjs/toolkit';
import type {RootState} from '../../app/store';
import {BRANDS} from '../../data/catalog';
import {randomDigits, uid} from '../../utils/format';
import {env} from '../../services/env';
import {toTransaction} from '../sync/mappers';
import {syncFromServer} from '../sync/thunks';
import {balance, RULES} from '../../utils/rules';
import {ordersActions} from '../orders/slice';
import {redeemVoucher} from './api';
import {rewardsActions} from './slice';

/** Returns the id of the new order, or an empty string when the server did not say which one it is. */
export const redeem = createAsyncThunk<string, {brand: string; value: number}, {state: RootState}>(
  'rewards/redeem',
  async ({brand, value}, {dispatch, getState}) => {
    const coins = value * RULES.coinsPerRupee;
    if (balance(getState().rewards.ledger) < coins) {throw new Error('Not enough Coins');}
    const res = await redeemVoucher(brand, value);
    if (!env.useMock) {
      // The voucher, its code and the Coins are the server's. Nothing is made up here.
      const known = new Set(getState().orders.items.map(o => o.id));
      if (res.order) {dispatch(ordersActions.upsert(toTransaction(res.order)));}
      await dispatch(syncFromServer());
      return res.order?.id ?? getState().orders.items.find(o => o.kind === 'giftcard' && !known.has(o.id))?.id ?? '';
    }
    const id = uid('TX');
    const name = BRANDS[brand].n;
    dispatch(rewardsActions.spend({coins, desc: `Voucher · ${name}`}));
    dispatch(ordersActions.add({
      id, ts: Date.now(), kind: 'giftcard', title: `${name} Voucher ₹${value}`, brand, amount: 0, coins: 0, coinsUsed: coins,
      status: 'success', method: 'Coins', code: `DEMO-${randomDigits(4)}-${randomDigits(4)}`, pin: randomDigits(6), revealed: false,
    }));
    return id;
  },
);
