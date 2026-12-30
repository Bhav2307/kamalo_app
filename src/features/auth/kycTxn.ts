import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * A KYC transaction in progress. It is stored because the phone may close the app while the user is in the browser or in
 * the HyperVerge screens. It is kept with the user's id, so another account on the same phone never picks it up.
 */
const txnStore = (key: string) => ({
  async save(userId: string | null, txnId: string): Promise<void> {
    try {await AsyncStorage.setItem(key, JSON.stringify({userId, txnId}));} catch {}
  },
  async load(userId: string | null): Promise<string | null> {
    try {
      const saved = JSON.parse((await AsyncStorage.getItem(key)) ?? 'null') as {userId: string | null; txnId: string} | null;
      return saved && saved.userId === userId ? saved.txnId : null;
    } catch {
      return null;
    }
  },
  async clear(): Promise<void> {
    try {await AsyncStorage.removeItem(key);} catch {}
  },
});
export const digilockerTxn = txnStore('kamalo_digilocker_txn');
export const hyperkycTxn = txnStore('kamalo_hyperkyc_txn');
/** The last HyperVerge transaction the user went through to the end. The server may hear of it later than the phone. */
export const hyperkycFinished = txnStore('kamalo_hyperkyc_finished');
