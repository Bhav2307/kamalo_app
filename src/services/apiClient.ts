import {mockFetch} from './mockServer';
import {env} from './env';

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string, public retryable = false) {
    super(message);
    this.name = 'ApiError';
  }
}
export interface ApiLogEntry {id: string; ts: number; method: string; path: string; status: number; req?: unknown; res?: unknown; ms: number}

type FetchLike = (url: string, init?: RequestInit) => Promise<Pick<Response, 'ok' | 'status' | 'json'>>;
let fetchImpl: FetchLike | null = null;
let tokenProvider: () => string | null = () => null;
const listeners: ((e: ApiLogEntry) => void)[] = [];

export const setFetch = (f: FetchLike | null) => {fetchImpl = f;};
export const setTokenProvider = (p: () => string | null) => {tokenProvider = p;};
export const onApiCall = (l: (e: ApiLogEntry) => void) => {listeners.push(l);};

const request = async <T>(method: 'GET' | 'POST', path: string, body?: unknown): Promise<T> => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), env.timeoutMs);
  const token = tokenProvider();
  const started = Date.now();
  const log = (status: number, res: unknown) =>
    listeners.forEach(l => l({id: `${started}-${Math.random()}`, ts: started, method, path, status, req: body, res, ms: Date.now() - started}));
  const send: FetchLike = fetchImpl ?? (env.useMock ? mockFetch : (u, i) => fetch(u, i));
  try {
    const response = await send(env.baseUrl + path, {
      method,
      headers: {Accept: 'application/json', 'Content-Type': 'application/json', ...(token ? {Authorization: `Bearer ${token}`} : {})},
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    });
    const data = await response.json().catch(() => null);
    log(response.status, data);
    if (!response.ok) {
      const e = (data ?? {}) as {error?: string; reason?: string; message?: string; retryable?: boolean};
      throw new ApiError(response.status, e.error ?? e.reason ?? 'HTTP_ERROR', e.message ?? `Request failed (${response.status})`, !!e.retryable);
    }
    return data as T;
  } catch (error) {
    if (error instanceof ApiError) {throw error;}
    const timedOut = (error as Error).name === 'AbortError';
    log(0, {error: timedOut ? 'TIMEOUT' : 'NETWORK'});
    throw new ApiError(0, timedOut ? 'TIMEOUT' : 'NETWORK', timedOut ? 'The request took too long' : 'No connection to the server', true);
  } finally {
    clearTimeout(timer);
  }
};

export const api = {get: <T>(path: string) => request<T>('GET', path), post: <T>(path: string, body?: unknown) => request<T>('POST', path, body ?? {})};
