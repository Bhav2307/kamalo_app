import {createAsyncThunk} from '@reduxjs/toolkit';
import type {RootState} from '../../app/store';
import {Notice} from '../../types/models';
import {uid} from '../../utils/format';
import {noticeActions} from './slice';

export const notify = createAsyncThunk<void, Pick<Notice, 'cat' | 'title' | 'body' | 'link'>, {state: RootState}>(
  'notifications/notify',
  async (n, {dispatch, getState}) => {
    dispatch(noticeActions.add({notice: {...n, id: uid('N'), ts: Date.now(), read: false}, show: getState().auth.prefs[n.cat]}));
  },
);
