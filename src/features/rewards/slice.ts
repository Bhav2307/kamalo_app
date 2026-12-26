import {createSlice, PayloadAction} from '@reduxjs/toolkit';
import {PRESETS} from '../../data/catalog';
import {seedLedger} from '../../data/seed';
import {Preset} from '../../types/models';
import {addLot, burn, DAY, expire} from '../../utils/rules';
import {RewardsState} from './types';

export const rewardsFor = (preset: Preset): RewardsState => {
  const p = PRESETS[preset];
  return {
    preset, ledger: seedLedger(preset), goldEarn: p.goldEarn, community: p.community, streak: p.streak, recent: [...p.recent],
    mission: [true, false, false, false], drive: [true, false, false, false], status: 'idle', error: null,
  };
};

const slice = createSlice({
  name: 'rewards',
  initialState: rewardsFor('active'),
  reducers: {
    /** Replaces the local Coin data with what the server holds. Fields the server did not send stay as they are. */
    applyServer: (s, a: PayloadAction<Partial<Pick<RewardsState, 'ledger' | 'goldEarn' | 'community' | 'streak' | 'mission' | 'drive'>>>) => {Object.assign(s, a.payload);},
    setRecent: (s, a: PayloadAction<string[]>) => {s.recent = a.payload.slice(0, 6);},
    loadPreset: (_s, a: PayloadAction<Preset>) => rewardsFor(a.payload),
    earn: (s, a: PayloadAction<{coins: number; desc: string}>) => {
      if (a.payload.coins > 0) {s.ledger = addLot(s.ledger, a.payload.coins, a.payload.desc);}
    },
    spend: (s, a: PayloadAction<{coins: number; desc: string}>) => {s.ledger = burn(s.ledger, a.payload.coins, a.payload.desc);},
    expireJob: s => {s.ledger = expire(s.ledger);},
    timeTravel: (s, a: PayloadAction<number>) => {
      const shift = a.payload * DAY;
      s.ledger.lots.forEach(l => {l.earned -= shift; l.exp -= shift;});
      s.ledger.entries.forEach(e => {e.ts -= shift;});
      s.ledger = expire(s.ledger);
    },
    tickMission: (s, a: PayloadAction<number>) => {
      if (s.mission[a.payload]) {return;}
      s.mission[a.payload] = true;
      if (s.mission.every(Boolean)) {s.ledger = addLot(s.ledger, 1000, 'Treasure Hunt reward', Date.now(), 'bonus');}
    },
    tickDrive: (s, a: PayloadAction<number>) => {
      if (s.drive[a.payload]) {return;}
      s.drive[a.payload] = true;
      if (s.drive.every(Boolean)) {s.ledger = addLot(s.ledger, 2000, "Today's Drive reward", Date.now(), 'bonus');}
    },
    /** A successful payment ticks "1 transaction". As in the original, this path gives no mission bonus. */
    paymentDone: (s, a: PayloadAction<string | null>) => {
      s.mission[1] = true;
      s.drive[1] = true;
      if (a.payload) {s.recent = [a.payload, ...s.recent.filter(x => x !== a.payload)].slice(0, 6);}
    },
  },
});
export const rewardsActions = slice.actions;
export default slice.reducer;
