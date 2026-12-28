# KAMALO App Guide (simple version)

Written for: a developer or tester who is new to this project and wants to understand it, test it offline, and turn static parts into dynamic (server-driven) parts.

---

## 1. What is this app, in simple words?

KAMALO is a **rewards and payments app** (React Native, Android first, demo data only).

The idea in one line:

> **You pay for things (fuel, groceries, bills, gift cards). You earn "Coins" back. Coins can be used to pay less next time.**

Think of it like a petrol-pump loyalty card plus a UPI app plus a gift-card shop plus a small bank, all in one.

This project is a **React Native copy of the KAMALO 1.3.0 Android app**, built so that screens, flows and API calls can be **tested**. No real money, keys or accounts are involved. See [README.md](README.md) and [PARITY_REPORT.md](PARITY_REPORT.md) (51 screens, 25 matched, 26 partial, 0 missing).

---

## 2. The key concepts (explained)

### 2.1 Coins
- Coins are the reward currency. **100 Coins = ₹1.**
- You earn Coins when you pay (offers, gift cards, bills, UPI, Auto KAMALO).
- **Coins can pay at most 10% of an amount.** (`coinDiscount` in [src/utils/rules.ts](src/utils/rules.ts))
- Coins **expire after 90 days** (`LIFE_DAYS`).

### 2.2 Lots and the ledger (the most important idea)
Every time you earn Coins, a **"lot"** is created: *amount, date earned, expiry date, source*.
- When you spend Coins, the lot that **expires first is used first** (first-in-first-out, `planBurn`).
- A daily/minute job (`expireJob`) kills lots that passed their expiry and writes an "Expired" line.
- The **ledger** is the history: *earn, bonus, burn (used), expire*.
- Example: earn 1,500 on day 1 and 2,000 on day 10. Spend 1,800 → all 1,500 from lot 1, then 300 from lot 2.

### 2.3 Silver status
At **30,000 Coins** you become a *Silver* user (`SILVER`). Home and Offer screens show progress to Silver. The test "user states" (below) let you see each situation.

### 2.4 Offers, Boosters, Gift cards, Mart, Merchants
| Name | Meaning |
|---|---|
| **Offer** | "Spend ₹X at brand Y, save ₹Z, earn N Coins" (HP Pay, Amazon, Blinkit…) |
| **Booster** | A time-limited bigger reward (e.g. 3X Coins on Blinkit for 2 days) |
| **Gift card / Voucher** | Buy a brand voucher; code is revealed only on the Order screen; 8 brands × 4 values |
| **Mart (Shop)** | Small product shop with price, old price and Coins |
| **Merchant** | Local shop; you enter an amount, fixed Coins per merchant |

### 2.5 Payments
Every checkout goes through one flow:
1. **Quote / intent**: app asks the server to start a payment (`/payments/intents`).
2. **Choose method**: UPI, KAMALO Wallet, Card, Netbanking. Optionally "Use Coins".
3. **PIN / OTP / bank list**.
4. **Confirm** (`/payments/confirm`) → success (Coins credited, order created) or failure (auto refund).
Safety rule: **a second payment is refused while one is running** (fixes a double-payment defect of the original).

### 2.6 Auto KAMALO (UPI AutoPay)
You set a monthly auto-payment (fuel, electricity, OTT). You approve with a 6-digit PIN. It earns `50%` of the monthly amount as Coins (`autoCoins`). You can pause, cancel, view past debits, send a test alert.

### 2.7 Wallet, Card, Loans, Business (the "bank" part)
- **KAMALO Wallet**: add money, send money to people, passbook.
- **Prepaid Card**: apply, flip, show details for 15 s, freeze, per-channel switches, limit.
- **Loans (FINCADO / Want Money?)**: pick product, amount, tenure; EMI is calculated by formula (`emiOf`, `loanQuote`). Two sample lenders.
- **Kamalopreneur (Business)**: a shop owner sets up a shop and adds offers; dashboard with views/orders/earnings.

### 2.8 UPI Scan & Pay, Bills, Recharge
- QR is parsed by `parseUpiQr` (`upi://pay?pa=…&pn=…&am=…`).
- UPI coins: **50% of the amount to a merchant, 20% to a person** (`upiCoins`).
- Bills (BBPS): 8 categories, fetch bill, pay, optional auto-pay. Mobile recharge: 5 plans.

### 2.9 Other
KYC (PAN → Aadhaar OTP → selfie), Notifications (4 categories, deep links), Help/Support (FAQ, scripted chat, tickets), Refer & Earn, Language (English and Hindi work).

---

## 3. How the app is built (architecture)

