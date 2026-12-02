"""Load the DATA.md sample data (design-concepts/v2/DATA.md) into MongoDB.

    venv\\Scripts\\python seed.py --reset                 # wipe the database named in .env and seed it
    venv\\Scripts\\python seed.py --reset --base-url http://192.168.1.20:8000   # image URLs phones can reach
    venv\\Scripts\\python seed.py --reset --fixed-dates   # keep DATA.md's literal dates (today = 16 Oct 2026)

Without --reset it refuses to touch a database that already has users.
Images are copied from design-concepts/assets (or --assets DIR) into the uploads folder.
The logic lives in app/services/seed_data.py; POST /api/v1/dev/seed runs the same code.
"""

import argparse
import asyncio
import sys
from pathlib import Path

from motor.motor_asyncio import AsyncIOMotorClient

from app.core.config import settings
from app.services.seed_data import DEMO_PASSWORD, DEMO_PHONES, OTP_CODE, run_seed


async def main() -> int:
    parser = argparse.ArgumentParser(description="Seed KalaSetu with the DATA.md sample data.")
    parser.add_argument("--reset", action="store_true", help="Delete every KalaSetu collection first (required when data exists).")
    parser.add_argument("--db", default=settings.MONGODB_DB_NAME, help=f"Database name (default {settings.MONGODB_DB_NAME}).")
    parser.add_argument("--mongo", default=settings.MONGODB_URL, help="MongoDB URL.")
    parser.add_argument("--base-url", default=None, help="Deprecated: seed images are now stored as relative /uploads/seed/... paths, resolved by each client against its own API URL.")
    parser.add_argument("--assets", type=Path, default=None, help="Folder with the design PNGs (default design-concepts/assets).")
    parser.add_argument("--fixed-dates", action="store_true", help="Use DATA.md dates as written instead of moving 'today' to now.")
    parser.add_argument("--strict-sold", action="store_true", help="Mark artworks that have orders as sold (the design keeps them live).")
    args = parser.parse_args()

    client = AsyncIOMotorClient(args.mongo, tz_aware=True, serverSelectionTimeoutMS=8000)
    try:
        await client.admin.command("ping")
    except Exception as exc:  # noqa: BLE001
        print(f"Cannot reach MongoDB at {args.mongo}: {exc}", file=sys.stderr)
        return 1
    db = client[args.db]
    summary = await run_seed(db, reset=args.reset, base_url=args.base_url, fixed_dates=args.fixed_dates, strict_sold=args.strict_sold, assets_dir=args.assets)
    client.close()
    print(summary)
    print()
    print(f"Database: {args.db}")
    print(f"Demo logins (OTP test mode: code {OTP_CODE} for any phone):")
    print(f"  Buyer  Meera Nair        {DEMO_PHONES['meera']}")
    print(f"  Artist Rajesh Kumar Jha  {DEMO_PHONES['rajesh']}")
    print(f"  Artist Lakshmi Devi      {DEMO_PHONES['lakshmi']}  (pending verification, 3 of 5)")
    print(f"Admins (password {DEMO_PASSWORD}): anita@ (super), farhan@ (support), divya@ (marketing), suresh@ (operations), kiran@ (sales) kalasetuco.com")
    return 0


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
