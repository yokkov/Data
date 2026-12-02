"""Consistent response envelope for every API response."""

from typing import Any

from pydantic import BaseModel


class Envelope(BaseModel):
    success: bool
    data: Any | None = None
    error: str | None = None
    meta: dict[str, Any] | None = None


def ok(data: Any, meta: dict[str, Any] | None = None) -> Envelope:
    return Envelope(success=True, data=data, meta=meta)


def fail(message: str) -> Envelope:
    return Envelope(success=False, error=message)


def page_meta(total: int, limit: int, offset: int) -> dict[str, int]:
    return {"total": total, "limit": limit, "offset": offset}
