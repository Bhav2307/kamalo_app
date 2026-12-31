import {endpoints} from './endpoints';
import {env} from './env';

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string, public retryable = false, public data?: unknown) {
    super(message);
    this.name = 'ApiError';
  }
}

/** No usable answer came back, so a call that moves money or Coins may have worked all the same. */
export const isUnclear = (e: unknown): boolean => !(e instanceof ApiError) || e.status === 0 || e.status >= 500;

type FetchLike = (url: string, init?: RequestInit) => Promise<Pick<Response, 'ok' | 'status' | 'json'>>;
let fetchImpl: FetchLike | null = null;
let tokenProvider: () => string | null = () => null;

/** Lets the store supply the refresh token and receive new tokens, without this file importing the store. */
export interface SessionHandlers {
  getRefreshToken: () => string | null;
  onTokens: (tokens: {accessToken: string; refreshToken: string}) => void;
  onExpired: () => void;
}
let session: SessionHandlers | null = null;
export const setSessionHandlers = (h: SessionHandlers | null) => {session = h;};

/** Called when the server refuses something the user started because their KYC is not enough. */
type KycHandler = (message: string) => void;
let onKycNeeded: KycHandler | null = null;
export const setKycHandler = (h: KycHandler | null) => {onKycNeeded = h;};
/** Only what the user starts. The card balance is read when its screen opens, so it must not move the user to another screen. */
const startedByUser = (method: string, path: string): boolean =>
  method !== 'GET' && /^\/v1\/(wallet|payments\/intents|gold\/(register|buy|sell|coins\/orders)|upi\/mandates\/(intent|[^/]+\/approve))\b/.test(path) && path !== endpoints.prepaidBalance;

export const setFetch = (f: FetchLike | null) => {fetchImpl = f;};
export const setTokenProvider = (p: () => string | null) => {tokenProvider = p;};

/** A photo on a slow network needs longer than an ordinary call. */
const UPLOAD_TIMEOUT_MS = 60000;

type Method = 'GET' | 'POST' | 'PUT' | 'DELETE';
interface Envelope {code: number; status: 'T' | 'F'; info?: string; data?: unknown; message?: string}
/** The backend wraps every answer as {code, status, data, message}. A bare payload is accepted too. */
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

const request = async <T>(...call: Parameters<typeof requestFull>): Promise<T> => (await requestFull<T>(...call)).data;

const requestFull = async <T>(method: Method, path: string, body?: unknown, noRefresh = false, minTimeoutMs = 0): Promise<{status: number; data: T}> => {
  const form = body instanceof FormData;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), Math.max(env.timeoutMs, form ? UPLOAD_TIMEOUT_MS : minTimeoutMs));
  const token = tokenProvider();
  const send: FetchLike = fetchImpl ?? ((u, i) => fetch(u, i));
  try {
    const response = await send(env.baseUrl + (fetchImpl ? path : path.replace(/^\/v1(?=\/)/, env.apiRoot)), {
      method,
      // For a form, fetch adds the Content-Type itself, because it must name the boundary.
      headers: {Accept: 'application/json', ...(form ? {} : {'Content-Type': 'application/json'}), ...(token ? {Authorization: `Bearer ${token}`} : {})},
      body: body === undefined ? undefined : form ? body : JSON.stringify(body),
      signal: controller.signal,
    });
    const raw = await response.json().catch(() => null);
    const payload = isEnvelope(raw) ? raw.data : raw;
    if (!response.ok || (isEnvelope(raw) && raw.status === 'F')) {
      const e = (isEnvelope(raw) ? raw : (raw ?? {})) as {error?: string; reason?: string; info?: string; message?: string; retryable?: boolean};
      const retryable = e.retryable ?? [429, 502, 503, 504].includes(response.status);
      const data = isEnvelope(raw) ? raw.data : (raw as {data?: unknown} | null)?.data;
      if (response.status === 403 && startedByUser(method, path)) {onKycNeeded?.(e.message ?? 'Complete your KYC to continue');}
      throw new ApiError(response.status, e.error ?? e.reason ?? (typeof e.info === 'string' ? e.info : undefined) ?? 'HTTP_ERROR', e.message ?? `Request failed (${response.status})`, retryable, data);
    }
    return {status: response.status, data: payload as T};
  } catch (error) {
    if (error instanceof ApiError) {
      // An expired access token: renew once and repeat the call. Login and refresh calls are never retried.
      if (error.status === 401 && !noRefresh && !path.includes('/auth/') && (await refreshSession())) {return requestFull<T>(method, path, body, true, minTimeoutMs);}
      throw error;
    }
    const timedOut = (error as Error).name === 'AbortError';
    throw new ApiError(0, timedOut ? 'TIMEOUT' : 'NETWORK', timedOut ? 'The request took too long' : 'No connection to the server', true);
  } finally {
    clearTimeout(timer);
  }
};

export const api = {
  /** `minTimeoutMs` is for calls that are known to be slow. */
  get: <T>(path: string, minTimeoutMs?: number) => request<T>('GET', path, undefined, false, minTimeoutMs),
  post: <T>(path: string, body?: unknown, minTimeoutMs?: number) => request<T>('POST', path, body ?? {}, false, minTimeoutMs),
  /** For a call where the HTTP status is part of the answer, such as 202 for "not confirmed yet". */
  postFull: <T>(path: string, body?: unknown) => requestFull<T>('POST', path, body ?? {}),
  upload: <T>(path: string, form: FormData) => request<T>('POST', path, form),
  put: <T>(path: string, body?: unknown) => request<T>('PUT', path, body ?? {}),
  del: <T>(path: string) => request<T>('DELETE', path),
};
