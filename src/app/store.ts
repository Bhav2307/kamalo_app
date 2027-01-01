import {combineReducers, configureStore, UnknownAction} from '@reduxjs/toolkit';
import auth from '../features/auth/slice';
import auto from '../features/auto/slice';
import business from '../features/business/slice';
import card from '../features/card/slice';
import digitalGold from '../features/digitalGold/slice';
import home from '../features/home/slice';
import hunt from '../features/hunt/slice';
import launch from '../features/launch/slice';
import loans from '../features/loans/slice';
import notifications from '../features/notifications/slice';
import orders from '../features/orders/slice';
import rewards from '../features/rewards/slice';
import support from '../features/support/slice';
import wallet from '../features/wallet/slice';

const combined = combineReducers({auth, auto, business, card, digitalGold, home, hunt, launch, loans, notifications, orders, rewards, support, wallet});
export type RootState = ReturnType<typeof combined>;

/** Slices that survive a restart. Only the last four digits of the card are ever known to the app. Temporary things (chat, banner, loading flags) start fresh. */
export const persisted = (s: RootState) => ({
  auth: {...s.auth, status: 'idle' as const, error: null}, auto: s.auto, business: s.business, card: {home: s.card.home, pendingLoad: s.card.pendingLoad, physical: s.card.physical},
  // A saved price would be out of date.
  digitalGold: {home: s.digitalGold.home, openTrade: s.digitalGold.openTrade, openOrder: s.digitalGold.openOrder}, loans: s.loans,
  notifications: {...s.notifications, banner: null, toast: null}, orders: s.orders, rewards: s.rewards,
  support: {...s.support, chat: []}, wallet: s.wallet,
});

const reduce = (state: RootState | undefined, action: UnknownAction): RootState =>
  action.type === 'app/hydrate' ? combined({...combined(state, action), ...(action.payload as Partial<RootState>)}, action) : combined(state, action);

/** Signing out forgets everything about the user. The next person on this phone starts empty. */
const root = (state: RootState | undefined, action: UnknownAction): RootState => {
  if (state && action.type === 'auth/logout') {return {...combined(undefined, action), home: state.home};}
  return reduce(state, action);
};

export const makeStore = () => configureStore({reducer: root});
export const hydrate = (payload: Partial<RootState>) => ({type: 'app/hydrate', payload});
export type AppStore = ReturnType<typeof makeStore>;
export type AppDispatch = AppStore['dispatch'];
export const store = makeStore();
