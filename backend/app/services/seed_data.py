"""DATA.md sample data (design-concepts/v2/DATA.md), loaded by seed.py and POST /dev/seed. Owner: BE-ADMIN.

What it writes, in the same shapes the routers write:
- settings, 8 art forms + 8 style categories, 5 admins, 6 buyers, 5 artists (4 verified, Lakshmi
  Devi pending 3/5) + 5 more applicants in the Verification Desk queue
- 10 artworks from DATA.md / the D4 design (5 live, 2 past sold works, 3 in review: one sane, two
  with price-sanity flags) + Lakshmi's 4 drafts + 3 past sold works behind the payout requests
- 7 DATA.md orders in their states (+3 past orders whose ledger entries form the 3 payout
  requests), one payment per order, Raksha Ledger entries, 2 paid payouts with UTR, 3 requested
- the KS-9744 damage claim, tickets SUP-2029..SUP-2041, 3 reviews, Rajesh's story, a wishlist
  price drop for Meera, 248 waitlist entries, banners, FAQs, audit samples
- a `demo_baseline` document so D1 shows DATA.md's platform totals (see admin_views.demo_baseline)

Prices: DATA.md prices are the artist's price. Buyers pay price + GST (5%) + shipping, where
shipping follows the size rule (Gopala in Gold 18x24 = ₹450, Raas Leela 30x22 = ₹600).

Dates: DATA.md's "today" is Fri 16 Oct 2026. By default every date is moved by whole days so that
"today" is the day you seed, which keeps holds, pickups and windows in the same state as the
design. `fixed_dates=True` keeps the literal DATA.md dates.

The five marketplace artworks stay live (as in the design) even though past orders reference
them; `strict_sold=True` marks every ordered artwork sold instead.
"""

import random
import secrets
import shutil
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Optional

from bson import ObjectId
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.core.config import settings as env
from app.core.database import INDEXES, ensure_indexes
from app.core.security import hash_password
from app.schemas.settings import PlatformSettings
from app.services.money import price_breakdown
from app.services.users import payout_method_view

IST = timezone(timedelta(hours=5, minutes=30))
UTC = timezone.utc
DATA_TODAY = date(2026, 10, 16)
DEMO_PASSWORD = "123456"
OTP_CODE = "123456"

DEMO_PHONES = {
    "meera": "+919876500001",
    "arjun": "+919876500002",
    "rohan": "+919876500003",
    "neha": "+919876500004",
    "kavya": "+919876500005",
    "sneha": "+919876500006",
    "rajesh": "+919876500101",
    "sunita": "+919876500102",
    "priya": "+919876500103",
    "amit": "+919876500104",
    "lakshmi": "+919876500105",
}

ASSET_NAMES = [
    "artist_amitav_ghosh.png", "artist_priya_lakshmi.png", "artist_rajesh_kumar.png", "artist_sunita_verma.png",
    "artwork_madhubani.png", "avatar_female.png", "avatar_male.png", "hero_background.png", "logo.png",
    "product_madhubani_tree.png", "product_pattachitra_mural.png", "product_tanjore_mural.png", "product_warli_mural.png",
]

COLLECTIONS = list(INDEXES.keys()) + ["settings", "counters", "demo_baseline", "rate_limits"]


# ---- helpers -------------------------------------------------------------------------------


class Clock:
    def __init__(self, fixed: bool) -> None:
        today = datetime.now(IST).date()
        self.shift = timedelta(days=0 if fixed else (today - DATA_TODAY).days)

    def at(self, month: int, day: int, hh: int = 12, mm: int = 0) -> datetime:
        return datetime(2026, month, day, hh, mm, tzinfo=IST).astimezone(UTC) + self.shift


def oid() -> ObjectId:
    return ObjectId()


def default_assets_dir() -> Optional[Path]:
    here = Path(__file__).resolve()
    for candidate in (here.parents[2] / "uploads" / "seed", here.parents[2] / "seed_assets", here.parents[4] / "design-concepts" / "assets", here.parents[5] / "design-concepts" / "assets"):
        if (candidate / "logo.png").exists():
            return candidate
    return None


def prepare_images(base_url: str, assets_dir: Optional[Path]) -> dict[str, str]:
    """Copy the design images into <uploads>/seed/ and make the derived crops. Returns name -> URL."""
    from PIL import Image, ImageDraw, ImageOps

    out_dir = env.upload_dir / "seed"
    out_dir.mkdir(parents=True, exist_ok=True)
    src = assets_dir or default_assets_dir()
    if src is None:
        raise RuntimeError("Design images not found. Pass --assets <dir with the PNGs from design-concepts/assets>.")
    for name in ASSET_NAMES:
        if (src / name).exists():
            source_file = src / name
            destination_file = out_dir / name

            if source_file.resolve() != destination_file.resolve():
                shutil.copyfile(source_file, destination_file)
    def derive(source: str, target: str, box: tuple[float, float, float, float], sepia: bool = False) -> None:
        path = out_dir / source
        if not path.exists() or (out_dir / target).exists():
            return
        with Image.open(path) as im:
            w, h = im.size
            crop = im.convert("RGB").crop((int(box[0] * w), int(box[1] * h), int(box[2] * w), int(box[3] * h))).resize((1024, 1024))
            if sepia:
                crop = ImageOps.colorize(ImageOps.grayscale(crop), "#3b2414", "#f3e3c3")
            crop.save(out_dir / target)

    for product in ("product_madhubani_tree", "artwork_madhubani", "product_warli_mural", "product_tanjore_mural", "product_pattachitra_mural"):
        derive(f"{product}.png", f"{product}_detail.png", (0.3, 0.3, 0.7, 0.7))
        derive(f"{product}.png", f"{product}_signature.png", (0.6, 0.6, 1.0, 1.0))
        derive(f"{product}.png", f"{product}_making.png", (0.15, 0.15, 0.85, 0.85), sepia=True)
        derive(f"{product}.png", f"{product}_crop.png", (0.1, 0.25, 0.6, 0.75))
        derive(f"{product}.png", f"{product}_crop2.png", (0.4, 0.05, 0.95, 0.6))
    doc = out_dir / "document_sample.png"
    if not doc.exists():
        img = Image.new("RGB", (1200, 800), "#F6EBD9")
        d = ImageDraw.Draw(img)
        d.rectangle((40, 40, 1160, 760), outline="#5A1E12", width=6)
        d.text((80, 90), "KalaSetu sample document (demo data)", fill="#5A1E12")
        img.save(doc)
    # Media URLs are stored relative to the API origin so the same seeded data
    # works on any host/IP. Clients resolve these against the API base URL they
    # already use (NEXT_PUBLIC_API_URL on web, EXPO_PUBLIC_API_URL on mobile).
    return {p.name: f"/uploads/seed/{p.name}" for p in out_dir.glob("*.png")}


def photos(img: dict[str, str], product: str, crop: Optional[str] = None) -> list[dict]:
    """The 4 photo roles BE-CATALOG requires: front, detail, signature, making_of."""
    front = f"{product}_{crop}.png" if crop else f"{product}.png"
    return [
        {"url": img[front], "role": "front", "width": 1024, "height": 1024, "caption": None},
        {"url": img[f"{product}_detail.png"], "role": "detail", "width": 1024, "height": 1024, "caption": "Close-up of the linework"},
        {"url": img[f"{product}_signature.png"], "role": "signature", "width": 1024, "height": 1024, "caption": "Signature"},
        {"url": img[f"{product}_making.png"], "role": "making_of", "width": 1024, "height": 1024, "caption": "In progress"},
    ]


def making_of(img: dict[str, str], product: str, days: tuple[int, int, int]) -> list[dict]:
    return [
        {"day": days[0], "label": f"Day {days[0]} · Sketch", "photoUrl": img[f"{product}_making.png"], "caption": "Outline drawn freehand"},
        {"day": days[1], "label": f"Day {days[1]} · Colour", "photoUrl": img[f"{product}_detail.png"], "caption": "Filling colour, one section at a time"},
        {"day": days[2], "label": f"Day {days[2]} · Finished", "photoUrl": img[f"{product}.png"], "caption": "Signed and dried"},
    ]


def checks(states: dict[str, str], when: datetime, details: Optional[dict] = None, doc_url: Optional[str] = None) -> dict:
    out = {}
    for key in ("id_proof", "bank", "art_sample", "address_proof", "video_call"):
        state = states.get(key, "pending")
        submitted = state in ("submitted", "verified", "rejected")
        out[key] = {
            "status": state,
            "documents": [{"url": doc_url, "name": f"{key}.png", "uploadedAt": when}] if submitted and doc_url and key != "video_call" else [],
            "details": (details or {}).get(key, {}),
            "note": None,
            "submittedAt": when if submitted else None,
            "verifiedAt": when + timedelta(days=2) if state == "verified" else None,
        }
    return out


