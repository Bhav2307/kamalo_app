import {createSlice, PayloadAction} from '@reduxjs/toolkit';
import {seedWallet} from '../../data/seed';
import {Preset} from '../../types/models';
import {env} from '../../services/env';
import {WalletState} from './types';
import {uid} from '../../utils/format';

const slice = createSlice({
  name: 'wallet',
  initialState: seedWallet(env.useMock ? 'active' : 'new') as WalletState,
  reducers: {
    loadPreset: (_s, a: PayloadAction<Preset>) => seedWallet(a.payload),
    applyServer: (_s, a: PayloadAction<WalletState>) => a.payload,
    move: (s, a: PayloadAction<{title: string; amt: number}>) => {
      s.bal += a.payload.amt;
      s.txns.unshift({id: uid('W'), ts: Date.now(), ...a.payload});
    },
  },
});
export const walletActions = slice.actions;
export default slice.reducer;
