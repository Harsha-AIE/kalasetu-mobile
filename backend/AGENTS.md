# AGENTS.md: KalaSetu backend

FastAPI + MongoDB (Motor) API for the KalaSetu consumer app, artist app, website and admin panel. Read the repo-root `AGENTS.md` too.

## Start here
- `../docs/API_CONTRACT.md` lists every endpoint with its auth and request/response shapes. **If you change a route or a shape, update the contract, `../shared/src/types/api.ts` and `../shared/src/mocks` in the same change.** The web repo keeps its own copy of the types in `lib/api/types.ts`.
- `../docs/WORK_REPORT_2026-10-25.md` has the current status and what's left.
- Swagger UI runs at `http://localhost:8000/docs` while the server is up.

## Run locally
```bash
docker compose up -d mongo                # MongoDB 7 on localhost:27017
python -m venv venv
venv\Scripts\pip install -r requirements.txt
cp .env.example .env                      # set JWT_SECRET_KEY at least
venv\Scripts\python seed.py --reset       # wipe and load the demo data
venv\Scripts\python -m uvicorn main:app --reload --host 0.0.0.0 --port 8000
python -c "import main"                   # minimum check before you push
```
- Run everything from `backend/`, because `main.py` lives here.
- `--host 0.0.0.0` lets phones on the same Wi-Fi reach the API.
- `docker compose up` (without `mongo`) also runs the API in a container.

**`seed.py` flags:** `--reset`, `--base-url`, `--fixed-dates`, `--strict-sold`. By default, dates are shifted so the demo data looks current.

**Demo logins** (OTP always `123456` in test mode)

| Role | Login |
|---|---|
| Buyer | +919876500001 |
| Verified artist | +919876500101 |
| Unverified artist | +919876500105 |
| Admins | anita@, farhan@, divya@, suresh@ or kiran@kalasetuco.com, password `123456` |

## Key env vars (`.env.example`)
- `ENV=dev` enables the `/api/v1/dev/*` ops shortcuts (for example, moving an order forward). Never enable them in production.
- **OTP:**
  - `OTP_MODE=test` accepts `123456` for any number and sends nothing.
  - `OTP_MODE=combirds` sends a real SMS and needs `COMBIRDS_API_KEY`, `COMBIRDS_SENDER_ID` and `COMBIRDS_TEMPLATE_ID` (DLT-approved).
- **Payments:**
  - `RAZORPAY_MODE=mock` (the default) simulates create-order and verify.
  - `RAZORPAY_MODE=live` needs `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` and `RAZORPAY_WEBHOOK_SECRET`.
- **Images:** saved to local `uploads/` by default; set `R2_*` to use Cloudflare R2. `PUBLIC_BASE_URL` builds the absolute image URLs.
- **Secrets** (`.env`, keys) never go into git, and never into the apps.

## Layout
```
main.py                 app factory, lifespan (indexes, settings, bootstrap admin, background jobs), CORS
app/core/               config, database (indexes), security (JWT, hashing), errors, permissions (admin RBAC), storage
app/api/deps.py         current-user / current-admin dependencies, require_permission(Perm.x)
app/api/v1/api.py       mounts every router under /api/v1
app/api/v1/
  auth.py, me.py        phone + OTP login, refresh, logout, profile (shared by consumer and artist)
  consumer/             orders, payments, reviews, shelf, wishlist
  artist/               artworks, orders, reviews, story, verification, wallet
  admin/                auth, dashboard, orders, artworks, artists, buyers, escrow, support, content, waitlist, roles
  public/               catalog (artworks, artists, categories), site (waitlist, help, order lookup), webhooks
  dev/                  ops shortcuts (ENV=dev only)
  settings.py, storage.py, support.py
app/schemas/            Pydantic request/response models (match API_CONTRACT.md)
app/services/           all business logic; routers stay thin
app/models/base.py      serialize(), utcnow(), to_object_id(), safe_regex(), slugify()
seed.py / services/seed_data.py   demo data
```

## Conventions (follow these exactly)
- **Routers are thin.** Logic goes in `app/services/*`.
- **Money:**
  - Store money as **integer rupees**.
  - **All money math lives in `app/services/money.py`**: commission, GST, shipping and payout amounts. Never calculate money anywhere else.
- **Settings:**
  - Every business number is a **setting**, read with `get_settings(db)` from `app/services/settings.py`, never hardcoded.
  - That covers: commission %, GST %, commission GST %, shipping fees, hold days and the damage window.
  - Admins change them in the web admin's Settings screen.
- **Responses:** pass documents through `serialize()` (it turns `_id` into `id`). Never return raw Mongo documents.
- **Dates:** store them as UTC `datetime` with `utcnow()`, never as display strings.
- **Errors:** raise the helpers in `app/core/errors.py` (`bad_request`, `not_found`, `forbidden`, `conflict`…). Every error reaches the client as `{"error": {"code", "message", "details?"}}`, and the apps rely on `code`.
- **Admin routes:** guard them with `Depends(require_permission(Perm.<x>))`. Roles and their permissions live in `app/core/permissions.py` (super, support, sales, marketing, operations).
- **Audit:** call `audit()` from `app/services/audit.py` on **every** admin or ops change.
- **IDs:** human-readable codes come from `app/services/ids.py`, such as order and ticket numbers.
- **Search:** use `safe_regex()` for user-typed search text.
- **Background jobs** (`app/services/jobs.py`): release held earnings after the hold period, close damage windows, and so on. They run every `JOBS_INTERVAL_SECONDS`.

## Business rules
- **Pricing:**
  - The buyer price is the artist's price + 5% GST.
  - Shipping is either included in the price or added at checkout (₹450 small / ₹600 large; anything over 24 inches counts as large).
- **Commission:** 10% of the artwork price only. It is never taken on GST or shipping, and never twice.
- **Orders:** one line per original artwork, quantity 1. An artwork can't be sold twice.
- **Timeline:** `placed → pickup_scheduled → ready_for_pickup → in_transit → out_for_delivery → delivered → completed`, plus `damage_claim` and `cancelled`. Only operations staff move logistics statuses; the artist only marks `ready_for_pickup`, after the packing checklist.
- **Ledger:**
  - Earnings move `on_hold → available → requested → paid`, plus `frozen` (open damage claim) and `cancelled`.
  - The hold is 7 days after delivery, and the damage window is 48 hours.
  - Payouts need admin approval with a UTR.
- **Artwork status:**
  - `draft → pending_review → live`, plus `edit_required`, `rejected` and `sold`.
  - Artists can't set `live`; an admin approves the artwork.
  - Artists can't create artworks until all 5 verification checks pass.
- **Privacy:** artist-facing order views expose only the buyer's first name and city.

## Open questions for the client (don't change without a decision)
- Should GST stay added on top of the price (current behaviour), or be included in it?
- Invoice seller treatment.
- Is 18% GST charged on commission?
- Should damaged artworks be relisted?
