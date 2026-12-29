import AsyncStorage from '@react-native-async-storage/async-storage';
import {uuid} from '../utils/format';

const KEY = 'kamalo_device_id';
let known: Promise<string> | null = null;
const read = async (): Promise<string> => {
  const saved = await AsyncStorage.getItem(KEY);
  if (saved) {return saved;}
  const id = uuid();
  await AsyncStorage.setItem(KEY, id);
  return id;
};
/** One id for this phone. It is made once and stays the same after signing out. Reinstalling the app makes a new one. */
export const deviceId = (): Promise<string> => {
  known ??= read().catch(e => {known = null; throw e;});
  return known;
};
