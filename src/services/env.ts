import Config from 'react-native-config';

const raw: Record<string, string | undefined> = Config ?? {};
/** The URL may be the bare server (https://host) or include the API root (https://host/v1/api). Both work. */
export const parseApiUrl = (url: string): {baseUrl: string; apiRoot: string} => {
  const clean = url.trim().replace(/\/+$/, '');
  const root = /\/v1(\/api)?$/.exec(clean);
  return root ? {baseUrl: clean.slice(0, root.index), apiRoot: root[0]} : {baseUrl: clean, apiRoot: '/v1'};
};
if (!raw.API_BASE_URL) {throw new Error('API_BASE_URL is missing. Set it in .env and build again.');}
const parsed = parseApiUrl(raw.API_BASE_URL);
/** Values come from .env through react-native-config. See .env.example. */
export const env = {
  baseUrl: parsed.baseUrl,
  /** Where the API lives on the server. The app's paths are written as /v1/..., and /v1 is swapped for this. */
  apiRoot: parsed.apiRoot,
  timeoutMs: Number(raw.API_TIMEOUT_MS ?? 10000),
  /** Set it only in builds that point at the test server. It shows the AutoPay test buttons, and UPI AutoPay before the server says that it is live. */
  testServer: raw.API_TEST_SERVER === 'true',
};
