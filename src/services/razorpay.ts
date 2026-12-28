/** The `razorpay` object the server returns when a payment starts. It is passed to checkout as it is. */
export interface RazorpayOrder {key_id: string; order_id: string; amount: number; currency: string}
/** What checkout returns on success. The server checks the signature before it books the order. */
export interface CheckoutProof {razorpay_payment_id: string; razorpay_signature: string}

export interface CheckoutInfo {description: string; method?: string; contact?: string; email?: string; color: string}

/** Opens Razorpay checkout. It rejects when the user closes it or the payment does not go through. */
export const openCheckout = async (order: RazorpayOrder, info: CheckoutInfo): Promise<CheckoutProof> => {
  // Loaded here, not at the top: the native module exists only in a build made after the package was added.
  const checkout = require('react-native-razorpay').default as {open: (options: object) => Promise<CheckoutProof>};
  return checkout.open({
    key: order.key_id, order_id: order.order_id, amount: order.amount, currency: order.currency,
    name: 'KAMALO', description: info.description,
    prefill: {contact: info.contact, email: info.email, method: info.method},
    theme: {color: info.color},
  });
};
