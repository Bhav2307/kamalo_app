import {api} from '../../services/apiClient';
import {endpoints} from '../../services/endpoints';

export const fetchHome = () => Promise.all([
  api.get(endpoints.banners), api.get(endpoints.hotOffers), api.get(endpoints.boosters), api.get(endpoints.rewards), api.get(endpoints.giftcards),
]);
