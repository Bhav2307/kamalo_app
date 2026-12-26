import {api} from '../../services/apiClient';
import {endpoints} from '../../services/endpoints';
import type {ServerShop} from '../sync/types';

export interface ShopInput {name: string; category: string; city: string; upi: string; offer: {title: string; price: number; discount_pct: number}}
export const createShop = (shop: ShopInput) => api.post<Partial<ServerShop>>(endpoints.merchants, shop);
/** The server fixes the discount of an added offer; only the title and price are sent. */
export const publishOffer = (title: string, price: number) => api.post<{offer_id?: string; shop?: ServerShop}>(endpoints.merchantOffers, {title, price});
export const deleteOffer = (id: string) => api.del<ServerShop>(endpoints.shopOffer(id));
