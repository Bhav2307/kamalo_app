import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import type {GoldPage} from '../data/augmont';
import type {Delivery, SavedAddress} from '../features/address/types';
import type {MandateDraft} from '../features/auto/types';
import type {CoinOrder, Metal, OrderItem, Side, Trade} from '../features/digitalGold/types';
import type {LoanOffer} from '../features/loans/types';
import type {Bus, City, Flight, FlightSearch, Hotel, HotelOffer, HotelSearch, Seat, Trip} from '../features/travel/types';
import type {PayRequest} from '../types/models';

/** What AutoPay is set up for. */
export interface AutoSubject {purpose: string; amount: number; biller: {code: string; name: string}; ref: string}
export type TabParams = {Home: undefined; Shop: undefined; Scan: undefined; Auto: undefined; Fincado: undefined};
export type RootParams = {
  Login: undefined; Otp: {referral?: string} | undefined; Intro: undefined; ProfileSetup: undefined; Interests: undefined; WelcomeGift: undefined;
  Tabs: {screen: keyof TabParams} | undefined;
  Profile: undefined; PersonalDetails: undefined; Language: undefined; NotificationSettings: undefined; Notifications: undefined;
  Ledger: undefined; HowCoins: undefined; CoinTransfers: undefined; Vouchers: undefined; Orders: undefined; Transactions: undefined;
  OrderDetails: {id: string; /** Shows the payment of a trip, not the trip. */ plain?: boolean}; RefundStatus: {id: string};
  Launch: {id: string};
  Hunt: undefined; HuntRewards: undefined; HuntLeaders: undefined;
  Help: undefined; Chat: undefined; TicketForm: undefined; Tickets: undefined;
  Kyc: undefined; Wallet: undefined; Card: undefined; CardRegister: undefined; CardLoads: undefined; CardTransactions: undefined; CardPhysical: undefined; CardUpi: {/** Opened by the Zokudo app. */ returned?: boolean; /** Zokudo's ID of the payment, from the return link. */ requestId?: string} | undefined; Money: undefined; Loan: {/** The user applies through this offer. */ offer?: LoanOffer; /** Chosen on the way, in the form itself. */ picked?: LoanOffer} | undefined; LoanOffer: {id: string; /** Opened from the form, which gets the offer back. */ choosing?: boolean}; MyLoans: undefined; LoanDetails: {id: string}; RaiseFunds: undefined; Business: undefined;
  MyShop: undefined; Vendors: undefined; VendorPay: {id: string; name: string; /** Found by scanning its code. */ scanned?: boolean; phone?: string; /** Fixed by the code. */ amount?: number | null};
  DigitalGold: undefined; GoldRegister: undefined; GoldInfo: {page: GoldPage};
  GoldTrade: {side: Side; metal?: Metal}; GoldReceipt: {id: string; trade?: Trade; message?: string}; GoldHistory: undefined;
  GoldCoins: undefined; CoinCheckout: {items: OrderItem[]}; CoinOrder: {id: string; order?: CoinOrder; message?: string}; CoinOrders: undefined; GoldAddresses: undefined; GoldAddressForm: undefined;
  Bills: undefined; BillPay: {category: string}; AutoSetup: AutoSubject; AutoApprove: AutoSubject & {draft: MandateDraft}; AutoWaiting: {id: string; name: string}; MandateDetails: {id: string};
  Travel: undefined; FlightSearch: {origin?: string; destination?: string} | undefined; AirportPick: {field: 'origin' | 'destination'};
  FlightResults: {search: FlightSearch}; FlightPassengers: {search: FlightSearch; searchId: string; flight: Flight; /** When the server forgets the search. */ until: number};
  BusSearch: {from?: City; to?: City} | undefined; BusCityPick: {field: 'from' | 'to'}; BusResults: {from: City; to: City; date: string}; BusSeats: {searchId: string; until: number; date: string; bus: Bus};
  BusPassengers: {searchId: string; until: number; date: string; bus: Bus; seats: Seat[]; boardingId: string; droppingId: string};
  HotelSearch: {city?: City} | undefined; HotelCityPick: undefined; HotelResults: {search: HotelSearch}; HotelOffers: {search: HotelSearch; searchId: string; until: number; hotel: Hotel};
  HotelGuests: {search: HotelSearch; searchId: string; until: number; hotelName: string; offer: HotelOffer};
  TravelReview: {trip: Trip}; Trip: {/** The travel_id or the order ID. */ id: string; trip?: Trip; orderId?: string}; MyTrips: undefined; CancelTrip: {trip: Trip};
  Scanner: undefined; ManualUpi: undefined; UpiPay: {pa: string; pn: string; am?: number | null; tn?: string; mc?: string; verified?: boolean; merchant?: boolean}; QrResult: {text: string; /** Why a KAMALO code cannot be paid. */ problem?: string};
  OfferSheet: {id: string; booster?: boolean; first?: boolean}; ProductSheet: {name: string}; MerchantSheet: {name: string};
  RedeemSheet: undefined; VoucherSheet: {brand: string}; Payment: {request: PayRequest; /** Chosen or added on the way. */ address?: SavedAddress};
  Addresses: {/** Opened from a payment, which gets the address. */ pick?: boolean} | undefined; AddressForm: {/** The one to change. */ address?: SavedAddress; /** Fills a new one. */ prefill?: Delivery; pick?: boolean} | undefined;
  AddMoney: undefined; SendMoney: undefined; SendCoins: undefined; CardLoad: undefined; CardDetails: undefined; CardPin: undefined; CardBlock: undefined; AutoAdd: undefined; ReferSheet: undefined; HuntCard: {id: string};
};
export type ScreenProps<T extends keyof RootParams> = NativeStackScreenProps<RootParams, T>;

declare global {
  namespace ReactNavigation {
    interface RootParamList extends RootParams {}
  }
}
