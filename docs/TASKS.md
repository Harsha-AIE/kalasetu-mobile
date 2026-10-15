# KalaSetu — Task List & How to Complete Each Task

The tasks come from the product owner's to-do list dated **26-07-2026**, plus the groundwork those tasks need. Read [`INTERN_GUIDE.md`](./INTERN_GUIDE.md) first.

**Labels:**
- **[CONFIRM]**: waiting on the client. Make it a setting with a placeholder value, never a hardcoded number.
- **Dep:** tasks that must be finished first.
- **Size:** S = about a day, M = 2–4 days, L = a week or more.

---

## 0. Decisions already made

| Topic | Decision |
|---|---|
| Consumer order phases | **Placed → In Progress → Delivered** (3 phases only) |
| "Filter option change" | It's on the **artist's product page** (the artwork gallery). Show it to the client in a demo to confirm. |
| Same phone/email in both apps | **Allowed, with no restrictions.** Anyone can use the same phone or email in the consumer app and the artist app. |
| Landing page | A full pre-launch page that shows **everything KalaSetu offers**, plus a working waitlist (see W2) |
| Commission % | **[CONFIRM]** Placeholder: **1.5%**, charged on the artwork price only (not shipping), and charged **once** |
| Payout hold days after delivery | **[CONFIRM]** Placeholder: **7 days** |
| Damage-claim window | **[CONFIRM]** Placeholder: **7 days** |
| Who updates shipping status | **[CONFIRM]** Today the artist app does it. The spec says KalaSetu's ops team should. Leave it as it is until confirmed. |
| How payouts are sent | **[CONFIRM]** Manual bank transfer at first. RazorpayX automation can come later. |

---

## 1. Known bugs in the current code

You'll fix most of these as part of the tasks below. They're listed here so they don't surprise you.

| ID | Bug | File | Fixed in |
|---|---|---|---|
| B1 | **Commission is taken twice.** 1.5% comes off each order, then another 1.5% comes off on withdraw. | `backend/app/api/v1/artist/finance.py` | F1 |
| B2 | Commission is hardcoded at `0.015` instead of coming from admin settings. | same | F2 |
| B3 | `order.price` includes shipping, so the artist's earning and the commission are calculated on shipping too. | `backend/app/api/v1/consumer/orders.py` | F1 |
| B4 | Earnings become withdrawable as soon as an order is delivered, with no hold period. | `finance.py` | A5 |
| B5 | Withdrawals have no admin approval. | `finance.py` | A5 |
| B6 | `withdrawFunds()` isn't awaited, so the success message always shows. | `apps/artist-app/src/features/finance/EarningsPayoutsScreen.tsx` | F1 |
| B7 | Checkout only orders the **first** item in the cart. The cart also allows quantity > 1 for one-of-a-kind originals. | `apps/consumer-app/src/store/index.ts` (`placeOrder`, `addToCart`) | F1 |
| B8 | Payment is simulated with `setTimeout`. | `apps/consumer-app/src/features/checkout/CheckoutScreen.tsx` | P1 |
| B9 | Artists can publish artworks as `live` without admin approval. | `backend/app/api/v1/artist/portfolio.py` | A4 |
| B10 | The `/storage/upload` endpoint doesn't require login. | `backend/app/api/v1/storage.py` | F5 |
| B11 | Artist support tickets are saved only on the phone and never sent to the backend. | `apps/artist-app/src/store/index.ts` (`useSupportStore`) | A8 |
| B12 | The apps always open on Login, even with a saved session. | `App.tsx` in both apps | C1 / A2 |
| B13 | Seeded users have no password, so you can't log in as them. | `backend/seed.py` | F5 |

---

## 2. Suggested order

Start with the small, visible tasks to learn the codebase, then move to the backend-heavy ones.

| Phase | Tasks |
|---|---|
| 1. Warm-up | F5 (items 2–3) → C3 → C1 → C2 → A3 |
| 2. Artist core | A2 → A6 → A8 → A9, plus F1 (money bug fixes) |
| 3. Platform groundwork | F2 (settings) → F3 (admin login + RBAC) → F4 (audit log) |
| 4. Money | A5 (hold wallet + approval) → A7 (accounting + invoices) → P1 (real Razorpay) |
| 5. Identity | O1 (email on accounts) → A1 (Google/Apple login) |
| 6. Quality and website | A4 (image quality check) · W1 (admin RBAC UI) · W2 (landing page). W2 can be done at any time. |

