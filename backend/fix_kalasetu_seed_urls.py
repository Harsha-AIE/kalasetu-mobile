
"""
KalaSetu - Fix seeded image URLs for Expo Android.

Updates local seed-image URLs across MongoDB collections.

Usage:
    python fix_kalasetu_seed_urls.py --base-url http://10.241.250.207:8000
    python fix_kalasetu_seed_urls.py --base-url http://10.241.250.207:8000 --apply

Without --apply, only previews changes.
Does not reset, reseed, or delete database records.
"""

import argparse
import asyncio
import re
from urllib.parse import urlparse

from motor.motor_asyncio import AsyncIOMotorClient

from app.core.config import settings


COLLECTIONS = [
    "artworks",
    "users",
    "categories",
    "orders",
    "reviews",
    "banners",
    "damage_claims",
    "story_chapters",
    "support_tickets",
]

# Matches existing locally hosted seed-image URLs,
# including previous laptop IP addresses.
OLD_SEED_URL = re.compile(
    r"^http://(?:"
    r"localhost|127\.0\.0\.1|"
    r"10\.\d+\.\d+\.\d+|"
    r"192\.168\.\d+\.\d+|"
    r"172\.(?:1[6-9]|2\d|3[01])\.\d+\.\d+"
    r"):8000/uploads/seed/"
)


def fix_url(value, new_prefix):
    """Recursively replace seed URLs without changing other data."""

    if isinstance(value, dict):
        return {
            key: fix_url(item, new_prefix)
            for key, item in value.items()
        }

    if isinstance(value, list):
        return [
            fix_url(item, new_prefix)
            for item in value
        ]

    if isinstance(value, str):
        return OLD_SEED_URL.sub(
            lambda match: new_prefix,
            value,
            count=1,
        )

    return value


async def main():
    parser = argparse.ArgumentParser(
        description="Fix KalaSetu seed image URLs."
    )

    parser.add_argument(
        "--base-url",
        required=True,
        help="Backend URL reachable from the phone.",
    )

    parser.add_argument(
        "--apply",
        action="store_true",
        help="Apply changes. Default is preview only.",
    )

    args = parser.parse_args()

    base_url = args.base_url.rstrip("/")
    parsed = urlparse(base_url)

    if (
        parsed.scheme not in ("http", "https")
        or not parsed.hostname
        or parsed.path not in ("", "/")
        or parsed.query
        or parsed.fragment
    ):
        parser.error(
            "Use a backend origin such as "
            "http://10.241.250.207:8000"
        )

    new_prefix = f"{base_url}/uploads/seed/"

    print("=" * 55)
    print("KalaSetu Seed Image URL Fix")
    print("=" * 55)
    print("Database:", settings.MONGODB_DB_NAME)
    print("New image prefix:", new_prefix)
    print("Mode:", "APPLY" if args.apply else "DRY RUN")
    print()

    client = AsyncIOMotorClient(
        settings.MONGODB_URL,
        serverSelectionTimeoutMS=10000,
    )

    try:
        await client.admin.command("ping")
        db = client[settings.MONGODB_DB_NAME]

        total_changed = 0

        for collection_name in COLLECTIONS:
            collection = db[collection_name]
            changed_count = 0

            async for document in collection.find({}):
                updates = {}

                for key, value in document.items():
                    if key == "_id":
                        continue

                    updated_value = fix_url(
                        value,
                        new_prefix,
                    )

                    if updated_value != value:
                        updates[key] = updated_value

                if not updates:
                    continue

                changed_count += 1

                if args.apply:
                    await collection.update_one(
                        {"_id": document["_id"]},
                        {"$set": updates},
                    )

            total_changed += changed_count

            print(
                f"{collection_name}: "
                f"{changed_count} documents "
                f"{'updated' if args.apply else 'to update'}"
            )

        print()
        print("=" * 55)

        if args.apply:
            print("Completed successfully.")
            print("Documents updated:", total_changed)
        else:
            print("Preview completed.")
            print("Documents needing update:", total_changed)
            print("No database changes were made.")
            print("Run again with --apply to save.")

    finally:
        client.close()


if __name__ == "__main__":
    asyncio.run(main())
