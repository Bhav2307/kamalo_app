import {createAsyncThunk} from '@reduxjs/toolkit';
import {Business, ShopOffer} from '../../types/models';
import {toBusiness} from '../sync/mappers';
import type {ServerShop} from '../sync/types';
import {env} from '../../services/env';
import {getShop} from '../sync/api';
import {businessActions} from './slice';
import {createShop, deleteOffer, publishOffer} from './api';

export interface ShopDraft {name: string; cat: string; city: string; prod: string; price: number; disc: number; upi: string}
const isShop = (x: unknown): x is ServerShop => !!x && typeof x === 'object' && Array.isArray((x as ServerShop).offers) && 'views' in (x as object);

export const openShop = createAsyncThunk('business/open', async (d: ShopDraft): Promise<Business> => {
  const res = await createShop({name: d.name, category: d.cat, city: d.city, upi: d.upi, offer: {title: d.prod, price: d.price, discount_pct: d.disc}});
  if (isShop(res)) {return toBusiness(res);}
  return {name: d.name, cat: d.cat, city: d.city, upi: d.upi, offers: [{prod: d.prod, price: d.price, disc: d.disc}], views: 0, orders: 0, earn: 0, ts: Date.now()};
});
export const addOffer = createAsyncThunk('business/addOffer', async (o: {prod: string; price: number}, {dispatch}): Promise<{offer: ShopOffer; shop?: Business}> => {
  const res = await publishOffer(o.prod, o.price);
  if (!isShop(res?.shop)) {dispatch(refreshShop());} // the server sets the discount, so read it back
  return {offer: {...o, disc: env.useMock ? 10 : 0}, ...(isShop(res?.shop) ? {shop: toBusiness(res.shop)} : {})};
});
export const removeOffer = createAsyncThunk('business/removeOffer', async (id: string): Promise<Business | null> => {
  const res = await deleteOffer(id);
  return isShop(res) ? toBusiness(res) : null;
});

/** Views, orders and earnings change on the server, so the dashboard asks again when it opens. */
export const refreshShop = createAsyncThunk('business/refresh', async (_: void, {dispatch}) => {
  if (env.useMock) {return;}
  const shop = await getShop();
  dispatch(businessActions.applyServer(shop ? toBusiness(shop) : null));
});
