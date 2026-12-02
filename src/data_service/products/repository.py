"""Product storage: an abstract repository and its SQLite implementation."""

import sqlite3
from dataclasses import dataclass
from datetime import UTC, datetime
from typing import Protocol

from data_service.db import connect
from data_service.products.models import (
    Product,
    ProductCreate,
    ProductUpdate,
    StockMovement,
    StockMovementCreate,
)

INITIAL_STOCK_REASON = "initial stock"
_PRODUCT_COLUMNS = "id, sku, name, price_cents, quantity, created_at, updated_at"
_MOVEMENT_COLUMNS = "id, product_id, delta, reason, quantity_after, created_at"


class ProductNotFoundError(Exception):
    def __init__(self, product_id: int) -> None:
        super().__init__(f"Product {product_id} not found")


class DuplicateSkuError(Exception):
    def __init__(self, sku: str) -> None:
        super().__init__(f"A product with SKU '{sku}' already exists")


class InsufficientStockError(Exception):
    def __init__(self, available: int, requested: int) -> None:
        super().__init__(f"Insufficient stock: {available} available, {requested} requested")


@dataclass(frozen=True)
class ProductQuery:
    limit: int
    offset: int
    search: str | None = None
    low_stock_below: int | None = None


class ProductRepository(Protocol):
    def find_all(self, query: ProductQuery) -> tuple[list[Product], int]: ...
    def get(self, product_id: int) -> Product: ...
    def create(self, data: ProductCreate) -> Product: ...
    def update(self, product_id: int, data: ProductUpdate) -> Product: ...
    def delete(self, product_id: int) -> None: ...
    def adjust_stock(
        self, product_id: int, data: StockMovementCreate
    ) -> tuple[Product, StockMovement]: ...
    def list_movements(
        self, product_id: int, limit: int, offset: int
    ) -> tuple[list[StockMovement], int]: ...


def _now() -> str:
    return datetime.now(UTC).isoformat(timespec="milliseconds")


def _escape_like(text: str) -> str:
    return text.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")


def _filters(query: ProductQuery) -> tuple[str, list[object]]:
    clauses: list[str] = []
    params: list[object] = []
    if query.search:
        pattern = f"%{_escape_like(query.search)}%"
        clauses.append("(name LIKE ? ESCAPE '\\' OR sku LIKE ? ESCAPE '\\')")
        params.extend([pattern, pattern])
    if query.low_stock_below is not None:
        clauses.append("quantity < ?")
        params.append(query.low_stock_below)
    where = f"WHERE {' AND '.join(clauses)}" if clauses else ""
    return where, params


def _fetch_product(conn: sqlite3.Connection, product_id: int) -> Product:
    row = conn.execute(
        f"SELECT {_PRODUCT_COLUMNS} FROM products WHERE id = ?", (product_id,)
    ).fetchone()
    if row is None:
        raise ProductNotFoundError(product_id)
    return Product(**dict(row))


def _insert_movement(
    conn: sqlite3.Connection, product_id: int, delta: int, reason: str | None, now: str
) -> StockMovement:
    cursor = conn.execute(
        "INSERT INTO stock_movements (product_id, delta, reason, quantity_after, created_at) "
        "SELECT id, ?, ?, quantity, ? FROM products WHERE id = ?",
        (delta, reason, now, product_id),
    )
    row = conn.execute(
        f"SELECT {_MOVEMENT_COLUMNS} FROM stock_movements WHERE id = ?", (cursor.lastrowid,)
    ).fetchone()
    return StockMovement(**dict(row))


class SqliteProductRepository:
    def __init__(self, database_path: str) -> None:
        self._path = database_path

    def find_all(self, query: ProductQuery) -> tuple[list[Product], int]:
        where, params = _filters(query)
        with connect(self._path) as conn:
            total = conn.execute(f"SELECT COUNT(*) FROM products {where}", params).fetchone()[0]
            rows = conn.execute(
                f"SELECT {_PRODUCT_COLUMNS} FROM products {where} ORDER BY id LIMIT ? OFFSET ?",
                [*params, query.limit, query.offset],
            ).fetchall()
        return [Product(**dict(row)) for row in rows], total

    def get(self, product_id: int) -> Product:
        with connect(self._path) as conn:
            return _fetch_product(conn, product_id)

    def create(self, data: ProductCreate) -> Product:
        now = _now()
        try:
            with connect(self._path) as conn:
                cursor = conn.execute(
                    "INSERT INTO products"
                    " (sku, name, price_cents, quantity, created_at, updated_at)"
                    " VALUES (?, ?, ?, ?, ?, ?)",
                    (data.sku, data.name, data.price_cents, data.quantity, now, now),
                )
                product_id = cursor.lastrowid
                if data.quantity > 0:
                    _insert_movement(conn, product_id, data.quantity, INITIAL_STOCK_REASON, now)
                return _fetch_product(conn, product_id)
        except sqlite3.IntegrityError:
            raise DuplicateSkuError(data.sku) from None

    def update(self, product_id: int, data: ProductUpdate) -> Product:
        changes = data.changes()
        # Column names come from the validated model's fixed fields, never from user text.
        assignments = ", ".join(f"{column} = ?" for column in changes)
        try:
            with connect(self._path) as conn:
                cursor = conn.execute(
                    f"UPDATE products SET {assignments}, updated_at = ? WHERE id = ?",
                    [*changes.values(), _now(), product_id],
                )
                if cursor.rowcount == 0:
                    raise ProductNotFoundError(product_id)
                return _fetch_product(conn, product_id)
        except sqlite3.IntegrityError:
            raise DuplicateSkuError(str(changes.get("sku"))) from None

    def delete(self, product_id: int) -> None:
        with connect(self._path) as conn:
            cursor = conn.execute("DELETE FROM products WHERE id = ?", (product_id,))
            if cursor.rowcount == 0:
                raise ProductNotFoundError(product_id)

    def adjust_stock(
        self, product_id: int, data: StockMovementCreate
    ) -> tuple[Product, StockMovement]:
        now = _now()
        with connect(self._path) as conn:
            cursor = conn.execute(
                "UPDATE products SET quantity = quantity + ?, updated_at = ? "
                "WHERE id = ? AND quantity + ? >= 0",
                (data.delta, now, product_id, data.delta),
            )
            if cursor.rowcount == 0:
                product = _fetch_product(conn, product_id)
                raise InsufficientStockError(product.quantity, -data.delta)
            movement = _insert_movement(conn, product_id, data.delta, data.reason, now)
            return _fetch_product(conn, product_id), movement

    def list_movements(
        self, product_id: int, limit: int, offset: int
    ) -> tuple[list[StockMovement], int]:
        with connect(self._path) as conn:
            _fetch_product(conn, product_id)
            total = conn.execute(
                "SELECT COUNT(*) FROM stock_movements WHERE product_id = ?", (product_id,)
            ).fetchone()[0]
            rows = conn.execute(
                f"SELECT {_MOVEMENT_COLUMNS} FROM stock_movements WHERE product_id = ? "
                "ORDER BY id DESC LIMIT ? OFFSET ?",
                (product_id, limit, offset),
            ).fetchall()
        return [StockMovement(**dict(row)) for row in rows], total
