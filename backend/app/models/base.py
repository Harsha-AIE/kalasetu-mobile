from typing import Annotated, Any
from bson import ObjectId
from pydantic import BeforeValidator


def validate_object_id(v: Any) -> str:
    if isinstance(v, ObjectId):
        return str(v)
    return str(v)


PyObjectId = Annotated[str, BeforeValidator(validate_object_id)]


def clean_doc(doc: dict) -> dict:
    """
    Safely convert MongoDB BSON ObjectId to clean string IDs and pop _id.
    """
    if not doc:
        return doc
    d = dict(doc)
    if "_id" in d:
        d["id"] = str(d.pop("_id"))
    elif "id" not in d:
        d["id"] = str(ObjectId())
    return d
