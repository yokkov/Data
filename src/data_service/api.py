"""FastAPI application factory."""

from fastapi import FastAPI, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from data_service import __version__
from data_service.config import Settings, load_settings
from data_service.db import init_db
from data_service.products.repository import (
    DuplicateSkuError,
    InsufficientStockError,
    ProductNotFoundError,
    SqliteProductRepository,
)
from data_service.products.routes import router as products_router
from data_service.rate_limit import RateLimiter
from data_service.responses import Envelope, fail, ok

RATE_LIMIT_WINDOW_SECONDS = 60
MAX_VALIDATION_MESSAGES = 5


def _error(status_code: int, message: str, headers: dict[str, str] | None = None) -> JSONResponse:
    return JSONResponse(
        status_code=status_code, content=fail(message).model_dump(), headers=headers
    )


def _describe_validation(exc: RequestValidationError) -> str:
    parts = []
    for error in exc.errors()[:MAX_VALIDATION_MESSAGES]:
        location = ".".join(str(part) for part in error["loc"] if part != "body")
        parts.append(f"{location}: {error['msg']}" if location else error["msg"])
    return "Invalid request: " + "; ".join(parts)


def _register_error_handlers(app: FastAPI) -> None:
    async def http_error(_: Request, exc: StarletteHTTPException) -> JSONResponse:
        return _error(exc.status_code, str(exc.detail), exc.headers)

    async def validation_error(_: Request, exc: RequestValidationError) -> JSONResponse:
        return _error(status.HTTP_422_UNPROCESSABLE_CONTENT, _describe_validation(exc))

    async def not_found(_: Request, exc: ProductNotFoundError) -> JSONResponse:
        return _error(status.HTTP_404_NOT_FOUND, str(exc))

    async def conflict(_: Request, exc: Exception) -> JSONResponse:
        return _error(status.HTTP_409_CONFLICT, str(exc))

    app.add_exception_handler(StarletteHTTPException, http_error)
    app.add_exception_handler(RequestValidationError, validation_error)
    app.add_exception_handler(ProductNotFoundError, not_found)
    app.add_exception_handler(DuplicateSkuError, conflict)
    app.add_exception_handler(InsufficientStockError, conflict)


def _register_rate_limit(app: FastAPI, limit: int) -> None:
    limiter = RateLimiter(limit=limit, window_seconds=RATE_LIMIT_WINDOW_SECONDS)

    @app.middleware("http")
    async def rate_limit(request: Request, call_next):
        client = request.client.host if request.client else "unknown"
        if not limiter.allow(client):
            return _error(
                status.HTTP_429_TOO_MANY_REQUESTS,
                "Too many requests",
                {"Retry-After": str(RATE_LIMIT_WINDOW_SECONDS)},
            )
        return await call_next(request)


def create_app(settings: Settings | None = None) -> FastAPI:
    """Build the API. Settings come from the environment unless given explicitly."""
    resolved = settings if settings is not None else load_settings()
    init_db(resolved.database_path)

    app = FastAPI(title="Data service", version=__version__)
    app.state.settings = resolved
    app.state.product_repository = SqliteProductRepository(resolved.database_path)
    _register_error_handlers(app)
    _register_rate_limit(app, resolved.rate_limit_per_minute)
    app.include_router(products_router)

    @app.get("/health", response_model=Envelope)
    def health() -> Envelope:
        return ok({"status": "ok", "version": __version__, "env": resolved.app_env})

    return app