---

## 3. Groundwork tasks

### F1 — Fix the money bugs (B1, B3, B6, B7) · Size M

**Steps:**
1. In `consumer/orders.py` `place_order`:
   - Store `artworkPrice`, `shippingFee` and `totalPaid` as **separate fields**. Keep `price` equal to `totalPaid` for older screens.
   - Record `createdAt` as a real UTC datetime.
2. In `artist/finance.py`:
   - Calculate commission **once**, on `artworkPrice`, using the commission rate from settings (F2). Until F2 is done, use a single constant `COMMISSION_PERCENT = 1.5` at the top of the file.
   - Don't deduct commission again in `/withdraw`.
   - Write a small helper `calc_net(artwork_price, percent) -> (commission, net)` and use it everywhere.
3. In `EarningsPayoutsScreen.tsx`, make the press handler `async` and `await withdrawFunds()` before showing success or failure.
4. In the consumer `placeOrder`, handle **every** cart item:
   - **Either** loop and place one order per artwork, **or** add a `POST /consumer/orders/place-cart` endpoint. Discuss which with Srish.
   - Limit quantity to 1 per artwork in `addToCart` and `updateQuantity`.
5. Older orders don't have `artworkPrice`. Fall back to `price − shippingFee`, or to `price` if neither field exists.

**Done when:**
- [ ] A ₹10,000 artwork plus ₹1,000 shipping shows: commission ₹150, net to artist ₹9,850.
- [ ] Withdrawing doesn't deduct commission again.
- [ ] A cart with 2 artworks creates 2 orders.

### F2 — Platform settings · Size S · Dep: none

**Steps:**
1. Create a `settings` collection holding one document: `{ commissionPercent: 1.5, payoutHoldDays: 7, damageClaimDays: 7, shipping: { thresholdAmount: 30000, feeAbove: 500, feeBelow: 1000 } }`.
2. Add `app/core/settings_service.py` with `async def get_settings(db)`. It returns the settings and creates the defaults if they're missing.
3. Replace the hardcoded numbers with `get_settings()`: the commission in finance and the shipping rule in `consumer/orders.py`.
4. Add a public `GET /api/v1/public/config` returning the shipping rule, so the consumer cart stops duplicating it (`useCartStore.getShippingFee`).

**Done when:**
- [ ] Changing a value in MongoDB changes the commission and shipping maths without a code change.

### F3 — Admin login + roles (RBAC) on the backend · Size L · Dep: none

**Steps:**
1. **Admin users:** create an `admins` collection with `{ name, email, passwordHash, adminRole, active }`.
   - Roles come from the spec: `super`, `support`, `sales`, `marketing`, `operations`.
   - Add a script `backend/create_admin.py` that creates the first `super` admin.
2. **Login:** add `POST /api/v1/admin/auth/login` (email + password). It returns a JWT with `role: "admin"` and `adminRole`.
3. **Permissions:** create `app/core/permissions.py` with a map from role to permissions:

   | Role | Permissions |
   |---|---|
   | `super` | `*` |
   | `support` | `tickets:*`, `orders:read` |
   | `sales` | `analytics:read`, `orders:read` |
   | `marketing` | `marketing:*`, `waitlist:read` |
   | `operations` | `orders:*`, `artworks:review`, `payouts:read` |

   Show this table to Srish before finalising.
4. **Guard:** add `require_permission("payouts:approve")` in `api/deps.py`. It returns 403 when the admin lacks the permission.
5. **First admin endpoints:**
   - `GET /admin/me`, returning the admin's profile and permission list (the web sidebar uses this).
   - `GET/POST/PUT /admin/admins`, to manage staff. Only `super` can use these.
6. **Audit:** every mutation calls the audit helper from F4.

**Done when:**
- [ ] A support admin gets 403 on a payout-approval endpoint.
- [ ] A super admin can create a support admin.

### F4 — Audit log · Size S · Dep: F3

