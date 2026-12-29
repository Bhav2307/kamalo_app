import {parseApiUrl} from '../services/env';
import {ApiError, api, setFetch, setSessionHandlers, setTokenProvider} from '../services/apiClient';

const res = (status: number, body: unknown) => ({ok: status < 300, status, json: async () => body});
const env = (code: number, data: unknown, message = '') => ({code, status: code < 300 ? 'T' : 'F', info: 'x', data, message});

afterEach(() => {setFetch(null); setSessionHandlers(null); setTokenProvider(() => null);});

describe('apiClient with the real backend shape', () => {
  it('returns the data of a success envelope', async () => {
    setFetch(async () => res(200, env(200, {coins: 5})));
    expect(await api.get('/v1/rewards/balance')).toEqual({coins: 5});
  });

  it('still accepts a bare payload', async () => {
    setFetch(async () => res(200, {items: []}));
    expect(await api.get('/v1/x')).toEqual({items: []});
  });

  it('turns an error envelope into an ApiError with the server message', async () => {
    setFetch(async () => res(422, env(422, {}, 'Phone not valid')));
    await expect(api.post('/v1/x', {})).rejects.toMatchObject({status: 422, message: 'Phone not valid', retryable: false});
  });

  it('sends a form as it is, and leaves the Content-Type to fetch', async () => {
    const seen: RequestInit[] = [];
    setFetch(async (_, init) => {seen.push(init!); return res(200, env(200, {}));});
    const form = new FormData();
    await api.upload('/v1/x', form);
    await api.post('/v1/x', {a: 1});
    expect(seen[0].body).toBe(form);
    expect(seen[0].headers).not.toHaveProperty('Content-Type');
    expect(seen[1].headers).toHaveProperty('Content-Type', 'application/json');
  });

  it('marks 503 as retryable', async () => {
    setFetch(async () => res(503, env(503, {}, 'No provider')));
    await expect(api.get('/v1/x')).rejects.toMatchObject({status: 503, retryable: true});
  });

  it('refreshes once on 401 and repeats the call with the new token', async () => {
    let access = 'old';
    let refresh = 'r1';
    const calls: string[] = [];
    setTokenProvider(() => access);
    setSessionHandlers({
      getRefreshToken: () => refresh,
      onTokens: t => {access = t.accessToken; refresh = t.refreshToken;},
      onExpired: jest.fn(),
    });
    setFetch(async (url, init) => {
      calls.push(url.replace(/^https?:\/\/[^/]+/, ''));
      if (url.endsWith('/v1/auth/refresh')) {return res(200, env(200, {access_token: 'new', refresh_token: 'r2'}));}
      const auth = (init?.headers as Record<string, string>).Authorization;
      return auth === 'Bearer new' ? res(200, env(200, {ok: true})) : res(401, env(401, {}, 'Expired'));
    });
    expect(await api.get('/v1/profile')).toEqual({ok: true});
    expect(calls).toEqual(['/v1/profile', '/v1/auth/refresh', '/v1/profile']);
    expect(refresh).toBe('r2');
  });

  it('logs out when the refresh token is refused', async () => {
    const onExpired = jest.fn();
    setSessionHandlers({getRefreshToken: () => 'r1', onTokens: jest.fn(), onExpired});
    setFetch(async () => res(401, env(401, {}, 'Expired')));
    await expect(api.get('/v1/profile')).rejects.toBeInstanceOf(ApiError);
    expect(onExpired).toHaveBeenCalledTimes(1);
  });
});

describe('API root', () => {
  it('maps the app paths onto the root of the configured URL', () => {
    expect(parseApiUrl('https://host.test/v1/api/')).toEqual({baseUrl: 'https://host.test', apiRoot: '/v1/api'});
    expect(parseApiUrl('https://host.test/v1')).toEqual({baseUrl: 'https://host.test', apiRoot: '/v1'});
    expect(parseApiUrl('http://10.0.2.2:3000')).toEqual({baseUrl: 'http://10.0.2.2:3000', apiRoot: '/v1'});
    expect('/v1/auth/otp/send'.replace(/^\/v1(?=\/)/, '/v1/api')).toBe('/v1/api/auth/otp/send');
  });
});
