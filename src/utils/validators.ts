export const isMobile = (v: string): boolean => /^[6-9]\d{9}$/.test(v);
export const isPan = (v: string): boolean => /^[A-Z]{5}\d{4}[A-Z]$/.test(v.toUpperCase());
export const isDob = (v: string): boolean => /^\d{4}-\d{2}-\d{2}$/.test(v) && Date.parse(v) < Date.now();
export const isUpiId = (v: string): boolean => /^[\w.-]{2,}@[a-zA-Z]{2,}$/.test(v);

import {PAY_LIMITS, LIMITS} from '../data/catalog';
import {inr} from './format';

export const messages = {
  mobile: 'Enter a 10-digit mobile number starting with 6, 7, 8 or 9',
  otp: 'That code is incorrect. Check the SMS and try again.',
  name: 'Enter your name',
  pan: 'PAN looks like ABCDE1234F: 5 letters, 4 numbers, 1 letter',
  consent: 'Please give consent to continue',
  consumer: 'Enter a valid number (at least 6 characters)',
  recharge: 'Enter a valid 10-digit number',
  upi: 'Enter a UPI ID like name@bank or a 10-digit mobile number',
  amount: 'Enter an amount',
  // Getters, because the server can change the limits after this file is loaded.
  get upiLimit() {return `UPI allows up to ${inr(PAY_LIMITS.upiPerPayment)} per payment`;},
  get walletMin() {return `Minimum ${inr(PAY_LIMITS.walletMinTopup)}`;},
  get walletMinKyc() {return `Minimum KYC allows up to ${inr(LIMITS.walletMonthly)} a month`;},
  dob: 'Enter your date of birth as YYYY-MM-DD',
  income: 'Enter your monthly income',
  walletBalance: 'Not enough wallet balance',
  walletLow: 'Wallet balance is low. Add money or pick another method.',
  payUnknown: 'We could not confirm this payment. Check My Orders before you pay again.',
  coins: 'Enter how many Coins to send',
  coinBalance: 'Not enough Coins',
  ownNumber: 'You cannot send Coins to your own number',
  transferUnknown: 'We could not confirm this transfer. Tap Send again: the Coins will not be sent twice.',
  ticket: 'Add a few more details (at least 10 characters)',
  kfs: 'Please accept the Key Fact Statement',
  shopUpi: 'UPI ID looks like name@bank',
} as const;

export const addMoneyError = (amount: number, kyc: string): string | null =>
  !(amount >= PAY_LIMITS.walletMinTopup) ? messages.walletMin : kyc === 'min' && amount > LIMITS.walletMonthly ? messages.walletMinKyc : null;
export const sendMoneyError = (amount: number, balance: number): string | null =>
  !(amount > 0) ? messages.amount : amount > balance ? messages.walletBalance : null;
export const upiAmountError = (amount: number): string | null =>
  !(amount >= 1) ? messages.amount : amount > PAY_LIMITS.upiPerPayment ? messages.upiLimit : null;
/** The lowest and highest number of Coins are the server's to check, because they can change there. */
export const coinRecipientError = (phone: string, own: string): string | null =>
  !isMobile(phone) ? messages.mobile : phone === own.replace(/\D/g, '').slice(-10) ? messages.ownNumber : null;
export const coinAmountError = (coins: number, balance: number): string | null =>
  !(Number.isInteger(coins) && coins > 0) ? messages.coins : coins > balance ? messages.coinBalance : null;
