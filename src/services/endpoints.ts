/**
 * KAMALO 1.3.0 has no backend. It only writes these calls to an in-app log.
 * The clone really sends them through fetch, so that API testing is possible.
 * Endpoints marked "clone" did not appear in the original at all.
 */
export const endpoints = {
  banners: '/v1/home/banners?placement=home_top',
  hotOffers: '/v1/offers/hot?city=greater-noida&limit=12',
  boosters: '/v1/offers/boosters',
  rewards: '/v1/rewards/balance',
  giftcards: '/v1/catalog/giftcards?featured=true',
  otpSend: '/v1/auth/otp/send',
  otpVerify: '/v1/auth/otp/verify', // clone
  paymentIntent: '/v1/payments/intents',
  paymentConfirm: '/v1/payments/confirm',
  redeem: '/v1/rewards/redeem',
  panVerify: '/v1/kyc/pan/verify',
  aadhaarOtp: '/v1/kyc/aadhaar/otp',
  aadhaarVerify: '/v1/kyc/aadhaar/verify',
  merchants: '/v1/merchants',
  liveness: '/v1/kyc/liveness',
  cards: '/v1/cards',
  cardSecrets: '/v1/cards/secrets',
  merchantOffers: '/v1/merchants/offers',
  tickets: '/v1/support/tickets',
  lending: (type: string) => `/v1/lending/products/${type}`,
  mandateIntent: '/v1/upi/mandates/intent',
  bills: (biller: string, ref: string) => `/v1/bbps/bills?biller=${encodeURIComponent(biller)}&ref=${encodeURIComponent(ref)}`,
  qrResolve: '/v1/upi/qr/resolve',
} as const;
