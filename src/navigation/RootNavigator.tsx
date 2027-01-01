import React from 'react';
import {useIsFocused} from '@react-navigation/native';
import {createBottomTabNavigator, BottomTabBarProps} from '@react-navigation/bottom-tabs';
import {createNativeStackNavigator} from '@react-navigation/native-stack';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {BottomTabBar, TabItem} from '../components/organisms/BottomTabBar';
import {useT} from '../hooks';
import * as Ad from '../screens/Address/AddressSheets';
import * as A from '../screens/Auth/AuthScreens';
import * as Auto from '../screens/Auto/AutoScreens';
import * as B from '../screens/Bills/BillScreens';
import {BusinessScreen} from '../screens/Business/BusinessScreen';
import * as Cm from '../screens/Card/CardManageScreens';
import * as Cp from '../screens/Card/CardPhysicalScreen';
import * as Cu from '../screens/Card/CardUpiScreen';
import * as Cd from '../screens/Card/CardScreen';
import * as C from '../screens/Coins/CoinScreens';
import * as T from '../screens/Coins/TransferScreens';
import * as Ga from '../screens/DigitalGold/AddressScreens';
import * as Gd from '../screens/DigitalGold/DeliveryScreens';
import * as G from '../screens/DigitalGold/GoldScreens';
import {GoldInfoScreen} from '../screens/DigitalGold/InfoScreen';
import * as Gt from '../screens/DigitalGold/TradeScreens';
import {FincadoScreen} from '../screens/Fincado/FincadoScreen';
import {HomeScreen} from '../screens/Home/HomeScreen';
import {HuntCardSheet} from '../screens/Hunt/HuntCardSheet';
import {HuntLeadersScreen, HuntRewardsScreen} from '../screens/Hunt/HuntLists';
import {HuntScreen} from '../screens/Hunt/HuntScreen';
import {LaunchScreen} from '../screens/Launch/LaunchScreen';
import {KycScreen} from '../screens/Kyc/KycScreen';
import * as Lo from '../screens/Money/LoanOfferScreens';
import * as L from '../screens/Money/LoanScreens';
import * as M from '../screens/Money/MoneyScreens';
import * as N from '../screens/Notifications/NotificationScreens';
import * as O from '../screens/Offers/OfferSheets';
import * as Or from '../screens/Orders/OrderScreens';
import {PaymentSheet} from '../screens/Payment/PaymentScreen';
import * as P from '../screens/Profile/ProfileScreens';
import * as S from '../screens/Scan/ScanScreens';
import {ShopScreen} from '../screens/Shop/ShopScreen';
import * as Su from '../screens/Support/SupportScreens';
import * as Bu from '../screens/Travel/BusScreens';
import * as F from '../screens/Travel/FlightScreens';
import * as H from '../screens/Travel/HotelScreens';
import {TravelHomeScreen} from '../screens/Travel/TravelHomeScreen';
import {TravelReviewScreen} from '../screens/Travel/TravelReviewScreen';
import * as Tr from '../screens/Travel/TripScreens';
import {MyShopScreen} from '../screens/Vendor/MyShopScreen';
import {VendorPayScreen, VendorsScreen} from '../screens/Vendor/VendorScreens';
import * as W from '../screens/Wallet/WalletScreens';
import {colors} from '../theme';
import type {RootParams, TabParams} from './types';

const Stack = createNativeStackNavigator<RootParams>();
const Tab = createBottomTabNavigator<TabParams>();
const ITEMS: TabItem[] = [
  {key: 'Home', label: 'Home', icon: 'home'}, {key: 'Shop', label: 'Shop', icon: 'shop'}, {key: 'Scan', label: 'Scan & Pay', icon: 'scan'},
  {key: 'Auto', label: 'Auto', icon: 'auto'}, {key: 'Fincado', label: 'FINCADO', icon: 'target'},
];
const Nothing = () => null;

const Bar = ({state, navigation}: BottomTabBarProps) => {
  const t = useT();
  const insets = useSafeAreaInsets();
  const visible = useIsFocused();
  return (
    <BottomTabBar visible={visible} bottomInset={insets.bottom} active={state.routes[state.index].name} items={ITEMS.map(i => ({...i, label: t(i.label)}))}
      onPress={key => (key === 'Scan' ? navigation.getParent()?.navigate('Scanner') : navigation.navigate(key))} />
  );
};
const renderBar = (props: BottomTabBarProps) => <Bar {...props} />;
const Tabs = () => (
  <Tab.Navigator tabBar={renderBar} screenOptions={{headerShown: false}} backBehavior="firstRoute">
    <Tab.Screen name="Home" component={HomeScreen} />
    <Tab.Screen name="Shop" component={ShopScreen} />
    <Tab.Screen name="Scan" component={Nothing} />
    <Tab.Screen name="Auto" component={Auto.AutoScreen} />
    <Tab.Screen name="Fincado" component={FincadoScreen} />
  </Tab.Navigator>
);

