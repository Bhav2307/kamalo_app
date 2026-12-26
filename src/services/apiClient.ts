import {mockFetch} from './mockServer';
import {env} from './env';

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string, public retryable = false, public data?: unknown) {
    super(message);
    this.name = 'ApiError';
  }
}
export interface ApiLogEntry {id: string; ts: number; method: string; path: string; status: number; req?: unknown; res?: unknown; ms: number}

type FetchLike = (url: string, init?: RequestInit) => Promise<Pick<Response, 'ok' | 'status' | 'json'>>;
let fetchImpl: FetchLike | null = null;
let tokenProvider: () => string | null = () => null;
const listeners: ((e: ApiLogEntry) => void)[] = [];

/** Lets the store supply the refresh token and receive new tokens, without this file importing the store. */
export interface SessionHandlers {
  getRefreshToken: () => string | null;
  onTokens: (tokens: {accessToken: string; refreshToken: string}) => void;
  onExpired: () => void;
}
let session: SessionHandlers | null = null;
export const setSessionHandlers = (h: SessionHandlers | null) => {session = h;};

export const setFetch = (f: FetchLike | null) => {fetchImpl = f;};
export const setTokenProvider = (p: () => string | null) => {tokenProvider = p;};
export const onApiCall = (l: (e: ApiLogEntry) => void) => {listeners.push(l);};

type Method = 'GET' | 'POST' | 'PUT' | 'DELETE';
interface Envelope {code: number; status: 'T' | 'F'; info?: string; data?: unknown; message?: string}
/** The real backend wraps every answer as {code, status, data, message}. The mock sends the bare payload. */
const isEnvelope = (x: unknown): x is Envelope =>
  !!x && typeof x === 'object' && 'code' in x && 'data' in x && ((x as Envelope).status === 'T' || (x as Envelope).status === 'F');

let refreshing: Promise<boolean> | null = null;
/** One refresh at a time: refresh tokens work once, so two parallel calls would end the session. */
const refreshSession = (): Promise<boolean> => {
  if (!session || !session.getRefreshToken()) {return Promise.resolve(false);}
  if (!refreshing) {
    refreshing = (async () => {
      try {
        const res = await request<{access_token: string; refresh_token: string}>('POST', '/v1/auth/refresh', {refresh_token: session!.getRefreshToken()}, true);
        session!.onTokens({accessToken: res.access_token, refreshToken: res.refresh_token});
        return true;
      } catch (e) {
        if (e instanceof ApiError && e.status === 401) {session!.onExpired();}
        return false;
      }
    })().finally(() => {refreshing = null;});
  }
  return refreshing;
};

const request = async <T>(method: Method, path: string, body?: unknown, noRefresh = false): Promise<T> => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), env.timeoutMs);
  const token = tokenProvider();
  const started = Date.now();
  const log = (status: number, res: unknown) =>
    listeners.forEach(l => l({id: `${started}-${Math.random()}`, ts: started, method, path, status, req: body, res, ms: Date.now() - started}));
  const send: FetchLike = fetchImpl ?? (env.useMock ? mockFetch : (u, i) => fetch(u, i));
  try {
    const response = await send(env.baseUrl + (fetchImpl || env.useMock ? path : path.replace(/^\/v1(?=\/)/, env.apiRoot)), {
      method,
      headers: {Accept: 'application/json', 'Content-Type': 'application/json', ...(token ? {Authorization: `Bearer ${token}`} : {})},
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    });
    const raw = await response.json().catch(() => null);
    log(response.status, raw);
    const payload = isEnvelope(raw) ? raw.data : raw;
    if (!response.ok || (isEnvelope(raw) && raw.status === 'F')) {
      const e = (isEnvelope(raw) ? raw : (raw ?? {})) as {error?: string; reason?: string; info?: string; message?: string; retryable?: boolean};
      const retryable = e.retryable ?? [429, 502, 503, 504].includes(response.status);
      const data = isEnvelope(raw) ? raw.data : (raw as {data?: unknown} | null)?.data;
      throw new ApiError(response.status, e.error ?? e.reason ?? (typeof e.info === 'string' ? e.info : undefined) ?? 'HTTP_ERROR', e.message ?? `Request failed (${response.status})`, retryable, data);
    }
    return payload as T;
  } catch (error) {
    if (error instanceof ApiError) {
      // An expired access token: renew once and repeat the call. Login and refresh calls are never retried.
      if (error.status === 401 && !noRefresh && !path.includes('/auth/') && (await refreshSession())) {return request<T>(method, path, body, true);}
      throw error;
    }
    const timedOut = (error as Error).name === 'AbortError';
    log(0, {error: timedOut ? 'TIMEOUT' : 'NETWORK'});
    throw new ApiError(0, timedOut ? 'TIMEOUT' : 'NETWORK', timedOut ? 'The request took too long' : 'No connection to the server', true);
  } finally {
    clearTimeout(timer);
  }
};

export const api = {
  get: <T>(path: string) => request<T>('GET', path),
  post: <T>(path: string, body?: unknown) => request<T>('POST', path, body ?? {}),
  put: <T>(path: string, body?: unknown) => request<T>('PUT', path, body ?? {}),
  del: <T>(path: string) => request<T>('DELETE', path),
};
