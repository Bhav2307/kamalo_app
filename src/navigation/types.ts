import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import type {LoanOffer} from '../features/loans/types';
import type {PayRequest} from '../types/models';

export type TabParams = {Home: undefined; Shop: undefined; Scan: undefined; Auto: undefined; Fincado: undefined};
export type RootParams = {
  Login: undefined; Otp: undefined; Intro: undefined; ProfileSetup: undefined; Interests: undefined; WelcomeGift: undefined;
  Tabs: {screen: keyof TabParams} | undefined;
  Profile: undefined; PersonalDetails: undefined; Language: undefined; NotificationSettings: undefined; Notifications: undefined;
  Ledger: undefined; HowCoins: undefined; CoinTransfers: undefined; Vouchers: undefined; Orders: undefined; Transactions: undefined;
  OrderDetails: {id: string}; RefundStatus: {id: string};
  Help: undefined; Chat: undefined; TicketForm: undefined; Tickets: undefined;
  Kyc: undefined; Wallet: undefined; Card: undefined; CardRegister: undefined; CardLoads: undefined; CardTransactions: undefined; Money: undefined; Loan: {offer: LoanOffer} | undefined; LoanOffer: {id: string}; MyLoans: undefined; LoanDetails: {id: string}; RaiseFunds: undefined; Business: undefined;
  Bills: undefined; BillPay: {category: string}; AutoApprove: {purpose: string; amount: number}; MandateDetails: {id: string};
  Scanner: undefined; ManualUpi: undefined; UpiPay: {pa: string; pn: string; am?: number | null; tn?: string; mc?: string; verified?: boolean; merchant?: boolean}; QrResult: {text: string};
  OfferSheet: {id: string; booster?: boolean; first?: boolean}; ProductSheet: {name: string}; MerchantSheet: {name: string};
  RedeemSheet: undefined; VoucherSheet: {brand: string}; Payment: {request: PayRequest};
  AddMoney: undefined; SendMoney: undefined; SendCoins: undefined; CardLoad: undefined; CardPin: undefined; CardBlock: undefined; AutoAdd: undefined; ReferSheet: undefined;
};
export type ScreenProps<T extends keyof RootParams> = NativeStackScreenProps<RootParams, T>;

declare global {
  namespace ReactNavigation {
    interface RootParamList extends RootParams {}
  }
}
