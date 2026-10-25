# KalaSetu: work report, 25 Oct 2026

**Session length:** about 5 hours
**Goal:** rebuild KalaSetu in the **Kala Katha** design the client picked (Concept 4, https://papaya-halva-160d2f.netlify.app/), covering the consumer app, the artist app, the backend, the website and the admin panel, ready for a test APK on Thursday 29 Oct.

**Where the code is**

| Repo | Branch | Commit | What's in it |
|---|---|---|---|
| `TruvalAI/andriods_kalasetu` | `feat/kala-katha` | `8195705` | Consumer app, artist app, shared UI kit, FastAPI backend, demo data, API contract |
| `TruvalAI/KalaSetu_WEB` | `feat/kala-katha` | `46a706e` | Website and admin panel |

Size of the change: 277 files (about 37,000 lines added) in the mobile repo, and 187 files (about 21,000 lines added) in the web repo. Nothing has been merged into `main` or `master` yet. Please review first.

---

## 1. Summary

| Part | Status |
|---|---|
| Backend (FastAPI + MongoDB) | ✅ Built, loaded with demo data, starts cleanly |
| Consumer app (14 screens) | ✅ Built, type check passes |
| Artist app (14 screens) | ✅ Built, type check passes |
| Website (8 main pages + legal pages) | ✅ Built; type check, lint and production build pass |
| Admin panel (12 sections) | ✅ Built; type check, lint and production build pass |
| **Test APK** | ❌ **Not generated yet** (see section 7) |
| Visual QA on a phone or browser | ❌ Not done yet; this is the tester's job |

**Overall: about 90% done.** The remaining 10% is the APK build, hosting, the real payment and SMS keys, and QA fixes.

---

## 2. How the work was done (time breakdown)

The work ran in four phases, using parallel AI coding agents (Srish AI Coding Agent), each with clear file ownership so no two agents edited the same file.

| Phase | Time (approx.) | What happened |
|---|---|---|
| **1. Analysis and planning** | ~1 h | Compared the local design files with the Netlify deploy the client saw. Six analysis agents read the old apps, the old backend, the website, the product spec (`docs/AUD.md`), the client's hand-drawn pages (`client_paper_drawings/`) and the Kala Katha design. They produced a gap analysis of about 670 developer-hours of work. Resolved the conflicts between the client's drawings and the design (see section 6). Wrote `docs/BUILD_PLAN.md` with every decision and the file-ownership table. |
| **2. Foundation** | ~2 h | Three agents in parallel: **backend core** (config, database, login, tokens, settings, audit log, error format, Docker), **mobile foundation** (shared Kala Katha UI kit, fonts, icons, navigation, state stores, the mock-data layer, app icons and splash screens) and **web foundation** (design tokens, shared components, the API layer, admin login and session). |
| **3. Features** | ~3 h | Ten agents in parallel: 3 backend agents (catalog, money/orders, admin), 4 mobile agents (2 consumer, 2 artist), 3 web agents (website, admin part 1, admin part 2). I coordinated hand-offs between them (ID formats, pricing rules, demo accounts) and fixed integration gaps, such as the support-ticket assignee list. |
| **4. Integration, checks, push, APK attempt** | ~1 h | Checked every API path the apps call against the running backend: all 62 mobile and 91 web paths exist. Ran type checks, lint and builds on every project and fixed the errors. Tried a local APK build (section 7). Pushed both repos. |

---

## 3. Backend (`andriods_kalasetu/backend`)

**Stack:** FastAPI + MongoDB (Motor). It runs locally with Docker (`docker-compose.yml` starts `mongo:7` and the API).

**What it does**
- **Login:** phone + OTP.
  - Test mode accepts the fixed code `123456` for any number, and no SMS is sent.
  - The Combirds SMS provider is already wired in behind a switch. It only needs the API key, DLT sender ID and template ID in `.env`.
  - Password login is kept as a fallback.
  - JWT access and refresh tokens; refresh tokens rotate on each use.
- **Catalog:** artworks with art form, style, medium, size, 4 photo roles, shipping mode, and the status flow `draft → pending_review → live` (plus edit required, rejected, sold). Also covers artist profiles, the wishlist ("Saved"), reviews and the artist story (4 chapters).
- **Artist verification:** 5 checks (ID, bank, art sample, address, video call). Artists cannot upload until all 5 are verified.
- **Orders:** cart and checkout. One order line per original artwork, quantity always 1.
  - 7-step timeline: `placed → pickup_scheduled → ready_for_pickup → in_transit → out_for_delivery → delivered → completed`, plus damage claim and cancelled.
  - The artist only marks "ready for pickup", after a packing checklist. Operations staff move every other status.
- **Payments:** Razorpay behind an adapter. Mock mode is the default until test keys arrive; real mode does the Razorpay order and signature check.
- **Money:** all calculations live in one module (`app/services/money.py`).
  - Commission is 10% of the artwork price only.
  - GST of 5% is added on top of the artist's price.
  - Shipping is either included in the price or added at checkout (₹450 small / ₹600 large).
  - Every percentage is an admin setting, not hardcoded.
- **Ledger and payouts:**
  - Earnings move `on_hold → available → requested → paid`, plus frozen (open damage claim) and cancelled.
  - The hold is 7 days after delivery, and the damage window is 48 hours. Both are settings.
  - Payouts need admin approval with a bank UTR number.
- **Documents:** PDF invoices and statements (reportlab).
- **Admin:** role-based permissions for 5 roles (super, support, sales, marketing, operations), enforced on the server, with an audit log entry for every admin action.
- **Public endpoints:** the website catalog, waitlist, help and order lookup.
- **Privacy rule:** the artist only sees the buyer's first name and city. There is no direct contact between buyer and artist; all messages go through KalaSetu support.
- **Demo data:** `python seed.py --reset` loads the sample data from the design (`DATA.md`).
- **API contract:** `docs/API_CONTRACT.md` lists every endpoint with its request and response shapes.

**Demo logins** (OTP is always `123456`)

| Who | Login |
|---|---|
| Buyer (Meera) | +91 98765 00001 |
| Verified artist (Rajesh) | +91 98765 00101 |
| Unverified artist (Lakshmi) | +91 98765 00105 |
| Admins | anita@ / farhan@ / divya@ / suresh@ / kiran@kalasetuco.com, password `123456` |

---

## 4. Mobile apps (`andriods_kalasetu/apps`)

**Stack:** Expo SDK 54, React Native 0.81, Zustand, npm workspaces, and a `shared/` package that both apps use.

**Shared Kala Katha UI kit** (`shared/src/ui`): text, buttons, chips, badges, money chips, screen and app bar, tab bar, timeline, photo slots, image slider, artwork passport, OTP and phone inputs, and 95 icons. Fonts are Fraunces and Mukta. Every string is kept in one table per app so other languages can be added later; English only for now.

**Mock mode:** with `EXPO_PUBLIC_USE_MOCKS=1`, the apps run fully offline on the design's demo data. This is how the demo APK is meant to be built.

**Consumer app (14 screens):** login (phone + OTP), Home (featured, sponsored slot, categories), Discover (search, filters, and the client's 4 tabs: Artists / Artworks / Top rated / Customer satisfaction), artwork details, artist page, Saved, cart, checkout, order placed, my orders, order tracking (7 steps), report damage, rate and review, account (addresses, support), and "My Shelf".

**Artist app (14 screens):** login, verification status, home (greeting, 3 tiles, wallet card with Total earned and Remaining payments plus the 4 balance buckets, artwork slider, quick buttons), upload wizard (photos, art form and style, medium, size, GST calculator showing price + GST = buyer price and the artist's earnings), artwork gallery, my orders, order detail (buyer first name and city only), earnings and payouts, payout history, support, reviews received, profile, and the story builder (text only, no voice).

---

## 5. Website and admin panel (`KalaSetu_WEB`)

**Stack:** Next.js 16 App Router, React 19, TypeScript, no Tailwind. If `NEXT_PUBLIC_API_URL` is set, it uses the real backend; otherwise it uses built-in demo data.

**Website** (`app/(site)`):
- **Landing page:** waitlist form connected to the backend.
- **Marketplace:** filters are saved in the URL, so a filtered view can be shared as a link.
- **Artwork and artist pages:** certificate and making-of sections.
- **Checkout:** saved cart, address form, and payment (mock now, real Razorpay once keys are added).
- **Login:** phone + OTP.
- **Help centre:** "Paisa Kahan Hai" order lookup, help search and a support form.
- **Other pages:** About, Contact, Community and the legal pages.
- The fake "5,000+ artists" style numbers were removed.

**Admin panel** (`app/admin`), behind its own login with role-based menus:
- Dashboard
- Orders
- Artworks (approve, featured, sponsored)
- Category suggestions
- Artists and verification queue
- Escrow and payout approvals (with UTR)
- Buyers
- Support tickets (with assignee)
- Content and marketing
- Waitlist
- Settings (commission, GST, hold days, shipping)
- Roles and admin users
- Audit log

---

## 6. Decisions made (client drawings vs design)

These were agreed during the session and are recorded in `docs/BUILD_PLAN.md`. Most can be changed later in settings.

1. Fixed test OTP for now; Combirds SMS later.
2. No voice or speech-to-text for now.
3. Hold period of 7 days, kept as a setting.
4. Artists must be verified before they can upload.
5. English only for now.
6. The upload screen shows the 5% GST calculation (from the client's drawing).
7. Artworks have both an **art form** (Madhubani, Warli…) and a **style** (Abstract, Portraits…), plus "suggest a missing category", which an admin approves.
8. The artist sees only the buyer's **first name and city**. This is the privacy rule from the spec, instead of the full customer details in the drawing.
9. Discover keeps the design's search, with the client's 4 tabs added on top.
10. New admin feature: **sponsored listings** for paid artists.
11. Commission is 10%, taken on the artwork price only.

**Still to confirm with the client**
- GST is currently added on top of the artist's price, so a ₹15,000 artwork shows as ₹15,750. Is that right, or should the price include GST?
- On the buyer invoice, is KalaSetu named as the marketplace seller?
- Is 18% GST charged on the commission?
- Damaged artworks are not relisted automatically. Is that correct?

---

## 7. APK status: not generated yet

**The test APK has not been generated yet.** The code is ready for it, but the build could not finish on this laptop.

What happened:
1. **Low RAM.** The laptop has 15 GB of RAM, and about 13.5 GB was in use by other apps. The Android build (Gradle + native compile) needs about 6–8 GB free, so it was stopped twice when memory ran out. Closing Docker, WSL and other apps helped, but not enough for a full release build.
2. **Monorepo bundling issue (found and fixed).** The JavaScript bundle step failed with `Unable to resolve module ./index.js` because Expo looked in the monorepo root instead of the app folder. Setting **`EXPO_NO_METRO_WORKSPACE_ROOT=1`** fixes it; this was tested and the bundle builds in about 18 seconds.
3. **SDK path issue (found and fixed).** `android/local.properties` must use forward slashes: `sdk.dir=D:/Android/Sdk`.

The native compile did finish, and the bundle built with the fix. Only the final packaging step was left when memory ran out.

**How the team can generate the APK**

*Option A, recommended: EAS cloud build.* Nothing is compiled on a local machine.
```bash
cd apps/consumer-app        # then repeat in apps/artist-app
EXPO_NO_METRO_WORKSPACE_ROOT=1 eas build -p android --profile preview-mocks
```
- `preview-mocks` builds a demo APK that runs offline on the demo data, with OTP `123456`.
- `app.json` lists the Expo owner as `ajay0778uuh`. Build from that account, or change the owner and project ID to your own.
- The free tier allows about 15 Android builds a month.

*Option B: local build* on a machine with 16 GB+ of RAM and about 8 GB free.
```bash
cd apps/consumer-app
EXPO_PUBLIC_USE_MOCKS=1 EXPO_NO_METRO_WORKSPACE_ROOT=1 npx expo prebuild -p android --clean
cd android && echo "sdk.dir=D:/Android/Sdk" > local.properties
./gradlew assembleRelease
# APK: android/app/build/outputs/apk/release/app-release.apk
```

---

## 8. What's left for the team

| # | Task | Notes |
|---|---|---|
| 1 | **Generate the demo APKs** (consumer + artist) | Section 7 |
| 2 | **QA / visual testing** | No screen has been checked on a phone or in a browser yet, so expect layout fixes |
| 3 | **Host the backend** | Needs an HTTPS host (Railway, Render or Fly), MongoDB Atlas, and Cloudflare R2 for images. Then build the APK with the `preview` profile and the real `EXPO_PUBLIC_API_URL` |
| 4 | **Razorpay** | Add the `react-native-razorpay` package and the test keys (`RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`), and set `RAZORPAY_MODE=live` |
| 5 | **Combirds SMS (real OTP)** | Needs the API key, DLT sender ID and template ID in the backend `.env`, then set `OTP_MODE=combirds` |
| 6 | **Client confirmations** | The open questions in section 6 |
| 7 | **Code review and merge** | Review `feat/kala-katha` in both repos, then merge |

**Run it locally**
```bash
# Backend
cd backend && docker compose up -d mongo
python -m venv venv && venv\Scripts\pip install -r requirements.txt
cp .env.example .env    # set JWT_SECRET_KEY
venv\Scripts\python seed.py --reset
venv\Scripts\uvicorn main:app --reload --port 8000

# Mobile apps (from the repo root)
npm install
cd apps/consumer-app && npx expo start     # same for apps/artist-app

# Website (KalaSetu_WEB)
npm install && npm run dev                  # http://localhost:3000, admin at /admin/login
```

---

Prepared by Srish AI Coding Agent · For any queries, contact itsme@srish.site
