import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = 'kamalo_digilocker_txn';
/**
 * The DigiLocker transaction in progress. It is stored because the phone may close the app while the user is in the
 * browser. It is kept with the user's id, so another account on the same phone never picks it up.
 */
export const digilockerTxn = {
  async save(userId: string | null, txnId: string): Promise<void> {
    try {await AsyncStorage.setItem(KEY, JSON.stringify({userId, txnId}));} catch {}
  },
  async load(userId: string | null): Promise<string | null> {
    try {
      const saved = JSON.parse((await AsyncStorage.getItem(KEY)) ?? 'null') as {userId: string | null; txnId: string} | null;
      return saved && saved.userId === userId ? saved.txnId : null;
    } catch {
      return null;
    }
  },
  async clear(): Promise<void> {
    try {await AsyncStorage.removeItem(KEY);} catch {}
  },
};
