import auth, {authActions, initialAuth} from '../features/auth/slice';
import auto, {autoActions} from '../features/auto/slice';
import business, {businessActions} from '../features/business/slice';
import card, {cardActions} from '../features/card/slice';
import home, {homeActions} from '../features/home/slice';
import loans, {loanActions} from '../features/loans/slice';
import notifications, {noticeActions} from '../features/notifications/slice';
import orders, {ordersActions} from '../features/orders/slice';
import rewards, {rewardsActions} from '../features/rewards/slice';
import support, {supportActions} from '../features/support/slice';
import wallet, {walletActions} from '../features/wallet/slice';

describe('reducers', () => {
  it('auth: an empty name keeps the old one', () => {
    const s = auth({...initialAuth, name: 'A B'}, authActions.saveDetails({name: ' ', email: 'x'}));
    expect([s.name, s.email]).toEqual(['A B', 'x']);
  });
  it('auto: pauses and cancels a mandate', () => {
    const id = 'UM1';
    const s = auto(undefined, autoActions.applyServer([{id, n: 'Rent', amt: 100, on: true, next: '5 Jan', history: []}]));
    expect(auto(s, autoActions.toggle(id)).mandates[0].on).toBe(false);
    expect(auto(s, autoActions.cancel(id)).mandates).toEqual([]);
  });
  it('card: keeps the limit in range', () => {
    const s = card(undefined, {type: 'x'});
    expect(card(s, cardActions.setLimit(5)).limit).toBe(1000);
    expect(card(s, cardActions.toggle('frozen')).frozen).toBe(true);
  });
  it('rewards: a field the server left out stays as it is', () => {
    const s = rewards(rewards(undefined, rewardsActions.applyServer({streak: 4})), rewardsActions.applyServer({goldEarn: 10}));
    expect([s.streak, s.goldEarn]).toEqual([4, 10]);
  });
  it('orders: a known order is updated, a new one goes on top', () => {
    const tx = (id: string, status: 'success' | 'refund_pending') => ({id, ts: 1, kind: 'offer' as const, title: id, brand: null, amount: 1, coins: 0, status, method: 'UPI'});
    let s = orders(undefined, ordersActions.upsert(tx('A', 'refund_pending')));
    s = orders(orders(s, ordersActions.upsert(tx('B', 'success'))), ordersActions.upsert(tx('A', 'success')));
    expect(s.items.map(t => [t.id, t.status])).toEqual([['B', 'success'], ['A', 'success']]);
  });
  it('card: hiding the details removes the number and CVV', () => {
    const s = card(card(undefined, cardActions.setSecrets({num: '6521', cvv: '123'})), cardActions.clearSecrets());
    expect([s.num, s.cvv]).toEqual([undefined, undefined]);
  });
  it('wallet, notifications, home, support, loans, business', () => {
    expect(wallet(undefined, walletActions.applyServer({bal: 60, txns: []})).bal).toBe(60);
    expect(notifications(undefined, noticeActions.markAllRead()).items.every(n => n.read)).toBe(true);
    expect(home(undefined, homeActions.setShopCat('Fuel')).shopCat).toBe('Fuel');
    expect(support(undefined, supportActions.say({me: true, t: 'hi'})).chat).toHaveLength(1);
    expect(loans(undefined, loanActions.applyServer([])).items).toEqual([]);
    expect(business(undefined, businessActions.applyServer(null)).shop).toBeNull();
  });
});
