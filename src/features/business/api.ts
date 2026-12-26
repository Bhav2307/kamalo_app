import {api} from '../../services/apiClient';
import {endpoints} from '../../services/endpoints';

export interface ShopInput {name: string; category: string; city: string; upi: string; offer: {title: string; price: number; discount_pct: number}}
export const createShop = (shop: ShopInput) => api.post(endpoints.merchants, shop);
/** The server fixes the discount of an added offer; only the title and price are sent. */
export const publishOffer = (title: string, price: number) => api.post(endpoints.merchantOffers, {title, price});