```
Screen  →  dispatch(thunk)  →  api function  →  apiClient  →  (mock  OR  real server)
  ▲                                                             │
  └────── selector ◄──── Redux slice ◄──── mapper ◄─────────────┘
```

| Folder | Job |
|---|---|
| `src/app` | `App.tsx` (boot), `store.ts` (Redux), `demo.ts` (demo-state loader) |
| `src/screens` | UI screens (Home, Shop, Auto, Wallet, Card, Loans, Orders…) |
| `src/components` | atoms → molecules → organisms → templates |
| `src/features/<name>` | One folder per area: `slice` (state), `thunks` (actions), `api` (server calls), `selectors`, `types` |
| `src/services` | `apiClient` (fetch wrapper), `endpoints` (all URLs), `mockServer` (fake server), `env`, `storage` |
| `src/data` | `catalog.ts` (static lists), `seed.ts` (demo data builders) |
| `src/utils` | `rules.ts` (pure business logic), `format`, `validators`, `i18n` |
| `src/__tests__` | Jest tests |

### What happens when the app starts ([src/app/App.tsx](src/app/App.tsx))
1. Show splash (min 1.9 s) while loading saved state from AsyncStorage (`kamalo_state_v1`).
2. `hydrate` the Redux store with the saved state.
3. Start the **expiry job** (every 60 s).
4. `loadHome()` → fetch the catalogue (banners, offers, boosters…).
5. If logged in → `syncFromServer()` (only does something when `USE_MOCK=false`).
6. Go to **Login** or **Tabs** (Home, Shop, Scan, Auto, Fincado).
7. Every Redux change is saved back to storage after a 300 ms pause.

### The "switch" that decides online vs offline
[src/services/env.ts](src/services/env.ts) reads `.env`:

| Variable | Meaning |
|---|---|
| `USE_MOCK=true` | **Offline mode.** Every API call is answered inside the app by [mockServer.ts](src/services/mockServer.ts). |
| `USE_MOCK=false` | **Online mode.** Real `fetch` to `API_BASE_URL`. |
| `API_BASE_URL` | Server address. Accepts `https://host` or `https://host/v1/api`. |
| `API_TIMEOUT_MS` | Timeout (default 10 000 ms). |

Rebuild after changing `.env`. Never put secrets there.

### API client features ([src/services/apiClient.ts](src/services/apiClient.ts))
- Adds `Authorization: Bearer <token>`.
- Understands the real backend envelope `{code, status:'T'|'F', data, message}` and the mock's bare payload.
- **Auto refresh**: on `401` it calls `/auth/refresh` once (one refresh at a time) and retries; if refresh fails → logs the user out.
- Timeout → `ApiError('TIMEOUT')`; no network → `ApiError('NETWORK')`; `429/502/503/504` are marked `retryable`.
- Every call is logged for the **API activity** test screen.

---

## 4. Offline / static modules (use these for testing without a server)

"Static" = data or logic that is **built into the app** and needs no server or internet.

| # | Module | File | What it gives you | Good for testing |
|---|---|---|---|---|
| 1 | **Mock server** | [src/services/mockServer.ts](src/services/mockServer.ts) | Fake answers for ~20 routes (OTP, payments, KYC, cards, tickets, mandates, banners, offers…) with latency (`fast 90 ms / normal 380 ms / slow 1700 ms`) and a **fail switch** (503) and **fail payments** switch | Loading states, errors, retries, slow network |
| 2 | **Static catalogue** | [src/data/catalog.ts](src/data/catalog.ts) | Brands, 12 offers, 3 boosters, 12 products, 4 merchants, billers, 5 recharge plans, FAQs, hero banners, loan products, auto-pay items, banks, people | Any list screen |
| 3 | **Demo user states** | `PRESETS` in catalog.ts | `active` (24,500 Coins), `new` (1,000), `near` Silver (26,800), `silver` (42,500), `expiring` (18,200) | Home variations, Silver progress, expiry card |
| 4 | **Seed builders** | [src/data/seed.ts](src/data/seed.ts) | Builds ledger lots, 6 sample transactions (success / refund pending / refunded), notifications, wallet, mandates | Orders, ledger, refund timeline |
| 5 | **Business rules** | [src/utils/rules.ts](src/utils/rules.ts) | Pure functions: `addLot`, `planBurn`, `burn`, `expire`, `coinDiscount`, `upiCoins`, `autoCoins`, `mandateMax`, `emiOf`, `loanQuote`, `parseUpiQr`, `expiryInfo` | Unit tests (no UI, no network) |
| 6 | **Local storage** | [src/services/storage.ts](src/services/storage.ts) | Saves state in AsyncStorage so data survives restarts | Restart/persistence tests |
| 7 | **Demo/test tools** | [src/app/demo.ts](src/app/demo.ts) + [features/testing/thunks.ts](src/features/testing/thunks.ts) | Switch user state, reset data, jump **30 days ahead**, force payment failure, send test notification | Expiry and refund scenarios |
| 8 | **Language file** | `src/assets/hi.json`, [utils/i18n.ts](src/utils/i18n.ts) | English + Hindi text | Language tests |
| 9 | **Jest tests** | `src/__tests__/` (45 tests) | `rules`, `reducers`, `thunks` (mocked fetch), `apiClient`, `components`, `screens` (opens every screen), `server` (against a fake backend), `theme` | `npm test` |

