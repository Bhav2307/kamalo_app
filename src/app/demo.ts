/** Testing tools of the original: switch user state, reset the demo data. */
import {autoActions} from '../features/auto/slice';
import {businessActions} from '../features/business/slice';
import {loanActions} from '../features/loans/slice';
import {noticeActions} from '../features/notifications/slice';
import {ordersActions} from '../features/orders/slice';
import {rewardsActions} from '../features/rewards/slice';
import {supportActions} from '../features/support/slice';
import {walletActions} from '../features/wallet/slice';
import {BRANDS, PRESETS} from '../data/catalog';
import type {AuthUser} from '../features/auth/types';
import {Preset} from '../types/models';
import {AppDispatch} from './store';

export const loadDemoState = (dispatch: AppDispatch, preset: Preset) => {
  [rewardsActions.loadPreset(preset), ordersActions.loadPreset(preset), walletActions.loadPreset(preset), autoActions.loadPreset(preset), noticeActions.reset()].forEach(a => dispatch(a));
};
export const resetDemoData = (dispatch: AppDispatch) => {
  loadDemoState(dispatch, 'active');
  [loanActions.reset(), businessActions.reset(), supportActions.reset()].forEach(a => dispatch(a));
};

const isPreset = (x: string | null): x is Preset => !!x && x in PRESETS;
/** Applies the parts of the login user that live outside the auth slice: the demo state and the recently used brands. */
export const applyUserState = (dispatch: AppDispatch, user: AuthUser, currentPreset: Preset) => {
  if (isPreset(user.demoState) && user.demoState !== currentPreset) {loadDemoState(dispatch, user.demoState);}
  if (user.recentBrands.length) {dispatch(rewardsActions.setRecent(user.recentBrands.filter(b => b in BRANDS)));}
};
