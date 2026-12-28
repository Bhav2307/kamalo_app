import {createSlice, PayloadAction} from '@reduxjs/toolkit';
import {emptyLedger} from '../../utils/rules';
import {RewardsState} from './types';

/** Everything here is the server's. The app never adds or takes Coins itself. */
const initial: RewardsState = {
  preset: 'new', ledger: emptyLedger(), goldEarn: 0, community: 0, streak: 0, recent: [], mission: [false, false, false, false], drive: [false, false, false, false],
  breakdown: null, journey: null, status: 'idle', error: null,
};
const slice = createSlice({
  name: 'rewards',
  initialState: initial,
  reducers: {
    /** Fields the server did not send stay as they are. */
    applyServer: (s, a: PayloadAction<Partial<Pick<RewardsState, 'ledger' | 'goldEarn' | 'community' | 'streak' | 'mission' | 'drive' | 'preset' | 'breakdown' | 'journey'>>>) => {Object.assign(s, a.payload);},
    setRecent: (s, a: PayloadAction<string[]>) => {s.recent = a.payload.slice(0, 6);},
  },
});
export const rewardsActions = slice.actions;
export default slice.reducer;