### Built-in "magic" test values
| Input | Result |
|---|---|
| Login: any 10-digit number starting 6–9 | OK |
| OTP: any 6 digits **except `000000`** | `000000` returns `OTP_INVALID` (401) |
| Auto-pay PIN | Any PIN accepted |
| Payment test outcome = failure, or "fail payments" ON | `402 FAILED, BANK_TIMEOUT`, refund auto-initiated |
| Seed gift card | code `DEMO-K2QX-9HLM`, pin `000000` |
| Chat | Scripted reply after 1.1 s |

### How to run fully offline
```bash
cp .env.example .env     # USE_MOCK=true is the default
npm install
npm test                 # all logic + screens, no device, no server
npx tsc --noEmit         # type check
npm run lint
npx react-native start
npx react-native run-android
```
Then: Profile → **Testing tools** → pick a user state, force failure, 30 days ahead, API activity.

### Suggested offline test checklist
1. Login with `9876543210` + `123456`; try `000000` (must fail).
2. Onboard: name, language, 2+ interests, see 1,000 welcome Coins.
3. Buy a gift card with **Use Coins** → check only up to 10% is discounted.
4. Make payment fail → order becomes *refund pending* → press test refund → *refunded*.
5. Switch to **Coins expiring**, then **30 days ahead** → Coins expire, ledger shows "Expired".
6. Create Auto KAMALO mandate → pause → cancel.
7. Wallet: add money, send to a person.
8. Set mock latency slow / turn fail ON and watch loaders and errors.
9. Kill and reopen the app → data still there.

---

## 5. Where the app is static today (and what is already dynamic)

**Already prepared for dynamic:** these lists are overwritten by the server when it answers (see [src/features/home/catalog.ts](src/features/home/catalog.ts) `applyCatalog`): banners (text only), offers, boosters, gift cards, products, merchants, billers, recharge plans, auto-pay items, FAQs/ticket topics. **If the server sends an empty or missing list, the static one stays.** So the app never shows an empty screen.

**Also dynamic when `USE_MOCK=false`:** `syncFromServer` loads profile, Coins lots + ledger, orders, wallet + passbook, mandates, card, loans, shop, notifications, tickets (each call independent, a failing call keeps local data).

**Still static (hard-coded) even in online mode:**

| Static item | Where | Why it matters |
|---|---|---|
| `SHOP_CATEGORIES`, `MART_CATEGORIES`, `SYNONYMS` | catalog.ts | Category chips and search synonyms never change |
| `LOANS` (products, rate, fee, tenure) and `LENDERS` | catalog.ts | Loan terms are fixed |
| `PEOPLE`, `BANKS`, `INTERESTS`, `LANGUAGES` | catalog.ts | Send-money contacts, bank list |
| `HERO` colours and button actions | catalog.ts | Only the words of a slide can change |
| `PRESETS` | catalog.ts | Only used by the demo tool |
| Business constants: 90 days, 10%, 100 coins = ₹1, 30,000 Silver, 50%/20% UPI | rules.ts | Rule changes need a new app release |
| Chat replies | features/support | Scripted, not a real agent |
| Recent payee UPI ID | upi flow | Placeholder ID |
| Booster ticker / spotlight | Home | Do not move by themselves |

---

**Update:** the items in the table above are now server-driven through two new endpoints, `GET /v1/config` (rules, city, interests, languages, banks, lenders, loan products) and `GET /v1/catalog/categories` (shop/mart categories, search synonyms). Banner payloads may also carry `color` (a gradient name) and `action` (`offer:<id>`, `booster:<id>`, `tab:<Shop|Auto|Fincado>`, `screen:<name>`). `PEOPLE` was already server-driven through `GET /v1/wallet`. Missing or invalid values keep the built-in defaults. `PRESETS` stays static because it only feeds the demo tool. See `src/__tests__/dynamicConfig.test.ts`.

## 6. How to turn a static thing into a dynamic thing

### The pattern (same every time)
You always do the same 6 steps. The project already follows this in every feature folder.

