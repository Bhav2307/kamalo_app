# KAMALO App Guide (simple version)

Written for: a developer or tester who is new to this project and wants to understand how it works with the server.

---

## 1. What is this app, in simple words?

KAMALO is a **rewards and payments app** (React Native, Android first).

The idea in one line:

> **You pay for things (fuel, groceries, bills, gift cards). You earn "Coins" back. Coins can be used to pay less next time.**

Think of it like a petrol-pump loyalty card plus a UPI app plus a gift-card shop plus a small bank, all in one.

All user data and content comes from the KAMALO API. See [README.md](README.md) for setup.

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
- The server expires lots and writes the "Expired" line. The app does not count a lot that has passed its expiry.
- The **ledger** is the history: *earn, bonus, burn (used), expire*.
- Example: earn 1,500 on day 1 and 2,000 on day 10. Spend 1,800 → all 1,500 from lot 1, then 300 from lot 2.

### 2.3 Silver status
At **30,000 Coins** you become a *Silver* user (`SILVER`). Home and Offer screens show progress to Silver.

### 2.4 Offers, Boosters, Gift cards, Mart, Merchants
| Name | Meaning |
|---|---|
| **Offer** | "Spend ₹X at brand Y, save ₹Z, earn N Coins" (HP Pay, Amazon, Blinkit…) |
| **Booster** | A time-limited bigger reward (e.g. 3X Coins on Blinkit for 2 days) |
| **Gift card / Voucher** | Buy a brand voucher; code is revealed only on the Order screen; brands and values come from the server |
| **Mart (Shop)** | Small product shop with price, old price and Coins |
| **Merchant** | Local shop; you enter an amount, fixed Coins per merchant |

### 2.5 Payments
Every checkout goes through one flow:
1. **Quote / intent**: app asks the server to start a payment (`/payments/intents`).
2. **Choose method**: UPI, KAMALO Wallet, Card, Netbanking. Optionally "Use Coins".
3. **PIN / OTP / bank list**.
4. **Confirm** (`/payments/confirm`) → success (Coins credited, order created) or failure (auto refund).
Safety rule: **a second payment is refused while one is running** (fixes a double-payment defect of the original).

### 2.6 Auto KAMALO (AutoPay)
The user picks a biller, enters the customer number and the usual monthly bill, sets a limit, and approves. It earns `50%` of the monthly amount as Coins (`autoCoins`). They can pause, cancel and view past debits with the Coins, or the reason for a failure.

- **Every mandate pays a bill**, so it needs a biller and a customer number. Mobile and DTH billers are not offered, because the server refuses them.
- **KAMALO Wallet** needs KYC and the user's consent.
- **UPI AutoPay** is shown when `/v1/config` sends `auto_limits.upi_live: true`, or in a build with `API_TEST_SERVER=true`. It needs an email in the profile (asked on the setup screen), and each debit, with fee and GST, is at most ₹15,000.
- **UPI approval goes through Razorpay.** `approve` answers with `razorpay`; the app opens checkout with `customer_id` and `recurring: "1"`, and sends the result to `confirm`. The mandate is **not active yet**: the app shows "Waiting for your bank" and asks `GET /upi/mandates/:id` until the status is `ACTIVE`. A mandate that the bank rejected is `CANCELLED`, and `GET` answers `404`; after an approval the app shows that as not approved. If checkout closes without a result, the user can approve again (the server sends the same order) or say that they already approved, which leads to the waiting screen and does not call `approve` again. A waiting mandate is kept over a restart (`auto.waiting`) and shown on the Auto tab. Without `razorpay` in the answer (Razorpay AutoPay off), it is active at once.
- The amount is a whole number within `auto_limits` of `/v1/config`. A bill above the limit (`max_amount`) is not paid.
- Setting up takes two screens. **Set up AutoPay** (`AutoSetup`) takes the method and the limit, and `intent` makes the mandate. **Approve AutoPay** (`AutoApprove`) is drawn from the server's answer: a wallet mandate shows the balance and needs consent, a UPI one does not. The method of a mandate cannot change, so going back and on again makes a new one.
- A failed approval can be tried again on the same mandate. If the answer is lost, the app looks for the mandate in the list, which holds only approved ones.
- A failed debit that will be tried again is not in `history`; the user gets a notification.
- With `API_TEST_SERVER=true`, the mandate screen has buttons for `test-alert` and `test-run`. Each run pays the next month.