**Steps:**
1. Create an `audit_logs` collection: `{ actorId, actorName, actorRole, action, entityType, entityId, before, after, at }`.
2. Add a helper `await audit(db, actor, action, entity_type, entity_id, before, after)`.
3. Call it when any of these happens: an order status change, a payout approval or rejection, a commission or settings change, an artwork approval or rejection, a role change, or a ticket update.
4. Add `GET /admin/audit-logs` with filters (actor, action, date range) and pagination.

### F5 — Developer quality-of-life · Size S

1. ~~**Local upload fallback**~~ ✅ **Done (2026-10-15).** When R2 isn't configured, uploads are saved to `backend/uploads/` and served at `/uploads/...`. See `app/core/storage.py` (`_save_locally`) and the `StaticFiles` mount in `main.py`. File extensions are sanitized so a crafted filename can't escape the folder.
2. **Upload auth:** require a logged-in user (any role) on `/storage/upload` (fixes B10).
3. **Seed passwords:** give the seeded users a known dev password, hashed with bcrypt, e.g. `kalasetu123`. Write it down in `INTERN_GUIDE.md` §2.5.

---

## 4. Consumer App

### C3 — Only 3 order phases · Size S · good first task

**Goal:** buyers see **Placed → In Progress → Delivered**. The backend keeps its 5 detailed statuses for the ops team.

**Steps:**
1. Create `shared/src/utils/orderPhase.ts`:
   ```ts
   export type ConsumerPhase = 'placed' | 'in_progress' | 'delivered';
   export const toConsumerPhase = (s: Order['status']): ConsumerPhase =>
     s === 'placed' ? 'placed' : s === 'delivered' ? 'delivered' : 'in_progress';
   export const CONSUMER_PHASES = [
     { key: 'placed', label: 'Order Placed' },
     { key: 'in_progress', label: 'In Progress' },
     { key: 'delivered', label: 'Delivered' },
   ] as const;
   ```
   Export it from `shared/src/index.ts`.
2. In `apps/consumer-app/src/features/orders/TrackOrderScreen.tsx`, render a 3-step timeline from `CONSUMER_PHASES` instead of `order.trackingTimeline`.
   - The "In Progress" step can show a small sub-line with the latest detailed step, e.g. "Artwork collected · Jul 27".
   - The timestamp for each phase is the timestamp of its last completed detailed step.
3. In `OrdersListScreen.tsx`, show the status badge using the 3 phases:
   - Placed in `info`
   - In Progress in `warning`
   - Delivered in `success`
4. **Don't change the artist app.** Artists still see the detailed statuses.

**Done when:**
- [ ] An order in `transit` shows step 2 "In Progress" as active, both in the list and in the tracking screen.
- [ ] Delivered orders show all 3 steps as complete.

### C1 — Profile (fix) · Size M

**Current state:** there is no profile screen. The bottom tab bar has "Logout" where Profile should be.

**Steps:**
1. **Backend:**
   - Add `GET /consumer/profile` and `PUT /consumer/profile` (name, avatar, email).
   - Add `GET/POST/PUT/DELETE /consumer/addresses`. Each address has `{ id, label, fullName, phone, address, city, state, pincode, isDefault }`.
2. **App:**
   - Add a `Profile` screen to the navigation union and the `App.tsx` switch.
   - Replace "Logout" in every bottom tab bar with "Profile".
   - The Profile screen has:
     - a header with the avatar and name, and an edit button that opens an Edit Profile screen (the avatar is picked with `expo-image-picker` and uploaded with `uploadMediaFile`)
     - rows for My Orders, Wishlist (C2), Saved Addresses, Help & Support, and Logout (with a confirm dialog)
3. **Checkout:** prefill from the default saved address, offer "choose another address", and offer to save a newly entered address.
4. **Session restore (B12):** in `App.tsx`, wait for the auth store to rehydrate, then `reset('Home')` if `isLoggedIn`. Show a splash or loader while waiting.

**Done when:**
- [ ] Editing the name or avatar persists after restarting the app.
- [ ] Checkout is prefilled from the default address.
- [ ] Reopening the app skips Login when already logged in.

### C2 — Wishlist · Size M

