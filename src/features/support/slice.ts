import {createSlice, PayloadAction} from '@reduxjs/toolkit';
import {Ticket} from '../../types/models';
import {raiseTicket} from './thunks';
import {SupportState} from './types';

const initial: SupportState = {tickets: [], chat: [], status: 'idle', error: null};
const slice = createSlice({
  name: 'support',
  initialState: initial,
  reducers: {
    reset: () => initial,
    applyServer: (s, a: PayloadAction<Ticket[]>) => {s.tickets = a.payload;},
    say: (s, a: PayloadAction<{me: boolean; t: string}>) => {s.chat.push(a.payload);},
  },
  extraReducers: b => {
    b.addCase(raiseTicket.pending, s => {s.status = 'loading'; s.error = null;});
    b.addCase(raiseTicket.fulfilled, (s, a) => {s.status = 'idle'; s.tickets.unshift(a.payload);});
    b.addCase(raiseTicket.rejected, (s, a) => {s.status = 'error'; s.error = a.error.message ?? 'Could not raise the ticket';});
  },
});
export const supportActions = slice.actions;
export default slice.reducer;
