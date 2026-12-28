import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = 'kamalo_live_state_v1';
/** Earlier builds kept demo data here. */
const OLD_KEY = 'kamalo_state_v1';
export const storage = {
  async load<T>(): Promise<T | null> {
    try {
      await AsyncStorage.removeItem(OLD_KEY);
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
