import {api} from '../../services/apiClient';
import {endpoints} from '../../services/endpoints';
import {uid} from '../../utils/format';
import type {ServerOrder} from '../sync/types';

interface GiftCard {id: string; offer_id?: string}
/** The app knows gift cards by a short key ("amz"). The server uses its own id ("amazon"), listed with that key as offer_id. */
const serverBrand = async (brand: string) => {
  const res = await api.get<{items?: GiftCard[]}>(endpoints.giftcards);
  return res.items?.find(g => g.offer_id === brand || g.id === brand)?.id ?? brand;
};
export const redeemVoucher = async (brand: string, value: number) =>
  api.post<{voucher_id: string; order?: ServerOrder}>(endpoints.redeem, {brand: await serverBrand(brand), value, request_id: uid('RQ')});
