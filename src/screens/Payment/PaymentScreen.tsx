import React, {useCallback, useEffect, useRef, useState} from 'react';
import {ActivityIndicator, StyleSheet, View} from 'react-native';
import {Button, Icon, ProgressBar, Text} from '../../components/atoms';
import {Card, EmptyState, ListItem, Row} from '../../components/molecules';
import {ProductPhoto} from '../../components/molecules/ProductPhoto';
import {SheetLayout} from '../../components/templates/SheetLayout';
import {PAY_METHODS, PayMethodId} from '../../data/catalog';
import {toDelivery, toSaved} from '../../features/address/api';
import {getQuote, Quote} from '../../features/orders/api';
import {pay} from '../../features/orders/thunks';
import {Charges, PayResult} from '../../features/orders/types';
import {selectCoins} from '../../features/rewards/selectors';
import {getTrip} from '../../features/travel/api';
import {isPaidTrip} from '../../features/travel/rules';
import {useAppDispatch, useAppSelector, useToast} from '../../hooks';
import {openTrip, searchAgain} from '../../navigation/openTrip';
import type {ScreenProps} from '../../navigation/types';
import {ApiError} from '../../services/apiClient';
import {colors, radius, size, space} from '../../theme';
import {PayMethod} from '../../types/models';
import {AddressLines} from '../Address/AddressSheets';
import {fmt, money, uuid} from '../../utils/format';
import {silverPct} from '../../utils/rules';
import {messages} from '../../utils/validators';

/** The app keeps the payment method as its display name. The server knows it by id. */
const METHOD_VALUE: Record<PayMethodId, PayMethod> = {upi: 'UPI', wallet: 'KAMALO Wallet', card: 'Card', netbanking: 'Netbanking'};
const METHOD_ICON: Record<PayMethodId, 'bolt' | 'wallet' | 'globe' | 'card'> = {upi: 'bolt', wallet: 'wallet', netbanking: 'globe', card: 'card'};

type Step = 'choose' | 'processing' | 'result';
/** Whether a trip that cannot be paid now was paid before. Booking again is offered only when it was not. */
type TripCheck = 'checking' | 'paid' | 'unpaid' | 'unknown';

