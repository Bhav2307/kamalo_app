import {api} from '../../services/apiClient';
import {endpoints} from '../../services/endpoints';

export const redeemVoucher = (brand: string, value: number) =>
  api.post<{voucher_id: string}>(endpoints.redeem, {brand, value, coins: value * 100, strategy: 'FIFO'});
