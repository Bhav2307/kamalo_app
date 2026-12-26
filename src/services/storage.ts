import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = 'kamalo_state_v1';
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
