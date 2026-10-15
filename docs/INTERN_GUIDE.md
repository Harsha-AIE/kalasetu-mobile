# KalaSetu — Intern Onboarding Guide

Welcome! This guide gives you everything you need to work on KalaSetu without someone sitting next to you.

**Read in this order:**
1. **This file:** what the product is, how to set everything up, how the code is organised, the rules, and how to submit work.
2. **[`TASKS.md`](./TASKS.md):** the task list, with step-by-step instructions and a "done when" checklist for each task.
3. **[`PRODUCT_SPEC.md`](./PRODUCT_SPEC.md):** the original product specification (the "Application Understanding Document"). If this guide and the spec disagree on a business rule, the spec wins. Ask before you build.

---

## 1. The product in 5 minutes

KalaSetu is India's marketplace for **original artwork** by Indian artists, such as Madhubani, Tanjore, Pattachitra and Warli. There are four parts:

| Part | Who uses it | Where the code is |
|---|---|---|
| **Consumer (buyer) app** | People buying art | this repo → `apps/consumer-app` |
| **Artist app** | Artists selling art | this repo → `apps/artist-app` |
| **Backend API** | Both apps (and later the admin panel) | this repo → `backend/` |
| **Website: landing page + admin panel** | Public visitors, KalaSetu staff | separate repo: `github.com/TruvalAI/KalaSetu_WEB` (Next.js) |

### The three rules that shape every feature

1. **KalaSetu sits in the middle of everything.** The buyer pays KalaSetu, not the artist. KalaSetu's team collects the artwork from the artist, packs it and ships it. The artist never ships directly to the buyer.
2. **Buyers and artists never contact each other.** Never show an artist's phone, address or personal contact details to a buyer, never show a buyer's details to an artist, and never build chat or messaging between them. All communication goes through KalaSetu support.
3. **KalaSetu earns a commission on each sale.** There is no listing fee. The commission percentage is set by an admin, so it must never be hardcoded.

### How money flows (target design)

```
Buyer pays (Razorpay: UPI / Card / NetBanking)  →  money sits in KalaSetu's account
        ↓
KalaSetu collects artwork from artist → packs → ships → DELIVERED
        ↓
Hold period (N days after delivery; admin sets N). If the buyer reports
shipping damage in this window, support reviews it and may refund.
        ↓
Artist's earning for that order becomes AVAILABLE
   net to artist = artwork price − commission%   (shipping is NOT artist income)
        ↓
Artist taps "Request payout" → an admin APPROVES → money is sent → PAID
        ↓
Every admin/money action is written to an audit log (who, when, before → after)
```

- **Returns:** accepted only for damage during shipping, with photos as evidence. Change-of-mind returns are not allowed.
- **Today the code does not work like this yet.** Making it work is part of your tasks. See `TASKS.md` and the "Known bugs" section there.

---

## 2. Set up your machine

### 2.1 Install these first

| Tool | Version | Notes |
|---|---|---|
| Git | latest | |
| Node.js | **20 LTS or newer** | Includes npm. |
| Python | **3.11** | Tick "Add to PATH" on Windows. |
| MongoDB | Community Server (local) **or** a free MongoDB Atlas cluster | Local install is the easiest. |
| Expo Go app | the version that supports **Expo SDK 54** | Install it on your Android or iOS phone. |
| VS Code | latest | Recommended extensions: ESLint, Python, Prettier. |
| Android Studio | optional | Only needed if you want an emulator instead of your phone. |

### 2.2 Get the code

```bash
git clone https://github.com/TruvalAI/andriods_kalasetu.git
cd andriods_kalasetu
npm install          # installs both apps + shared package (npm workspaces). Run it at the repo ROOT.
```

### 2.3 Run the backend

```bash
cd backend
python -m venv venv
# Windows:
venv\Scripts\activate
# macOS / Linux:
source venv/bin/activate

pip install -r requirements.txt
copy .env.example .env      # macOS/Linux: cp .env.example .env
```

Edit `backend/.env`:
- `MONGODB_URL`: use `mongodb://localhost:27017` for a local MongoDB, or your Atlas connection string.
- `JWT_SECRET_KEY`: any long random string.
- `R2_*`: leave these as they are for now (see the image upload note below).

Then:

```bash
python seed.py                                                    # fills the DB with demo artworks, orders, reviews
python -m uvicorn main:app --reload --host 0.0.0.0 --port 8000    # start the API
```

