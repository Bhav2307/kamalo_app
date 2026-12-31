import {createSelector} from '@reduxjs/toolkit';
import type {RootState} from '../../app/store';
import type {WaitingMandate} from './types';
import {autoCoins} from '../../utils/rules';

export const selectMandates = (s: RootState) => s.auto.mandates;
const NONE: WaitingMandate[] = [];
export const selectWaiting = (s: RootState) => s.auto.waiting ?? NONE;
export const selectAutoTotals = createSelector(selectMandates, m => {
  const active = m.filter(x => x.on);
  const monthly = active.reduce((s, x) => s + x.amt, 0);
  return {count: active.length, monthly, coins: autoCoins(monthly)};
});
export const selectCommunity = (s: RootState) => s.auto.community;
