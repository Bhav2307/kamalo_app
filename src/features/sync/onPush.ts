import type {AppDispatch, RootState} from '../../app/store';
import type {PushData} from '../../services/push';
import {isConfirming} from '../orders/selectors';
import {paidJustNow, syncAfterPayment, syncFromServer, syncNotices} from './thunks';

/** Where the pushes about money and Coins lead. */
const PAYMENT_SCREENS = ['OrderDetails', 'Orders', 'Transactions', 'RefundStatus', 'Wallet', 'Ledger', 'CoinTransfers'];
export const isPaymentPush = (data: PushData): boolean => data?.cat === 'payments' || (typeof data?.screen === 'string' && PAYMENT_SCREENS.includes(data.screen));

/**
 * A push arrived while the app is open. After a payment on this phone everything but the inbox is up to date already.
 * A recharge or bill that was still being confirmed may have failed since, which brings a refund.
 * Any other payment push (a refund, money from someone else) brings news about the balance too.
 */
export const refreshAfterPush = (data: PushData) => (dispatch: AppDispatch, getState: () => RootState): void => {
  if (!isPaymentPush(data)) {dispatch(syncFromServer()); return;}
  dispatch(syncNotices());
  if (!paidJustNow() || getState().orders.items.some(isConfirming)) {dispatch(syncAfterPayment());}
};
