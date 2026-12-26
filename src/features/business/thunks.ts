import {createAsyncThunk} from '@reduxjs/toolkit';
import {publishOffer} from './api';

export interface ShopDraft {name: string; cat: string; city: string; prod: string; price: number; disc: number; upi: string}
export const openShop = createAsyncThunk('business/open', async (d: ShopDraft) => {
  await publishOffer(d.prod, d.price, d.disc);
  return d;
});
export const addOffer = createAsyncThunk('business/addOffer', async (o: {prod: string; price: number}) => {
  await publishOffer(o.prod, o.price, 10);
  return {...o, disc: 10};
});