**Steps:**
1. **Backend:** add `GET /consumer/wishlist` (returns the full artworks), `POST /consumer/wishlist/{artworkId}` and `DELETE /consumer/wishlist/{artworkId}`. Store `wishlist: [artworkId]` on the user document, and use `$addToSet` / `$pull`.
2. **Store:** add `useWishlistStore` with `ids: Set<string>`, `items`, `fetch()` and `toggle(id)`. `toggle` should be **optimistic**: update the heart immediately, and roll back if the API fails.
3. **UI:**
   - Add a heart button (♡ / ♥ in `Colors.primary`) on artwork cards in `HomeScreen`, `DiscoverScreen` and `DetailsScreen`.
   - Add a Wishlist screen (reached from Profile) as a grid with a sold-out overlay when `inStock` is false, "Move to cart", and remove.
   - Its empty state reads "Save artworks you love" and has a button to Discover.
4. Fetch the wishlist after login. Clear it on logout.

**Done when:**
- [ ] The heart state matches across screens.
- [ ] The wishlist survives an app restart because it comes from the backend.

---

## 5. Artist App

### A3 — Filter option change (product page) · Size M · good early task

**Screen:** `apps/artist-app/src/features/portfolio/ArtworkGalleryScreen.tsx`. Today it has a row of category pills plus search.

