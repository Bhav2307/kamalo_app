import {createAsyncThunk} from '@reduxjs/toolkit';
import {createShop, publishOffer} from './api';

export interface ShopDraft {name: string; cat: string; city: string; prod: string; price: number; disc: number; upi: string}
export const openShop = createAsyncThunk('business/open', async (d: ShopDraft) => {
  await createShop({name: d.name, category: d.cat, city: d.city, upi: d.upi, offer: {title: d.prod, price: d.price, discount_pct: d.disc}});
  return d;
});
export const addOffer = createAsyncThunk('business/addOffer', async (o: {prod: string; price: number}) => {
  await publishOffer(o.prod, o.price);
  return {...o, disc: 10};
});
