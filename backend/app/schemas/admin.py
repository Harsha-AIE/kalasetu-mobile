from datetime import datetime
from typing import Any, Literal, Optional

from pydantic import EmailStr, Field

from app.schemas.common import APIModel
from app.schemas.auth import TokenPair

AdminRoleName = Literal["super", "support", "sales", "marketing", "operations"]
AdminStatus = Literal["active", "disabled"]


class Admin(APIModel):
    id: str
    name: str
    email: str
    role: AdminRoleName
    status: AdminStatus = "active"
    lastLoginAt: Optional[datetime] = None
    createdAt: Optional[datetime] = None


class AdminMe(Admin):
    permissions: list[str]


class AdminAuthResponse(TokenPair):
    admin: AdminMe


class AdminCreate(APIModel):
    name: str = Field(min_length=1, max_length=80)
    email: EmailStr
    role: AdminRoleName
    password: str = Field(min_length=8, max_length=128, description="Temporary password; the admin changes it after first login.")


class AdminUpdate(APIModel):
    name: Optional[str] = Field(default=None, min_length=1, max_length=80)
    role: Optional[AdminRoleName] = None
    status: Optional[AdminStatus] = None


class AdminPasswordChange(APIModel):
    currentPassword: str
    newPassword: str = Field(min_length=8, max_length=128)


class AdminPasswordReset(APIModel):
    newPassword: str = Field(min_length=8, max_length=128)


class RolePermissions(APIModel):
    role: AdminRoleName
    permissions: list[str]


class RolesMatrix(APIModel):
    """GET /admin/roles: D12 roles matrix."""

    roles: list[RolePermissions]
    allPermissions: list[str]


class AuditEntry(APIModel):
    """Append-only `audit_log` entry. Written by app/services/audit.py on every admin or ops change."""

    id: str
    at: datetime
    actorType: Literal["admin", "consumer", "artist", "system"]
    actorId: Optional[str] = None
    actorName: str
    actorRole: Optional[str] = None
    action: str  # dotted verb, e.g. "payout.approve", "settings.update"
    area: str  # D12 "Area" column: Escrow, Orders, Payouts, Waitlist, Content, Artist approvals, Settings, Roles...
    entityType: Optional[str] = None
    entityId: Optional[str] = None
    summary: str  # "Anita Rao approved payout ₹16,650 to Amit Chitrakar"
    before: Optional[dict[str, Any]] = None
    after: Optional[dict[str, Any]] = None
    ip: Optional[str] = None
