"""FastAPI application entry point for CrediScope."""

from contextlib import asynccontextmanager
import logging
import time

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api import history_router, router
from app.core.config import Settings, settings
from app.core.logging import configure_logging, log_event
from app.db.session import DatabaseManager
from app.services.artifacts import ArtifactRegistry


def create_app(app_settings: Settings = settings) -> FastAPI:
    """Create and configure the CrediScope FastAPI application."""
    logger = configure_logging(app_settings.log_level)
    registry = ArtifactRegistry(app_settings)
    db_manager = DatabaseManager(app_settings.mongodb_uri, app_settings.mongodb_database)

    @asynccontextmanager
    async def lifespan(fastapi_app: FastAPI):
        fastapi_app.state.registry.initialize()
        try:
            await fastapi_app.state.db_manager.initialize()
        except Exception as exc:
            log_event(logger, logging.WARNING, "mongodb_startup_unavailable", error_type=type(exc).__name__)
        log_event(
            logger,
            logging.INFO,
            "startup_complete",
            mongodb_configured=fastapi_app.state.db_manager.is_configured,
        )
        yield
        await fastapi_app.state.db_manager.close()
        log_event(logger, logging.INFO, "shutdown_complete")

    fastapi_app = FastAPI(
        title=app_settings.app_title,
        description=app_settings.app_description,
        version=app_settings.app_version,
        lifespan=lifespan,
    )
    fastapi_app.state.settings = app_settings
    fastapi_app.state.registry = registry
    fastapi_app.state.db_manager = db_manager

    fastapi_app.add_middleware(
        CORSMiddleware,
        allow_origins=list(app_settings.cors_origins),
        allow_credentials=False,
        allow_methods=["GET", "POST", "DELETE", "OPTIONS"],
        allow_headers=["Content-Type", "Accept"],
    )

    @fastapi_app.middleware("http")
    async def log_requests(request: Request, call_next):
        start = time.perf_counter()
        response = await call_next(request)
        duration_ms = round((time.perf_counter() - start) * 1000.0, 2)
        log_event(
            logger,
            logging.INFO,
            "http_request",
            method=request.method,
            path=request.url.path,
            status_code=response.status_code,
            duration_ms=duration_ms,
        )
        return response

    @fastapi_app.exception_handler(Exception)
    async def handle_unexpected_error(request: Request, exc: Exception):
        log_event(
            logger,
            logging.ERROR,
            "unhandled_exception",
            path=request.url.path,
            error_type=type(exc).__name__,
        )
        return JSONResponse(
            status_code=500,
            content={"detail": "Internal server error."},
        )

    fastapi_app.include_router(router)
    fastapi_app.include_router(history_router)
    return fastapi_app


app = create_app()
