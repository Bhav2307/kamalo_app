/** What the server needs to deliver something. */
export interface Delivery {label: string; name: string; phone: string; address: string; city: string; state: string; pincode: string}
/** An address of the user's address book. Gold and silver coins have addresses of their own, with other ids. */
export interface SavedAddress extends Delivery {id: string; isDefault: boolean}
export interface AddressBook {items: SavedAddress[]; max: number}
