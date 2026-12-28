import {createSlice, PayloadAction} from '@reduxjs/toolkit';
import {Card} from '../../types/models';
import {applyCard} from './thunks';
import {CardState} from './types';

const initial: CardState = {status: 'none', frozen: false, online: true, pos: true, contactless: true, limit: 20000, request: 'idle', error: null};
const slice = createSlice({
  name: 'card',
  initialState: initial,
  reducers: {
    applyServer: (s, a: PayloadAction<Omit<Card, 'num' | 'cvv'>>) => {Object.assign(s, a.payload);},
    setSecrets: (s, a: PayloadAction<{num: string; cvv: string}>) => {s.num = a.payload.num; s.cvv = a.payload.cvv;},
    /** The number and CVV are not kept. They leave the state when the details are hidden. */
    clearSecrets: s => {s.num = undefined; s.cvv = undefined;},
    toggle: (s, a: PayloadAction<'frozen' | 'online' | 'pos' | 'contactless'>) => {s[a.payload] = !s[a.payload];},
    setLimit: (s, a: PayloadAction<number>) => {s.limit = Math.min(100000, Math.max(1000, a.payload));},
  },
  extraReducers: b => {
    b.addCase(applyCard.pending, s => {s.request = 'loading'; s.error = null;});
    b.addCase(applyCard.fulfilled, (s, a) => {
      s.request = 'idle'; s.status = 'active'; s.frozen = false;
      s.num = a.payload.number.replace(/(\d{4})(?=\d)/g, '$1 '); s.cvv = a.payload.cvv; s.last4 = a.payload.number.slice(-4); s.exp = a.payload.expiry;
    });
    b.addCase(applyCard.rejected, (s, a) => {s.request = 'error'; s.error = a.error.message ?? 'Could not issue the card';});
  },
});
export const cardActions = slice.actions;
export default slice.reducer;
