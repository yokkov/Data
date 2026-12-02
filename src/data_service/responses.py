"""Consistent response envelope for every API response."""

from typing import Any

from pydantic import BaseModel


class Envelope(BaseModel):
    success: bool
    data: Any | None = None
    error: str | None = None


def ok(data: Any) -> Envelope:
    return Envelope(success=True, data=data)


def fail(message: str) -> Envelope:
    return Envelope(success=False, error=message)
