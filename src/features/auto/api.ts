import {api} from '../../services/apiClient';
import {endpoints} from '../../services/endpoints';
import {mandateMax} from '../../utils/rules';

export const mandateIntent = (purpose: string, amount: number) =>
  api.post(endpoints.mandateIntent, {purpose, max_amount: mandateMax(amount), frequency: 'MONTHLY'});
