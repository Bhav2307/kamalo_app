import {api} from '../../services/apiClient';
import {endpoints} from '../../services/endpoints';

export interface IssuedCard {number: string; cvv: string; expiry: string}
interface CardReply {card_id?: string; number?: string; cvv?: string; expiry?: string}
interface Secrets {number: string; cvv: string; expiry?: string}

export const issueCard = async (): Promise<IssuedCard> => {
  const card = await api.post<CardReply>(endpoints.cards, {type: 'VIRTUAL', network: 'RUPAY'});
  if (card.number && card.cvv) {return {number: card.number, cvv: card.cvv, expiry: card.expiry ?? ''};}
  const secrets = await api.get<Secrets>(endpoints.cardSecrets);
  return {number: secrets.number, cvv: secrets.cvv, expiry: secrets.expiry ?? card.expiry ?? ''};
};
export const getSecrets = () => api.get<Secrets>(endpoints.cardSecrets);
export const updateCard = (patch: {frozen?: boolean; online?: boolean; pos?: boolean; contactless?: boolean; limit?: number}) => api.put(endpoints.cards, patch);
