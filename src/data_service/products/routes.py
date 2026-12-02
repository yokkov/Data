"""HTTP routes for products and stock movements."""

from typing import Annotated

from fastapi import APIRouter, Depends, Query, Request, status

from data_service.products.models import ProductCreate, ProductUpdate, StockMovementCreate
from data_service.products.repository import ProductQuery, ProductRepository
from data_service.responses import Envelope, ok, page_meta
from data_service.security import require_api_key

MAX_PAGE_SIZE = 100
DEFAULT_PAGE_SIZE = 20

router = APIRouter(prefix="/products", tags=["products"], dependencies=[Depends(require_api_key)])

Limit = Annotated[int, Query(ge=1, le=MAX_PAGE_SIZE)]
Offset = Annotated[int, Query(ge=0)]


def get_repository(request: Request) -> ProductRepository:
    return request.app.state.product_repository


Repo = Annotated[ProductRepository, Depends(get_repository)]


@router.get("", response_model=Envelope)
def list_products(
    repo: Repo,
    limit: Limit = DEFAULT_PAGE_SIZE,
    offset: Offset = 0,
    q: Annotated[str | None, Query(max_length=100)] = None,
    low_stock_below: Annotated[int | None, Query(ge=1)] = None,
) -> Envelope:
    query = ProductQuery(limit=limit, offset=offset, search=q, low_stock_below=low_stock_below)
    products, total = repo.find_all(query)
    return ok([p.model_dump() for p in products], page_meta(total, limit, offset))


@router.post("", response_model=Envelope, status_code=status.HTTP_201_CREATED)
def create_product(data: ProductCreate, repo: Repo) -> Envelope:
    return ok(repo.create(data).model_dump())


@router.get("/{product_id}", response_model=Envelope)
def get_product(product_id: int, repo: Repo) -> Envelope:
    return ok(repo.get(product_id).model_dump())


@router.patch("/{product_id}", response_model=Envelope)
def update_product(product_id: int, data: ProductUpdate, repo: Repo) -> Envelope:
    return ok(repo.update(product_id, data).model_dump())


@router.delete("/{product_id}", response_model=Envelope)
def delete_product(product_id: int, repo: Repo) -> Envelope:
    repo.delete(product_id)
    return ok({"id": product_id})


@router.post(
    "/{product_id}/stock-movements", response_model=Envelope, status_code=status.HTTP_201_CREATED
)
def add_stock_movement(product_id: int, data: StockMovementCreate, repo: Repo) -> Envelope:
    product, movement = repo.adjust_stock(product_id, data)
    return ok({"product": product.model_dump(), "movement": movement.model_dump()})


@router.get("/{product_id}/stock-movements", response_model=Envelope)
def list_stock_movements(
    product_id: int, repo: Repo, limit: Limit = DEFAULT_PAGE_SIZE, offset: Offset = 0
) -> Envelope:
    movements, total = repo.list_movements(product_id, limit, offset)
    return ok([m.model_dump() for m in movements], page_meta(total, limit, offset))
