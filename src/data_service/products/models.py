"""Product and stock movement schemas."""

from typing import Annotated, Self

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, model_validator

Sku = Annotated[
    str,
    StringConstraints(
        strip_whitespace=True, min_length=1, max_length=64, pattern=r"^[A-Za-z0-9._-]+$"
    ),
]
Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)]
Reason = Annotated[str, StringConstraints(strip_whitespace=True, max_length=200)]
PriceCents = Annotated[int, Field(ge=0, le=100_000_000)]

MAX_QUANTITY = 1_000_000_000
MAX_DELTA = 1_000_000


class _Input(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)


class ProductCreate(_Input):
    sku: Sku
    name: Name
    price_cents: PriceCents
    quantity: Annotated[int, Field(ge=0, le=MAX_QUANTITY)] = 0


class ProductUpdate(_Input):
    sku: Sku | None = None
    name: Name | None = None
    price_cents: PriceCents | None = None

    @model_validator(mode="after")
    def _at_least_one_field(self) -> Self:
        if not self.changes():
            raise ValueError("provide at least one of: sku, name, price_cents")
        return self

    def changes(self) -> dict[str, str | int]:
        return self.model_dump(exclude_none=True)


class StockMovementCreate(_Input):
    delta: Annotated[int, Field(ge=-MAX_DELTA, le=MAX_DELTA)]
    reason: Reason | None = None

    @model_validator(mode="after")
    def _non_zero(self) -> Self:
        if self.delta == 0:
            raise ValueError("delta must not be 0")
        return self


class Product(BaseModel):
    model_config = ConfigDict(frozen=True)

    id: int
    sku: str
    name: str
    price_cents: int
    quantity: int
    created_at: str
    updated_at: str


class StockMovement(BaseModel):
    model_config = ConfigDict(frozen=True)

    id: int
    product_id: int
    delta: int
    reason: str | None
    quantity_after: int
    created_at: str
