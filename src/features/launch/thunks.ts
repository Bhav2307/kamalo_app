import {createAsyncThunk} from '@reduxjs/toolkit';
import type {AppDispatch, RootState} from '../../app/store';
import {ApiError, isUnclear} from '../../services/apiClient';
import {messages} from '../../utils/validators';
import {isNewest, outdate, startRead} from '../sync/order';
import {getLaunch, getLaunches, spinLaunch} from './api';
import {isExpiring} from '../../utils/picture';
import {launchActions} from './slice';
import type {LaunchSpin} from './types';

type Config = {state: RootState; dispatch: AppDispatch; rejectValue: string};

export const loadLaunches = createAsyncThunk<void, void, Config>('launch/loadAll', async (_, {dispatch, getState}) => {
  if (!getState().auth.token) {return;}
  const read = startRead();
  const res = await getLaunches();
  if (getState().auth.token && isNewest('launches', read)) {dispatch(launchActions.applyServer(res));}
});

/** Also finds a launch that is too old for the list, such as one from an old message. */
export const loadLaunch = createAsyncThunk<void, string, Config>('launch/load', async (id, {dispatch, getState, rejectWithValue}) => {
  const read = startRead();
  try {
    const {launch, skew} = await getLaunch(id);
    if (!getState().auth.token) {return;}
    if (!launch) {return rejectWithValue(messages.launchGone);}
    if (isNewest('launch', read)) {dispatch(launchActions.applyOne({launch, skew}));}
  } catch (e) {return rejectWithValue(e instanceof ApiError && e.status === 404 ? messages.launchGone : (e as Error).message || messages.unknown);}
});

/** A launch has started or ended since it was read, or the link of its picture stops working. */
export const refreshLaunchesOnTime = () => (dispatch: AppDispatch, getState: () => RootState): void => {
  const {items, skew} = getState().launch;
  const now = Date.now() + skew;
  if (items.some(l => (l.status === 'upcoming' && l.startsAt <= now) || (l.status === 'live' && l.endsAt <= now) || isExpiring(l.product.image, now))) {dispatch(loadLaunches());}
};

/** One spin for each user. After a refusal, or no answer at all, the launch is read again: the spin may have counted. */
export const spinForDiscount = createAsyncThunk<LaunchSpin, string, Config>('launch/spin', async (id, {dispatch, getState, rejectWithValue}) => {
  try {
    const {slice, percent, price} = await spinLaunch(id);
    // Answers asked for before the spin would offer it again.
    outdate(['launches', 'launch'], startRead());
    dispatch(launchActions.spun({id, percent, price}));
    return {slice, percent};
  } catch (e) {
    outdate(['launches', 'launch'], startRead());
    const read = await dispatch(loadLaunch(id));
    const launch = getState().launch.items.find(l => l.id === id);
    if (loadLaunch.fulfilled.match(read) && launch && launch.me.spin !== null) {
      const {spin} = launch.me;
      return {slice: launch.slices.findIndex(s => s.percent === spin), percent: spin};
    }
    return rejectWithValue(isUnclear(e) ? messages.launchSpinUnknown : (e as Error).message);
  }
});
