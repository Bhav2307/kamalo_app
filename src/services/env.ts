import Config from 'react-native-config';

const raw: Record<string, string | undefined> = Config ?? {};
/** Values come from .env through react-native-config. See .env.example. */
export const env = {
  baseUrl: raw.API_BASE_URL ?? 'https://api.example.invalid',
  useMock: (raw.USE_MOCK ?? 'true') !== 'false',
  timeoutMs: Number(raw.API_TIMEOUT_MS ?? 10000),
};