- **Check it works:** open http://localhost:8000/docs. This is the Swagger page, where you can try every endpoint.
- **Run it from inside `backend/`.** `main.py` lives in `backend/`. The old backend README said `python app/main.py`, which is wrong.
- **Don't drop `--host 0.0.0.0`.** Your phone needs it to reach the API on your laptop.
- **Start over with an empty database:** `python reset_db.py`, then `python seed.py` again.
- **Never commit `backend/.env` or the `venv/` folder.** Both are in `.gitignore`.

### 2.4 Run the apps

Open a second terminal (keep the backend running):

```bash
cd apps/consumer-app      # or apps/artist-app
npm run start
```

- Scan the QR code with **Expo Go**. Your phone and laptop must be on the **same Wi-Fi**.
- Alternatively press `a` for the Android emulator or `w` for the web browser.
- The app finds the backend automatically. It uses your laptop's Wi-Fi IP on port 8000, `10.0.2.2` on the Android emulator, and `localhost` on web.

### 2.5 Things that will confuse you on day 1

- **You can't log in as the seeded users.** The seed data has no passwords. Use **Sign up** in each app to create your own consumer account and artist account. Using the same phone number in both apps is allowed and intended.
- **A new artist account has no artworks.** The seeded artworks belong to the seeded artists. The consumer app's Home and Discover screens will still show the seeded artworks.
- **Image uploads work without Cloudflare R2.** When the `R2_*` values aren't set, the backend saves files to `backend/uploads/` and serves them at `http://<your-laptop-ip>:8000/uploads/...`. The startup log says so. If the phone can't load the images, check that the backend was started with `--host 0.0.0.0`. Don't commit the `uploads/` folder (it's git-ignored).
- **Each app always opens on the Login screen,** even if you logged in before. That's a known gap and is part of task C1.
- **Payment is fake.** Checkout waits two seconds and then places the order.

---

## 3. How the code is organised

```
andriods_kalasetu/
├── package.json              npm workspaces: "shared" + "apps/*"
├── shared/src/               code used by BOTH apps
│   ├── theme/                colors.ts, spacing.ts, typography.ts  ← design tokens
│   ├── types/index.ts        User, Artwork, Order, PayoutTransaction, ...
│   └── utils/api.ts          apiRequest() + uploadMediaFile()  ← all HTTP calls go through here
├── apps/
│   ├── consumer-app/         buyer app (Expo SDK 54, React Native 0.81, TypeScript)
│   └── artist-app/           artist app (same stack)
│       ├── App.tsx           picks which screen to render
│       └── src/
│           ├── navigation/   tiny custom router (see below)
│           ├── store/        Zustand stores (global state + API calls)
│           ├── components/   Button, Input, Badge
│           └── features/     one folder per area: auth, dashboard, orders, finance, ...
├── backend/                  FastAPI + MongoDB
│   ├── main.py               app entry point
│   ├── seed.py, reset_db.py
│   └── app/
│       ├── api/deps.py       get_current_user, get_current_active_artist / _consumer
│       ├── api/v1/api.py     registers all routers
│       ├── api/v1/consumer/  auth, explore, orders, reviews
│       ├── api/v1/artist/    auth, dashboard, portfolio, orders, finance, support
│       ├── api/v1/storage.py image upload (Cloudflare R2, or local backend/uploads/ fallback)
│       ├── core/             config (.env), database, JWT security, R2 client
│       ├── schemas/          Pydantic request/response shapes
│       └── models/base.py    clean_doc(): converts Mongo _id → id
└── docs/                     ← you are here
```

### 3.1 Navigation (important: this is not React Navigation)

The apps use a small home-made router in `src/navigation/index.tsx`.
- It stores `currentScreen`, `params` and a history stack.
- `navigate('Details', { artworkId })` pushes a screen, `goBack()` pops one, and `reset('Home')` clears the history.
- `App.tsx` has a `switch (currentScreen)` that renders the matching screen.

**To add a new screen:**
1. Add its name to the `ConsumerScreen` / `ArtistScreen` type in `src/navigation/index.tsx`.
2. Add a `case` for it in `App.tsx`.
3. If it belongs in the bottom tab bar, add it to the tab bar. **Each screen draws its own copy of the bottom tab bar** at the bottom of its file, so you have to update every copy. Moving the tab bar into one shared component is a welcome clean-up.

`@react-navigation/*` packages are installed but not used. Don't switch to them without asking.

### 3.2 State and API calls

