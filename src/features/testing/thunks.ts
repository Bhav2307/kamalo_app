import {loadDemoState, resetDemoData} from '../../app/demo';
import type {AppDispatch, RootState} from '../../app/store';
import {api} from '../../services/apiClient';
import {endpoints} from '../../services/endpoints';
import {env} from '../../services/env';
import {Preset} from '../../types/models';
import {authActions} from '../auth/slice';
import {noticeActions} from '../notifications/slice';
import {notify} from '../notifications/thunks';
import {rewardsActions} from '../rewards/slice';
import {pushToServer} from '../sync/push';
import {syncFromServer} from '../sync/thunks';

/**
 * The Profile > Testing tools. With the server they are routes of its test mode (they answer 404 when the server is live).
 * With the built-in mock they change the data on the device, as in the original app.
 */
const viaServer = (call: () => Promise<unknown>, ok?: string) => async (dispatch: AppDispatch) => {
  if (await dispatch(pushToServer(call))) {
    await dispatch(syncFromServer());
    if (ok) {dispatch(noticeActions.toast(ok));}
  }
};

export const switchDemoState = (preset: Preset) => (dispatch: AppDispatch) => {
  if (env.useMock) {loadDemoState(dispatch, preset); return;}
  return dispatch(viaServer(() => api.post(endpoints.testState, {state: preset})));
};
export const resetDemo = () => (dispatch: AppDispatch) => {
  if (env.useMock) {resetDemoData(dispatch); dispatch(noticeActions.toast('Demo data reset')); return;}
  return dispatch(viaServer(() => api.post(endpoints.testReset), 'Demo data reset'));
};
export const moveTimeAhead = () => (dispatch: AppDispatch) => {
  if (env.useMock) {dispatch(rewardsActions.timeTravel(30)); dispatch(noticeActions.toast('30 days later')); return;}
  return dispatch(viaServer(() => api.post(endpoints.testFastForward), '30 days later'));
};
export const toggleFailPayments = () => (dispatch: AppDispatch, getState: () => RootState) => {
  dispatch(authActions.toggleFail());
  dispatch(pushToServer(() => api.put(endpoints.testFailPayments, {on: getState().auth.failNext})));
};
export const sendTestNotification = () => (dispatch: AppDispatch) => {
  if (env.useMock) {dispatch(notify({cat: 'offers', title: 'Test notification', body: 'Notifications are working.'})); return;}
  return dispatch(viaServer(() => api.post(endpoints.testNotification)));
};
