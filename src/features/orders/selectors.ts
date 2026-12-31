import type {RootState} from '../../app/store';
import type {Transaction} from '../../types/models';

/** Something the user paid for. Adding money to the wallet and loans are transactions, but not orders. */
export const isOrder = (x: Transaction): boolean => x.kind !== 'wallet' && x.kind !== 'loan';
/** Paid, but the operator, biller or travel provider has not answered yet. */
export const isConfirming = (x: Transaction): boolean => x.status === 'checking' || (x.status === 'success' && x.provider === 'pending');
export const selectOrders = (s: RootState) => s.orders.items;
export const selectOrder = (id: string) => (s: RootState) => s.orders.items.find(t => t.id === id);
export const selectOrdersStatus = (s: RootState) => s.orders.status;
