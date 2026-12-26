import {createAsyncThunk} from '@reduxjs/toolkit';
import type {RootState} from '../../app/store';
import {BRANDS} from '../../data/catalog';
import {randomDigits, uid} from '../../utils/format';
import {balance} from '../../utils/rules';
import {ordersActions} from '../orders/slice';
import {redeemVoucher} from './api';
import {rewardsActions} from './slice';

export const redeem = createAsyncThunk<string, {brand: string; value: number}, {state: RootState}>(
  'rewards/redeem',
  async ({brand, value}, {dispatch, getState}) => {
    const coins = value * 100;
    if (balance(getState().rewards.ledger) < coins) {throw new Error('Not enough Coins');}
    await redeemVoucher(brand, value);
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
