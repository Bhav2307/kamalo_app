import type {AppDispatch} from '../../app/store';
import type {PushData} from '../../services/push';
import {paidJustNow, syncAfterPayment, syncFromServer, syncNotices} from './thunks';

/** Where the pushes about money and Coins lead. */
const PAYMENT_SCREENS = ['OrderDetails', 'Orders', 'Transactions', 'RefundStatus', 'Wallet', 'Ledger', 'CoinTransfers'];
export const isPaymentPush = (data: PushData): boolean => data?.cat === 'payments' || (typeof data?.screen === 'string' && PAYMENT_SCREENS.includes(data.screen));

/**
 * A push arrived while the app is open. After a payment on this phone everything but the inbox is up to date already.
 * Any other payment push (a refund, money from someone else) brings news about the balance too.
 */
export const refreshAfterPush = (data: PushData) => (dispatch: AppDispatch): void => {
  if (!isPaymentPush(data)) {dispatch(syncFromServer()); return;}
  dispatch(syncNotices());
  if (!paidJustNow()) {dispatch(syncAfterPayment());}
};
