export const isMobile = (v: string): boolean => /^[6-9]\d{9}$/.test(v);
export const isPan = (v: string): boolean => /^[A-Z]{5}\d{4}[A-Z]$/.test(v.toUpperCase());
export const isAadhaar = (v: string): boolean => /^\d{12}$/.test(v.replace(/\s/g, ''));
export const isUpiId = (v: string): boolean => /^[\w.-]{2,}@[a-zA-Z]{2,}$/.test(v);

export const messages = {
  mobile: 'Enter a 10-digit mobile number starting with 6, 7, 8 or 9',
  otp: 'That code is incorrect. Check the SMS and try again.',
  name: 'Enter your name',
  pan: 'PAN looks like ABCDE1234F: 5 letters, 4 numbers, 1 letter',
  aadhaar: 'Aadhaar has 12 digits',
  consent: 'Please give consent to continue',
  consumer: 'Enter a valid number (at least 6 characters)',
  recharge: 'Enter a valid 10-digit number',
  upi: 'Enter a UPI ID like name@bank or a 10-digit mobile number',
  amount: 'Enter an amount',
  upiLimit: 'UPI allows up to ₹1,00,000 per payment',
  walletMin: 'Minimum ₹10',
  walletMinKyc: 'Minimum KYC allows up to ₹10,000 a month',
  walletBalance: 'Not enough wallet balance',
  walletLow: 'Wallet balance is low. Add money or pick another method.',
  ticket: 'Add a few more details (at least 10 characters)',
  kfs: 'Please accept the Key Fact Statement',
  shopUpi: 'UPI ID looks like name@bank',
} as const;

export const addMoneyError = (amount: number, kyc: string): string | null =>
  !(amount >= 10) ? messages.walletMin : kyc === 'min' && amount > 10000 ? messages.walletMinKyc : null;
export const sendMoneyError = (amount: number, balance: number): string | null =>
  !(amount > 0) ? messages.amount : amount > balance ? messages.walletBalance : null;
export const upiAmountError = (amount: number): string | null =>
  !(amount >= 1) ? messages.amount : amount > 100000 ? messages.upiLimit : null;
