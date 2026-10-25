"""Roles & audit (D12): admin users, the roles matrix and the append-only audit log.

GET /roles is static (app.core.permissions). Role changes are audited; an admin can't change
their own role or disable themselves; the last active super admin can't be demoted or disabled.
The audit log has no update or delete endpoints, by design.
"""

from datetime import datetime
from typing import Optional

from fastapi import APIRouter, Depends, Query, Request, status
from fastapi.responses import Response
from motor.motor_asyncio import AsyncIOMotorDatabase
from pymongo.errors import DuplicateKeyError

from app.api.deps import client_ip, get_current_admin, require_permission
from app.core.database import get_db
from app.core.errors import bad_request, conflict, not_found
from app.core.permissions import ROLE_PERMISSIONS, Perm, permissions_for
from app.core.security import hash_password
from app.models.base import safe_regex, serialize, to_object_id, utcnow
from app.schemas.admin import Admin, AdminCreate, AdminPasswordReset, AdminUpdate, AuditEntry, RolePermissions, RolesMatrix
from app.schemas.common import Page
from app.services.admin_views import csv_response, date_range
from app.services.admins import admin_view
from app.services.audit import audit
from app.services.sessions import revoke_all_sessions

router = APIRouter()
_manage = require_permission(Perm.admins_manage)


async def _admin(db: AsyncIOMotorDatabase, admin_id: str) -> dict:
    oid = to_object_id(admin_id)
    doc = await db.admins.find_one({"_id": oid}) if oid else None
    if not doc:
        raise not_found("Admin")
    return doc


def _audit_query(q, actor_id, role, area, entity_type, entity_id, from_date, to_date) -> dict:
    query: dict = {**date_range("at", from_date, to_date)}
    for key, value in (("actorId", actor_id), ("actorRole", role), ("area", area), ("entityType", entity_type), ("entityId", entity_id)):
        if value:
            query[key] = value
    if q:
        rx = safe_regex(q)
        query["$or"] = [{"summary": rx}, {"actorName": rx}, {"action": rx}, {"area": rx}]
    return query


@router.get("/roles", response_model=RolesMatrix)
async def roles_matrix(_: dict = Depends(get_current_admin)):
    return RolesMatrix(
        roles=[RolePermissions(role=role.value, permissions=permissions_for(role.value)) for role in ROLE_PERMISSIONS],
        allPermissions=[p.value for p in Perm],
    )


@router.get("/admins/assignable", response_model=list[Admin], summary="Active admins who can handle support tickets")
async def list_assignable_admins(
    admin: dict = Depends(require_permission(Perm.support_manage)), db: AsyncIOMotorDatabase = Depends(get_db)
):
    docs = await db.admins.find({"status": "active"}).sort("name", 1).to_list(200)
    return [admin_view(d) for d in docs if Perm.support_manage.value in permissions_for(d.get("role", ""))]


@router.get("/admins", response_model=list[Admin])
async def list_admins(admin: dict = Depends(_manage), db: AsyncIOMotorDatabase = Depends(get_db)):
    return [admin_view(d) for d in await db.admins.find().sort("createdAt", 1).to_list(200)]


@router.post("/admins", response_model=Admin, status_code=status.HTTP_201_CREATED, summary="Invite an admin")
async def create_admin(payload: AdminCreate, request: Request, admin: dict = Depends(_manage), db: AsyncIOMotorDatabase = Depends(get_db)):
    now = utcnow()
    doc = {
        "name": payload.name.strip(),
        "email": payload.email.lower(),
        "role": payload.role,
        "status": "active",
        "passwordHash": hash_password(payload.password),
        "createdAt": now,
        "updatedAt": now,
        "lastLoginAt": None,
        "invitedBy": admin["name"],
    }
    try:
        await db.admins.insert_one(doc)
    except DuplicateKeyError:
        raise conflict("An admin with that email already exists.", code="admin_exists")
    await audit(db, actor=admin, action="admin.create", area="Roles", entity=("admin", doc["_id"]),
                summary=f"{admin['name']} invited {doc['name']} as {doc['role']}", after={"email": doc["email"], "role": doc["role"]}, ip=client_ip(request))
    return admin_view(doc)


