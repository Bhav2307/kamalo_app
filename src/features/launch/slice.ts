import {createSlice, original, PayloadAction} from '@reduxjs/toolkit';
import {reuse} from '../hunt/slice';
import {keepLink} from '../../utils/picture';
import type {Launch, LaunchState} from './types';

/** Every answer measures the clock a little differently. Only a real change is worth drawing again. */
const SKEW_MS = 2000;
const setSkew = (s: LaunchState, skew: number) => {if (Math.abs(s.skew - skew) > SKEW_MS) {s.skew = skew;}};

const merge = (old: Launch | undefined, next: Launch): Launch =>
  reuse(old, {...next, product: {...next.product, image: keepLink(old?.product.image, next.product.image)}});

/** Not kept on the phone: prices, pictures and the draw go out of date. */
const slice = createSlice({
  name: 'launch',
  initialState: {items: [], skew: 0} as LaunchState,
  reducers: {
    applyServer: (s, a: PayloadAction<{items: Launch[]; skew: number}>) => {
      const old = original(s)!.items;
      const next = reuse(old, a.payload.items.map(l => merge(old.find(o => o.id === l.id), l)));
      if (next !== old) {s.items = next;}
      setSkew(s, a.payload.skew);
    },
    applyOne: (s, a: PayloadAction<{launch: Launch; skew: number}>) => {
      const {launch, skew} = a.payload;
      const at = s.items.findIndex(l => l.id === launch.id);
      if (at < 0) {s.items.push(launch);} else {s.items[at] = merge(original(s)!.items[at], launch);}
      setSkew(s, skew);
    },
    spun: (s, a: PayloadAction<{id: string; percent: number; price: number | null}>) => {
      const me = s.items.find(l => l.id === a.payload.id)?.me;
      if (me) {me.spin = a.payload.percent; me.canSpin = false; me.price = a.payload.price ?? me.price;}
    },
  },
});
export const launchActions = slice.actions;
export default slice.reducer;
