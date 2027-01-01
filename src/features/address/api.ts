import {api} from '../../services/apiClient';
import {endpoints} from '../../services/endpoints';
import type {AddressBook, Delivery, SavedAddress} from './types';

export interface ServerDelivery {id?: string; label?: string; name?: string; phone?: string; address?: string; city?: string; state?: string; pincode?: string | number; is_default?: boolean}
export const toDelivery = (a: ServerDelivery): Delivery => ({
  label: a.label ?? '', name: a.name ?? '', phone: a.phone ?? '', address: a.address ?? '', city: a.city ?? '', state: a.state ?? '', pincode: String(a.pincode ?? ''),
});
/** Null for an address that is not in the address book, such as the one of the last order. */
export const toSaved = (a?: ServerDelivery | null): SavedAddress | null => (a?.id ? {...toDelivery(a), id: a.id, isDefault: !!a.is_default} : null);

const MAX = 10;
export const getAddressBook = async (): Promise<AddressBook> => {
  const res = await api.get<{items?: ServerDelivery[]; max?: number} | null>(endpoints.addresses);
  return {items: (res?.items ?? []).map(toSaved).filter((a): a is SavedAddress => !!a), max: res?.max ?? MAX};
};
/** Safe to repeat: for an address that is there already, the server returns that one. */
export const createAddress = async (input: Delivery): Promise<SavedAddress> => {
  const saved = toSaved(await api.post<ServerDelivery | null>(endpoints.addresses, input));
  if (!saved) {throw new Error('The address could not be saved');}
  return saved;
};
/** Sends only what has changed. */
export const updateAddress = async (old: SavedAddress, input: Delivery): Promise<SavedAddress> => {
  const changes = Object.fromEntries(Object.entries(input).filter(([k, v]) => old[k as keyof Delivery] !== v));
  if (!Object.keys(changes).length) {return old;}
  return toSaved(await api.put<ServerDelivery | null>(endpoints.address(old.id), changes)) ?? {...old, ...input};
};
export const makeDefaultAddress = (id: string) => api.put<unknown>(endpoints.address(id), {is_default: true});
export const removeAddress = (id: string) => api.del<unknown>(endpoints.address(id));