### 2.7 Wallet, Card, Loans, Business (the "bank" part)
- **KAMALO Wallet**: add money, send money to people, passbook.
- **Prepaid Card** (Zokudo): register, get the card with minimum KYC, load it from the wallet, show the number, expiry and CVV for 30 s, lock, block, set the PIN. With full KYC the user can order a physical card: 201 is ordered, 202 is "confirming" and is never offered again. `GET /v1/wallet/prepaid` answers `physical_card: {status, order_no, tracking_number}`, with the status `PENDING` or `REQUESTED`. It is `null` when nothing was ordered or the order failed, and the user can then order again. The tracking number comes with the first answer or never. UPI also needs full KYC and happens in the Zokudo app: `POST upi/launch` answers `app_link`, and the app comes back through `kamalo://upi/callback` (set it as `ZOKUDO_UPI_CALLBACK_URL`). Only `requestId` is read from that link. The app asks `GET upi/status?request_id=` and reads `items[0].status`: `SUCCESS`, `FAILED` and `CANCELLED` are final, `PENDING` or an empty list is asked again, and anything else shows as not confirmed. It never asks without the ID, because the answer would list older payments. Disputes are left out until Zokudo says which ID `dispute_transaction_id` is. The number and CVV are kept only in the open sheet, never in the store, in storage or in a log.
- **Loans (FINCADO / Want Money?)**: pick product, amount, tenure; EMI is calculated by formula (`emiOf`, `loanQuote`). Lenders and limits come from the server.
- **Kamalopreneur (Business)**: a shop owner sets up a shop and adds offers; dashboard with views/orders/earnings.

### 2.8 UPI Scan & Pay, Bills, Recharge
- QR is parsed by `parseUpiQr` (`upi://pay?pa=…&pn=…&am=…`).
- UPI coins: **50% of the amount to a merchant, 20% to a person** (`upiCoins`).
- Bills (BBPS): fetch bill, pay, optional auto-pay. Mobile recharge: pick a plan or enter an amount. DTH: subscriber ID and amount. Billers and plans come from the server; `pay_by` picks the form and billers with `available: false` are hidden.
- Scan bill: for billers with `pay_by: bill`, the user takes a photo or chooses one, or chooses a PDF (up to 5 MB). `POST /v1/bbps/bills/scan` reads the customer number and returns the bill. The server sends the file to Google Gemini. Its switches (`BILL_OCR_LIVE`, `GEMINI_API_KEY`) belong in the backend's `.env`, never in the app's.
- A recharge or bill is only done when the operator says so (`provider_status`). Until then the order shows "Confirming". A refused one is refunded by the server. The app does not poll: a push, or opening the order, brings the result.

### 2.9 Travel (flights, buses, hotels)
The provider is Pay2All, but the app only talks to our server (`/v1/travel/...`). Open it from **Home → Travel**.

```
Search → pick (bus: seats and stops, hotel: room) → passenger form → Review (price fixed) → Pay → Trip
```

- **Booking comes before paying.** The `book` call fixes the price and returns a `travel_id`. Nothing is charged yet. The user must pay within **10 minutes** (flight, bus) or **3 minutes** (hotel).
- A search lasts 15 minutes. After that the server answers `410` and the user searches again.
- Review and Pay show the `amount` of the booking, never the price from the search.
- Payment is the usual flow of 2.5, with `purpose: "travel"`. Coins cannot be used, but the trip earns them.

| Trip status | What the user sees |
|---|---|
| `draft` | Not paid. **Pay** while the price is held |
| `queued`, `pending` | Confirming. The Trip screen asks the server again every 2 minutes. No Pay button |
| `confirmed` | Booked, with the PNR or confirmation number. Hotels also have a voucher and, when `can_cancel` is true, **Cancel** |
| `failed` | Not booked. The money goes back in full, the way it was paid |
| `cancelling`, `cancelled` | Hotels only in the app. A full refund goes back the way it was paid, a part refund goes to the KAMALO Wallet |

**Never offer to pay twice.** Keep these rules when you change this code:
- If payment is refused because the fare expired or the trip is already paid (`402`, `409`, `410`), the app reads the trip first. It offers **Search again** only when the trip is unpaid.
- A status the app does not know is shown as "Checking" or "Confirming", never as booked or as free to pay again.
- After payment, `openTrip` ([src/navigation/openTrip.ts](src/navigation/openTrip.ts)) removes the booking screens, so Back cannot return to a Pay button. Add every new booking screen to its list.

