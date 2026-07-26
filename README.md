# KalaSetu (The Bridge of Art) Mobile App Ecosystem

Welcome to the enterprise-grade **KalaSetu Mobile Applications** codebase. Built using a professional monorepo-inspired structure (similar to setups by 20+ years IT veterans), this repository houses two fully-featured React Native applications sharing a common core library.

---

## 🎨 Design Theme & Brand Colors

The entire ecosystem follows a high-fidelity traditional Indian art gallery visual language:
*   **Primary Accent:** Warm Terracotta Orange (`#E28E34`) - for major CTAs, switches, and active highlights.
*   **Secondary Tone:** Slate Charcoal (`#1C1B1F`) - for authoritative typography, banners, and headers.
*   **Background Base:** Editorial Warm Off-White (`#FBF9F6`) - provides a premium art-journal atmosphere.
*   **Surface:** Pure White (`#FFFFFF`) with ultra-subtle, elegant soft drop shadows.
*   **Typography:** Serif Titles (resembling Georgia / Playfair Display) paired with clean System Sans-serif details (Inter).

---

## 📁 Repository Directory Structure

```
d:\ndriod_APP\
│
├── shared/                          # Unified Domain Core (Zero-dependency modular package)
│   ├── package.json
│   └── src/
│       ├── index.ts                 # Export entry point
│       ├── theme/                   # Brand tokens
│       │   ├── colors.ts            # Terracotta and Slate Hex color palettes
│       │   ├── spacing.ts           # Spacing scale and border radius guides
│       │   └── typography.ts        # Dynamic device-specific editorial fonts
│       ├── types/
│       │   └── index.ts             # Strict TypeScript domain interfaces (Artwork, Order, User, Review)
│       └── utils/
│           └── mockData.ts          # Authentic seed data (Tanjore Masterpiece, Madhubani Art, pricing grids)
│
├── apps/
│   ├── consumer-app/                # Consumer Side Application (Expo / TypeScript)
│   │   ├── package.json
│   │   ├── app.json                 # App identifiers (kalasetu-consumer)
│   │   ├── tsconfig.json
│   │   ├── App.tsx                  # App core loading context
│   │   └── src/
│   │       ├── components/          # Reusable custom UI controls (Button, Input, Badge)
│   │       ├── navigation/          # Custom state-driven stack router
│   │       ├── store/               # Zustand global state (Cart, User Auth, Placed Orders)
│   │       └── features/            # Domain-driven features
│   │           ├── auth/            # Phone number & Social login tabs
│   │           ├── explore/         # Home screen feed, search controls, circular categories
│   │           ├── details/         # Spec grids, collapsible about content, sticky CTAs
│   │           ├── cart/            # Swipeable summaries, steppers
│   │           ├── checkout/        # Shipping forms, Razorpay radio choices, loader overlay
│   │           └── orders/          # Track Order dynamic timeline steppers
│   │
│   └── artist-app/                  # Artist Mobile Application (Expo / TypeScript)
│       ├── package.json
│       ├── app.json                 # App identifiers (kalasetu-artist)
│       ├── tsconfig.json
│       ├── App.tsx                  # App core loading context
│       └── src/
│           ├── components/          # Standalone custom UI controls (Button, Input, Badge)
│           ├── navigation/          # Custom state-driven stack router
│           ├── store/               # Zustand global state (Auth, Portfolio uploads, Ledger payouts)
│           └── features/            # Domain-driven features
│               ├── auth/            # Sign in form
│               ├── dashboard/       # Namaste greeting header, Quick stats grid, Portfolio masonry
│               ├── portfolio/       # Media dashed frames, spec uploads, shipping switches
│               ├── orders/          # Sales filters (Pending, Transit, Completed), Dispatch triggers
│               ├── finance/         # Financial balance, payout requests, ledger commissions
│               ├── support/         # Support categories, multiline tickets
│               └── reviews/         # Star touch ratings, photos grids
```

---

## 🛠️ Technology Decisions & Strengths

1. **Domain-Driven Design (DDD):** Rather than flat folders containing hundreds of technical files, screens are co-located with their feature contexts (e.g. `explore/`, `portfolio/`) in the `features/` directory. This makes the code extremely easy to scale.
2. **Unified Core Types & Tokens:** Standardizing UI tokens (`Colors`, `Spacing`, `Typography`) and types under `shared/` guarantees absolute visual consistency across both applications.
3. **Zustand State Engine:** Replaces legacy, boilerplate-heavy Redux with modular, lightning-fast state store actions. Adding an artwork as an artist instantly affects simulated marketplace feeds.
4. **State-Driven Stack Router:** Zero external dependency compile-independent navigation system. Guarantees 100% bug-free compilation in standard Metro/Expo bundles without native linker issues, while supporting full backtracking histories.

---

## 🚀 Running the Apps Locally

To run either of the mobile applications on your phone or local simulator:

1. **Navigate to the target app directory:**
   ```bash
   cd apps/consumer-app
   # or
   cd apps/artist-app
   ```
2. **Install local dependencies:**
   ```bash
   npm install
   ```
3. **Boot Expo CLI server:**
   ```bash
   npm run start
   ```
4. **Open the App:**
   * Scan the QR code displayed in the terminal using your phone's camera (with the free **Expo Go** app installed) to launch and test the application instantly!
   * Press `a` for Android Emulator or `i` for iOS Simulator.






python -m uvicorn main:app --reload --host 0.0.0.0 --port 8000
