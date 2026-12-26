import {WalletTxn} from '../../types/models';
export interface Person {id: string; name: string}
export interface WalletState {bal: number; txns: WalletTxn[]; people?: Person[]}