1. **Endpoint** → add the URL in [src/services/endpoints.ts](src/services/endpoints.ts).
2. **API function** → in `features/<area>/api.ts`, one function that calls `api.get / post / put / del`.
3. **Mock answer** → in [mockServer.ts](src/services/mockServer.ts), return the same shape from the static data (so offline still works).
4. **Mapper** → in `features/sync/mappers.ts`, convert the server's field names (`old_price`) to the app's (`m`).
5. **State** → a slice `applyServer(...)` reducer (or `swap()` in place like `applyCatalog`) + a thunk that calls the API.
6. **Screen** → keep reading from the same list/selector. **Do not change the UI.** Call the thunk at start (e.g. in `loadHome`) or on screen open.

Golden rule used in this app: **static data is the fallback.** Replace only when the server returns a non-empty answer.

### Worked example: make Shop categories dynamic
Today: `SHOP_CATEGORIES` is a fixed array.

**1. Endpoint**
```ts
// endpoints.ts
shopCategories: '/v1/catalog/categories',
```

**2. API**
```ts
// features/home/api.ts (inside fetchHome's Promise.allSettled)
api.get<{items: string[]}>(endpoints.shopCategories)
```

**3. Mock** (offline keeps working)
```ts
// mockServer.ts
if (get && route === '/v1/catalog/categories') {return reply(200, {items: SHOP_CATEGORIES});}
```

**4. Apply** (same `swap` idea as the other lists)
```ts
// features/home/catalog.ts
export interface CatalogPayload { /* ... */ categories?: string[]; }
// inside applyCatalog:
swap(SHOP_CATEGORIES, c.categories);   // empty/missing => keeps static list
```
Because `SHOP_CATEGORIES` is `const` and `swap` edits it in place, **no screen needs to change.**

**5. Test** (offline, in `src/__tests__/thunks.test.ts` style): mock fetch to return 3 categories → assert the list is 3; return `[]` → assert the static list stays.

**6. Go live**: set `USE_MOCK=false`, `API_BASE_URL=<server>`, rebuild.

### Same recipe for the other static items
| Static item | Make dynamic by |
|---|---|
| Loan products (`LOANS`) | `GET /v1/lending/products` already exists in `endpoints.lendingProducts`; map to `LoanProduct` and `swap(LOANS, …)` |
| Send-money people (`PEOPLE`) | `wallet.people` already comes back from `GET /v1/wallet` (`applyServer` has `people`); make the screen read `state.wallet.people` |
| Business constants (10%, 90 days, Silver 30,000) | Add `GET /v1/config`; change `const` in rules.ts into a `let config` object filled by `applyConfig()`; keep today's numbers as defaults |
| Chat replies | `POST /v1/support/chat` (`endpoints.chat` exists); replace the 1.1 s scripted `setTimeout` with the API call and keep the script as fallback |
| Hero banner colours/actions | Add `color` and `action` fields in the banner payload and read them in `applyCatalog` (only if you want server-driven design) |
| Whole new screen content (e.g. a new "Festival" row on Home) | Add `placement=home_festival` to the banners endpoint; render if list non-empty |

### Quick rules to keep it safe
- **Never remove the mock.** Add the mock answer first; it keeps `npm test` and offline demos working.
- **One failing call must not break a screen.** Use `Promise.allSettled` (as `syncFromServer` does).
- **Server is the boss for money.** In online mode the server computes price and Coins; the app only displays.
- **Map names in one place** (mappers), never inside screens.
- Add a test for "server returns data" and "server returns empty/fails".
- Remember: app talks `/v1/...`; `env.apiRoot` swaps `/v1` for your real root (for example `/v1/api`).

---

## 7. Important notes and known limits
- Not yet built with Gradle or run on a physical device (per README). Camera (Scan & Pay) is untested on device.
- Some behaviours copied from the original on purpose, including odd ones (any PIN accepted in Auto KAMALO).
- Sliders are +/- buttons; some animations are missing (see PARITY_REPORT.md).
- `.env` is bundled into the app: no secrets.
- Version shown in Profile: 1.3.0. Package id: `com.kamalo.loyaltics`.

---

## 8. One-minute summary
- **What:** a rewards-and-payments app where payments earn Coins (100 Coins = ₹1, 90-day life, FIFO use, 10% max discount, Silver at 30,000).
- **How:** React Native + Redux Toolkit; each feature = slice + thunks + api; one `apiClient`.
- **Offline:** `USE_MOCK=true` → mock server + static catalogue + seed data + pure rules + Jest tests.
- **Make dynamic:** endpoint → api fn → mock → mapper → slice/swap → screen unchanged → set `USE_MOCK=false`. Static data stays as fallback.
