import {createSlice, PayloadAction} from '@reduxjs/toolkit';
import {WalletState} from './types';

const initial: WalletState = {bal: 0, txns: []};
const slice = createSlice({
  name: 'wallet',
  initialState: initial,
  reducers: {applyServer: (_s, a: PayloadAction<WalletState>) => a.payload},
});
export const walletActions = slice.actions;
export default slice.reducer;