export const PaymentSheet = ({navigation, route}: ScreenProps<'Payment'>) => {
  const {request} = route.params;
  const dispatch = useAppDispatch();
  const toast = useToast();
  const coins = useAppSelector(selectCoins);
  const wallet = useAppSelector(s => s.wallet.bal);
  const kyc = useAppSelector(s => s.auth.kyc);
  const testMode = useAppSelector(s => s.auth.testMode); // the server marks test accounts
  const [step, setStep] = useState<Step>('choose');
  const [quote, setQuote] = useState<Quote | null>(null);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  /** The bill was paid before, so asking again cannot help. */
  const [billPaid, setBillPaid] = useState(false);
  const [picked, setPicked] = useState<PayMethod | null>(null);
  const [useCoins, setUseCoins] = useState(false);
  /** The server's figures for this payment, shown when they were not known before it started. */
  const [review, setReview] = useState<Charges | null>(null);
  const [result, setResult] = useState<PayResult | null>(null);
  const [failure, setFailure] = useState<{message: string; pending: boolean} | null>(null);
  /** One id per choice of method and Coins, so trying again continues the same payment. */
  const requestIds = useRef<Record<string, string>>({});

  const travel = request.kind === 'travel';
  const travelId = travel ? String(request.server.travel_id ?? '') : '';
  const [trip, setTrip] = useState<TripCheck | null>(null);
  const checkTrip = useCallback(async () => {
    setTrip('checking');
    try {
      const paid = isPaidTrip((await getTrip(travelId)).status);
      setTrip(paid === undefined ? 'unknown' : paid ? 'paid' : 'unpaid');
    } catch {setTrip('unknown');}
  }, [travelId]);

  const loadQuote = useCallback(async () => {
    setQuoteError(null);
    try {setQuote(await getQuote(request.server));} catch (e) {
      setQuoteError((e as Error).message || 'Something went wrong');
      if (request.server.purpose === 'bill' && e instanceof ApiError && e.status === 409) {setBillPaid(true);}
      // The fare has expired, or the trip is already paid. Asking again cannot help.
      if (travel && e instanceof ApiError && (e.status === 410 || e.status === 409)) {checkTrip();}
    }
  }, [request.server, travel, checkTrip]);
  useEffect(() => {loadQuote();}, [loadQuote]);

  const topUp = request.kind === 'walletAdd';
  const kycFee = request.kind === 'kycFee';
  const offered = quote?.methods
    ? quote.methods.flatMap(q => {const m = PAY_METHODS.find(x => x.id === q.id); return m ? [{...m, label: q.label}] : [];})
    : PAY_METHODS;
  const methods = offered.filter(m => !(topUp && m.id === 'wallet'));
  const coinOffer = !request.noCoins && !topUp && quote?.coin_offer && quote.coin_offer.discount > 0 ? quote.coin_offer : null;
  const withCoins = useCoins && !!coinOffer;
  // With Coins the fee is only known once the server has started the payment.
  const total = review ? review.total : quote && !withCoins ? quote.total : null;

  const needsAddress = quote?.needs_address === true;
  const address = needsAddress ? route.params.address ?? toSaved(quote?.saved_address) : null;
  const addAddress = () => navigation.navigate('AddressForm', {pick: true, ...(quote?.saved_address ? {prefill: toDelivery(quote.saved_address)} : {})});

  /** A payment to a shop. The server takes its discount off the bill, so less is due than was typed. */
  const vendor = request.server.purpose === 'vendor' || request.server.purpose === 'vendor_qr';
  /** The server knows the price of a product, which a launch can lower. */
  const serverPrice = vendor || request.kind === 'product';
  /** The launch can end after the quote. Then the payment starts at the full price, and the discount is not shown any more. */
  const launch = quote?.launch && quote.launch.discount > 0 && !(review && review.amount > quote.amount) ? quote.launch : null;
  const due = serverPrice ? quote?.amount ?? request.amount : request.amount;
  const estimate = total ?? (quote ? quote.amount - (withCoins ? coinOffer!.discount : 0) : 0);
  /** Why the wallet cannot pay this, or null when it can. */
  const walletBlock = kyc === 'none' ? 'Activate with PAN first' : quote?.wallet?.active === false ? 'Not active'
    : quote?.wallet && quote.wallet.balance < estimate ? messages.walletBalance : null;
  const usable = methods.filter(m => m.enabled && !(m.id === 'wallet' && walletBlock)).map(m => METHOD_VALUE[m.id]);
  const method = picked && usable.includes(picked) ? picked : usable[0];

  const start = async () => {
    if (!quote || !method || (needsAddress && !address)) {return;}
    if (method === 'KAMALO Wallet' && wallet < estimate) {toast(messages.walletLow); return;}
    // The same id returns the first payment with its first address, so another or a corrected address needs a new one.
    const key = `${method}|${withCoins}|${address ? JSON.stringify(address) : ''}`;
    requestIds.current[key] ??= uuid();
    setStep('processing');
    const sold = address ? {...request, server: {...request.server, address_id: address.id}} : request;
    const res = await dispatch(pay({request: serverPrice ? {...sold, amount: due} : sold, method, useCoins: withCoins, requestId: requestIds.current[key], approvedTotal: total}));
    if (pay.fulfilled.match(res)) {
      if ('review' in res.payload) {setReview(res.payload.review); setStep('choose'); return;}
      if (!res.payload.ok) {delete requestIds.current[key];}
      setResult(res.payload); setFailure(null);
      if (travel && !res.payload.ok && res.payload.orderStatus !== 'failed') {checkTrip();}
    } else {
      if (res.error.name === 'PayCancelled') {toast(res.error.message ?? 'Payment was not completed'); setStep('choose'); return;}
      delete requestIds.current[key];
      if (res.error.name === 'AddressGone') {
        toast(res.error.message ?? messages.addressGone);
        // The new quote brings the address that is the default now.
        navigation.setParams({address: undefined}); setReview(null); setQuote(null); setStep('choose'); loadQuote();
        return;
      }
      setResult(null); setFailure({message: res.error.message ?? 'Payment could not be completed', pending: res.error.name === 'PayPending'});
      if (res.error.name === 'TripClosed') {checkTrip();}
    }
    setStep('result');
  };
  const retry = () => {setTrip(null); setReview(null); setStep('choose'); loadQuote();};
  // Closing is blocked while a payment is running.
  const close = () => {if (step !== 'processing') {navigation.goBack();}};

  // A recharge of any amount and a shop have no Coins in the catalogue, so the server's figure is shown.
  const earns = (launch ? quote?.coins_to_earn : undefined) ?? (request.coins || (request.kind === 'bill' || serverPrice ? quote?.coins_to_earn ?? 0 : 0));
  const discount = review ? review.amount - review.payable : withCoins ? coinOffer!.discount : 0;

  const refunding = result?.orderStatus === 'refunded' || result?.orderStatus === 'refund_pending';
  /** What the user can do about a trip that cannot be paid now. */
  const tripNext = trip === 'checking' ? <ActivityIndicator color={colors.copperHi} /> : trip === 'unpaid' ? <Button label="Search again" onPress={searchAgain} /> : trip ? (
    <>
      <Text color="muted" center>{trip === 'paid' ? messages.travelPaid : messages.travelUnknown}</Text>
      {trip === 'paid' ? <Button label="View trip" onPress={() => openTrip({id: travelId})} /> : <Button label="Check My Orders" onPress={() => navigation.replace('Transactions')} />}
    </>
  ) : null;
  const receipt = (id: string) => (travel ? openTrip({id: travelId, orderId: id}) : navigation.replace('OrderDetails', {id}));

  return (
    <SheetLayout onClose={close}>
      {step === 'choose' ? (
        <>
          <View style={styles.head}>
            {request.picture ? <ProductPhoto {...request.picture} name={request.title} height={size.scratch - space.lg} style={styles.thumb} /> : null}
            <View style={styles.grow}><Text variant="h3">{request.title}</Text><Text variant="big">{money(total ?? due - discount)}</Text></View>
          </View>
          {earns ? <Text color="copperHi">You will earn {fmt(earns)} Coins</Text> : null}
          {quoteError && trip ? <><Text color="muted" center>{quoteError}</Text>{tripNext}</> : billPaid ? <><EmptyState text={quoteError ?? ''} /><Button variant="ghost" label="Close" onPress={close} /></> : quoteError ? <EmptyState text={quoteError} action="Try again" onAction={loadQuote} /> : !quote ? <ActivityIndicator color={colors.copperHi} /> : (
            <>
              {address ? (
                <Card>
                  <View style={styles.between}><Text variant="small" color="muted">Deliver to</Text><Button small variant="link" label="Change" onPress={() => navigation.navigate('Addresses', {pick: true})} /></View>
                  <AddressLines address={address} />
                </Card>
              ) : null}
              {coinOffer ? (
                <ListItem icon="star" tone="amber" title="Use Coins" sub={`${money(coinOffer.discount)} off · ${fmt(coinOffer.coins)} Coins`}
                  toggle={useCoins} onPress={() => {setUseCoins(!useCoins); setReview(null);}} />
              ) : null}
              <View>
                <Row label="Bill" value={money(vendor && quote.bill ? quote.bill : launch ? quote.amount + launch.discount : review?.amount ?? quote.amount)} />
                {vendor && quote.instant_discount ? <><Row label="Instant discount" value={`-${money(quote.instant_discount)}`} tone="good" /><Row label="After discount" value={money(review?.amount ?? quote.amount)} /></> : null}
                {launch ? <><Row label={`Launch discount · ${launch.percent}%`} value={`-${money(launch.discount)}`} tone="good" /><Row label="After discount" value={money(quote.amount)} /></> : null}
                {discount > 0 ? <Row label="Coins discount" value={`-${money(discount)}`} tone="good" /> : null}
                {total === null ? <Row label="Platform fee and GST" value="On the next step" /> : (
                  <>
                    <Row label="Platform fee" value={money(review?.platformFee ?? quote.platform_fee ?? 0)} />
                    <Row label="GST" value={money(review?.feeGst ?? quote.fee_gst ?? 0)} />
                    <Row label="Total" value={money(total)} />
                  </>
                )}
              </View>
              <Text variant="small" color="muted">Pay with</Text>
              {methods.map(m => {
                const value = METHOD_VALUE[m.id];
                const blocked = m.id === 'wallet' ? walletBlock : null;
                const off = !!blocked || !m.enabled;
                const sub = !m.enabled ? m.note ?? 'Not available right now' : blocked ? blocked : m.id === 'wallet' ? `Balance ${money(wallet)}` : m.note;
                return <ListItem key={m.id} icon={METHOD_ICON[m.id]} title={m.label} sub={sub}
                  right={method === value ? <Icon name="check" color="good" /> : <View />} onPress={off ? undefined : () => {setPicked(value); setReview(null);}} />;
              })}
              {methods.length ? null : <EmptyState text="Payment methods could not be loaded. Please try again later." />}
              {needsAddress && !address ? <Button label="Add delivery address" icon="plus" onPress={addAddress} /> : <Button label={total === null ? 'CONTINUE' : `PAY ${money(total)}`} disabled={!method} onPress={start} />}
            </>
          )}
          {testMode ? <Text variant="small" color="faint" center>Test mode · no real money moves</Text> : null}
        </>
      ) : step === 'processing' ? (
        <View style={styles.centre}>
          <ActivityIndicator size="large" color={colors.copperHi} />
          <Text variant="h3">Processing</Text>
          <Text color="muted">{kycFee ? 'Contacting bank · Confirming' : 'Contacting bank · Confirming · Adding Coins'}</Text>
        </View>
      ) : result?.ok && result.provider === 'pending' ? (
        <View style={styles.centre}>
          <ActivityIndicator size="large" color={colors.copperHi} />
          <Text variant="h2">Confirming</Text>
          <Text color="muted">{money(result.amount)} paid</Text>
          <Text color="muted" center>{travel ? messages.travelPending : messages.providerPending}</Text>
          <View style={styles.wide}>
            <Button label={travel ? 'View trip' : 'View receipt'} onPress={() => receipt(result.txId)} />
            <Button variant="link" label="Done" onPress={() => navigation.goBack()} />
          </View>
        </View>
      ) : result?.ok && kycFee ? (
        <View style={styles.centre}>
          <Icon name="check" color="good" size={size.coinXl} />
          <Text variant="h2" center>Fee paid</Text>
          <Text color="muted">{money(result.amount)} paid</Text>
          <View style={styles.wide}>
            <Button label="Continue KYC" onPress={() => navigation.goBack()} />
            {result.txId ? <Button variant="ghost" label="View receipt" onPress={() => receipt(result.txId)} /> : null}
          </View>
        </View>
      ) : result?.ok ? (
        <View style={styles.centre}>
          <Icon name="check" color="good" size={size.coinXl} />
          <Text variant="h2" center>You earned {fmt(result.coins)} Coins</Text>
          <Text color="muted">{money(result.amount)} paid</Text>
          <View style={styles.wide}>
            <ProgressBar pct={silverPct(coins)} />
            {result.huntCard ? <Button label="Scratch your card" icon="gift" onPress={() => navigation.replace('HuntCard', {id: result.huntCard!})} /> : null}
            <Button variant={result.huntCard ? 'ghost' : 'primary'} label={travel ? 'View trip' : request.kind === 'giftcard' ? 'View gift card' : 'View receipt'} onPress={() => receipt(result.txId)} />
            <Button variant="ghost" label="See my journey" onPress={() => navigation.popTo('Tabs', {screen: 'Fincado'})} />
            <Button variant="link" label="Done" onPress={() => navigation.goBack()} />
          </View>
        </View>
      ) : (
        <View style={styles.centre}>
          <Icon name="close" color="bad" size={size.coinXl} />
          <Text variant="h2">{failure?.pending ? 'Payment not confirmed' : trip ? 'Trip not booked' : 'Payment failed'}</Text>
          <Text color="muted" center>{failure?.message ?? result?.message ?? (result?.provider === 'failed' ? travel ? messages.travelFailed : messages.providerFailed : 'Bank did not confirm the payment in time')}</Text>
          <View style={styles.wide}>
            {result ? <><Row label="Amount" value={money(result.amount)} /><Row label="Reference" value={result.txId} /><Row label="Method" value={method} /></> : null}
            {tripNext ?? (failure?.pending ? <Button label="Check My Orders" onPress={() => navigation.replace('Transactions')} /> : <Button label="Retry" onPress={retry} />)}
            {result && (travel ? refunding : method !== 'KAMALO Wallet')
              ? <Button variant="ghost" label="Track refund" onPress={() => navigation.replace('RefundStatus', {id: result.txId})} />
              : <Button variant="ghost" label="Close" onPress={() => navigation.goBack()} />}
          </View>
        </View>
      )}
    </SheetLayout>
  );
};
const styles = StyleSheet.create({centre: {alignItems: 'center', gap: space.md, paddingVertical: space.lg}, wide: {alignSelf: 'stretch', gap: space.sm}, head: {flexDirection: 'row', alignItems: 'center', gap: space.md}, thumb: {width: size.scratch - space.lg, borderRadius: radius.md}, grow: {flex: 1}, between: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between'}});