def address(name: str, phone: str, line1: str, area: str, city: str, state: str, pincode: str) -> dict:
    return {"fullName": name, "phone": phone, "line1": line1, "line2": None, "area": area, "city": city, "state": state, "pincode": pincode}


# ---- main ----------------------------------------------------------------------------------


async def run_seed(
    db: AsyncIOMotorDatabase,
    reset: bool = True,
    base_url: Optional[str] = None,
    fixed_dates: bool = False,
    strict_sold: bool = False,
    assets_dir: Optional[Path] = None,
) -> str:
    # Without --reset, never overwrite a partially populated database.
    # The old guard checked only users, so settings could still collide on _id="platform".
    if not reset:
        for name in COLLECTIONS:
            if await db[name].find_one({}, {"_id": 1}) is not None:
                return (
                    f"Database already has data in '{name}'; nothing seeded. "
                    "Use --reset only for a disposable development database."
                )

    # Validate/load assets before any destructive reset.
    clock = Clock(fixed_dates)
    T = clock.at
    img = prepare_images(base_url or env.PUBLIC_BASE_URL or "http://localhost:8000", assets_dir)

    if reset:
        for name in COLLECTIONS:
            await db[name].delete_many({})
    await ensure_indexes(db)
    s = PlatformSettings()
    now = T(10, 16, 9, 41)

    # ---- settings ------------------------------------------------------------------------
    await db.settings.insert_one({"_id": "platform", **s.model_dump(exclude={"updatedAt", "updatedBy"}), "updatedAt": T(10, 1, 10, 0), "updatedBy": "Anita Rao"})

    # ---- admins --------------------------------------------------------------------------
    pw = hash_password(DEMO_PASSWORD)
    admins = {}
    for key, name, role in (("anita", "Anita Rao", "super"), ("farhan", "Farhan Ali", "support"), ("divya", "Divya Menon", "marketing"),
                            ("suresh", "Suresh Kumar", "operations"), ("kiran", "Kiran Shah", "sales")):
        admins[key] = {"_id": oid(), "name": name, "email": f"{key}@kalasetuco.com", "role": role, "status": "active", "passwordHash": pw,
                       "createdAt": T(6, 1), "updatedAt": T(6, 1), "lastLoginAt": T(10, 16, 9, 0) if key == "anita" else T(10, 15, 10, 0)}
    await db.admins.insert_many(list(admins.values()))

    # ---- categories ----------------------------------------------------------------------
    forms = {}
    for i, (name, region, visible) in enumerate((("Madhubani", "Bihar", True), ("Warli", "Maharashtra", True), ("Tanjore", "Tamil Nadu", True),
                                                 ("Patachitra", "West Bengal and Odisha", True), ("Gond", "Madhya Pradesh", True),
                                                 ("Kalamkari", "Andhra Pradesh", True), ("Pichwai", "Rajasthan", True), ("Miniature", "Rajasthan", False))):
        forms[name] = {"_id": oid(), "kind": "art_form", "name": name, "slug": name.lower(), "region": region, "description": None,
                       "imageUrl": None, "order": i, "visible": visible, "createdAt": T(6, 1), "updatedAt": T(6, 1)}
    styles = {}
    for i, name in enumerate(("Nature and wildlife", "Devotional", "Folk narrative", "Mural", "Portraits", "Contemporary", "Abstract", "Scroll painting")):
        styles[name] = {"_id": oid(), "kind": "style", "name": name, "slug": name.lower().replace(" ", "-"), "region": None, "description": None,
                        "imageUrl": None, "order": i, "visible": True, "createdAt": T(6, 1), "updatedAt": T(6, 1)}
    form_images = {"Madhubani": "product_madhubani_tree.png", "Warli": "product_warli_mural.png", "Tanjore": "product_tanjore_mural.png", "Patachitra": "product_pattachitra_mural.png"}
    for name, file in form_images.items():
        forms[name]["imageUrl"] = img[file]
    await db.categories.insert_many(list(forms.values()) + list(styles.values()))

    # ---- buyers --------------------------------------------------------------------------
    buyer_rows = (
        ("meera", "Meera Nair", "meera.nair@gmail.com", "avatar_female.png", address("Meera Nair", DEMO_PHONES["meera"], "14, 3rd Cross", "Indiranagar", "Bengaluru", "Karnataka", "560038")),
        ("arjun", "Arjun Mehta", "arjun.mehta@gmail.com", "avatar_male.png", address("Arjun Mehta", DEMO_PHONES["arjun"], "B-702, Kumar Pebble Park", "Baner", "Pune", "Maharashtra", "411045")),
        ("rohan", "Rohan Das", "rohan.das@gmail.com", None, address("Rohan Das", DEMO_PHONES["rohan"], "22/1 Hindustan Park", "Gariahat", "Kolkata", "West Bengal", "700029")),
        ("neha", "Neha Singh", "neha.singh@gmail.com", None, address("Neha Singh", DEMO_PHONES["neha"], "5/118 Vipul Khand", "Gomti Nagar", "Lucknow", "Uttar Pradesh", "226010")),
        ("kavya", "Kavya Menon", "kavya.menon@gmail.com", None, address("Kavya Menon", DEMO_PHONES["kavya"], "41/2201 Pallimukku Road", "Kadavanthra", "Kochi", "Kerala", "682020")),
        ("sneha", "Sneha Patil", "sneha.patil@gmail.com", None, address("Sneha Patil", DEMO_PHONES["sneha"], "9, Sea Breeze CHS, Carter Road", "Bandra West", "Mumbai", "Maharashtra", "400050")),
    )
    buyers = {}
    for i, (key, name, email, avatar, addr) in enumerate(buyer_rows):
        buyers[key] = {
            "_id": oid(), "phone": DEMO_PHONES[key], "role": "consumer", "name": name, "email": email,
            "avatarUrl": img.get(avatar) if avatar else None, "city": addr["city"], "state": addr["state"], "appLanguage": "en",
            "status": "active", "passwordHash": None, "addresses": [{"id": secrets.token_hex(8), "label": "Home", **addr, "isDefault": True}],
            "createdAt": T(7, 10 + i), "updatedAt": T(7, 10 + i), "lastLoginAt": T(10, 15),
        }
    await db.users.insert_many(list(buyers.values()))

    # ---- artists -------------------------------------------------------------------------
    def method(kind: str, bank: Optional[str] = None, acct: Optional[str] = None, ifsc: Optional[str] = None, holder: Optional[str] = None, upi: Optional[str] = None, default: bool = False) -> dict:
        return {"id": secrets.token_hex(8), "type": kind, "bankName": bank, "accountNumber": acct, "ifsc": ifsc, "accountHolder": holder,
                "upiId": upi, "verified": True, "isDefault": default}

    def artist(key: str, name: str, form: str, style: Optional[str], village: str, district: str, state: str, since: int, langs: list[str],
               stats: dict, avatar: Optional[str], methods: list[dict], verification: dict, bio: str, quote: Optional[str] = None,
               lineage: Optional[str] = None, guru: Optional[str] = None, style_ids: tuple[str, ...] = (), created: Optional[datetime] = None, phone: Optional[str] = None) -> dict:
        return {
            "_id": oid(), "phone": phone or DEMO_PHONES[key], "role": "artist", "name": name, "email": f"{key}.artist@kalasetu.demo",
            "avatarUrl": img.get(avatar) if avatar else None, "city": district, "state": state, "appLanguage": "en", "status": "active",
            "passwordHash": None, "createdAt": created or T(6, 15), "updatedAt": created or T(6, 15), "lastLoginAt": T(10, 15),
            "artistProfile": {
                "slug": "-".join(name.lower().replace(".", "").split()), "artFormId": str(forms[form]["_id"]) if form in forms else None, "artForm": form,
                "artFormStyle": style, "styleCategoryIds": [str(styles[x]["_id"]) for x in style_ids], "village": village, "district": district,
                "state": state, "lineage": lineage, "guruName": guru, "practisingSince": since, "languages": langs, "bio": bio, "quote": quote,
                "coverUrl": None, "verification": verification, "payoutMethods": methods,
                "stats": {"works": 0, "liveWorks": 0, "sold": 0, "rating": 0, "reviewCount": 0, **stats},
                "featured": False, "sponsored": False, "sponsoredUntil": None,
            },
        }

    def verified(at: datetime, details: Optional[dict] = None) -> dict:
        return {"status": "verified", "checks": checks({k: "verified" for k in ("id_proof", "bank", "art_sample", "address_proof", "video_call")}, at, details, img["document_sample.png"]),
                "verifiedAt": at + timedelta(days=3), "infoRequest": None, "rejectReason": None}

    rajesh_bank = method("bank", "SBI", "30128844417", "SBIN0003021", "Rajesh Kumar Jha", default=True)
    artists = {
        "rajesh": artist("rajesh", "Rajesh Kumar Jha", "Madhubani", "Bharni style", "Ranti", "Madhubani", "Bihar", 1998, ["Maithili", "Hindi"],
                         {"works": 18, "sold": 14, "rating": 4.8, "reviewCount": 36}, "artist_rajesh_kumar.png",
                         [rajesh_bank, method("upi", upi="rajesh.jha@okaxis")], verified(T(6, 18), {"id_proof": {"idType": "aadhaar", "last4": "3381"}}),
                         "Rajesh paints in the Bharni style of Ranti, filling bold outlines with natural colours he grinds himself. He learnt by watching his mother paint the walls of their home for festivals.",
                         "Every tree I paint is the one my mother drew on our wall.", "Ranti Bharni tradition", "His mother", ("Nature and wildlife", "Folk narrative")),
        "sunita": artist("sunita", "Sunita Mashe", "Warli", None, "Ganjad", "Palghar", "Maharashtra", 2004, ["Marathi", "Hindi"],
                         {"works": 11, "sold": 9, "rating": 4.9, "reviewCount": 21}, "artist_sunita_verma.png",
                         [method("bank", "Bank of Maharashtra", "60217737730", "MAHB0001234", "Sunita Mashe", default=True)], verified(T(6, 20)),
                         "Sunita paints Warli scenes of harvest, dance and village life in rice-paste white on geru-red cloth, as the women of Ganjad have done for generations.",
                         None, None, None, ("Folk narrative", "Mural")),
        "priya": artist("priya", "Priya Lakshmi", "Tanjore", None, "Thanjavur", "Thanjavur", "Tamil Nadu", 2008, ["Tamil", "English"],
                        {"works": 9, "sold": 6, "rating": 4.7, "reviewCount": 15}, "artist_priya_lakshmi.png",
                        [method("upi", upi="priya@okicici", default=True)], verified(T(6, 22)),
                        "Priya makes Tanjore paintings on teak board with 22-carat gold foil, gesso relief and stones, finishing each piece over several weeks.",
                        None, None, None, ("Devotional",)),
        "amit": artist("amit", "Amit Chitrakar", "Patachitra", "Bengal Patachitra (scroll painting)", "Naya", "Paschim Medinipur", "West Bengal", 1990, ["Bengali", "Hindi"],
                       {"works": 24, "sold": 19, "rating": 4.9, "reviewCount": 40}, "artist_amitav_ghosh.png",
                       [method("bank", "SBI", "32019972041", "SBIN0007654", "Amit Chitrakar", default=True)], verified(T(6, 12)),
                       "Amit is a patua from Naya village in Pingla. He paints and sings scrolls that tell the epics, folk tales and the news of the day.",
                       None, None, None, ("Scroll painting", "Folk narrative")),
        "lakshmi": artist("lakshmi", "Lakshmi Devi", "Gond", None, "Patangarh", "Dindori", "Madhya Pradesh", 2011, ["Hindi", "Gondi"],
                          {"works": 4}, None, [method("bank", "Bank of India", "84501112290", "BKID0008450", "Lakshmi Devi", default=True) | {"verified": False}],
                          {"status": "in_progress", "checks": checks({"id_proof": "verified", "bank": "verified", "art_sample": "verified"}, T(10, 11, 11, 0),
                                                                      {"id_proof": {"idType": "aadhaar", "last4": "6120"}, "bank": {"pennyDrop": "passed"}}, img["document_sample.png"]),
                           "verifiedAt": None, "infoRequest": None, "rejectReason": None},
                          "Lakshmi paints Gond trees, fish and deer in dots and dashes, the way the Pardhan Gond artists of Patangarh do.", created=T(10, 9)),
    }
    queue = (
        ("Karthik S", "Tanjore", "Kumbakonam", "Thanjavur", "Tamil Nadu", 1, T(10, 13, 10, 0), "+919876500201"),
        ("Vikram Iyer", "Kalamkari", "Kochi", "Ernakulam", "Kerala", 2, T(10, 12, 15, 0), "+919876500202"),
        ("Rekha Soni", "Pichwai", "Nathdwara", "Rajsamand", "Rajasthan", 2, T(10, 13, 16, 0), "+919876500203"),
        ("Gopal Das", "Patachitra", "Raghurajpur", "Puri", "Odisha", 1, T(10, 14, 11, 0), "+919876500204"),
        ("Manju Bai", "Warli", "Jawhar", "Palghar", "Maharashtra", 4, T(10, 12, 9, 30), "+919876500205"),
    )
    order_keys = ("id_proof", "bank", "art_sample", "address_proof", "video_call")
    for name, form, village, district, state, done, when, phone in queue:
        states = {k: "verified" for k in order_keys[:done]}
        if done < 5:
            states[order_keys[done]] = "submitted"
        key = name.split()[0].lower()
        artists[key] = artist(key, name, form, None, village, district, state, 2012, ["Hindi"], {}, None, [],
                              {"status": "in_progress", "checks": checks(states, when, None, img["document_sample.png"]), "verifiedAt": None, "infoRequest": None, "rejectReason": None},
                              f"{name} paints {form} from {village}, {state}.", created=when - timedelta(days=1), phone=phone)
        artists[key]["email"] = None
    await db.users.insert_many(list(artists.values()))

    # ---- artworks ------------------------------------------------------------------------
    def artwork(code: str, slug: str, title: str, key: str, form: str, style: Optional[str], medium: str, materials: str, w: float, h: float,
                price: Optional[int], ship: str, status: str, pics: list[dict], created: datetime, **extra: Any) -> dict:
        a = artists[key]
        return {
            "_id": oid(), "code": code, "slug": slug, "title": title, "description": extra.pop("description", None), "tagline": extra.pop("tagline", None),
            "artistId": str(a["_id"]), "artistName": a["name"], "artistSlug": a["artistProfile"]["slug"],
            "artFormId": str(forms[form]["_id"]), "artForm": form, "artFormStyle": a["artistProfile"].get("artFormStyle"),
            "styleCategoryId": str(styles[style]["_id"]) if style else None, "styleCategory": style,
            "medium": medium, "materials": materials, "widthIn": w, "heightIn": h, "price": price, "previousPrice": None, "priceDroppedAt": None,
            "shippingMode": ship, "photos": pics, "makingOf": extra.pop("makingOf", []), "quote": extra.pop("quote", None), "status": status,
            "reviewNote": None, "featured": False, "featuredScore": 0, "sponsored": False, "sponsoredUntil": None,
            "certificateId": extra.pop("certificateId", None), "views": extra.pop("views", 0), "saves": extra.pop("saves", 0),
            "createdAt": created, "updatedAt": created, "submittedAt": created + timedelta(hours=2) if status != "draft" else None,
            "publishedAt": created + timedelta(days=1) if status in ("live", "sold") else None, "soldAt": None, **extra,
        }

    P = "product_madhubani_tree"
    arts = {
        "tree": artwork("KS-A101", "tree-of-life", "Tree of Life", "rajesh", "Madhubani", "Nature and wildlife", "natural_pigments", "Natural pigments on handmade paper",
                        22, 30, 15000, "included", "live", photos(img, P), T(8, 20), certificateId="KS-AC-2026-04417", views=412, saves=37, featured=True, featuredScore=96,
                        tagline="Painted over 3 weeks in Ranti", makingOf=making_of(img, P, (1, 9, 21)),
                        description="A Bharni-style tree of life, its branches full of birds, fish and flowers, filled with colours Rajesh grinds from flowers, leaves and soot.",
                        quote="My mother drew this tree on our wall when I was a boy."),
        "peacock": artwork("KS-A102", "peacock-tree", "Peacock Tree", "rajesh", "Madhubani", "Nature and wildlife", "natural_pigments", "Natural pigments on handmade paper",
                           18, 24, 9800, "included", "live", photos(img, "artwork_madhubani"), T(8, 28), certificateId="KS-AC-2026-04402", views=288, saves=24,
                           previousPrice=10500, priceDroppedAt=T(10, 10, 11, 0), tagline="Two peacocks under a flowering tree", makingOf=making_of(img, "artwork_madhubani", (1, 6, 14)),
                           description="Two peacocks face each other under a flowering tree, a symbol of love in Mithila painting."),
        "harvest": artwork("KS-A103", "harvest-dance", "Harvest Dance", "sunita", "Warli", "Folk narrative", "other", "Rice-paste white on geru-red cloth",
                           24, 36, 12500, "included", "live", photos(img, "product_warli_mural"), T(8, 25), certificateId="KS-AC-2026-04405", views=301, saves=29, featured=True, featuredScore=91,
                           tagline="The tarpa dance after the harvest", makingOf=making_of(img, "product_warli_mural", (1, 5, 11)),
                           description="Villagers dance in a spiral around the tarpa player after the rice harvest."),
        "gopala": artwork("KS-A104", "gopala-in-gold", "Gopala in Gold", "priya", "Tanjore", "Devotional", "other", "22-carat gold foil, gesso and stones on teak board, framed",
                          18, 24, 24000, "at_checkout", "live", photos(img, "product_tanjore_mural"), T(8, 22), certificateId="KS-AC-2026-04403", views=356, saves=31,
                          tagline="Gold leaf that catches the evening light", makingOf=making_of(img, "product_tanjore_mural", (1, 12, 26)),
                          description="Baby Krishna as Gopala, in raised gesso and 22-carat gold foil, set with stones on a teak board."),
        "raas": artwork("KS-A105", "raas-leela", "Raas Leela", "amit", "Patachitra", "Scroll painting", "natural_pigments", "Natural pigments on cloth-backed paper",
                        30, 22, 18500, "at_checkout", "live", photos(img, "product_pattachitra_mural"), T(8, 18), certificateId="KS-AC-2026-04401", views=377, saves=33, sponsored=True,
                        sponsoredUntil=T(11, 15), tagline="Krishna's dance with the gopis, in scroll panels", makingOf=making_of(img, "product_pattachitra_mural", (1, 8, 19)),
                        description="Krishna dances with the gopis across the panels of a Bengal scroll, painted in natural pigments."),
        "fish": artwork("KS-A088", "bharni-fish-pair", "Bharni Fish Pair", "rajesh", "Madhubani", "Nature and wildlife", "natural_pigments", "Natural pigments on handmade paper",
                        14, 20, 7200, "included", "sold", photos(img, "artwork_madhubani", "crop"), T(8, 2), certificateId="KS-AC-2026-04398", soldAt=T(9, 26, 18, 0)),
        "wedding": artwork("KS-A079", "mithila-wedding", "Mithila Wedding", "rajesh", "Madhubani", "Folk narrative", "natural_pigments", "Natural pigments on handmade paper",
                           20, 28, 11000, "included", "sold", photos(img, "artwork_madhubani", "crop2"), T(7, 20), certificateId="KS-AC-2026-04391", soldAt=T(9, 8, 12, 0)),
        "sunwheel": artwork("KS-A131", "sun-wheel", "Sun Wheel", "sunita", "Warli", "Folk narrative", "other", "Rice-paste white on geru-red cloth",
                            18, 18, 6200, "included", "pending_review", photos(img, "product_warli_mural", "crop"), T(10, 15, 9, 0), description="A circle of dancers turning like the sun."),
        "ganesha": artwork("KS-A127", "ganesha-scroll", "Ganesha Scroll", "amit", "Patachitra", "Scroll painting", "natural_pigments", "Natural pigments on cloth-backed paper",
                           24, 36, 185000, "at_checkout", "pending_review", photos(img, "product_pattachitra_mural", "crop"), T(10, 14, 12, 0)),
        "smallfish": artwork("KS-A133", "small-fish-pair", "Small Fish Pair", "rajesh", "Madhubani", "Nature and wildlife", "natural_pigments", "Natural pigments on handmade paper",
                             12, 16, 800, "included", "pending_review", photos(img, "artwork_madhubani", "crop"), T(10, 15, 16, 0)),
        # Past sold works behind the three payout requests (D7).
        "manasa": artwork("KS-A061", "manasa-mangal-scroll", "Manasa Mangal Scroll", "amit", "Patachitra", "Scroll painting", "natural_pigments", "Natural pigments on cloth-backed paper",
                          20, 30, 18000, "included", "sold", photos(img, "product_pattachitra_mural", "crop2"), T(7, 25), certificateId="KS-AC-2026-04392", soldAt=T(9, 20, 11, 0)),
        "lotus": artwork("KS-A066", "lakshmi-on-lotus", "Lakshmi on Lotus", "priya", "Tanjore", "Devotional", "other", "22-carat gold foil and gesso on teak board",
                         15, 20, 15400, "included", "sold", photos(img, "product_tanjore_mural", "crop"), T(7, 28), certificateId="KS-AC-2026-04394", soldAt=T(9, 22, 15, 0)),
        "tarpa": artwork("KS-A070", "tarpa-circle", "Tarpa Circle", "sunita", "Warli", "Folk narrative", "other", "Rice-paste white on geru-red cloth",
                         16, 20, 9867, "included", "sold", photos(img, "product_warli_mural", "crop2"), T(8, 1), certificateId="KS-AC-2026-04396", soldAt=T(9, 23, 10, 0)),
    }
    for i, title in enumerate(("Tree Spirit", "Fish of the Narmada", "Deer at Dusk", "Peacock Song")):
        draft = artwork(f"KS-A14{i}", f"lakshmi-{title.lower().replace(' ', '-')}", title, "lakshmi", "Gond", "Nature and wildlife" if i != 1 else None,
                        "acrylic", "Acrylic on canvas", 18 if i % 2 else 24, 24 if i % 2 else 30, [6500, 5200, None, 7400][i], "included", "draft", [], T(10, 9 + i))
        arts[f"draft{i}"] = draft
    await db.artworks.insert_many(list(arts.values()))

    # ---- orders, payments, ledger ----------------------------------------------------------
    orders: dict[str, dict] = {}
    entries: dict[str, dict] = {}
    payments: list[dict] = []
    invoice_n = 0

    def ev(status: str, at: datetime, note: Optional[str] = None, by: str = "KalaSetu") -> dict:
        return {"status": status, "at": at, "note": note, "by": by}

    def make_order(key: str, code: str, art_key: str, buyer_key: str, status: str, placed: datetime, timeline: list[dict], method_: str = "upi", **extra: Any) -> dict:
        nonlocal invoice_n
        art, buyer = arts[art_key], buyers[buyer_key]
        artist_doc = next(a for a in artists.values() if str(a["_id"]) == art["artistId"])
        breakdown = price_breakdown(art["price"], art["shippingMode"], art["widthIn"], art["heightIn"], s).model_dump()
        addr = buyer["addresses"][0]
        shipping = {k: addr[k] for k in ("fullName", "phone", "line1", "line2", "area", "city", "state", "pincode")}
        pay_id = oid()
        payments.append({
            "_id": pay_id, "buyerId": str(buyer["_id"]), "buyerName": buyer["name"], "buyerFirstName": buyer["name"].split()[0], "buyerCity": addr["city"],
            "buyerPhone": buyer["phone"], "artworkIds": [str(art["_id"])], "lines": [{"artworkId": str(art["_id"]), "artworkCode": art["code"], "breakdown": breakdown}],
            "orderIds": [], "amount": breakdown["total"], "currency": "INR", "provider": "mock", "providerOrderId": f"mock_order_{secrets.token_hex(6)}",
            "providerPaymentId": f"mock_pay_{secrets.token_hex(6)}", "method": method_, "status": "paid", "refundedAmount": 0, "refundedLines": [], "refunds": [],
            "shippingAddress": shipping, "paidAt": placed, "paidVia": "seed", "createdAt": placed - timedelta(minutes=3), "updatedAt": placed, "ordersCreatedAt": placed,
        })
        invoice_n += 1
        o = {
            "_id": oid(), "code": code, "status": status, "artworkId": str(art["_id"]),
            "artwork": {"id": str(art["_id"]), "code": art["code"], "slug": art["slug"], "title": art["title"], "imageUrl": art["photos"][0]["url"],
                        "widthIn": art["widthIn"], "heightIn": art["heightIn"], "artForm": art["artForm"]},
            "artistId": art["artistId"], "artistName": art["artistName"],
            "artistPlace": ", ".join(x for x in (artist_doc["artistProfile"]["village"], artist_doc["artistProfile"]["state"]) if x),
            "buyerId": str(buyer["_id"]), "buyerName": buyer["name"], "buyerFirstName": buyer["name"].split()[0], "buyerCity": addr["city"], "buyerPhone": buyer["phone"],
            "shippingAddress": shipping, "pricing": breakdown, "paymentId": str(pay_id),
            "payment": {"paymentId": str(pay_id), "method": method_, "provider": "mock", "providerPaymentId": payments[-1]["providerPaymentId"], "status": "paid", "paidAt": placed},
            "pickup": {}, "packing": {"dry": False, "signedAndStickered": False, "wrappedFlat": False, "photosTaken": False, "photoUrls": []},
            "timeline": [ev("placed", placed, f"Paid ₹{breakdown['total']:,} by {method_.upper()}", "System")] + timeline,
            "expectedDeliveryAt": placed + timedelta(days=7), "deliveredAt": None, "damageWindowEndsAt": None, "completedAt": None, "cancelledAt": None,
            "cancelReason": None, "refundedAmount": 0, "claimId": None, "certificateId": art.get("certificateId"),
            "invoiceNumber": f"KSI-2026-{invoice_n:06d}", "createdAt": placed, "updatedAt": placed, **extra,
        }
        payments[-1]["orderIds"] = [str(o["_id"])]
        orders[key] = o
        return o

    def make_entry(key: str, state: str, phase: Optional[str], history: list[tuple[str, datetime, str, Optional[str]]], **extra: Any) -> dict:
        o = orders[key]
        p = o["pricing"]
        e = {
            "_id": oid(), "artistId": o["artistId"], "artistName": o["artistName"], "orderId": str(o["_id"]), "orderCode": o["code"],
            "artworkTitle": o["artwork"]["title"], "gross": p["price"], "buyerPaid": p["total"], "shippingFee": p["shippingFee"],
            "commissionPercent": p["commissionPercent"], "commission": p["commission"], "amount": p["artistNet"], "state": state, "phase": phase,
            "deliveredAt": o.get("deliveredAt"), "holdUntil": (o["deliveredAt"] + timedelta(days=s.payoutHoldDays)) if o.get("deliveredAt") else None,
            "availableAt": None, "payoutId": None, "paidAt": None, "utr": None, "frozenByClaimId": None,
            "history": [{"state": st, "at": at, "by": by, "note": note} for st, at, by, note in history],
            "createdAt": o["createdAt"], "updatedAt": history[-1][1], **extra,
        }
        entries[key] = e
        return e

    def pickup(start: datetime, code_: str, collected: Optional[datetime] = None) -> dict:
        return {"windowStart": start, "windowEnd": start + timedelta(hours=3), "code": code_, "partner": "Delhivery", "trackingId": f"DLV{secrets.randbelow(10**8):08d}", "collectedAt": collected}

    def packed(at: datetime, product: str) -> dict:
        return {"dry": True, "signedAndStickered": True, "wrappedFlat": True, "photosTaken": True,
                "photoUrls": [img[f"{product}.png"], img[f"{product}_detail.png"], img[f"{product}_signature.png"]], "completedAt": at}

    def delivered_flow(placed: datetime, pickup_at: datetime, collected: datetime, out: datetime, delivered: datetime, hub: str) -> list[dict]:
        return [
            ev("pickup_scheduled", placed + timedelta(hours=2), "Pickup booked with Delhivery"),
            ev("ready_for_pickup", pickup_at, "Packing checklist done", "Artist"),
            ev("in_transit", collected, "Collected by Delhivery, 3 pickup photos on file"),
            ev("in_transit", collected + (out - collected) / 2, f"Reached the {hub} hub"),
            ev("out_for_delivery", out, "Out for delivery"),
            ev("delivered", delivered, "Delivery confirmed by OTP"),
        ]

    # KS-9834: Peacock Tree, Arjun, placed today, awaiting pickup tomorrow.
    o = make_order("9834", "KS-9834", "peacock", "arjun", "pickup_scheduled", T(10, 16, 8, 12), [ev("pickup_scheduled", T(10, 16, 9, 5), "Pickup Sat 17 Oct, 10 am to 1 pm")],
                   pickup=pickup(T(10, 17, 10, 0), "4821"))
    o["expectedDeliveryAt"] = T(10, 22, 18, 0)
    make_entry("9834", "on_hold", "awaiting_delivery", [("on_hold", o["createdAt"], "System", "Payment received; held until delivery")])

    # KS-9823: Tree of Life, Meera, in transit, reached Bengaluru hub.
    o = make_order("9823", "KS-9823", "tree", "meera", "in_transit", T(10, 12, 10, 24), [
        ev("pickup_scheduled", T(10, 12, 12, 0), "Pickup Tue 13 Oct, 10 am to 1 pm"),
        ev("ready_for_pickup", T(10, 13, 8, 30), "Packing checklist done", "Rajesh Kumar Jha"),
        ev("in_transit", T(10, 13, 11, 15), "Collected by Delhivery"),
        ev("in_transit", T(10, 15, 18, 40), "Reached the Bengaluru hub"),
    ], pickup=pickup(T(10, 13, 10, 0), "7316", T(10, 13, 11, 15)), packing=packed(T(10, 13, 8, 30), P))
    o["expectedDeliveryAt"] = T(10, 17, 18, 0)
    make_entry("9823", "on_hold", "awaiting_delivery", [("on_hold", o["createdAt"], "System", "Payment received; held until delivery")])

    # KS-9811: Gopala in Gold, Arjun, delivered 9 Oct; on hold until today.
    placed = T(10, 2, 19, 5)
    o = make_order("9811", "KS-9811", "gopala", "arjun", "delivered", placed,
                   delivered_flow(placed, T(10, 4, 9, 0), T(10, 4, 12, 30), T(10, 9, 9, 0), T(10, 9, 18, 30), "Pune"),
                   method_="card", pickup=pickup(T(10, 4, 10, 0), "5590", T(10, 4, 12, 30)), packing=packed(T(10, 4, 9, 0), "product_tanjore_mural"))
    o.update(deliveredAt=T(10, 9, 18, 30), damageWindowEndsAt=T(10, 11, 18, 30), expectedDeliveryAt=T(10, 9, 18, 0))
    make_entry("9811", "on_hold", "hold_period", [("on_hold", placed, "System", "Payment received; held until delivery"), ("on_hold", T(10, 9, 18, 30), "System", "Delivered; 7-day hold")])

    # KS-9790: Raas Leela, Rohan, completed and paid 8 Oct.
    placed = T(9, 22, 13, 40)
    o = make_order("9790", "KS-9790", "raas", "rohan", "completed", placed,
                   delivered_flow(placed, T(9, 23, 9, 30), T(9, 23, 13, 0), T(9, 28, 9, 30), T(9, 28, 15, 10), "Kolkata") + [ev("completed", T(9, 30, 15, 10), "Damage window closed", "System")],
                   pickup=pickup(T(9, 23, 10, 0), "2087", T(9, 23, 13, 0)), packing=packed(T(9, 23, 9, 30), "product_pattachitra_mural"))
    o.update(deliveredAt=T(9, 28, 15, 10), damageWindowEndsAt=T(9, 30, 15, 10), completedAt=T(9, 30, 15, 10), expectedDeliveryAt=T(9, 29, 18, 0))
    make_entry("9790", "paid", None, [("on_hold", placed, "System", "Payment received; held until delivery"), ("on_hold", T(9, 28, 15, 10), "System", "Delivered; 7-day hold"),
                                      ("available", T(10, 5, 15, 10), "System", "Hold period over"), ("requested", T(10, 6, 10, 0), "Amit Chitrakar", "Payout requested"),
                                      ("paid", T(10, 8, 16, 12), "Anita Rao", "UTR 6281 0039 8812")],
               availableAt=T(10, 5, 15, 10), paidAt=T(10, 8, 16, 12), utr="6281 0039 8812")

    # KS-9744: Harvest Dance, Neha, damage claim SUP-2041, frozen.
    placed = T(10, 4, 11, 20)
    o = make_order("9744", "KS-9744", "harvest", "neha", "damage_claim", placed,
                   [ev("pickup_scheduled", T(10, 4, 14, 0), "Pickup booked with Delhivery"), ev("ready_for_pickup", T(10, 6, 9, 0), "Packing checklist done", "Sunita Mashe"),
                    ev("in_transit", T(10, 6, 12, 0), "Collected by Delhivery, 3 pickup photos on file"), ev("in_transit", T(10, 8, 7, 30), "Hub scans on file"),
                    ev("out_for_delivery", T(10, 10, 9, 0), "Out for delivery"), ev("delivered", T(10, 10, 15, 20), "Delivery confirmed by OTP"),
                    ev("damage_claim", T(10, 11, 10, 41), "Damage reported: frame corner cracked", "Neha Singh")],
                   pickup=pickup(T(10, 6, 10, 0), "6402", T(10, 6, 12, 0)), packing=packed(T(10, 6, 9, 0), "product_warli_mural"))
    o.update(deliveredAt=T(10, 10, 15, 20), damageWindowEndsAt=T(10, 12, 15, 20), expectedDeliveryAt=T(10, 10, 18, 0))
    claim_id, ticket_2041 = oid(), oid()
    o["claimId"] = str(claim_id)
    make_entry("9744", "frozen", None, [("on_hold", placed, "System", "Payment received; held until delivery"), ("on_hold", T(10, 10, 15, 20), "System", "Delivered; 7-day hold"),
                                        ("frozen", T(10, 11, 11, 3), "Farhan Ali", "Damage claim SUP-2041")], frozenByClaimId=str(claim_id))

    # KS-9715: Bharni Fish Pair, Kavya, completed; available since 9 Oct.
    placed = T(9, 26, 17, 50)
    o = make_order("9715", "KS-9715", "fish", "kavya", "completed", placed,
                   delivered_flow(placed, T(9, 28, 9, 0), T(9, 28, 12, 0), T(10, 2, 9, 0), T(10, 2, 13, 0), "Kochi") + [ev("completed", T(10, 4, 13, 0), "Damage window closed", "System")],
                   pickup=pickup(T(9, 28, 10, 0), "1194", T(9, 28, 12, 0)), packing=packed(T(9, 28, 9, 0), "artwork_madhubani"))
    o.update(deliveredAt=T(10, 2, 13, 0), damageWindowEndsAt=T(10, 4, 13, 0), completedAt=T(10, 4, 13, 0), expectedDeliveryAt=T(10, 1, 18, 0))
    make_entry("9715", "available", None, [("on_hold", placed, "System", "Payment received; held until delivery"), ("on_hold", T(10, 2, 13, 0), "System", "Delivered; 7-day hold"),
                                           ("available", T(10, 9, 13, 0), "System", "Hold period over")], availableAt=T(10, 9, 13, 0))

    # KS-9688: Mithila Wedding, Sneha, completed; paid 28 Sep (UTR 6281 0044 1923).
    placed = T(9, 8, 11, 45)
    o = make_order("9688", "KS-9688", "wedding", "sneha", "completed", placed,
                   delivered_flow(placed, T(9, 9, 9, 0), T(9, 9, 12, 0), T(9, 14, 9, 0), T(9, 14, 12, 30), "Mumbai") + [ev("completed", T(9, 16, 12, 30), "Damage window closed", "System")],
                   pickup=pickup(T(9, 9, 10, 0), "8830", T(9, 9, 12, 0)), packing=packed(T(9, 9, 9, 0), "artwork_madhubani"))
    o.update(deliveredAt=T(9, 14, 12, 30), damageWindowEndsAt=T(9, 16, 12, 30), completedAt=T(9, 16, 12, 30), expectedDeliveryAt=T(9, 14, 18, 0))
    make_entry("9688", "paid", None, [("on_hold", placed, "System", "Payment received; held until delivery"), ("on_hold", T(9, 14, 12, 30), "System", "Delivered; 7-day hold"),
                                      ("available", T(9, 21, 12, 30), "System", "Hold period over"), ("requested", T(9, 25, 9, 0), "Rajesh Kumar Jha", "Payout requested"),
                                      ("paid", T(9, 28, 11, 0), "Anita Rao", "UTR 6281 0044 1923")],
               availableAt=T(9, 21, 12, 30), paidAt=T(9, 28, 11, 0), utr="6281 0044 1923")

    # Past orders behind the three payout requests (requested 14-15 Oct).
    for key, code, art_key, buyer_key, placed, hub, requested_at in (
        ("9652", "KS-9652", "manasa", "rohan", T(9, 20, 10, 30), "Kolkata", T(10, 14, 10, 5)),
        ("9661", "KS-9661", "lotus", "arjun", T(9, 22, 14, 10), "Pune", T(10, 14, 16, 40)),
        ("9667", "KS-9667", "tarpa", "neha", T(9, 23, 9, 15), "Lucknow", T(10, 15, 9, 20)),
    ):
        delivered = placed + timedelta(days=6)
        o = make_order(key, code, art_key, buyer_key, "completed", placed,
                       delivered_flow(placed, placed + timedelta(days=1), placed + timedelta(days=1, hours=3), delivered - timedelta(hours=5), delivered, hub)
                       + [ev("completed", delivered + timedelta(days=2), "Damage window closed", "System")],
                       pickup=pickup(placed + timedelta(days=1), f"{secrets.randbelow(10000):04d}", placed + timedelta(days=1, hours=3)))
        o.update(deliveredAt=delivered, damageWindowEndsAt=delivered + timedelta(days=2), completedAt=delivered + timedelta(days=2))
        artist_name = o["artistName"]
        make_entry(key, "requested", None, [("on_hold", placed, "System", "Payment received; held until delivery"), ("on_hold", delivered, "System", "Delivered; 7-day hold"),
                                            ("available", delivered + timedelta(days=7), "System", "Hold period over"), ("requested", requested_at, artist_name, "Payout requested")],
                   availableAt=delivered + timedelta(days=7), requestedAt=requested_at)

    if strict_sold:
        for key in ("9834", "9823", "9811", "9790", "9744"):
            o = orders[key]
            art = next(a for a in arts.values() if str(a["_id"]) == o["artworkId"])
            art.update(status="sold", soldAt=o["createdAt"], soldPaymentId=o["paymentId"], soldOrderId=str(o["_id"]))
            await db.artworks.update_one({"_id": art["_id"]}, {"$set": {"status": "sold", "soldAt": o["createdAt"], "soldPaymentId": o["paymentId"], "soldOrderId": str(o["_id"])}})
    for key in ("9715", "9688", "9652", "9661", "9667"):
        o = orders[key]
        await db.artworks.update_one({"_id": ObjectId(o["artworkId"])}, {"$set": {"soldPaymentId": o["paymentId"], "soldOrderId": str(o["_id"])}})

    await db.payments.insert_many(payments)
    await db.orders.insert_many(list(orders.values()))

    # ---- payouts -------------------------------------------------------------------------
    def methods_of(key: str) -> dict:
        m = next(x for x in artists[key]["artistProfile"]["payoutMethods"] if x.get("isDefault"))
        return m

    payouts = []

    def payout(artist_key: str, entry_keys: list[str], status: str, requested: datetime, utr: Optional[str] = None, decided: Optional[datetime] = None) -> dict:
        m = methods_of(artist_key)
        pid = oid()
        for k in entry_keys:
            entries[k]["payoutId"] = str(pid)
        doc = {"_id": pid, "artistId": str(artists[artist_key]["_id"]), "artistName": artists[artist_key]["name"],
               "amount": sum(entries[k]["amount"] for k in entry_keys), "entryIds": [str(entries[k]["_id"]) for k in entry_keys],
               "orderCodes": [entries[k]["orderCode"] for k in entry_keys], "methodId": m["id"], "method": payout_method_view(m).model_dump(),
               "status": status, "utr": utr, "requestedAt": requested, "decidedAt": decided, "decidedBy": "Anita Rao" if decided else None, "rejectReason": None}
        payouts.append(doc)
        return doc

    payout("rajesh", ["9688"], "paid", T(9, 25, 9, 0), "6281 0044 1923", T(9, 28, 11, 0))
    payout("amit", ["9790"], "paid", T(10, 6, 10, 0), "6281 0039 8812", T(10, 8, 16, 12))
    payout("amit", ["9652"], "requested", T(10, 14, 10, 5))
    payout("priya", ["9661"], "requested", T(10, 14, 16, 40))
    payout("sunita", ["9667"], "requested", T(10, 15, 9, 20))
    await db.payouts.insert_many(payouts)
    await db.ledger_entries.insert_many(list(entries.values()))

    # ---- damage claim + tickets ------------------------------------------------------------
    neha, harvest_order = buyers["neha"], orders["9744"]
    claim_photos = [img["product_warli_mural_signature.png"], img["product_warli_mural_detail.png"], img["product_warli_mural_crop.png"]]
    await db.damage_claims.insert_one({
        "_id": claim_id, "orderId": str(harvest_order["_id"]), "orderCode": "KS-9744", "ticketId": str(ticket_2041), "ticketCode": "SUP-2041",
        "buyerId": str(neha["_id"]), "buyerName": neha["name"], "artistId": harvest_order["artistId"], "artistName": harvest_order["artistName"],
        "artworkTitle": "Harvest Dance", "description": "Frame corner cracked. I opened the parcel the same day it arrived.", "photoUrls": claim_photos,
        "status": "open", "frozenAmount": entries["9744"]["amount"], "openedAt": T(10, 11, 10, 41), "hoursAfterDelivery": 19.4,
        "decidedAt": None, "decidedBy": None, "decisionNote": None, "refund": None,
    })

    def msg(author_type: str, name: str, body: str, at: datetime, attachments: Optional[list[str]] = None, internal: bool = False) -> dict:
        return {"id": secrets.token_hex(8), "authorType": author_type, "authorName": name, "body": body, "attachments": attachments or [], "internal": internal, "at": at}

    def ticket(code: str, requester: dict, rtype: str, category: str, subject: str, priority: str, created: datetime, messages: list[dict],
               order: Optional[dict] = None, owner: Optional[dict] = None, _id: Optional[ObjectId] = None, **extra: Any) -> dict:
        return {
            "_id": _id or oid(), "code": code, "requesterType": rtype, "requesterId": str(requester["_id"]), "requesterName": requester["name"],
            "requesterCity": requester.get("city"), "contactEmail": None, "category": category, "subject": subject,
            "orderId": str(order["_id"]) if order else None, "orderCode": order["code"] if order else None, "priority": priority, "status": "open",
            "assignedToId": str(owner["_id"]) if owner else None, "assignedToName": owner["name"] if owner else None, "claimId": None,
            "messages": messages, "lastMessageAt": messages[-1]["at"], "createdAt": created, "updatedAt": messages[-1]["at"], **extra,
        }

    farhan = admins["farhan"]
    tickets = [
        ticket("SUP-2041", neha, "consumer", "damage", "Damage claim on KS-9744", "urgent", T(10, 11, 10, 38), [
            msg("requester", "Neha Singh", "The frame corner is cracked. I opened the parcel the same day it arrived. Photos attached.", T(10, 11, 10, 38), claim_photos),
            msg("system", "KalaSetu", "Payout frozen: ₹11,250 · Farhan Ali", T(10, 11, 11, 3)),
            msg("support", "Farhan Ali", "Thank you, Neha. We are sorry it arrived damaged. Your photos are with our team, the payment is frozen, and we will confirm our decision within 2 working days.", T(10, 11, 11, 20)),
            msg("support", "Farhan Ali", "Pickup photos show the frame intact; checking the partner's hand-over scan.", T(10, 11, 11, 25), internal=True),
            msg("requester", "Neha Singh", "Thank you. Please let me know if you need the packaging photos too.", T(10, 12, 9, 5)),
        ], harvest_order, farhan, ticket_2041, claimId=str(claim_id), status="replied"),
        ticket("SUP-2038", artists["sunita"], "artist", "pickup_delay", "Pickup delay", "normal", T(10, 14, 12, 10), [
            msg("requester", "Sunita Mashe", "The pickup for my last order was moved twice. Can you confirm the new time?", T(10, 14, 12, 10)),
        ]),
        ticket("SUP-2035", artists["rajesh"], "artist", "payout", "Payout question", "normal", T(10, 13, 17, 30), [
            msg("requester", "Rajesh Kumar Jha", "When will the money for Tree of Life reach my account?", T(10, 13, 17, 30)),
        ]),
        ticket("SUP-2032", buyers["meera"], "consumer", "address_change", "Change delivery address", "normal", T(10, 12, 13, 5), [
            msg("requester", "Meera Nair", "Can the delivery come to my office instead? It is in Domlur, 2 km away.", T(10, 12, 13, 5)),
        ], orders["9823"]),
        ticket("SUP-2029", buyers["rohan"], "consumer", "certificate", "Certificate reprint", "low", T(10, 10, 19, 0), [
            msg("requester", "Rohan Das", "My certificate for Raas Leela got water marks while framing. Can I get a reprint?", T(10, 10, 19, 0)),
        ], orders["9790"]),
    ]
    await db.support_tickets.insert_many(tickets)

    # ---- reviews -------------------------------------------------------------------------
    def review(order_key: str, rating: int, comment: str, at: datetime, thanks: Optional[str] = None) -> dict:
        o = orders[order_key]
        return {"orderId": str(o["_id"]), "orderCode": o["code"], "buyerId": o["buyerId"], "artworkId": o["artworkId"], "artworkTitle": o["artwork"]["title"],
                "artworkImageUrl": o["artwork"]["imageUrl"], "artistId": o["artistId"], "artistName": o["artistName"], "buyerFirstName": o["buyerFirstName"],
                "buyerCity": o["buyerCity"], "rating": rating, "comment": comment, "homePhotoUrl": None, "thankYouNote": thanks, "artistThanks": None,
                "verifiedPurchase": True, "status": "visible", "createdAt": at}

    await db.reviews.insert_many([
        review("9790", 5, "The colours are even richer in person. Packed like a museum piece.", T(10, 1, 20, 0), "Thank you for the beautiful scroll, Amit ji."),
        review("9811", 5, "The gold catches the evening light beautifully. Certificate came with it.", T(10, 10, 19, 30)),
        review("9715", 4, "Lovely linework. Took a day longer than shown, but arrived safe.", T(10, 5, 18, 15)),
    ])

    # ---- story, wishlist, follows, suggestion -----------------------------------------------
    rid = str(artists["rajesh"]["_id"])
    chapters = (
        ("roots", "Roots", "I grew up in Ranti, where every house is painted for weddings and festivals. My mother drew a tree on our mud wall every Diwali, and I filled in the colours."),
        ("guru", "Guru", "My mother was my first guru. She taught me to grind colours from flowers, leaves and soot, and to draw the outline in one breath."),
        ("process", "Process", "I sketch the outline freehand, then fill it section by section with natural colours. A large piece like Tree of Life takes about three weeks."),
        ("signature", "Signature piece", "Tree of Life is the tree my mother drew. Every bird on it is one she taught me."),
    )
    await db.story_chapters.insert_many([
        {"artistId": rid, "key": k, "title": t, "body": b, "guruName": "His mother" if k == "guru" else None,
         "artworkId": str(arts["tree"]["_id"]) if k == "signature" else None, "photos": [img[f"{P}_making.png"]] if k == "process" else [],
         "status": "published", "createdAt": T(9, 1), "updatedAt": T(9, 1)}
        for k, t, b in chapters
    ])
    meera_id = str(buyers["meera"]["_id"])
    await db.wishlist.insert_many([
        {"userId": meera_id, "artworkId": str(arts["peacock"]["_id"]), "savedAt": T(10, 3, 21, 0), "priceAtSave": 10500},
        {"userId": meera_id, "artworkId": str(arts["gopala"]["_id"]), "savedAt": T(10, 5, 20, 0), "priceAtSave": 24000},
    ])
    await db.follows.insert_many([{"userId": meera_id, "artistId": rid, "followedAt": T(10, 3, 21, 5)}])
    await db.category_suggestions.insert_one({"kind": "style", "name": "Wedding chowk", "note": "Lagnachauk paintings made for weddings", "artistId": str(artists["sunita"]["_id"]),
                                              "artistName": "Sunita Mashe", "status": "pending", "decisionNote": None, "decidedBy": None, "decidedAt": None, "createdAt": T(10, 14, 18, 0)})

    # ---- banners and FAQs ------------------------------------------------------------------
    diwali = {"title": "Diwali Utsav", "headline": "Light up your walls with original art", "subtitle": "Each piece verified, each rupee protected by Kala Raksha.",
              "buttonText": "Shop festive originals", "buttonUrl": "/marketplace", "imageUrl": img["hero_background.png"], "artistId": None, "status": "live",
              "startsAt": T(10, 12, 9, 30), "endsAt": T(11, 2, 23, 59), "publishedBy": "Divya Menon", "publishedAt": T(10, 12, 9, 30), "createdAt": T(10, 10), "updatedAt": T(10, 12, 9, 30)}
    await db.banners.insert_many([
        {**diwali, "placement": "website_hero"},
        {**diwali, "placement": "app_home"},
        {"placement": "today_story", "title": "Today's Kala Katha", "headline": "Rajesh paints the tree his mother drew", "subtitle": "28 years of Bharni painting in Ranti, Bihar",
         "buttonText": "Read his story", "buttonUrl": f"/artists/{artists['rajesh']['artistProfile']['slug']}", "imageUrl": img["artist_rajesh_kumar.png"], "artistId": rid,
         "status": "live", "startsAt": None, "endsAt": None, "publishedBy": "Divya Menon", "publishedAt": T(10, 16, 7, 0), "createdAt": T(10, 15), "updatedAt": T(10, 16, 7, 0)},
    ])
    faqs = [
        ("Orders and delivery", "buyer", "How is my artwork delivered?", "KalaSetu's logistics partner collects the packed artwork from the artist and delivers it to you, insured, with tracking at every step."),
        ("Orders and delivery", "buyer", "How long does delivery take?", "Most orders arrive within 5 to 7 days of payment. You can follow each step in the app or with your order number and phone on our help page."),
        ("Payments and Kala Raksha", "buyer", "Where is my money after I pay?", "KalaSetu holds it safely. The artist is paid only after your artwork is delivered and the damage-report window has passed."),
        ("Payments and Kala Raksha", "all", "Which payment methods can I use?", "UPI (GPay, PhonePe, Paytm), cards and net banking, through Razorpay."),
        ("Returns: damage only", "buyer", "Can I return an artwork?", "Every piece is a one-of-a-kind original, so returns are only for physical damage in transit. Report it with photos within 48 hours of delivery."),
        ("Returns: damage only", "buyer", "What happens after I report damage?", "We freeze the artist's payment, review your photos against the pickup photos, and decide within 2 working days. If approved, you get a full refund."),
        ("For artists", "artist", "What does it cost to sell on KalaSetu?", "A low commission, only when you sell. There is no listing fee."),
        ("For artists", "artist", "When do I get paid?", "Paid after delivery: once the hold period ends, request a payout and it reaches your bank or UPI after approval."),
        ("For artists", "artist", "Do I have to courier the artwork?", "No. Pack it using the checklist in the app, and our logistics partner collects it from your home."),
    ]
    await db.faqs.insert_many([{"question": q, "answer": a, "category": c, "audience": aud, "order": i, "visible": True, "createdAt": T(9, 1), "updatedAt": T(9, 1)}
                               for i, (c, aud, q, a) in enumerate(faqs)])

    # ---- waitlist (248: 86 artists, 162 buyers) --------------------------------------------
    rng = random.Random(2026)
    named = [
        ("Priya Sharma", "artist", "priya.sharma@gmail.com", "9876541203", "Delhi", T(10, 15, 11, 20), "new"),
        ("Rahul Mehta", "buyer", "rahul.mehta@gmail.com", "9820013377", "Maharashtra", T(10, 15, 9, 5), "contacted"),
        ("Ananya R", "buyer", "ananya.rao@gmail.com", "9900125561", "Karnataka", T(10, 14, 19, 40), "new"),
        ("Karthik S", "artist", "karthik.subramanian@gmail.com", "9789034410", "Tamil Nadu", T(10, 14, 16, 0), "verified"),
        ("Sneha Patil", "buyer", "sneha.patil.art@gmail.com", "9833058821", "Gujarat", T(10, 14, 10, 15), "new"),
        ("Vikram Iyer", "artist", "vikram.iyer@gmail.com", "9447061185", "Kerala", T(10, 13, 18, 30), "contacted"),
        ("Meera Sharma", "buyer", "meera.sharma@gmail.com", "9848072290", "Telangana", T(10, 13, 12, 0), "new"),
        ("Arjun Das", "artist", "arjun.das@gmail.com", "9830084476", "West Bengal", T(10, 12, 15, 45), "verified"),
    ]
    first = ["Aarav", "Diya", "Ishaan", "Kavya", "Rohit", "Pooja", "Siddharth", "Nisha", "Aditya", "Ritu", "Manish", "Shreya", "Varun", "Anjali", "Kunal", "Tanvi",
             "Nikhil", "Sanya", "Harsh", "Lavanya", "Gaurav", "Megha", "Tarun", "Swati", "Rakesh", "Bhavna", "Sameer", "Divya", "Imran", "Farah"]
    last = ["Sharma", "Verma", "Iyer", "Nair", "Reddy", "Patel", "Gupta", "Joshi", "Kulkarni", "Banerjee", "Singh", "Khan", "Menon", "Das", "Rao", "Pillai", "Chopra", "Bose"]
    states_ = ["Delhi", "Maharashtra", "Karnataka", "Tamil Nadu", "Kerala", "West Bengal", "Bihar", "Rajasthan", "Gujarat", "Telangana", "Odisha", "Madhya Pradesh", "Uttar Pradesh", "Punjab"]
    sources = ["instagram"] * 94 + ["whatsapp"] * 61 + ["referral"] * 52 + ["search"] * 41
    rng.shuffle(sources)
    types = ["artist"] * 82 + ["buyer"] * 158
    rng.shuffle(types)
    end_of_today = datetime.combine(DATA_TODAY, datetime.min.time(), tzinfo=IST).astimezone(UTC) + clock.shift + timedelta(days=1)
    weekly = [14, 17, 21, 26, 29, 31, 34, 38]  # oldest -> latest week; the latest includes the 8 named rows
    times: list[datetime] = []
    for i, n in enumerate(weekly):
        week_end = end_of_today - timedelta(days=7 * (7 - i))
        count = n - (len(named) if i == 7 else 0)
        for _ in range(count):
            t = week_end - timedelta(seconds=rng.randint(60, 7 * 86400 - 60))
            times.append(min(t, now - timedelta(minutes=rng.randint(5, 600))))
    for _ in range(38):
        times.append(end_of_today - timedelta(days=56 + rng.randint(1, 40), hours=rng.randint(0, 23)))
    rows = []
    for i, (name, typ, email, phone, state, at, status_) in enumerate(named):
        rows.append({"type": typ, "name": name, "email": email, "phone": phone, "state": state, "artForm": None, "source": sources[i], "status": status_, "createdAt": at, "updatedAt": at})
    art_forms = list(forms.keys())
    for i, at in enumerate(times):
        fn, ln = rng.choice(first), rng.choice(last)
        typ = types[i]
        roll = rng.random()
        rows.append({"type": typ, "name": f"{fn} {ln}", "email": f"{fn.lower()}.{ln.lower()}{i}@gmail.com", "phone": f"9{rng.randint(100000000, 999999999)}",
                     "state": rng.choice(states_), "artForm": rng.choice(art_forms) if typ == "artist" else None, "source": sources[len(named) + i],
                     "status": "new" if roll < 0.7 else "contacted" if roll < 0.9 else "verified", "createdAt": at, "updatedAt": at})
    await db.waitlist.insert_many(rows)

    # ---- audit samples ---------------------------------------------------------------------
    def entry(at: datetime, actor: Optional[dict], action: str, area: str, summary: str, entity: Optional[tuple[str, Any]] = None) -> dict:
        return {"at": at, "actorType": "admin" if actor else "system", "actorId": str(actor["_id"]) if actor else None, "actorName": actor["name"] if actor else "System",
                "actorRole": actor["role"] if actor else None, "action": action, "area": area, "entityType": entity[0] if entity else None,
                "entityId": str(entity[1]) if entity else None, "summary": summary, "before": None, "after": None, "ip": None}

    anita, divya, suresh = admins["anita"], admins["divya"], admins["suresh"]
    harvest_id = str(harvest_order["_id"])
    await db.audit_log.insert_many([
        entry(T(9, 28, 11, 0), anita, "payout.approve", "Payouts", "Anita Rao approved payout ₹9,900 to Rajesh Kumar Jha", ("payout", payouts[0]["_id"])),
        entry(T(10, 8, 16, 12), anita, "payout.approve", "Payouts", "Anita Rao approved payout ₹16,650 to Amit Chitrakar", ("payout", payouts[1]["_id"])),
        entry(T(10, 10, 15, 20), None, "order.status", "Orders", "Delivery confirmed by OTP for KS-9744", ("order", harvest_id)),
        entry(T(10, 11, 10, 41), None, "claim.open", "Claims", "System opened SUP-2041 from the buyer's damage report", ("damage_claim", claim_id)),
        entry(T(10, 11, 11, 3), farhan, "ledger.freeze", "Orders", "Farhan Ali froze ₹11,250 on KS-9744 (SUP-2041)", ("ledger_entry", entries["9744"]["_id"])),
        entry(T(10, 12, 9, 30), divya, "banner.publish", "Content", "Divya Menon published homepage banner 'Diwali Utsav'"),
        entry(T(10, 12, 14, 45), suresh, "artist.verify", "Artist approvals", "Suresh Kumar verified artist Arjun Das"),
        entry(T(10, 14, 10, 5), anita, "waitlist.export", "Waitlist", "Anita Rao exported waitlist CSV (248 rows)"),
        entry(T(10, 16, 9, 2), anita, "escrow.view", "Escrow", "Anita Rao opened the Raksha Ledger"),
    ])

    # ---- counters --------------------------------------------------------------------------
    year = datetime.now(UTC).year
    await db.counters.update_one({"_id": f"invoice:KSI:{year}"}, {"$max": {"value": invoice_n}}, upsert=True)

    # ---- dashboard baseline (DATA.md platform totals) --------------------------------------
    from app.api.v1.admin.dashboard import live_figures

    live = await live_figures(db)
    targets = {"heldInEscrow": 192300, "verifiedArtists": 64, "liveArtworks": 128, "ordersThisMonth": 41, "grossThisMonth": 684500}
    pipeline_target = {"placed": 3, "pickup_scheduled": 4, "in_transit": 8, "out_for_delivery": 2, "delivered": 22, "damage_claim": 1, "cancelled": 1}
    daily_counts = [2, 3, 2, 3, 3, 2, 3, 2, 3, 3, 2, 3, 2, 3, 2, 3]  # 1-16 Oct, 41 orders
    sales: dict[str, dict] = {}
    gross_left = targets["grossThisMonth"]
    for i, n in enumerate(daily_counts):
        day = (datetime(2026, 10, 1 + i, 12, tzinfo=IST) + clock.shift).date().isoformat()
        g = gross_left if i == len(daily_counts) - 1 else round(targets["grossThisMonth"] * n / 41)
        gross_left -= g
        have = live["salesDaily"].get(day, {"orders": 0, "gross": 0})
        sales[day] = {"orders": max(0, n - have["orders"]), "gross": max(0, g - have["gross"])}
    await db.demo_baseline.insert_one({
        "_id": "dashboard",
        "note": "Seeded demo totals for platform activity outside the sample rows (DATA.md). Delete this document to see raw figures.",
        "kpis": {k: max(0, v - int(live[k])) for k, v in targets.items()},
        "pipeline": {k: max(0, v - int(live["pipeline"].get(k, 0))) for k, v in pipeline_target.items()},
        "salesDaily": sales,
    })

    return (
        f"Seeded {len(buyers)} buyers, {len(artists)} artists ({len(queue) + 1} awaiting verification), {len(arts)} artworks, {len(orders)} orders, "
        f"{len(entries)} ledger entries, {len(payouts)} payouts, {len(tickets) } tickets, {len(rows)} waitlist entries, {len(admins)} admins. "
        f"Dates shifted by {clock.shift.days} days. Buyer login: Meera {DEMO_PHONES['meera']}; artist login: Rajesh {DEMO_PHONES['rajesh']} (OTP {OTP_CODE}). "
        f"Admin: anita@kalasetuco.com / {DEMO_PASSWORD}."
    )
