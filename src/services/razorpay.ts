/** The `razorpay` object the server returns when a payment starts. It is passed to checkout as it is. */
export interface RazorpayOrder {key_id: string; order_id: string; amount: number; currency: string}
/** What checkout returns on success. The server checks the signature before it books the order. */
export interface CheckoutProof {razorpay_payment_id: string; razorpay_signature: string}

export interface CheckoutInfo {description: string; method?: string; contact?: string; email?: string; color: string}

/** The same for a UPI mandate. `recurring` is the text "1", as Razorpay's UPI AutoPay needs it. */
export interface RazorpayMandate {key_id: string; order_id: string; customer_id: string; recurring?: string | number | boolean; amount?: number; currency?: string}
/** The registration payment, in paise. The order fixes it and the server refunds it. */
const REGISTRATION = 100;

const open = async (options: object): Promise<CheckoutProof> => {
  // Loaded here, not at the top: the native module exists only in a build made after the package was added.
  const checkout = require('react-native-razorpay').default as {open: (options: object) => Promise<CheckoutProof>};
  return checkout.open(options);
};
const look = (info: CheckoutInfo) => ({
  name: 'KAMALO', description: info.description,
  prefill: {contact: info.contact, email: info.email, method: info.method},
  theme: {color: info.color},
});

/** Opens Razorpay checkout. It rejects when the user closes it or the payment does not go through. */
export const openCheckout = (order: RazorpayOrder, info: CheckoutInfo): Promise<CheckoutProof> =>
  open({key: order.key_id, order_id: order.order_id, amount: order.amount, currency: order.currency, ...look(info)});
/** Opens checkout to approve a mandate in the user's UPI app. Success means that the bank was asked, not that it agreed. */
export const openMandateCheckout = (order: RazorpayMandate, info: CheckoutInfo): Promise<CheckoutProof> =>
  open({
    key: order.key_id, order_id: order.order_id, customer_id: order.customer_id, recurring: '1',
    amount: order.amount ?? REGISTRATION, currency: order.currency ?? 'INR', ...look({...info, method: 'upi'}),
  });
