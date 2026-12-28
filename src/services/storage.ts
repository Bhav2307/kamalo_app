import AsyncStorage from '@react-native-async-storage/async-storage';

import {env} from './env';

/** Demo data and real data are saved apart, so that one never shows up in the other. */
const KEY = env.useMock ? 'kamalo_state_v1' : 'kamalo_live_state_v1';
export const storage = {
  async load<T>(): Promise<T | null> {
    try {
      const raw = await AsyncStorage.getItem(KEY);
      return raw ? (JSON.parse(raw) as T) : null;
    } catch {
      return null;
    }
  },
  async save(value: unknown): Promise<void> {
    try {await AsyncStorage.setItem(KEY, JSON.stringify(value));} catch {}
  },
};
