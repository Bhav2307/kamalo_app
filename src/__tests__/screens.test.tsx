import React from 'react';
import TestRenderer, {act} from 'react-test-renderer';
import {NavigationContainer} from '@react-navigation/native';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {Provider} from 'react-redux';
import {store} from '../app/store';
import {loadHome} from '../features/home/thunks';
import {navigationRef} from '../navigation/ref';
import {RootNavigator} from '../navigation/RootNavigator';
import {setFetch, setTokenProvider} from '../services/apiClient';
import {syncFromServer} from '../features/sync/thunks';
import {createBackend} from '../../jest/backend';
import {balance} from '../utils/rules';

jest.mock('react-native-camera-kit', () => ({Camera: () => null, CameraType: {Back: 'back'}}));
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);

type Tree = TestRenderer.ReactTestRenderer;
const flush = async (ms = 50) => {await act(async () => {await jest.advanceTimersByTimeAsync(ms);});};
const textOf = (tree: Tree) => tree.root.findAll(n => (n.type as unknown) === 'Text').map(n => [n.props.children].flat().join('')).join(' | ');
const go = async (name: string, params?: object) => {
  await act(async () => {(navigationRef.navigate as (n: string, p?: object) => void)(name, params);});
  await flush();
};
/** Presses the last (top-most) element with this accessibility label. */
const press = async (tree: Tree, label: string) => {
  const hits = tree.root.findAll(n => n.props.accessibilityLabel === label && typeof n.props.onPress === 'function');
  if (!hits.length) {throw new Error(`Nothing to press: ${label}`);}
  await act(async () => {hits[hits.length - 1].props.onPress({});});
  await flush();
};
const type = async (tree: Tree, label: string, value: string) => {
  const hits = tree.root.findAll(n => n.props.accessibilityLabel === label && typeof n.props.onChangeText === 'function');
  await act(async () => {hits[hits.length - 1].props.onChangeText(value);});
  await flush();
};

const mount = async (initial: 'Login' | 'Tabs') => {
  let tree!: Tree;
  await act(async () => {
    tree = TestRenderer.create(
      <Provider store={store}>
        <SafeAreaProvider>
          <NavigationContainer ref={navigationRef}><RootNavigator initial={initial} /></NavigationContainer>
        </SafeAreaProvider>
      </Provider>,
    );
  });
  await flush();
  return tree;
};

beforeAll(() => {jest.useFakeTimers(); setTokenProvider(() => store.getState().auth.token); setFetch(createBackend().fetch);});
afterAll(() => {setFetch(null); setTokenProvider(() => null); jest.useRealTimers();});

