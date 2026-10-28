"""Mounts every router under /api/v1. See docs/API_CONTRACT.md for the full endpoint list.

Owner per router file (phase 2): BE-CORE (done), BE-CATALOG, BE-MONEY, BE-ADMIN.
"""

from fastapi import APIRouter

from app.api.v1 import cron
from app.api.v1 import settings as settings_routes
from app.api.v1 import storage
from app.api.v1.admin import artists as admin_artists
from app.api.v1.admin import artworks as admin_artworks
from app.api.v1.admin import auth as admin_auth
from app.api.v1.admin import buyers as admin_buyers
from app.api.v1.admin import content as admin_content
from app.api.v1.admin import dashboard as admin_dashboard
from app.api.v1.admin import escrow as admin_escrow
from app.api.v1.admin import orders as admin_orders
from app.api.v1.admin import roles as admin_roles
from app.api.v1.admin import support as admin_support
from app.api.v1.admin import waitlist as admin_waitlist
from app.api.v1.artist import artworks as artist_artworks
from app.api.v1.artist import orders as artist_orders
from app.api.v1.artist import reviews as artist_reviews
from app.api.v1.artist import story as artist_story
from app.api.v1.artist import verification as artist_verification
from app.api.v1.artist import wallet as artist_wallet
from app.api.v1.auth import build_auth_router
from app.api.v1.consumer import orders as consumer_orders
from app.api.v1.consumer import payments as consumer_payments
from app.api.v1.consumer import reviews as consumer_reviews
from app.api.v1.consumer import shelf as consumer_shelf
from app.api.v1.consumer import wishlist as consumer_wishlist
from app.api.v1.me import build_me_router
from app.api.v1.public_routes import catalog as public_catalog
from app.api.v1.public_routes import site as public_site
from app.api.v1.public_routes import webhooks as public_webhooks
from app.api.v1.support import build_support_router
from app.core.config import settings

api_router = APIRouter()

# ---- Shared ------------------------------------------------------------------------------
api_router.include_router(cron.router, prefix="/cron", tags=["Cron"])
api_router.include_router(storage.router, prefix="/storage", tags=["Storage"])

# ---- Public (no login) -------------------------------------------------------------------
api_router.include_router(settings_routes.public_router, prefix="/public", tags=["Public: settings"])
api_router.include_router(public_catalog.router, prefix="/public", tags=["Public: catalog"])
api_router.include_router(public_site.router, prefix="/public", tags=["Public: site"])
api_router.include_router(public_webhooks.router, prefix="/public/webhooks", tags=["Public: webhooks"])

# ---- Consumer ----------------------------------------------------------------------------
api_router.include_router(build_auth_router("consumer"), prefix="/consumer/auth", tags=["Consumer: auth"])
api_router.include_router(build_me_router("consumer"), prefix="/consumer/me", tags=["Consumer: me"])
api_router.include_router(consumer_wishlist.router, prefix="/consumer", tags=["Consumer: saved"])
api_router.include_router(consumer_payments.router, prefix="/consumer", tags=["Consumer: checkout"])
api_router.include_router(consumer_orders.router, prefix="/consumer", tags=["Consumer: orders"])
api_router.include_router(consumer_reviews.router, prefix="/consumer/reviews", tags=["Consumer: reviews"])
api_router.include_router(consumer_shelf.router, prefix="/consumer/shelf", tags=["Consumer: shelf"])
api_router.include_router(build_support_router("consumer"), prefix="/consumer/support", tags=["Consumer: support"])

# ---- Artist ------------------------------------------------------------------------------
api_router.include_router(build_auth_router("artist"), prefix="/artist/auth", tags=["Artist: auth"])
api_router.include_router(build_me_router("artist"), prefix="/artist/me", tags=["Artist: me"])
api_router.include_router(settings_routes.artist_router, prefix="/artist", tags=["Artist: settings"])
api_router.include_router(artist_verification.router, prefix="/artist/verification", tags=["Artist: verification"])
api_router.include_router(artist_artworks.router, prefix="/artist", tags=["Artist: artworks"])
api_router.include_router(artist_orders.router, prefix="/artist/orders", tags=["Artist: orders"])
api_router.include_router(artist_wallet.router, prefix="/artist", tags=["Artist: wallet"])
api_router.include_router(artist_reviews.router, prefix="/artist/reviews", tags=["Artist: reviews"])
api_router.include_router(artist_story.router, prefix="/artist/story", tags=["Artist: story"])
api_router.include_router(build_support_router("artist"), prefix="/artist/support", tags=["Artist: support"])

# ---- Admin -------------------------------------------------------------------------------
api_router.include_router(admin_auth.router, prefix="/admin/auth", tags=["Admin: auth"])
api_router.include_router(admin_auth.me_router, prefix="/admin", tags=["Admin: auth"])
api_router.include_router(settings_routes.admin_router, prefix="/admin", tags=["Admin: settings"])
api_router.include_router(admin_dashboard.router, prefix="/admin", tags=["Admin: dashboard"])
api_router.include_router(admin_waitlist.router, prefix="/admin/waitlist", tags=["Admin: waitlist"])
api_router.include_router(admin_artists.router, prefix="/admin", tags=["Admin: artists"])
api_router.include_router(admin_artworks.router, prefix="/admin/artworks", tags=["Admin: artworks"])
api_router.include_router(admin_orders.router, prefix="/admin", tags=["Admin: orders"])
api_router.include_router(admin_escrow.router, prefix="/admin", tags=["Admin: escrow"])
api_router.include_router(admin_support.router, prefix="/admin/support", tags=["Admin: support"])
api_router.include_router(admin_buyers.router, prefix="/admin/buyers", tags=["Admin: buyers"])
api_router.include_router(admin_content.router, prefix="/admin", tags=["Admin: content"])
api_router.include_router(admin_roles.router, prefix="/admin", tags=["Admin: roles"])

# ---- Dev ops shortcuts (ENV=dev only) ----------------------------------------------------
if settings.is_dev:
    from app.api.v1.dev import ops as dev_ops

    api_router.include_router(dev_ops.router, prefix="/dev", tags=["Dev"])