**Steps:**
1. Keep the search box. Replace the pill row with two buttons: **Filter** (with a badge showing how many filters are active) and **Sort**.
2. **Filter** opens a bottom sheet. Use RN `Modal` with a slide animation; no new library is needed. It contains:
   - Status (multi-select): Live, Draft, Edit required, Under review
   - Category (multi-select, built from the artist's artworks)
   - Price range: min and max inputs, or preset ranges (< ₹5k, ₹5k–20k, ₹20k–50k, > ₹50k)
   - Stock: All, In stock, Sold
   - **Apply** and **Reset** buttons
3. **Sort** opens a small sheet with: Newest, Price low→high, Price high→low, Most viewed (`viewsDaily`), Best selling (`sales`).
4. Show the active filters as removable chips under the search box, plus a "Clear all" chip.
5. Keep the header count, "x of y items". The empty state for "no matches" reads "No artworks match these filters" and has a Clear filters button.
6. Put the filter and sort logic in a pure function, `applyFilters(artworks, filters, sort)`, so it's easy to test and reuse. My Orders and the consumer Discover screen can reuse it later.

**Done when:**
- [ ] Every combination of filters and sort gives the correct list.
- [ ] The chips stay in sync with the sheet.
- [ ] It looks right on a small screen.

### A2 — Edit option in profile · Size M

**Steps:**
1. **Backend:**
   - Add `GET /artist/profile` and `PUT /artist/profile`. Fields: name, avatar, bio, artForm/craft, region/state, city, yearsOfExperience, awards[], and an optional GSTIN.
   - Add payout details `{ accountHolder, bankAccount (store it, return it masked: ••••1234), ifsc, upiId }`.
   - **The phone number can't be edited here.** Changing it needs OTP verification later.
2. **App:**
   - Add a `Profile` screen (view) and an `EditProfile` screen (form, using the existing `Input` component).
   - Validate the IFSC (`^[A-Z]{4}0[A-Z0-9]{6}$`) and the UPI ID (`^[\w.-]+@[\w]+$`).
   - The Dashboard profile card links to Profile.
3. **Session restore:** same as C1 step 4, going to Dashboard.

**Done when:**
- [ ] Edits persist.
- [ ] The dashboard card shows the new data.
- [ ] Bank details show masked after saving.

### A6 — Consolidated table for orders · Size M · Dep: F1 (for correct numbers)

**Steps:**
1. **Backend:** `GET /artist/orders` also returns `artworkPrice`, `commission`, `net` and `payoutStatus` for each order. Calculate these on the server; never on the phone.
2. **My Orders screen** (`MyOrdersScreen.tsx`):
   - Add a toggle between **Cards** and **Table** views.
   - The table scrolls horizontally (`ScrollView horizontal`) and its header row stays fixed.
   - Columns: Order # · Artwork (thumbnail + title) · Date · Sale price · Commission · Net · Order status · Payout status.
   - A totals row at the bottom shows Sale, Commission and Net.
   - Use a zebra-striped row background (`Colors.background` / `Colors.surface`) and right-align the amounts with ₹ formatting (`toLocaleString('en-IN')`).
   - Tapping a row opens the order details.
3. Reuse the filters from A3 if possible: status and date range.

### A8 — Orders with support system · Size M

**Steps:**
1. **Backend:**
   - Extend `support_tickets` with `{ orderId?, category, description, attachments[], status: open|in_progress|resolved, messages: [{from: 'artist'|'consumer'|'support', text, at}], createdBy, role }`.
   - Artist endpoints: `GET /artist/support/tickets`, `GET /artist/support/tickets/{id}`, `POST .../{id}/messages`. Mirror them under `/consumer/support/...` for buyers.
2. **Artist app:**
   - Replace the local `useSupportStore` (B11) with API calls.
   - On each order, add a **"Need help with this order?"** button. It opens a ticket form with the order prefilled, a category (Collection delay, Damage, Payout issue, Other), a description and photos.
   - Add a "My Tickets" list with status badges, and a ticket detail screen with the message thread.
3. **Consumer app:** add the same "Need help?" button on `TrackOrderScreen`. The **Damage** category asks for photos. This is the start of the returns process in the spec.
4. **Threads are only between the user and KalaSetu support,** never between buyer and artist.

### A9 — Shareable portfolio section · Size M

**Steps:**
1. **Backend:**
   - Add a `slug` to artist users, e.g. `sunita-devi-4f2a`, generated once.
   - Add a public endpoint `GET /api/v1/public/artists/{slug}` that returns the name, avatar, bio, art form, region, awards, rating and live artworks. **It must not return phone, address or bank details.**
2. **Artist app:**
   - Add a **Portfolio** screen: a cover header, bio, a stats row, and a masonry or grid of live artworks.
   - Add a **Share** button that uses RN `Share.share({ message, url })` with `https://kalasetuco.com/artists/{slug}`.
3. **Website** (the other repo, `app/artists/[id]/page.tsx`): fetch the public endpoint instead of the hardcoded mock data, so shared links open a real page.

### A5 — Hold wallet payout system (admin approval) · Size L · Dep: F1, F2, F3, F4

**Steps:**
1. **Ledger:**
   - Create a `ledger_entries` collection with one entry per order: `{ artistId, orderId, artworkPrice, commissionPercent, commission, net, status, deliveredAt, releaseAt, payoutId? }`.
   - `status` moves `on_hold → available → requested → paid`. It can also become `cancelled` if the order is refunded.
2. **On delivery:**
   - When an order becomes `delivered`, create or update its entry with `deliveredAt = now` and `releaseAt = now + payoutHoldDays`.
   - The entry moves to `available` when `releaseAt` has passed and the order has no open damage ticket. Check this lazily whenever the ledger is read; a cron job isn't needed yet.
3. **Artist endpoints:**
   - `GET /artist/finance/wallet` returns the totals for On Hold, Available, Requested and Paid, the entries, and the payouts.
   - `POST /artist/finance/payouts/request` moves all available entries into a new payout with `status: requested`. Return 400 if the artist has no payout details (A2).
4. **Admin endpoints** (with permissions):
   - `GET /admin/payouts?status=`
   - `POST /admin/payouts/{id}/approve`, which records a `transferReference` and marks the payout `paid`
   - `POST /admin/payouts/{id}/reject`, which takes a `reason` and moves the entries back to `available`
   - Each one writes to the audit log.
5. **Artist app** (`EarningsPayoutsScreen.tsx`):
   - Show four balance cards (On Hold, Available, Requested, Paid).
   - Each on-hold entry shows its release date: "Releases on 12 Aug".
   - The **Request payout** button is disabled when Available is ₹0.
   - Show the payout history with status chips and any rejection reason.
6. Remove the old `/artist/finance/withdraw` once the app uses the new flow.

**Done when:**
- [ ] A delivered order can't be paid out before its hold period ends.
- [ ] Every payout needs an admin approval.
- [ ] Commission is taken once, at the rate from settings.

### A7 — Accounting with option to download invoices · Size L · Dep: A5

**Steps:**
1. **Backend:**
   - Generate PDFs with `reportlab` (add it to requirements).
   - `GET /artist/finance/invoices/{orderId}.pdf` returns the commission invoice for that order: the platform's GST details, the artist's details, the sale price, the commission, GST on the commission, and the net.
   - `GET /artist/finance/statement?month=2026-07&format=pdf|csv` returns the monthly statement: every order with gross, commission and net, the payouts in that month, and the totals.
   - **[CONFIRM]** the GST rates, the invoice numbering format and the platform GSTIN with Srish. Keep them in `settings`.
2. **App:**
   - Add an **Accounting** screen with a month picker, summary cards (Gross, Commission, Net, Paid out), and a list of orders, each with a "Download invoice" button.
   - Add a "Download statement (PDF / CSV)" button.
   - Download with `expo-file-system` (`downloadAsync` with an `Authorization` header), then open the share sheet with `expo-sharing`.

### A4 — Image quality check plan · Size L · Dep: F3

The deliverable is the working pipeline below, plus a short note in the PR describing the thresholds you chose.

**Steps:**
1. **In the app, when an image is picked** (`UploadArtworkScreen.tsx`):
   - Block images whose shortest side is under **1200px** or that are larger than **10 MB**.
   - Warn when the aspect ratio is more extreme than 1:3.
   - Encourage 3 or more photos: front, a close-up of the texture, and the signature.
2. **On the server, at upload:**
   - Use `Pillow` to read the size.
   - Compute a blur score with OpenCV (`opencv-python-headless`) as the Laplacian variance. Flag the image when the score is below about 100; tune this value.
   - Compute a perceptual hash (`imagehash`) and flag duplicates of existing artworks, including images used by other artists.
   - Save the scores with the image.
3. **Approval flow (fixes B9):**
   - A new or edited artwork gets `status: under_review`. The artist can't set `live` directly any more.
   - Add `under_review` to the `Artwork.status` types in both `shared/src/types` and `backend/app/schemas/artwork.py`.
4. **Admin endpoints:** `GET /admin/artworks?status=under_review`, plus `approve`, `request-edit` (with a note, which sets `edit_required`) and `reject`. All of them are audited.
5. **Artist app:** show the review status and the admin's note on each artwork, with an "Edit & resubmit" action.

### A1 — Login with Google / Apple · Size L · Dep: O1

**Steps:**
1. **Use a development build.** This needs an **EAS development build** (`eas build --profile development`), because Google and Apple login don't fully work in Expo Go. Ask Srish for access to the Expo account and the Google Cloud / Apple Developer credentials.
2. **Libraries:**
   - Google: `expo-auth-session`
   - Apple: `expo-apple-authentication`
   - Apple login is **required on iOS** if Google login is offered (App Store rule 4.8).
3. **Backend:** add `POST /{consumer|artist}/auth/oauth { provider: 'google'|'apple', idToken }`.
   - Verify a Google token with `google-auth`.
   - Verify an Apple token against Apple's public keys (JWKS) using PyJWT.
   - Find the user by `(provider, providerUserId, role)`, then by `(email, role)`. If none exists, create one.
   - Return the same `{ user, token }` as the phone login.
4. **App:** replace the fake Google and Facebook buttons in the consumer `AuthScreen` with real Google and Apple buttons, and add the same buttons to the artist `AuthScreen`.
5. Accounts created this way have no phone number. Ask for one after the first login, because ops needs it for collection and delivery.

---

## 6. Others

### O1 — Same email / mobile for both apps · Size S

**Decision:** there are no restrictions. The same phone or email can be used in both apps.

- **Today:** this already works for phone numbers, because users are unique per (phone, role).

**Steps:**
1. Add an optional `email` field to `User` (both the backend schema and `shared/src/types`) and to the register forms.
2. Create MongoDB unique indexes on `(phone, role)` and on `(email, role)` (sparse). Create them on startup in `core/database.py`.
   - These indexes are **not** a restriction on users. They only stop **one app** from having two accounts with the same phone, which would make login ambiguous.
3. Allow login with either the phone or the email.
4. Make the error say "An account with this phone already exists **in the Artist app**. Please sign in." That way people with an account in the other app aren't confused.
5. Don't add self-purchase or self-review blocks.

---

## 7. Payments

### P1 — Real Razorpay checkout · Size L · Dep: F1

**Steps:**
1. **Create the payment order:** `POST /consumer/payments/create-order` calculates the total **on the server** (never trust the app's total). It creates a Razorpay order via the `razorpay` Python SDK and returns `{ razorpayOrderId, amount, keyId }`.
2. **Pay in the app:** use `react-native-razorpay`. It needs an EAS dev build. Pass the Razorpay order id; on success the app receives `razorpay_payment_id` and `razorpay_signature`.
3. **Verify:** `POST /consumer/payments/verify` checks the signature with the key secret. Only after that does it create the KalaSetu order(s), with `paymentStatus: captured`, and mark the artworks out of stock.
4. **Webhook:** `POST /webhooks/razorpay` handles `payment.captured` and `payment.failed`. Verify the webhook signature, and make it safe to receive the same event twice.
5. Use Razorpay **test mode** keys from `.env`. Never commit them.

---

## 8. Website tasks (repo: `github.com/TruvalAI/KalaSetu_WEB`, Next.js)

See that repo's README for setup. In short: `npm install`, then `npm run dev`, which serves http://localhost:3000.

### W1 — Admin RBAC (web) · Size L · Dep: F3, F4

**Current state:** the admin panel at `/admin` is a UI mock. The role comes from `?role=` in the URL, the demo password is `123456`, and no page loads real data.

**Steps:**
1. **Login:** make `/login` call `POST /api/v1/admin/auth/login`. Store the JWT in an **httpOnly cookie**, set from a Next.js route handler.
2. **Protect `/admin/*`:** use Next middleware, and redirect to `/login` when there's no valid cookie.
3. **Sidebar:** build it from `GET /admin/me` permissions instead of `?role=`. Remove the `?role=` logic and the demo password.
4. **Wire the pages to the API:**
   - Artist Approvals → A4 review queue
   - Escrow → A5 payouts
   - Commission → F2 settings
   - Support → A8 tickets
   - Roles → F3 admins
   - Audit Logs → F4
5. **Hide anything the admin can't access,** and show a "No access" page if they open its URL directly.

### W2 — Landing page · Size L · can be done any time

**File:** `app/page.tsx`. Keep the website palette: yellow `#FDBF0F`, with Playfair Display and Inter.

**Sections:**
1. **Hero:** a value proposition for both audiences, with two buttons: "I'm an Artist" and "I'm a Buyer". Both scroll to the waitlist with the right tab selected.
2. **For Buyers:**
   - verified original artwork
   - secure Razorpay checkout (UPI, Card, NetBanking)
   - payment held by KalaSetu until delivery
   - professional packing and shipping
   - protection against shipping damage
   - live order tracking
3. **For Artists:**
   - no listing fees, commission only when you sell
   - guaranteed payout after delivery
   - KalaSetu collects and ships for you
   - earnings and invoices in the app
   - a shareable portfolio
   - verified-artist badge
4. **How it works:** two simple 4-step flows.
   - Buyer: Discover → Pay securely → We collect & ship → Delivered.
   - Artist: List → Get an order → We collect → Get paid.
5. **Trust & safety:** escrow, privacy (contact details are never shared), quality checks, the damage-only returns policy, GST invoices.
6. **Art forms showcase:** Madhubani, Tanjore, Pattachitra, Warli and others, using the images already in `public/`.
7. **Featured artists:** cards linking to `/artists`.
8. **Mobile apps:** "Coming soon" App Store and Google Play badges.
9. **FAQ:** an accordion covering how commission works, when artists get paid, who pays shipping, the returns policy, and how artists get verified.
10. **Waitlist:**
    - Artist and Buyer tabs.
    - Artist fields: name, phone or email, city, art form, and an optional portfolio link.
    - Buyer fields: name, email, and interests.
    - Include success and error states.

**Backend** (this repo): add `POST /api/v1/public/waitlist` with validation, de-duplication by email or phone, a simple rate limit per IP, and a `source` field recording which button was used.

**Admin:** a Waitlist page (permission `waitlist:read`) with filters by type and city, plus CSV export.

**Rules:**
- **Don't publish unconfirmed numbers.** Write "low commission" and "paid after delivery" until the client confirms the figures.
- **Remove the fake "Join 5,000+ artists" text.** Replace it with a live count from the API, or drop it.

**Done when:**
- [ ] Every section is responsive at 360px, 768px and 1280px.
- [ ] A waitlist submission is saved and shows up in the admin page.
- [ ] Lighthouse scores ≥ 90 for Performance, Accessibility and SEO.
- [ ] The page has SEO metadata and an OG image.

---

*Prepared by Srish AI Coding Agent · For any queries, contact itsme@srish.site*