Other rules: flights are one way, within India and for adults only. A bus booking has at most 6 seats, and a ladies' seat is always booked for a woman. In a hotel booking the adults come first.

| Code | Job |
|---|---|
| [src/features/travel/](src/features/travel/) | `api.ts` (server calls), `rules.ts` (statuses, timers, refunds), `details.ts` (turns the provider's data into text), and one file of rules each for flights, buses and hotels |
| [src/screens/Travel/](src/screens/Travel/) | The screens. `TravelReviewScreen` and `TripScreens` are shared by all three types |
| [src/data/airports.ts](src/data/airports.ts) | The list of airports. The server has none |

Travel has no Redux slice: a search is short-lived, so it is passed from screen to screen. Paid trips are also in `orders`, with `kind: "travel"`.

### 2.10 Other
KYC (PAN → Aadhaar and selfie with HyperVerge), Notifications (4 categories, deep links), Help/Support (FAQ, chat, tickets), Refer & Earn, Language (English and Hindi work).

---

## 3. How the app is built (architecture)

```
Screen  →  dispatch(thunk)  →  api function  →  apiClient  →  server
  ▲                                                             │
  └────── selector ◄──── Redux slice ◄──── mapper ◄─────────────┘
```

| Folder | Job |
|---|---|
| `src/app` | `App.tsx` (boot), `store.ts` (Redux) |
| `src/screens` | UI screens (Home, Shop, Auto, Wallet, Card, Loans, Orders…) |
| `src/components` | atoms → molecules → organisms → templates |
| `src/features/<name>` | One folder per area: `slice` (state), `thunks` (actions), `api` (server calls), `selectors`, `types` |
| `src/services` | `apiClient` (fetch wrapper), `endpoints` (all URLs), `env`, `storage` |
| `src/data` | `catalog.ts` (empty lists the server fills, plus default settings), `airports.ts` |
| `src/utils` | `rules.ts` (pure business logic), `format`, `validators`, `i18n` |
| `src/__tests__` | Jest tests |

### What happens when the app starts ([src/app/App.tsx](src/app/App.tsx))
1. Show splash (min 1.9 s) while loading saved state from AsyncStorage (`kamalo_live_state_v1`).
2. `hydrate` the Redux store with the saved state.
3. `loadHome()` → fetch the catalogue (banners, offers, boosters…).
4. If logged in → `syncFromServer()`.
5. Go to **Login** or **Tabs** (Home, Shop, Scan, Auto, Fincado).
6. Every Redux change is saved back to storage after a 300 ms pause.

### Settings
[src/services/env.ts](src/services/env.ts) reads `.env`:

| Variable | Meaning |
|---|---|
| `API_BASE_URL` | Server address. Accepts `https://host` or `https://host/v1/api`. |
| `API_TIMEOUT_MS` | Timeout (default 10 000 ms). |
| `API_TEST_SERVER` | `true` only for a test server. See 2.6. |

Rebuild after changing `.env`. Never put secrets there.

### API client features ([src/services/apiClient.ts](src/services/apiClient.ts))
- Adds `Authorization: Bearer <token>`.
- Understands the real backend envelope `{code, status:'T'|'F', data, message}`.
- **Auto refresh**: on `401` it calls `/auth/refresh` once (one refresh at a time) and retries; if refresh fails → logs the user out.
- Timeout → `ApiError('TIMEOUT')`; no network → `ApiError('NETWORK')`; `429/502/503/504` are marked `retryable`.

---

## 4. Where the data comes from
- `loadHome` fetches the catalogue: banners, offers, boosters, gift cards, products, merchants, billers, plans, auto-pay items, FAQs, `/v1/config`, `/v1/catalog/categories` and `/v1/home/content`. `applyCatalog` in [src/features/home/catalog.ts](src/features/home/catalog.ts) puts them into the lists of `src/data/catalog.ts`.
- `syncFromServer` fetches the user's data: profile, Coins, orders, wallet, mandates, card, loans, shop, notifications, tickets, community, payment methods, Coin split and journey. One failing call does not stop the others.
- The treasure hunt (`GET /v1/hunt`, [src/features/hunt/](src/features/hunt/)) is read with the user's data, after every payment, spin and opened card, and each time its screen opens. The server picks every reward. The daily goal pays by itself, so there is no claim call for it. `clueLink` in [links.ts](src/features/hunt/links.ts) says which screen a clue opens; a name it does not know is shown without a button.
- KAMALO shops (`/v1/vendors`, [src/features/vendor/](src/features/vendor/)) are what customers pay, by search or by scanning a KAMALO QR. "Start my business" (`/v1/merchants`) is an older page that takes no payments. `discount_pct` of a shop is the commission it pays KAMALO. Each screen asks the server itself, so nothing of a shop is kept in the store.
- Content lists start empty. If the server sends nothing, the screen shows an empty state, never made-up content.
- Only settings that forms need have a default (limits, quick amounts, interests, languages, ticket topics, Coin rules). `/v1/config` overwrites them.
- A banner opens what its `action` says: `offer:<id>`, `booster:<id>`, `tab:<Shop|Auto|Fincado>` or `screen:<name>`. Without an action it opens the shop.

## 5. How to add a server-driven part
1. Add the path to `src/services/endpoints.ts`.
2. Add one function to `features/<area>/api.ts`.
3. Convert the field names in `features/sync/mappers.ts` or `applyCatalog`.
4. Store it in a slice, and let the screen read it from there.
5. Add the answer to `jest/backend.ts` and test both "server returns data" and "server returns nothing".

The server is the boss for money: it works out prices and Coins, and the app only shows them.

---

## 6. Important notes and known limits
- Not yet built with Gradle or run on a physical device (per README). Camera (Scan & Pay) is untested on device.
- **PINs and payment OTPs typed in the app are not sent or checked.** A payment gateway or UPI SDK has to replace those steps before real money moves.
- Full KYC (Aadhaar and selfie) uses the HyperVerge SDK, `react-native-hyperkyc-sdk`. The server needs two endpoints:
  - `POST /v1/kyc/hyperverge/start`, body `{consent: true}` plus `email` when the profile has none and the user typed one, answers `{access_token, workflow_id, transaction_id}`. `access_token` includes the `Bearer ` prefix. The HyperVerge app key stays on the server. The server stores which user the transaction belongs to.
  - `POST /v1/kyc/hyperverge/verify`, body `{transaction_id}`, answers `{status}`: `approved`, `pending` (not finished), `review` or `rejected`. The server must check that the transaction belongs to the signed-in user, ask HyperVerge for the result, and set the user's `kyc` to `full` before it answers `approved`.
  - The user must have registered for the card first. When `start` answers another 4xx, the app asks `GET /v1/wallet/prepaid`, and if `registered` is false it sends the user to the registration form. `data.field: 'email'` in the refusal puts the message under the email field.
  - **Full KYC fee.** `GET /v1/kyc` answers `full_kyc_fee: {amount, paid, due}`. While `due` is true the app takes the payment first, with the usual checkout and `purpose: "full_kyc"`. The card registration comes before the fee, so that nobody pays and is then stopped. A `403` with `data.fee` from `start` or `aadhaar/otp` opens the same step. A server without the field asks for no fee.
  - A `rejected` transaction is kept and asked about again, because it can be approved by hand later. A new check replaces it.
  - While `start` answers 404, the app uses the older steps (DigiLocker or Aadhaar OTP, then the selfie below).
- The older KYC selfie step takes a photo with the front camera and uploads it to `/v1/kyc/liveness`. The photo files are deleted from the phone afterwards. The server does not check it yet: test mode always passes, and live mode always answers 503.
- Travel has been tested only against a mock server, not yet with the real API or on a device. Still open:
  - **Is the flight search price per traveller or the total?** The server multiplies it by the number of passengers. If Pay2All's price is already the total, customers pay too much. Settle this before release.
  - The seat map and the city searches were built without a real sample answer. If no cities appear, compare the field names in `toCities` ([api.ts](src/features/travel/api.ts)).
  - Flights and buses can be cancelled only through support. A flight that stays `pending` also has to be settled by support.
  - The limits of 6 adults and 4 children in a hotel search are the app's own guess.
- Sliders are +/- buttons; some animations are missing (see PARITY_REPORT.md).
- `.env` is bundled into the app: no secrets.
- Package id: `com.kamalo.loyaltics`.

---

## 7. One-minute summary
- **What:** a rewards-and-payments app where payments earn Coins (100 Coins = ₹1, 90-day life, FIFO use, 10% max discount, Silver at 30,000).
- **How:** React Native + Redux Toolkit; each feature = slice + thunks + api; one `apiClient`.
- **Data:** everything comes from the API. There is no offline or demo mode.
