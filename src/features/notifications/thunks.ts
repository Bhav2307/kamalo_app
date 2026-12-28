import {createAsyncThunk} from '@reduxjs/toolkit';
import type {AppDispatch, RootState} from '../../app/store';
import {api} from '../../services/apiClient';
import {endpoints} from '../../services/endpoints';
import {pushToServer} from '../sync/push';
import {Notice} from '../../types/models';
import {uid} from '../../utils/format';
import {noticeActions} from './slice';

/** Shows a banner for something that just happened in the app. The inbox itself holds only what the server sent. */
export const notify = createAsyncThunk<void, Pick<Notice, 'cat' | 'title' | 'body' | 'link'>, {state: RootState}>(
  'notifications/notify',
  async (n, {dispatch, getState}) => {
    if (getState().auth.prefs[n.cat]) {dispatch(noticeActions.showBanner({...n, id: uid('N'), ts: Date.now(), read: false}));}
  },
);

export const readNotice = (id: string) => (dispatch: AppDispatch, getState: () => RootState) => {
  if (!getState().notifications.items.some(n => n.id === id)) {return;} // a banner the server does not know
  dispatch(noticeActions.markRead(id));
  dispatch(pushToServer(() => api.put(endpoints.notificationRead(id))));
};
export const readAllNotices = () => (dispatch: AppDispatch) => {
  dispatch(noticeActions.markAllRead());
  dispatch(pushToServer(() => api.put(endpoints.notificationsReadAll)));
};