- **Stores:** each app has one file, `src/store/index.ts`, with several Zustand stores (`useUserStore`, `useCartStore`, `useOrderStore`, `usePortfolioStore`, `useFinanceStore`, and others).
- **Screens never call `fetch` directly.** Screens call store actions, and the store actions call `apiRequest()` from `shared/src/utils/api.ts`. Follow this pattern.
- **Only the login store is saved to the phone** (AsyncStorage). When the app reloads, the saved token is put back into `apiRequest` automatically.
- **Local-only stores:** in the artist app, `useSupportStore` and `useReviewStore` are only stored on the phone and never reach the backend. Task A8 fixes this for support.
- **Imports:** shared code is imported with relative paths, e.g. `import { Colors } from '../../../../shared/src/theme/colors'`. Keep doing that.

### 3.3 Backend patterns

- **Auth:** phone + password. The password is hashed with bcrypt. Logging in returns a JWT whose `sub` is the user's id and which carries a `role` (`consumer` or `artist`).
- **Protecting a route:** add `current_user: User = Depends(get_current_active_artist)` (or `_consumer`) to the route function.
- **Database access:** documents are plain MongoDB dicts, with no ORM. Read one with `await db.collection.find_one(...)`, convert it with `clean_doc(doc)`, and return a Pydantic schema from `app/schemas/`.
- **Collections:** `users`, `artworks`, `orders`, `payouts`, `reviews`, `support_tickets`, `suggested_categories`.
- **Dates:** dates are currently saved as display strings like `"Jul 26, 2026"`. For new fields, save real datetimes (UTC). The hold-period maths in A5 needs them.
- **New routers:** add a file under `api/v1/...` and register it in `api/v1/api.py`.

---

## 4. Design rules (keep the look consistent)

The apps have a "traditional Indian art gallery" look. You will make the UI richer and more polished, but keep the existing colours.

**Colours:** only use the tokens in `shared/src/theme/colors.ts`. Never type a new hex code in a screen.

| Token | Hex | Use |
|---|---|---|
| `Colors.primary` | `#E28E34` terracotta | main buttons, active states, highlights |
| `Colors.secondary` | `#1C1B1F` slate | headings, dark banners |
| `Colors.background` | `#FBF9F6` warm off-white | screen background |
| `Colors.surface` | `#FFFFFF` | cards |
| `Colors.border` | `#ECE9E4` | dividers |
| `success` / `info` / `danger` (+ `*Light`) | | status badges |

- **Spacing and type:** use `Spacing` and `Typography` from `shared/src/theme/`. Titles use the serif font and body text uses the sans-serif font.
- **Styles** go in a `StyleSheet.create({...})` block at the bottom of the screen file.
- **Icons** are currently emoji. You may add `@expo/vector-icons` (it's included with Expo) for better icons. Use it consistently once you start.
- **Every new screen** needs a loading state, an empty state (with a friendly message and a next step) and an error state.
- **Test on a small phone screen** (about 360px wide) as well as a large one.
- **The website uses a different palette:** yellow `#FDBF0F`, with the fonts Playfair Display and Inter. Keep each product in its own palette.

---

## 5. How to work and submit

1. **One task = one branch.** Use the task ID from `TASKS.md`, e.g. `git checkout -b feat/C3-order-phases`.
2. **Pull first:** `git pull origin main` before you start.
3. **Keep commits small and clear:** `feat(consumer): show 3 order phases on timeline`. Prefixes are `feat`, `fix`, `refactor`, `docs` and `chore`.
4. **Before opening a PR:**
   - Run `npx tsc --noEmit` in each app you touched. It must show **no new errors**.
   - Click through your feature on a real phone, including the empty, loading and error states.
   - If you changed the backend, try the endpoints in Swagger (`/docs`).
5. **Open a Pull Request into `main`.** Include:
   - what changed and why (link the task ID)
   - **screenshots or a screen recording** for UI changes
   - how you tested it
   - anything you weren't sure about
6. **Never commit** `.env` files, passwords or API keys, the `venv/` folder, `node_modules/`, or `__pycache__/`.
7. **Stuck for more than an hour?** Write down what you tried and ask. Anything marked **[CONFIRM]** in `TASKS.md` waits on the client, so build it configurable instead of guessing.

There are no automated tests yet. If you add a backend feature that handles money (A5, A7, F1), adding `pytest` tests for the calculations is strongly encouraged.

---

## 6. Useful links

- API docs while the backend runs: http://localhost:8000/docs
- Expo docs (SDK 54): https://docs.expo.dev
- Zustand: https://zustand.docs.pmnd.rs
- FastAPI: https://fastapi.tiangolo.com
- Motor (async MongoDB): https://motor.readthedocs.io
- Razorpay docs (for the payment tasks): https://razorpay.com/docs

---

*Prepared by Srish AI Coding Agent · For any queries, contact itsme@srish.site*
