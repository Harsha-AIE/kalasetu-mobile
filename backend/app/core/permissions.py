"""Admin roles and the permissions each role grants. The backend enforces these;
the web admin filters its navigation with the list returned by GET /admin/me."""

from enum import Enum


class AdminRole(str, Enum):
    super = "super"
    support = "support"
    sales = "sales"
    marketing = "marketing"
    operations = "operations"


class Perm(str, Enum):
    dashboard_view = "dashboard.view"
    analytics_view = "analytics.view"
    waitlist_view = "waitlist.view"
    waitlist_manage = "waitlist.manage"
    waitlist_export = "waitlist.export"
    contacts_reveal = "contacts.reveal"
    artists_view = "artists.view"
    artists_verify = "artists.verify"
    artists_manage = "artists.manage"
    artworks_view = "artworks.view"
    artworks_review = "artworks.review"
    artworks_edit = "artworks.edit"
    artworks_feature = "artworks.feature"
    orders_view = "orders.view"
    orders_manage = "orders.manage"
    escrow_view = "escrow.view"
    escrow_freeze = "escrow.freeze"
    payouts_approve = "payouts.approve"
    claims_decide = "claims.decide"
    support_manage = "support.manage"
    buyers_view = "buyers.view"
    reviews_moderate = "reviews.moderate"
    categories_manage = "categories.manage"
    content_manage = "content.manage"
    settings_view = "settings.view"
    settings_manage = "settings.manage"
    admins_manage = "admins.manage"
    audit_view = "audit.view"


ROLE_PERMISSIONS: dict[AdminRole, frozenset[Perm]] = {
    AdminRole.super: frozenset(Perm),
    AdminRole.support: frozenset(
        {
            Perm.dashboard_view,
            Perm.artists_view,
            Perm.artworks_view,
            Perm.orders_view,
            Perm.escrow_view,
            Perm.escrow_freeze,
            Perm.claims_decide,
            Perm.support_manage,
            Perm.buyers_view,
            Perm.contacts_reveal,
            Perm.reviews_moderate,
            Perm.settings_view,
        }
    ),
    AdminRole.sales: frozenset(
        {
            Perm.dashboard_view,
            Perm.analytics_view,
            Perm.waitlist_view,
            Perm.waitlist_export,
            Perm.artists_view,
            Perm.artworks_view,
            Perm.orders_view,
            Perm.escrow_view,
            Perm.buyers_view,
            Perm.settings_view,
        }
    ),
    AdminRole.marketing: frozenset(
        {
            Perm.dashboard_view,
            Perm.analytics_view,
            Perm.waitlist_view,
            Perm.waitlist_manage,
            Perm.waitlist_export,
            Perm.artists_view,
            Perm.artworks_view,
            Perm.artworks_feature,
            Perm.reviews_moderate,
            Perm.categories_manage,
            Perm.content_manage,
            Perm.settings_view,
        }
    ),
    AdminRole.operations: frozenset(
        {
            Perm.dashboard_view,
            Perm.artists_view,
            Perm.artists_verify,
            Perm.artists_manage,
            Perm.artworks_view,
            Perm.artworks_review,
            Perm.artworks_edit,
            Perm.orders_view,
            Perm.orders_manage,
            Perm.escrow_view,
            Perm.support_manage,
            Perm.settings_view,
        }
    ),
}


def permissions_for(role: str) -> list[str]:
    try:
        perms = ROLE_PERMISSIONS[AdminRole(role)]
    except ValueError:
        return []
    return sorted(p.value for p in perms)


def has_permission(role: str, perm: Perm) -> bool:
    try:
        return perm in ROLE_PERMISSIONS[AdminRole(role)]
    except ValueError:
        return False
