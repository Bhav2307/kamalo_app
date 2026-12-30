import {ApiError, isUnclear} from '../../services/apiClient';
import type {Outcome} from './types';

const dataOf = (e: unknown) => (e instanceof ApiError ? e.data : null) as {status?: unknown; code?: unknown; field?: unknown} | null | undefined;

/** The server will send `data.code`. Until it does, an expired price is known by its field and missing KYC by its status. */
export const refusalCode = (e: unknown): string | undefined => {
  const data = dataOf(e);
  if (typeof data?.code === 'string') {return data.code;}
  if (e instanceof ApiError && e.status === 409 && data?.field === 'block_id') {return 'PRICE_CHANGED';}
  return e instanceof ApiError && e.status === 403 ? 'KYC_NEEDED' : undefined;
};

/** A 503 that says the service is switched off, not that something went wrong on the way. */
const isClosed = (e: ApiError): boolean =>
  e.status === 503 && (['SELL_CLOSED', 'DELIVERY_CLOSED'].includes(refusalCode(e) ?? '') || /not open yet/i.test(e.message));
/** Being asked to log in or to wait says nothing about whether an earlier try worked. */
const saysNothing = (e: unknown): boolean => isUnclear(e) || [401, 408, 429].includes((e as ApiError).status);

interface Kind<S, T> {map: (raw: S) => T; isDone: (status: string) => boolean; unknown: string}

export const readAnswer = <S extends {status?: string}, T>(raw: S | null | undefined, {map, isDone, unknown}: Kind<S, T>): Outcome<T> => {
  const status = raw?.status ?? '';
  if (!raw || !status) {return {status: 'PENDING', message: unknown};}
  return {status: status === 'FAILED' || status === 'CANCELLED' ? 'FAILED' : isDone(status) ? 'DONE' : 'PENDING', item: map(raw)};
};

/**
 * What an error says about a request that moves money or metal. The server looks up the request_id first, so a refusal of a
 * repeated request means that nothing was made before. `again` is true for such a repeat.
 */
export const readError = <S extends {status?: string}, T>(e: unknown, again: boolean, kind: Kind<S, T>): Outcome<T> => {
  const message = (e as Error).message;
  const status = dataOf(e)?.status;
  if (status === 'FAILED' || status === 'CANCELLED' || status === 'PENDING') {return {...readAnswer(dataOf(e) as S, kind), message};}
  if (!again && e instanceof ApiError && isClosed(e)) {return {status: 'REFUSED', code: refusalCode(e) ?? 'CLOSED', message};}
  if (saysNothing(e)) {return {status: 'PENDING', message: kind.unknown};}
  return {status: 'REFUSED', code: refusalCode(e), message};
};
