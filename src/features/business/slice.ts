import {createSlice} from '@reduxjs/toolkit';
import {addOffer, openShop} from './thunks';
import {BusinessState} from './types';

const slice = createSlice({
  name: 'business',
  initialState: {shop: null, status: 'idle', error: null} as BusinessState,
  reducers: {
    reset: () => ({shop: null, status: 'idle' as const, error: null}),
    /** The original adds sample views and orders a few seconds after publishing. */
    sampleTraffic: s => {
      if (!s.shop) {return;}
      const o = s.shop.offers[0];
      s.shop.views += 38; s.shop.orders += 2; s.shop.earn += Math.round(o.price * (1 - o.disc / 100)) * 2;
    },
  },
  extraReducers: b => {
    b.addCase(openShop.pending, s => {s.status = 'loading'; s.error = null;});
    b.addCase(openShop.fulfilled, (s, a) => {
      const d = a.payload;
      s.status = 'idle';
      s.shop = {name: d.name, cat: d.cat, city: d.city, upi: d.upi, offers: [{prod: d.prod, price: d.price, disc: d.disc}], views: 0, orders: 0, earn: 0, ts: Date.now()};
    });
    b.addCase(openShop.rejected, (s, a) => {s.status = 'error'; s.error = a.error.message ?? 'Could not publish';});
    b.addCase(addOffer.fulfilled, (s, a) => {s.shop?.offers.push(a.payload);});
    b.addCase(addOffer.rejected, (s, a) => {s.status = 'error'; s.error = a.error.message ?? 'Could not publish';});
  },
});
export const businessActions = slice.actions;
export default slice.reducer;
