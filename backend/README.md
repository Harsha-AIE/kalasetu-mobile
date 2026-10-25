# KalaSetu API

FastAPI + MongoDB backend for the consumer app, artist app, website and admin panel.
Endpoint list and shapes: [`../docs/API_CONTRACT.md`](../docs/API_CONTRACT.md). Swagger: `http://localhost:8000/docs`.

## Run locally

Requires Docker Desktop and Python 3.12.

```bash
cd backend
cp .env.example .env                 # dev values work as-is; set JWT_SECRET_KEY for anything shared

# Option A: Mongo in Docker, API on the host (hot reload)
docker compose up -d mongo
py -3.12 -m venv venv
venv\Scripts\python -m pip install -r requirements.txt
venv\Scripts\python -m uvicorn main:app --reload --host 0.0.0.0 --port 8000

# Option B: everything in Docker
docker compose up -d --build
```

- `--host 0.0.0.0` lets phones on the same Wi-Fi reach the API.
- Health check: `GET http://localhost:8000/health`.
- On first start the API creates indexes, the default `settings` document and, when the
  `admins` collection is empty, a super admin from `ADMIN_BOOTSTRAP_EMAIL` / `ADMIN_BOOTSTRAP_PASSWORD`.
- Dev sign-in: `OTP_MODE=test` accepts the code `123456` for any phone number.
- Payments: `RAZORPAY_MODE=mock` simulates Razorpay until real keys are set.
- `docker compose down -v` wipes the database and uploads volumes.

## Sample data (DATA.md)

```bash
venv\Scripts\python seed.py --reset                                   # wipe the .env database and load DATA.md
venv\Scripts\python seed.py --reset --base-url http://192.168.1.20:8000   # image links that phones on the Wi-Fi can open
```

- The same code runs from `POST /api/v1/dev/seed` (ENV=dev). Without `--reset` it refuses to touch a database that has users.
- Images are copied from `design-concepts/assets` (or `--assets DIR`) into `uploads/seed/`. When the API runs in Docker,
  run the seed on the host with the same `uploads` folder, or call `/dev/seed` from inside the container with `--assets` mounted.
- Dates move so that DATA.md's "today" (Fri 16 Oct 2026) is the day you seed; `--fixed-dates` keeps the literal dates.
- Prices in DATA.md are the artist's price: buyers pay price + 5% GST + shipping (size rule: ₹450 up to 24 in, ₹600 larger).
- `--strict-sold` marks artworks that have orders as sold (by default the five marketplace pieces stay live, as in the design).
- The `demo_baseline` collection adds DATA.md's platform totals (64 verified artists, 128 live artworks, 41 October orders...)
  to the admin dashboard. Delete it to see raw figures.

Demo logins (OTP test mode accepts `123456` for any phone):

| Who | Login |
|---|---|
| Buyer Meera Nair | `+91 98765 00001` |
| Artist Rajesh Kumar Jha | `+91 98765 00101` |
| Artist Lakshmi Devi (pending verification, 3 of 5) | `+91 98765 00105` |
| Other buyers | Arjun `…00002`, Rohan `…00003`, Neha `…00004`, Kavya `…00005`, Sneha `…00006` |
| Other artists | Sunita `…00102`, Priya `…00103`, Amit `…00104` |
| Admins (password `123456`) | `anita@` super, `farhan@` support, `divya@` marketing, `suresh@` operations, `kiran@` sales (all `@kalasetuco.com`) |

Dev shortcuts for testers (ENV=dev, no auth): `GET /api/v1/dev/overview` lists what can be acted on; then e.g.
`POST /dev/orders/KS-9834/pickup`, `/dev/orders/KS-9834/advance`, `/dev/orders/KS-9834/deliver`, `/dev/ledger/KS-9834/release`,
`/dev/artworks/KS-A131/approve`, `/dev/artists/lakshmi-devi/verify`, `/dev/payouts/{id}/approve`, `/dev/tickets/SUP-2035/reply`.

## Layout

```text
main.py                  app factory: CORS, error handlers, routers, /uploads, startup tasks
app/core/                config (env), database (+ index list), security (JWT, bcrypt),
                         errors (one error format), permissions (admin roles)
app/models/base.py       serialize() (_id -> id), utcnow(), id helpers, safe_regex()
app/services/            money (all money math), settings, audit, storage, otp, sessions,
                         users, admins, ids (human codes), jobs, orders + ledger (lifecycle)
app/schemas/             Pydantic request/response models for the whole product
app/api/deps.py          auth dependencies, require_permission()
app/api/v1/              routers, mounted in api.py (owner noted at the top of each file)
```

## Rules

- Money is integer rupees and is calculated only in `app/services/money.py`.
- Dates are stored as UTC datetimes; use `utcnow()`.
- Return documents through `serialize()` or a schema; never hand-build ids.
- Admin and ops changes call `audit()`.
- Raise `AppError` (or the helpers in `app/core/errors.py`) instead of `HTTPException`.
- Business rules admins can change live in the `settings` collection, not in env vars.
