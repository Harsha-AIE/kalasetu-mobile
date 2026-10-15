# KalaSetu — Mobile Apps & Backend

KalaSetu is India's marketplace for original artwork by Indian artists. This repository contains:

| Folder | What it is | Stack |
|---|---|---|
| `apps/consumer-app` | Buyer app: discover, cart, checkout, track orders | Expo SDK 54 · React Native 0.81 · TypeScript · Zustand |
| `apps/artist-app` | Artist app: portfolio, uploads, orders, earnings, support | same |
| `shared/` | Design tokens, domain types and the API client, used by both apps | TypeScript |
| `backend/` | REST API for both apps | FastAPI · MongoDB (Motor) · Cloudflare R2 |

The landing page and admin panel live in a separate repo: [TruvalAI/KalaSetu_WEB](https://github.com/TruvalAI/KalaSetu_WEB) (Next.js).

## 📚 Start here

| Document | Read it for |
|---|---|
| [`docs/INTERN_GUIDE.md`](docs/INTERN_GUIDE.md) | Product overview, full setup, how the code works, design rules, how to submit work |
| [`docs/TASKS.md`](docs/TASKS.md) | The current task list, with step-by-step instructions and acceptance checklists |
| [`docs/PRODUCT_SPEC.md`](docs/PRODUCT_SPEC.md) | The original product specification (business rules) |

## ⚡ Quick start

**Prerequisites:** Node 20+, Python 3.11, MongoDB (local or Atlas), and the Expo Go app on your phone.

```bash
# 1. JS dependencies (run at repo root — npm workspaces)
npm install

# 2. Backend
cd backend
python -m venv venv
venv\Scripts\activate            # macOS/Linux: source venv/bin/activate
pip install -r requirements.txt
copy .env.example .env           # macOS/Linux: cp .env.example .env — then set MONGODB_URL and JWT_SECRET_KEY
python seed.py
python -m uvicorn main:app --reload --host 0.0.0.0 --port 8000

# 3. An app (new terminal)
cd apps/consumer-app             # or apps/artist-app
npm run start                    # scan the QR code with Expo Go (same Wi-Fi as your laptop)
```

- API docs are at http://localhost:8000/docs.
- To log in, create an account with **Sign up**. The seeded demo users have no password.
- Image uploads go to Cloudflare R2 when its credentials are set in `backend/.env`. Without them, uploads are saved to `backend/uploads/` and served at `http://<your-ip>:8000/uploads/...`. That folder is git-ignored and meant for development only.

## 🎨 Brand

| Role | Colour |
|---|---|
| Primary | Terracotta `#E28E34` |
| Secondary | Slate `#1C1B1F` |
| Background | Warm off-white `#FBF9F6` |
| Surface | White |

- Titles use a serif font and body text a sans-serif.
- All tokens are in `shared/src/theme/`. Always use them instead of raw hex values.

## 🚫 Never commit

`backend/.env`, any API keys or passwords, `venv/`, `node_modules/`, `__pycache__/`. These are already in `.gitignore`.

---

*Prepared by Srish AI Coding Agent · For any queries, contact itsme@srish.site*
