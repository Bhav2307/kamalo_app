# KAMALO parity report

Compared by reading code and running tests. **No visual comparison has been done**: the copy has not run on a device.

Matched: 25. Partial: 26. Missing whole screens: 0.

| # | Screen | Status | Notes |
|---|---|---|---|
| 1 | Splash | Partial | Coin, name and tagline only. No letter animation or colour burst. |
| 2 | Login | Partial | Fields, rule and message match. The coin does not rotate and +91 is part of the label. |
| 3 | OTP verification | Matched | Six boxes, 000000 error, 30 s resend. Paste works through one hidden input. |
| 4 | Onboarding: introduction (3 slides) | Partial | Three slides, Skip and Next. No swipe and no illustration. |
| 5 | Onboarding: profile setup | Matched | Name rule and two languages. |
| 6 | Onboarding: interests | Partial | Eight choices, minimum two. Shown as chips, not tiles. |
| 7 | Onboarding: welcome gift | Partial | Same rows and result. No count-up animation; one banner instead of two. |
| 8 | Home | Partial | Same section order per user state. Ticker and Spotlight do not move by themselves. Nykaa is left out of Spotlight (it did nothing in the original). No EARN MORE button on the expiry card. |
| 9 | Shop | Partial | Search, online/offline, categories, best options, offers, boosters. The five booster chips and the fourth "best option" card are missing. |
| 10 | Auto KAMALO | Partial | Stats, mandates, switches, community. The monthly chart is shown as a list. |
| 11 | Add Auto KAMALO sheet | Partial | Search and list match. Amount uses +/- buttons, not a slider. |
| 12 | Approve AutoPay and result | Matched | Terms, 6-digit PIN, success. Any PIN is accepted, as before. |
| 13 | Mandate details | Matched | Details, past debits, test alert, pause, cancel with confirmation. |
| 14 | FINCADO | Partial | Cards and actions present. Scroll-to-Gold buttons are missing. |
| 15 | Offer sheet | Partial | Prices, coins and Silver progress match. Gift card art is a simple band. |
| 16 | Mart product sheet | Partial | No product picture and no "% OFF" label. |
| 17 | Merchant sheet | Matched | Amount box, default 1000, fixed coins per merchant. |
| 18 | Payment sheet | Partial | Methods, Use Coins rule, test outcome. Payment sheet closes only when no payment is running. |
| 19 | PIN pad, card OTP and bank list | Partial | PIN needs a tap on the tick; the original also submits by itself (that caused a double payment). |
| 20 | Payment processing, success and failure | Matched | Processing, success and failure with the same actions. |
| 21 | My Orders | Matched | Five filters and empty state. |
| 22 | Transactions | Matched | Totals and list. |
| 23 | Order details | Partial | Tap to reveal instead of scratching. |
| 24 | Refund status | Partial | Timeline and test button. No colour band. |
| 25 | Redeem sheet | Matched | Balance, expiry and four options. |
| 26 | Gift vouchers and voucher sheet | Matched | Eight brands, four values, lots used, first-expiring first. |
| 27 | Coin ledger | Matched | History and lot views. |
| 28 | How Coins work | Partial | Four steps and four questions. The separate list of six rules is missing. |
| 29 | KYC | Partial | PAN, Aadhaar, OTP, selfie steps. Date of birth is typed as text. |
| 30 | KAMALO Wallet | Matched | Activation view, balance, actions, passbook. |
| 31 | Add money and Send money sheets | Matched | Amount chips, four sample people, PIN. |
| 32 | Prepaid Card | Partial | Apply, flip, show for 15 s, freeze, switches. Limit uses buttons, not a slider. |
| 33 | Want Money? | Partial | Products shown as a list, not tiles. |
| 34 | Loan flow | Partial | Same steps and formulas. Sliders are buttons; no 2 s "checking" screen. |
| 35 | Raise Funds | Matched | Four fields; only the name is required. |
| 36 | Kamalopreneur setup (4 steps) | Partial | Four steps and rules. No live preview card. |
| 37 | Kamalopreneur dashboard | Partial | Stats, offers, add offer. No chart. |
| 38 | Pay bills and recharge | Matched | Eight categories, billers, fetch, pay, auto-pay. |
| 39 | Mobile recharge | Matched | Same five plans and coin rule. |
| 40 | Scan & Pay | Partial | Uses react-native-camera-kit. The camera has not been run on a device. |
| 41 | UPI payment and manual UPI ID | Partial | Same rules. A tapped recent payee uses a placeholder UPI ID. |
| 42 | Profile | Matched | Header, stats, four link groups, testing tools, log out. |
| 43 | Personal details | Matched | Three fields and Save. |
| 44 | Language | Matched | English and Hindi work; others are listed as coming soon. |
| 45 | Notification settings | Matched | Four switches and test button. |
| 46 | Notifications | Matched | Filters, unread dots, mark all read, deep links. |
| 47 | Help and support | Matched | Search, topics, questions, chat, tickets. |
| 48 | Chat | Matched | Scripted replies after 1.1 s. |
| 49 | Tickets | Matched | Form, ID format and list. |
| 50 | Refer & Earn | Matched | Link, copy, three steps. |
| 51 | API activity (testing tool) | Partial | Calls, speed, error switch, detail. No host line and no PUSH rows. |

## Everywhere

- **Fixed: double payment.** A second payment is refused while one is running (original defect D-04).
- **Fixed: red dot.** The bell dot shows only when something is unread (D-15).
- **Fixed: repeated banner.** The welcome banner is not added again on each start (D-30).
- **Fixed: version text.** Profile shows 1.3.0 (D-25).
- **Changed: network.** The original sends nothing. The copy makes real fetch calls; by default an in-app mock answers them.
- **Wording.** Some headings, labels and helper lines are worded differently from the original.
- **Kept.** Other business rules are copied as observed, including ones that look like defects (see the analysis document, section 17).

## Checks

- TypeScript check (tsc --noEmit): Passed
- ESLint: Passed, no errors or warnings
- Jest: reducers, thunks (mocked fetch), components, business rules, colour rule: Passed
- Jest: log in and onboard; buy a gift card and reveal the code; open every screen: Passed
- Android JavaScript bundle (release mode): Built
- Gradle build, install and run on a device: Not done: no Android SDK on this computer
- Screenshot comparison of the copy with the original: Not done: needs the app running on a device
