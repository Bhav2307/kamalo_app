import auth, {authActions, initialAuth} from '../features/auth/slice';
import auto, {autoActions, autoFor} from '../features/auto/slice';
import business, {businessActions} from '../features/business/slice';
import card, {cardActions} from '../features/card/slice';
import home, {homeActions} from '../features/home/slice';
import loans, {loanActions} from '../features/loans/slice';
import notifications, {noticeActions} from '../features/notifications/slice';
import orders, {ordersActions, ordersFor} from '../features/orders/slice';
import rewards, {rewardsActions, rewardsFor} from '../features/rewards/slice';
import support, {supportActions} from '../features/support/slice';
import wallet, {walletActions} from '../features/wallet/slice';
import {balance} from '../utils/rules';

describe('reducers', () => {
  it('auth: an empty name keeps the old one', () => {
    const s = auth({...initialAuth, name: 'A B'}, authActions.saveDetails({name: ' ', email: 'x'}));
    expect([s.name, s.email]).toEqual(['A B', 'x']);
  });
  it('auto: pauses and cancels a mandate', () => {
    const s = autoFor('active');
    const id = s.mandates[0].id;
    expect(auto(s, autoActions.toggle(id)).mandates[0].on).toBe(false);
    expect(auto(s, autoActions.cancel(id)).mandates).toHaveLength(2);
  });
  it('card: keeps the limit in range', () => {
    const s = card(undefined, {type: 'x'});
    expect(card(s, cardActions.setLimit(5)).limit).toBe(1000);
    expect(card(s, cardActions.toggle('frozen')).frozen).toBe(true);
  });
  it('rewards: the fourth Drive tick pays 2,000 coins once', () => {
    let s = rewardsFor('active');
    const before = balance(s.ledger);
    [1, 2, 3, 3].forEach(i => {s = rewards(s, rewardsActions.tickDrive(i));});
    expect(balance(s.ledger) - before).toBe(2000);
  });
  it('orders: only a pending refund can be credited', () => {
    const s = ordersFor('active');
    const ok = s.items.find(t => t.status === 'success')!;
    expect(orders(s, ordersActions.markRefunded(ok.id)).items.find(t => t.id === ok.id)!.status).toBe('success');
  });
  it('wallet, notifications, home, support, loans, business', () => {
    expect(wallet({bal: 100, txns: []}, walletActions.move({title: 't', amt: -40})).bal).toBe(60);
    expect(notifications(undefined, noticeActions.markAllRead()).items.every(n => n.read)).toBe(true);
    expect(home(undefined, homeActions.setShopCat('Fuel')).shopCat).toBe('Fuel');
    expect(support(undefined, supportActions.say({me: true, t: 'hi'})).chat).toHaveLength(1);
    expect(loans(undefined, loanActions.reset()).items).toEqual([]);
    expect(business(undefined, businessActions.sampleTraffic()).shop).toBeNull();
  });
});
