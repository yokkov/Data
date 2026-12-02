"""FastAPI application factory."""

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from data_service import __version__
from data_service.config import Settings, load_settings
from data_service.responses import Envelope, fail, ok


async def _http_error_handler(_: Request, exc: StarletteHTTPException) -> JSONResponse:
    return JSONResponse(
        status_code=exc.status_code,
        content=fail(str(exc.detail)).model_dump(),
        headers=exc.headers,
    )


def create_app(settings: Settings | None = None) -> FastAPI:
    """Build the API. Settings come from the environment unless given explicitly."""
    resolved = settings if settings is not None else load_settings()
    app = FastAPI(title="Data service", version=__version__)
    app.add_exception_handler(StarletteHTTPException, _http_error_handler)

    @app.get("/health", response_model=Envelope)
    def health() -> Envelope:
        return ok({"status": "ok", "version": __version__, "env": resolved.app_env})

    return app
