import {createSlice, PayloadAction} from '@reduxjs/toolkit';
import {Notice} from '../../types/models';
import {NoticeState} from './types';

const slice = createSlice({
  name: 'notifications',
  initialState: {items: [], banner: null, toast: null} as NoticeState,
  reducers: {
    showBanner: (s, a: PayloadAction<Notice>) => {s.banner = a.payload;},
    applyServer: (s, a: PayloadAction<Notice[]>) => {s.items = a.payload;},
    markRead: (s, a: PayloadAction<string>) => {const n = s.items.find(x => x.id === a.payload); if (n) {n.read = true;}},
    markAllRead: s => {s.items.forEach(n => {n.read = true;});},
    hideBanner: s => {s.banner = null;},
    toast: (s, a: PayloadAction<string | null>) => {s.toast = a.payload;},
  },
});
export const noticeActions = slice.actions;
export default slice.reducer;
