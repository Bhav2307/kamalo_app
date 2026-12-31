import {createSlice, original, PayloadAction} from '@reduxjs/toolkit';
import type {Hunt, HuntState} from './types';

/** Takes over the old object wherever nothing in it has changed, so that only the sections with news are drawn again. */
export const reuse = <T, >(old: unknown, next: T): T => {
  if (old === next || !old || !next || typeof old !== 'object' || typeof next !== 'object' || Array.isArray(old) !== Array.isArray(next)) {return next;}
  const before = old as Record<string, unknown>;
  const out = (Array.isArray(next) ? [] : {}) as Record<string, unknown>;
  const keys = Object.keys(next);
  keys.forEach(k => {out[k] = reuse(before[k], (next as Record<string, unknown>)[k]);});
  return (keys.length === Object.keys(before).length && keys.every(k => k in before && out[k] === before[k]) ? old : out) as T;
};

/** Not kept on the phone: yesterday's goal would be shown as today's. */
const initial: HuntState = {data: null, error: null};
const slice = createSlice({
  name: 'hunt',
  initialState: initial,
  reducers: {
    applyServer: (s, a: PayloadAction<Hunt>) => {
      const old = s.data && original(s.data);
      const next = reuse(old, a.payload);
      if (next !== old) {s.data = next;}
      s.error = null;
    },
    failed: (s, a: PayloadAction<string>) => {s.error = a.payload;},
  },
});
export const huntActions = slice.actions;
export default slice.reducer;
