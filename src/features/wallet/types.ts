import {WalletTxn} from '../../types/models';
/** The optional parts are missing until the server has sent them. */
export interface WalletState {
  bal: number; txns: WalletTxn[]; active?: boolean;
  /** Minimum KYC: the most that can be added in a month. Full KYC: the highest balance. */ limit?: number; addedThisMonth?: number;
}
