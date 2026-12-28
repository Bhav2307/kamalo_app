import {createSlice, PayloadAction} from '@reduxjs/toolkit';
import {seedNotices} from '../../data/seed';
import {Notice} from '../../types/models';
import {env} from '../../services/env';
import {NoticeState} from './types';

const slice = createSlice({
  name: 'notifications',
  initialState: {items: env.useMock ? seedNotices() : [], banner: null, toast: null} as NoticeState,
  reducers: {
    reset: () => ({items: seedNotices(), banner: null, toast: null}),
    add: (s, a: PayloadAction<{notice: Notice; show: boolean}>) => {s.items.unshift(a.payload.notice); if (a.payload.show) {s.banner = a.payload.notice;}},
    applyServer: (s, a: PayloadAction<Notice[]>) => {s.items = a.payload;},
    markRead: (s, a: PayloadAction<string>) => {const n = s.items.find(x => x.id === a.payload); if (n) {n.read = true;}},
    markAllRead: s => {s.items.forEach(n => {n.read = true;});},
    hideBanner: s => {s.banner = null;},
    toast: (s, a: PayloadAction<string | null>) => {s.toast = a.payload;},
  },
});
export const noticeActions = slice.actions;
export default slice.reducer;
