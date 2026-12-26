import {api} from '../../services/apiClient';
import {endpoints} from '../../services/endpoints';

export const publishOffer = (title: string, price: number, disc: number) =>
  api.post(endpoints.merchantOffers, {title, price, discount_pct: disc});
