import type {RootState} from '../../app/store';
export const selectOrders = (s: RootState) => s.orders.items;
export const selectOrder = (id: string) => (s: RootState) => s.orders.items.find(t => t.id === id);
export const selectOrdersStatus = (s: RootState) => s.orders.status;
