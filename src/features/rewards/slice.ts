import {createSlice, PayloadAction} from '@reduxjs/toolkit';
import {PRESETS} from '../../data/catalog';
import {seedLedger} from '../../data/seed';
import {Preset} from '../../types/models';
import {env} from '../../services/env';
import {addLot, burn, DAY, emptyLedger, expire} from '../../utils/rules';
import {RewardsState} from './types';

export const rewardsFor = (preset: Preset): RewardsState => {
  const p = PRESETS[preset];
  return {
    preset, ledger: seedLedger(preset), goldEarn: p.goldEarn, community: p.community, streak: p.streak, recent: [...p.recent],
    mission: [true, false, false, false], drive: [true, false, false, false], status: 'idle', error: null,
    breakdown: preset === 'new' ? [] : [{key: 'shopping', label: 'Shopping', percent: 59}, {key: 'bills', label: 'Bills', percent: 35}, {key: 'other', label: 'Other', percent: 6}],
    journey: {
      milestones: [{id: 'silver', title: 'Silver', status: preset === 'silver' ? 'done' : 'in_progress'}, {id: 'gold', title: 'Gold', status: preset === 'silver' ? 'in_progress' : 'locked'}],
      rollover: {title: 'Rollover', text: 'Unused progress rolls over to next month.'}, goldTarget: 100,
    },
  };
};
/** A real user starts with nothing. The numbers come from the server. */
const nothingYet: RewardsState = {
  preset: 'new', ledger: emptyLedger(), goldEarn: 0, community: 0, streak: 0, recent: [], mission: [false, false, false, false], drive: [false, false, false, false],
  breakdown: null, journey: null, status: 'idle', error: null,
};

const slice = createSlice({
  name: 'rewards',
  initialState: env.useMock ? rewardsFor('active') : nothingYet,
  reducers: {
    /** Replaces the local Coin data with what the server holds. Fields the server did not send stay as they are. */
    applyServer: (s, a: PayloadAction<Partial<Pick<RewardsState, 'ledger' | 'goldEarn' | 'community' | 'streak' | 'mission' | 'drive' | 'preset' | 'breakdown' | 'journey'>>>) => {Object.assign(s, a.payload);},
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
