import {ApiError, isUnclear} from '../../services/apiClient';
import type {Outcome} from './types';

const dataOf = (e: unknown) => (e instanceof ApiError ? e.data : null) as {status?: unknown; code?: unknown; field?: unknown} | null | undefined;

/** The server's `data.code`. An expired price is known by its field, whatever its code. Login errors have no code. */
export const refusalCode = (e: unknown): string | undefined => {
  const data = dataOf(e);
  if (e instanceof ApiError && e.status === 409 && data?.field === 'block_id') {return 'PRICE_CHANGED';}
  if (typeof data?.code === 'string') {return data.code;}
  return e instanceof ApiError && e.status === 403 ? 'KYC_NEEDED' : undefined;
};

/** Final answers, whatever their HTTP status. The closed ones are a 503, which would otherwise mean that nothing is known. */
const FINAL = ['SELL_CLOSED', 'DELIVERY_CLOSED', 'NOT_COMPLETED'];
/** Being asked to log in or to wait says nothing about whether an earlier try worked. */
const saysNothing = (e: unknown): boolean => !FINAL.includes(refusalCode(e) ?? '') && (isUnclear(e) || [401, 408, 429].includes((e as ApiError).status));

interface Kind<S, T> {map: (raw: S) => T; isDone: (status: string) => boolean; unknown: string}

export const readAnswer = <S extends {status?: string}, T>(raw: S | null | undefined, {map, isDone, unknown}: Kind<S, T>): Outcome<T> => {
  const status = raw?.status ?? '';
  if (!raw || !status) {return {status: 'PENDING', message: unknown};}
  return {status: status === 'FAILED' || status === 'CANCELLED' ? 'FAILED' : isDone(status) ? 'DONE' : 'PENDING', item: map(raw)};
};

/**
 * What an error says about a request that moves money or metal. A repeated request_id
 * returns the first trade or order, so a refusal of a repeat means that there is none. The next try needs a new id.
 */
export const readError = <S extends {status?: string}, T>(e: unknown, kind: Kind<S, T>): Outcome<T> => {
  const message = (e as Error).message;
  const status = dataOf(e)?.status;
  if (status === 'FAILED' || status === 'CANCELLED' || status === 'PENDING') {return {...readAnswer(dataOf(e) as S, kind), message};}
  if (saysNothing(e)) {return {status: 'PENDING', message: kind.unknown};}
  return {status: 'REFUSED', code: refusalCode(e), message};
};
