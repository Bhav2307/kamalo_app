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
  loanType: 'Choose a loan type',
  occupation: 'Choose your occupation',
  tenure: 'Choose a tenure',
  purpose: 'Tell us what the loan is for',
  state: 'Choose a state from the list',
  account: 'Enter an account number of 9 to 18 digits',
  ifsc: 'IFSC looks like HDFC0001234',
  pitch: 'Tell us about your idea',
  walletBalance: 'Not enough wallet balance',
  walletLow: 'Wallet balance is low. Add money or pick another method.',
  payUnknown: 'We could not confirm this payment. Check My Orders before you pay again.',
  providerPending: 'The operator or biller has not confirmed yet. Check My Orders for the result. Please do not pay again.',
  providerFailed: 'The operator or biller did not accept this payment. Your money is being refunded.',
  coins: 'Enter how many Coins to send',
  coinBalance: 'Not enough Coins',
  ownNumber: 'You cannot send Coins to your own number',
  email: 'Enter a valid email address',
  pinCode: 'Enter a 6-digit PIN code',
  pinMismatch: 'The two PINs are not the same. Start again.',
  titleGender: 'Choose your title and gender',
  unknown: 'Something went wrong. Try again.',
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
  pickAddress: 'Choose a delivery address',
  coinOrderOpen: 'Your last coin order is still being confirmed',
  coinOrderUnknown: 'We could not confirm this order yet. It will not be placed twice.',
  coinOrderDone: 'Your earlier coin order was placed.',
  coinOrderNotDone: 'Your earlier coin order was not placed.',
  spinUnknown: 'We could not confirm this spin. Check your past rewards before you spin again.',
  cardUnknown: 'We could not confirm this. Try again: the card will not be paid twice.',
  ticket: 'Add a few more details (at least 10 characters)',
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
