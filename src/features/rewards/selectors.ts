import {createSelector} from '@reduxjs/toolkit';
import type {RootState} from '../../app/store';
import {balance, expiryInfo, ledgerTotals} from '../../utils/rules';

export const selectRewards = (s: RootState) => s.rewards;
export const selectLedger = (s: RootState) => s.rewards.ledger;
export const selectCoins = (s: RootState) => balance(s.rewards.ledger);
export const selectExpiry = createSelector(selectLedger, l => expiryInfo(l));
export const selectTotals = createSelector(selectLedger, l => ledgerTotals(l));
