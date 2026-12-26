import {createAsyncThunk} from '@reduxjs/toolkit';
import type {AppDispatch, RootState} from '../../app/store';
import {api} from '../../services/apiClient';
import {endpoints} from '../../services/endpoints';
import {pushToServer} from '../sync/push';
import {Notice} from '../../types/models';
import {uid} from '../../utils/format';
import {noticeActions} from './slice';

export const notify = createAsyncThunk<void, Pick<Notice, 'cat' | 'title' | 'body' | 'link'>, {state: RootState}>(
  'notifications/notify',
  async (n, {dispatch, getState}) => {
    dispatch(noticeActions.add({notice: {...n, id: uid('N'), ts: Date.now(), read: false}, show: getState().auth.prefs[n.cat]}));
  },
);

export const readNotice = (id: string) => (dispatch: AppDispatch) => {
  dispatch(noticeActions.markRead(id));
  dispatch(pushToServer(() => api.put(endpoints.notificationRead(id))));
};
export const readAllNotices = () => (dispatch: AppDispatch) => {
  dispatch(noticeActions.markAllRead());
  dispatch(pushToServer(() => api.put(endpoints.notificationsReadAll)));
};