describe('flows', () => {
  it('logs in, onboards and lands on Home with 1,000 coins', async () => {
    setFetch(createBackend({onboarded: false}).fetch);
    const tree = await mount('Login');
    await press(tree, 'Get OTP');
    expect(textOf(tree)).toContain('10-digit mobile number');
    await type(tree, '+91 · Mobile number', '9876543210');
    await press(tree, 'Get OTP');
    await type(tree, 'One-time code', '123456');
    await press(tree, 'Get started').catch(() => press(tree, 'Skip'));
    await type(tree, 'Your name', 'Test User');
    await press(tree, 'Continue');
    await press(tree, 'Fuel').catch(() => {});
    const chips = tree.root.findAll(n => n.props.accessibilityState?.selected === false && typeof n.props.onPress === 'function');
    await act(async () => {chips[0].props.onPress(); });
    const more = tree.root.findAll(n => n.props.accessibilityState?.selected === false && typeof n.props.onPress === 'function');
    await act(async () => {more[0].props.onPress(); });
    const next = tree.root.findAll(n => typeof n.props.accessibilityLabel === 'string' && n.props.accessibilityLabel.startsWith('Continue · ') && typeof n.props.onPress === 'function');
    await act(async () => {next[0].props.onPress({});});
    await flush();
    await press(tree, 'START MY FIRST KAMALO');
    expect(balance(store.getState().rewards.ledger)).toBe(1000);
    act(() => {tree.unmount();});
  });

  it('buys a gift card from the offer sheet and earns coins', async () => {
    setFetch(createBackend().fetch);
    await act(async () => {await store.dispatch(loadHome()); await store.dispatch(syncFromServer());});
    const tree = await mount('Tabs');
    const before = store.getState().orders.items.length;
    await go('OfferSheet', {id: 'amz'});
    await press(tree, 'BUY NOW · ₹975');
    await flush(500);
    await press(tree, 'PAY ₹975');
    await flush(500);
    expect(store.getState().orders.items).toHaveLength(before + 1);
    expect(textOf(tree)).toContain('View gift card');
    await press(tree, 'View gift card');
    await press(tree, 'Reveal the code');
    expect(textOf(tree)).toContain('Gift card code');
    act(() => {tree.unmount();});
  });

  it('approves AutoPay without asking for a UPI PIN', async () => {
    const tree = await mount('Tabs');
    await go('AutoSetup', {purpose: 'Electricity', amount: 15000, biller: {code: 'e1', name: 'City Power'}, ref: '2104567890'});
    expect(textOf(tree)).not.toContain('UPI PIN');
    await press(tree, 'Continue');
    expect(textOf(tree)).not.toContain('UPI PIN');
    await press(tree, 'AutoPay consent');
    await press(tree, 'Approve AutoPay');
    expect(textOf(tree)).toContain('AutoPay active');
    act(() => {tree.unmount();});
  });

  it('opens every screen without crashing', async () => {
    const tree = await mount('Tabs');
    act(() => {store.dispatch(loadHome());});
    await flush(500);
    const s = store.getState();
    const order = s.orders.items[0].id;
    const mandate = s.auto.mandates[0].id;
    const routes: [string, object?][] = [
      ['Tabs', {screen: 'Home'}], ['Tabs', {screen: 'Shop'}], ['Tabs', {screen: 'Auto'}], ['Tabs', {screen: 'Fincado'}],
      ['Profile'], ['PersonalDetails'], ['Language'], ['NotificationSettings'], ['Notifications'], ['Ledger'], ['CoinTransfers'], ['HowCoins'], ['Vouchers'],
      ['Orders'], ['Transactions'], ['OrderDetails', {id: order}], ['RefundStatus', {id: order}], ['Help'], ['Chat'], ['TicketForm'], ['Tickets'],
      ['Kyc'], ['Wallet'], ['Card'], ['CardRegister'], ['CardLoads'], ['CardTransactions'], ['Money'], ['Loan'], ['LoanOffer', {id: 'x'}], ['MyLoans'], ['LoanDetails', {id: 'x'}], ['RaiseFunds'], ['Business'], ['Bills'], ['BillPay', {category: 'Electricity'}],
      ['AutoSetup', {purpose: 'Electricity', amount: 15000, biller: {code: 'e1', name: 'City Power'}, ref: '2104567890'}], ['AutoApprove', {purpose: 'Electricity', amount: 15000, biller: {code: 'e1', name: 'City Power'}, ref: '2104567890', draft: {id: 'UM2', method: 'wallet', amount: 15000, max: 18000}}], ['AutoWaiting', {id: 'x', name: 'City Power'}], ['MandateDetails', {id: mandate}], ['Scanner'], ['ManualUpi'],
      ['UpiPay', {pa: 'a@upi', pn: 'Test Store'}], ['QrResult', {text: 'hello'}],
      ['OfferSheet', {id: 'blk', booster: true}], ['ProductSheet', {name: 'x'}], ['MerchantSheet', {name: 'x'}], ['RedeemSheet'], ['VoucherSheet', {brand: 'amz'}],
      ['AddMoney'], ['SendMoney'], ['CardLoad'], ['CardPin'], ['CardBlock'], ['SendCoins'], ['AutoAdd'], ['ReferSheet'],
    ];
    const {PRODUCTS, MERCHANTS} = require('../data/catalog');
    for (const [name, params] of routes) {
      const p = name === 'ProductSheet' ? {name: PRODUCTS[0].n} : name === 'MerchantSheet' ? {name: MERCHANTS[0].n} : params;
      await go(name, p);
      expect(navigationRef.getCurrentRoute()?.name).toBe(name === 'Tabs' ? (params as {screen: string}).screen : name);
    }
    act(() => {tree.unmount();});
  });
});
