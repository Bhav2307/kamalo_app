export const isMobile = (v: string): boolean => /^[6-9]\d{9}$/.test(v);
/** A DTH subscriber ID. */
export const isSubscriberId = (v: string): boolean => /^\d{8,15}$/.test(v);
/** The code itself, or the end of an invite link that was pasted. */
export const referralCode = (v: string): string => {
  const typed = v.trim();
  const named = /[?&](?:ref|code|referral|referral_code)=([^&#]+)/i.exec(typed);
  return (named?.[1] ?? typed.replace(/[?#].*$/, '').replace(/\/+$/, '').split('/').pop() ?? '').replace(/[^a-z0-9_-]/gi, '').toUpperCase();
};
export const isPan = (v: string): boolean => /^[A-Z]{5}\d{4}[A-Z]$/.test(v.toUpperCase());
export const isAadhaarEnd = (v: string): boolean => /^\d{4}$/.test(v);
export const isGstin = (v: string): boolean => /^[0-9A-Z]{15}$/.test(v.toUpperCase());
/** What a shop may pay KAMALO, in percent. */
export const COMMISSION = {min: 3, max: 100};
export const isCommission = (v: string): boolean => /^\d+(\.\d{1,2})?$/.test(v) && Number(v) >= COMMISSION.min && Number(v) <= COMMISSION.max;
export const isAadhaar = (v: string): boolean => /^\d{12}$/.test(v);
/** The 5th character of an IFSC is always zero. */
export const isIfsc = (v: string): boolean => /^[A-Z]{4}0[A-Z0-9]{6}$/.test(v.toUpperCase());
export const isAccountNumber = (v: string): boolean => /^\d{9,18}$/.test(v);
export const isDob = (v: string): boolean => /^\d{4}-\d{2}-\d{2}$/.test(v) && Date.parse(v) < Date.now();
export const isEmail = (v: string): boolean => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
export const isPinCode = (v: string): boolean => /^[1-9]\d{5}$/.test(v);
/** Augmont's rules for a delivery: letters, spaces and an apostrophe, and 10 to 100 characters of address. */
export const isDeliveryName = (v: string): boolean => /^[A-Za-z][A-Za-z' ]*$/.test(v);
export const isDeliveryAddress = (v: string): boolean => v.length >= 10 && v.length <= 100;
export const hasFullName = (v: string): boolean => v.trim().split(/\s+/).length > 1;
export const isUpiId = (v: string): boolean => /^[\w.-]{2,}@[a-zA-Z]{2,}$/.test(v);

import {PAY_LIMITS, LIMITS} from '../data/catalog';
import {inr} from './format';

export const messages = {
  mobile: 'Enter a 10-digit mobile number starting with 6, 7, 8 or 9',
  otp: 'That code is incorrect. Check the SMS and try again.',
  name: 'Enter your name',
  businessName: 'Enter your business name',
  product: 'Enter a product name',
  pan: 'PAN looks like ABCDE1234F: 5 letters, 4 numbers, 1 letter',
  aadhaar: 'Enter your 12-digit Aadhaar number',
  consent: 'Please give consent to continue',
  consumer: 'Enter a valid number (at least 6 characters)',
  recharge: 'Enter a valid 10-digit number',
  billUnpayable: 'This bill cannot be paid right now. Please try again later.',
  scanBiller: 'Bills of this biller cannot be scanned right now. Type the number instead.',
  scanTooLarge: 'This file is too large. Choose one under 5 MB, or type the number instead.',
  scanPhoto: 'We could not read the number on this bill. Take a clearer photo, or type the number instead.',
  scanPdf: 'We could not read this PDF. It may have a password. Try a photo of the bill, or type the number instead.',
  scanLimit: 'Too many scans. Try again in a few minutes, or type the number instead.',
  scanDown: 'Bill scanning is not available right now. Type the number instead.',
  scanBadPhoto: 'Could not open this photo. Try another one.',
  subscriber: 'Enter a subscriber ID of 8 to 15 digits',
  upi: 'Enter a UPI ID like name@bank or a 10-digit mobile number',
  amount: 'Enter an amount',
  // Getters, because the server can change the limits after this file is loaded.
  get upiLimit() {return `UPI allows up to ${inr(PAY_LIMITS.upiPerPayment)} per payment`;},
  get walletMin() {return `Minimum ${inr(PAY_LIMITS.walletMinTopup)}`;},
  dob: 'Choose your date of birth',
  income: 'Enter your monthly income',
  gender: 'Choose your gender',
  profileEmpty: 'Fill in at least one detail',
  profileFirst: 'Complete your profile first',
  profileUnsaved: 'Save your profile details first',
  offerLimits: 'Change amount or tenure to use this offer',
  loanType: 'Choose a loan type',
  occupation: 'Choose your occupation',
  tenure: 'Choose a tenure',
  state: 'Choose a state from the list',
  account: 'Enter an account number of 9 to 18 digits',
  ifsc: 'IFSC looks like HDFC0001234',
  pitch: 'Tell us about your idea',
  walletBalance: 'Not enough wallet balance',
  walletLow: 'Wallet balance is low. Add money or pick another method.',
  payUnknown: 'We could not confirm this payment. Check My Orders before you pay again.',
  providerPending: 'The operator or biller has not confirmed yet. Check My Orders for the result. Please do not pay again.',
  providerFailed: 'The operator or biller did not accept this payment. Your money is being refunded.',
  travelPending: 'Your booking is not confirmed yet. Check My Orders for the result. Please do not pay again.',
  travelFailed: 'Your trip could not be booked. Your money is being returned in full, the way you paid.',
  travelPaid: 'This trip is already paid. Please do not pay again.',
  travelUnknown: 'We could not check this trip. Check My Orders before you book again.',
  travelWaiting: 'We are confirming your booking. Please do not pay again.',
  travelCancelling: 'Your cancellation is in progress.',
  travelStatus: 'We could not read the status of this trip. Contact support before you book again.',
  travelExpired: 'This fare has expired. Search again.',
  travelRecheck: 'Check whether this trip is already paid before you pay.',
  travelNoPolicy: 'No cancellation policy was sent. Ask support about the charges.',
  travelRefundLater: 'Cancellation charges may apply. The final refund is known only after the booking is cancelled.',
  travelRefundWhere: 'A full refund goes back the way you paid. A part refund goes to your KAMALO Wallet.',
  travelRefundWallet: 'This part refund goes to your KAMALO Wallet.',
  travelRefundSource: 'Your full refund goes back the way you paid.',
  travelRefundNone: 'There is no refund, because of the cancellation charges.',
  travelCoinsBack: 'Coins you earned for this booking are taken back in proportion to the refund.',
  travelFee: 'If a platform fee applies, it is shown before you pay.',
  travelCancelUnknown: 'We could not confirm the cancellation. Check the status of the trip.',
  travelSupportCancel: 'To cancel this trip, contact support.',
  flightPlaces: 'Choose where you fly from and to',
  flightSamePlace: 'Choose two different places',
  travelDate: 'Choose a travel date',
  adultsOnly: 'Children and infants cannot be booked in the app yet.',
  farePreview: 'The final price is fixed on the next step.',
  searchOver: 'This search has expired. Search again for the latest fares.',
  passengerTitle: 'Choose a title',
  passengerName: 'Enter the first and last name in English letters',
  passengerId: 'Enter each name exactly as on the photo ID.',
  checkPassengers: 'Check the details marked above',
  busPlaces: 'Choose where you leave from and go to',
  busNoStops: 'The operator sent no stops, so this bus cannot be booked in the app.',
  busMaxSeats: 'You can book up to 6 seats',
  busPickSeat: 'Choose a seat',
  busPickStops: 'Choose a boarding point and a dropping point',
  busName: 'Enter the name in English letters',
  busAge: 'Enter an age from 1 to 120',
  busGender: 'Choose male or female',
  busLadies: 'This seat is for a woman',
  hotelCity: 'Choose a city',
  hotelCheckIn: 'Choose the check-in date',
  hotelCheckOut: 'Choose the check-out date',
  hotelAges: 'Choose the age of each child',
  hotelPrice: 'Prices are for the whole stay. The final price is fixed before you pay.',
  hotelPolicyLater: 'The cancellation policy is shown before you pay.',
  hotelHold: 'The price is held for 3 minutes after this step, so have your payment ready.',
  coins: 'Enter how many Coins to send',
  coinBalance: 'Not enough Coins',
  ownNumber: 'You cannot send Coins to your own number',
  email: 'Enter a valid email address',
  pinCode: 'Enter a 6-digit PIN code',
  pinMismatch: 'The two PINs are not the same. Start again.',
  titleGender: 'Choose your title and gender',
  unknown: 'Something went wrong. Try again.',
  upiUnknown: 'Check your card transactions before you pay again.',
  zokudoApp: 'The Zokudo app did not open. Install it from your app store, then try again.',
  physicalUnknown: 'We could not confirm this order. You can send it again: only one card is ever ordered.',
  physicalFailed: 'The card partner did not accept the order. You can order again.',
  loadUnknown: 'We could not confirm this yet. Tap Check again: the card will not be loaded twice.',
  ownNumberMoney: 'You cannot send money to your own number',
  sendUnknown: 'We could not confirm this payment. Tap Send again: the money will not be sent twice.',
  transferUnknown: 'We could not confirm this transfer. Tap Send again: the Coins will not be sent twice.',
  tradeOpen: 'Your last trade is still being confirmed',
  tradeUnknown: 'We could not confirm this trade yet. It will not be made twice.',
  tradeDone: 'Your earlier Digital Gold or Silver trade went through.',
  tradeNotDone: 'Your earlier Digital Gold or Silver trade was not made.',
  deliveryName: 'Use only letters, spaces and an apostrophe',
  deliveryAddress: 'Enter the full address, 10 to 100 characters',
  fullAddress: 'Enter the full address',
  deliveryState: 'Enter your state',
  addressGone: 'This address was deleted. Check where we should deliver.',
  pickAddress: 'Choose a delivery address',
  coinOrderOpen: 'Your last coin order is still being confirmed',
  coinOrderUnknown: 'We could not confirm this order yet. It will not be placed twice.',
  coinOrderDone: 'Your earlier coin order was placed.',
  coinOrderNotDone: 'Your earlier coin order was not placed.',
  spinUnknown: 'We could not confirm this spin. Check your past rewards before you spin again.',
  launchSpinUnknown: 'We could not confirm this spin. Try again: you still get only one result.',
  launchGone: 'This launch is not available any more.',
  cardUnknown: 'We could not confirm this. Try again: the card will not be paid twice.',
  ticket: 'Add a few more details (at least 10 characters)',
  ownerName: 'Enter the name of the owner',
  city: 'Enter your city',
  commission: `Enter a commission from ${COMMISSION.min} to ${COMMISSION.max}`,
  aadhaarEnd: 'Enter the last 4 digits of your Aadhaar number',
  gstin: 'A GSTIN has 15 letters and numbers',
  withdrawUnknown: 'We could not confirm this withdrawal. Check your balance and withdrawals before you try again.',
  vendorClosed: 'This shop is not taking payments right now.',
  qrNotShop: 'This KAMALO code does not belong to a shop, so it cannot be paid here.',
  shopUpi: 'UPI ID looks like name@bank',
} as const;

/** The user's own numbers from GET /wallet. Without them the general limits of the app are used. */
export interface WalletRoom {bal: number; limit?: number; addedThisMonth?: number}
export const addMoneyError = (amount: number, kyc: string, wallet?: WalletRoom): string | null => {
  if (!(amount >= PAY_LIMITS.walletMinTopup)) {return messages.walletMin;}
  if (kyc === 'min') {
    const limit = wallet?.limit ?? LIMITS.walletMonthly;
    const added = wallet?.addedThisMonth ?? 0;
    if (amount + added <= limit) {return null;}
    return added ? `You can add ${inr(Math.max(0, Math.floor(limit - added)))} more this month` : `Minimum KYC allows up to ${inr(limit)} a month`;
  }
  const limit = wallet?.limit;
  return limit !== undefined && wallet && wallet.bal + amount > limit ? `Your wallet can hold up to ${inr(limit)}` : null;
};
export const sendMoneyError = (amount: number, balance: number): string | null =>
  !(amount > 0) ? messages.amount : amount > balance ? messages.walletBalance : null;
export const upiAmountError = (amount: number): string | null =>
  !(amount >= 1) ? messages.amount : amount > PAY_LIMITS.upiPerPayment ? messages.upiLimit : null;
/** The lowest and highest number of Coins are the server's to check, because they can change there. */
export const coinRecipientError = (phone: string, own: string, ownMessage: string = messages.ownNumber): string | null =>
  !isMobile(phone) ? messages.mobile : phone === own.replace(/\D/g, '').slice(-10) ? ownMessage : null;
export const moneyRecipientError = (phone: string, own: string): string | null => coinRecipientError(phone, own, messages.ownNumberMoney);
export const coinAmountError = (coins: number, balance: number): string | null =>
  !(Number.isInteger(coins) && coins > 0) ? messages.coins : coins > balance ? messages.coinBalance : null;
