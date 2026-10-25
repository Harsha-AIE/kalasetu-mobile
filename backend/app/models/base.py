"""Mongo document helpers shared by every router and service."""

import re
from datetime import datetime, timezone
from typing import Annotated, Any, Iterable, Optional

from bson import ObjectId
from bson.errors import InvalidId
from pydantic import BeforeValidator


def utcnow() -> datetime:
    """The only way to get "now". Always an aware UTC datetime."""
    return datetime.now(timezone.utc)


def _to_str_id(v: Any) -> str:
    return str(v) if isinstance(v, ObjectId) else v


PyObjectId = Annotated[str, BeforeValidator(_to_str_id)]


def _convert(value: Any) -> Any:
    if isinstance(value, ObjectId):
        return str(value)
    if isinstance(value, dict):
        return {k: _convert(v) for k, v in value.items()}
    if isinstance(value, list):
        return [_convert(v) for v in value]
    return value


def serialize(doc: Optional[dict], exclude: Iterable[str] = ()) -> Optional[dict]:
    """Turn a raw Mongo document into an API dict.

    - `_id` becomes `id` (string)
    - every nested ObjectId becomes a string
    - keys in `exclude` are dropped (e.g. "passwordHash")
    Datetimes are left as aware datetimes; FastAPI renders them as ISO 8601.
    """
    if doc is None:
        return None
    out = {k: _convert(v) for k, v in doc.items() if k not in exclude and k != "_id"}
    if "_id" in doc:
        out["id"] = str(doc["_id"])
    return out


def serialize_many(docs: Iterable[dict], exclude: Iterable[str] = ()) -> list[dict]:
    exclude = tuple(exclude)
    return [serialize(d, exclude) for d in docs]


def to_object_id(value: Any) -> Optional[ObjectId]:
    """Parse an id string into an ObjectId, or None when it is not a valid ObjectId."""
    if isinstance(value, ObjectId):
        return value
    try:
        return ObjectId(str(value))
    except (InvalidId, TypeError):
        return None


def id_or_code_filter(value: str, code_field: str = "code", slug_field: Optional[str] = None) -> dict:
    """Filter that matches a document by ObjectId, human code (e.g. KS-9834) or slug."""
    clauses: list[dict] = [{code_field: value}]
    if slug_field:
        clauses.append({slug_field: value})
    oid = to_object_id(value)
    if oid:
        clauses.insert(0, {"_id": oid})
    return clauses[0] if len(clauses) == 1 else {"$or": clauses}


def safe_regex(text: str) -> dict:
    """Case-insensitive "contains" match for user search input, with regex characters escaped."""
    return {"$regex": re.escape(text.strip()[:100]), "$options": "i"}


def slugify(text: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")
    return slug or "item"