const screens = {
  Login: A.LoginScreen, Otp: A.OtpScreen, Intro: A.IntroScreen, ProfileSetup: A.ProfileSetupScreen, Interests: A.InterestsScreen, WelcomeGift: A.WelcomeGiftScreen,
  Tabs,
  Profile: P.ProfileScreen, PersonalDetails: P.PersonalDetailsScreen, Language: P.LanguageScreen,
  NotificationSettings: N.NotificationSettingsScreen, Notifications: N.NotificationsScreen,
  Ledger: C.LedgerScreen, HowCoins: C.HowCoinsScreen, Vouchers: C.VouchersScreen, CoinTransfers: T.CoinTransfersScreen,
  Orders: Or.OrdersScreen, Transactions: Or.TransactionsScreen, OrderDetails: Or.OrderDetailsScreen, RefundStatus: Or.RefundStatusScreen,
  Launch: LaunchScreen,
  Hunt: HuntScreen, HuntRewards: HuntRewardsScreen, HuntLeaders: HuntLeadersScreen,
  Help: Su.HelpScreen, Chat: Su.ChatScreen, TicketForm: Su.TicketFormScreen, Tickets: Su.TicketsScreen,
  Kyc: KycScreen, Wallet: W.WalletScreen, Card: Cd.CardScreen, CardRegister: Cd.CardRegisterScreen, CardLoads: Cd.CardLoadsScreen, CardTransactions: Cm.CardTransactionsScreen, CardPhysical: Cp.CardPhysicalScreen, CardUpi: Cu.CardUpiScreen, Money: M.MoneyScreen, Loan: L.LoanScreen, LoanOffer: Lo.LoanOfferScreen, MyLoans: L.MyLoansScreen, LoanDetails: L.LoanDetailsScreen, RaiseFunds: M.RaiseFundsScreen, Business: BusinessScreen,
  MyShop: MyShopScreen, Vendors: VendorsScreen, VendorPay: VendorPayScreen,
  DigitalGold: G.DigitalGoldScreen, GoldRegister: G.GoldRegisterScreen, GoldInfo: GoldInfoScreen, GoldTrade: Gt.GoldTradeScreen, GoldReceipt: Gt.GoldReceiptScreen, GoldHistory: Gt.GoldHistoryScreen,
  GoldCoins: Gd.GoldCoinsScreen, CoinCheckout: Gd.CoinCheckoutScreen, CoinOrder: Gd.CoinOrderScreen, CoinOrders: Gd.CoinOrdersScreen, GoldAddresses: Ga.GoldAddressesScreen, GoldAddressForm: Ga.GoldAddressFormScreen,
  Bills: B.BillsScreen, BillPay: B.BillPayScreen, AutoSetup: Auto.AutoSetupScreen, AutoApprove: Auto.AutoApproveScreen, AutoWaiting: Auto.AutoWaitingScreen, MandateDetails: Auto.MandateDetailsScreen,
  Travel: TravelHomeScreen, FlightSearch: F.FlightSearchScreen, AirportPick: F.AirportPickScreen, FlightResults: F.FlightResultsScreen, FlightPassengers: F.FlightPassengersScreen,
  BusSearch: Bu.BusSearchScreen, BusCityPick: Bu.BusCityPickScreen, BusResults: Bu.BusResultsScreen, BusSeats: Bu.BusSeatsScreen, BusPassengers: Bu.BusPassengersScreen,
  HotelSearch: H.HotelSearchScreen, HotelCityPick: H.HotelCityPickScreen, HotelResults: H.HotelResultsScreen, HotelOffers: H.HotelOffersScreen, HotelGuests: H.HotelGuestsScreen,
  TravelReview: TravelReviewScreen, Trip: Tr.TripScreen, MyTrips: Tr.MyTripsScreen,
  Scanner: S.ScannerScreen, ManualUpi: S.ManualUpiScreen, UpiPay: S.UpiPayScreen, QrResult: S.QrResultScreen,
};
const sheets = {
  OfferSheet: O.OfferSheet, ProductSheet: O.ProductSheet, MerchantSheet: O.MerchantSheet, RedeemSheet: O.RedeemSheet, VoucherSheet: C.VoucherSheet,
  Payment: PaymentSheet, Addresses: Ad.AddressesSheet, AddressForm: Ad.AddressFormSheet, AddMoney: W.AddMoneySheet, SendMoney: W.SendMoneySheet, SendCoins: T.SendCoinsSheet, CardLoad: Cd.CardLoadSheet, CardDetails: Cm.CardDetailsSheet, CardPin: Cm.CardPinSheet, CardBlock: Cm.CardBlockSheet, AutoAdd: Auto.AutoAddSheet, ReferSheet: P.ReferSheet, HuntCard: HuntCardSheet, CancelTrip: Tr.CancelTripSheet,
};

export const isSheet = (name: string): boolean => name in sheets;

export const RootNavigator = ({initial}: {initial: 'Login' | 'Tabs'}) => (
  <Stack.Navigator initialRouteName={initial} screenOptions={{headerShown: false, animation: 'slide_from_right', contentStyle: {backgroundColor: colors.bg}}}>
    {(Object.keys(screens) as (keyof typeof screens)[]).map(name => <Stack.Screen key={name} name={name} component={screens[name] as React.ComponentType} />)}
    <Stack.Group screenOptions={{presentation: 'transparentModal', animation: 'fade_from_bottom', contentStyle: {backgroundColor: colors.transparent}}}>
      {(Object.keys(sheets) as (keyof typeof sheets)[]).map(name => (
        <Stack.Screen key={name} name={name} component={sheets[name] as React.ComponentType} options={name === 'Payment' ? {gestureEnabled: false} : undefined} />
      ))}
    </Stack.Group>
  </Stack.Navigator>
);
