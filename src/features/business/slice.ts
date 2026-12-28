import {createSlice, PayloadAction} from '@reduxjs/toolkit';
import {Business} from '../../types/models';
import {addOffer, openShop, removeOffer} from './thunks';
import {BusinessState} from './types';

const slice = createSlice({
  name: 'business',
  initialState: {shop: null, status: 'idle', error: null} as BusinessState,
  reducers: {
    applyServer: (s, a: PayloadAction<Business | null>) => {s.shop = a.payload;},
  },
  extraReducers: b => {
    b.addCase(openShop.pending, s => {s.status = 'loading'; s.error = null;});
    b.addCase(openShop.fulfilled, (s, a) => {s.status = 'idle'; s.shop = a.payload;});
    b.addCase(openShop.rejected, (s, a) => {s.status = 'error'; s.error = a.error.message ?? 'Could not publish';});
    b.addCase(addOffer.fulfilled, (s, a) => {if (a.payload.shop) {s.shop = a.payload.shop;} else {s.shop?.offers.push(a.payload.offer);}});
    b.addCase(removeOffer.fulfilled, (s, a) => {if (a.payload) {s.shop = a.payload;}});
    b.addCase(removeOffer.rejected, (s, a) => {s.error = a.error.message ?? 'Could not remove the offer';});
    b.addCase(addOffer.rejected, (s, a) => {s.status = 'error'; s.error = a.error.message ?? 'Could not publish';});
  },
});
export const businessActions = slice.actions;
export default slice.reducer;
