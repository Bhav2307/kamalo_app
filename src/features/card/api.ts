import {api} from '../../services/apiClient';
import {endpoints} from '../../services/endpoints';

export interface IssuedCard {number: string; cvv: string; expiry: string}
interface CardReply {last4?: string; expiry: string; number?: string; cvv?: string}
/** The real server answers with the last 4 digits only. The full number and CVV come from a separate call. */
export const issueCard = async (): Promise<IssuedCard> => {
  const card = await api.post<CardReply>(endpoints.cards, {type: 'VIRTUAL', network: 'RUPAY'});
  if (card.number && card.cvv) {return {number: card.number, cvv: card.cvv, expiry: card.expiry};}
  const secrets = await api.get<{number: string; cvv: string; expiry?: string}>(endpoints.cardSecrets);
  return {number: secrets.number, cvv: secrets.cvv, expiry: secrets.expiry ?? card.expiry};
};