@router.patch("/admins/{admin_id}", response_model=Admin, summary="Change role or disable")
async def update_admin(admin_id: str, payload: AdminUpdate, request: Request, admin: dict = Depends(_manage), db: AsyncIOMotorDatabase = Depends(get_db)):
    target = await _admin(db, admin_id)
    changes = {k: v for k, v in payload.model_dump(exclude_unset=True, exclude_none=True).items() if target.get(k) != v}
    if not changes:
        return admin_view(target)
    if target["_id"] == admin["_id"] and ("role" in changes or changes.get("status") == "disabled"):
        raise bad_request("You can't change your own role or disable yourself.", code="cannot_change_self")
    losing_super = (
        target.get("role") == "super"
        and target.get("status") == "active"
        and (changes.get("role", "super") != "super" or changes.get("status") == "disabled")
    )
    if losing_super and await db.admins.count_documents({"role": "super", "status": "active"}) <= 1:
        raise conflict("This is the last active super admin.", code="last_super_admin")
    await db.admins.update_one({"_id": target["_id"]}, {"$set": {**changes, "updatedAt": utcnow()}})
    if changes.get("status") == "disabled" or "role" in changes:
        await revoke_all_sessions(db, str(target["_id"]))
    words = ", ".join(f"{k} {v}" for k, v in changes.items())
    await audit(db, actor=admin, action="admin.update", area="Roles", entity=("admin", target["_id"]),
                summary=f"{admin['name']} set {words} for {target['name']}", before={k: target.get(k) for k in changes}, after=changes, ip=client_ip(request))
    return admin_view(await db.admins.find_one({"_id": target["_id"]}))


@router.post("/admins/{admin_id}/reset-password", status_code=status.HTTP_204_NO_CONTENT)
async def reset_admin_password(admin_id: str, payload: AdminPasswordReset, request: Request, admin: dict = Depends(_manage), db: AsyncIOMotorDatabase = Depends(get_db)):
    target = await _admin(db, admin_id)
    await db.admins.update_one(
        {"_id": target["_id"]},
        {"$set": {"passwordHash": hash_password(payload.newPassword), "failedLogins": 0, "lockedUntil": None, "updatedAt": utcnow()}},
    )
    await revoke_all_sessions(db, str(target["_id"]))
    await audit(db, actor=admin, action="admin.password_reset", area="Roles", entity=("admin", target["_id"]),
                summary=f"{admin['name']} reset the password of {target['name']}", ip=client_ip(request))
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/audit", response_model=Page[AuditEntry], summary="Newest first")
async def list_audit(
    q: Optional[str] = Query(None, max_length=100),
    actorId: Optional[str] = None,
    role: Optional[str] = None,
    area: Optional[str] = None,
    entityType: Optional[str] = None,
    entityId: Optional[str] = None,
    fromDate: Optional[datetime] = Query(None, alias="from"),
    toDate: Optional[datetime] = Query(None, alias="to"),
    page: int = Query(1, ge=1),
    pageSize: int = Query(50, ge=1, le=200),
    admin: dict = Depends(require_permission(Perm.audit_view)),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    query = _audit_query(q, actorId, role, area, entityType, entityId, fromDate, toDate)
    total = await db.audit_log.count_documents(query)
    docs = await db.audit_log.find(query).sort("at", -1).skip((page - 1) * pageSize).limit(pageSize).to_list(pageSize)
    return Page[AuditEntry](items=[AuditEntry(**serialize(d)) for d in docs], total=total, page=page, pageSize=pageSize)


@router.get("/audit/export.csv", response_class=Response)
async def export_audit(
    fromDate: Optional[datetime] = Query(None, alias="from"),
    toDate: Optional[datetime] = Query(None, alias="to"),
    admin: dict = Depends(require_permission(Perm.audit_view)),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    docs = await db.audit_log.find(date_range("at", fromDate, toDate)).sort("at", -1).to_list(20000)
    rows = [[d.get("at"), d.get("actorName"), d.get("actorRole"), d.get("action"), d.get("area"), d.get("entityType"), d.get("entityId"), d.get("summary"), d.get("ip")] for d in docs]
    await audit(db, actor=admin, action="audit.export", area="Roles", summary=f"{admin['name']} exported the audit log ({len(rows)} rows)", after={"rows": len(rows)})
    return csv_response(["When", "Who", "Role", "Action", "Area", "Entity", "Entity id", "Summary", "IP"], rows, f"kalasetu-audit-{utcnow():%Y%m%d}.csv")
