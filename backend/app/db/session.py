"""Database engine and SQLAlchemy 2.x session lifecycle management."""

from contextlib import contextmanager
from typing import Iterator, Optional, Tuple

from sqlalchemy import Engine, create_engine, text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session, sessionmaker


class DatabaseUnavailableError(RuntimeError):
    """Raised when DATABASE_URL is not configured or PostgreSQL cannot be reached."""


class DatabaseManager:
    """Manages SQLAlchemy engine and session creation without hardcoded credentials."""

    def __init__(
        self,
        database_url: Optional[str],
        pool_pre_ping: bool = True,
    ) -> None:
        self._database_url = database_url
        self._engine: Optional[Engine] = None
        self._session_factory: Optional[sessionmaker[Session]] = None

        if database_url:
            connect_args = (
                {"connect_timeout": 3}
                if database_url.startswith("postgresql")
                else {}
            )
            self._engine = create_engine(
                database_url,
                pool_pre_ping=pool_pre_ping,
                connect_args=connect_args,
            )
            self._session_factory = sessionmaker(
                bind=self._engine,
                autoflush=False,
                autocommit=False,
                expire_on_commit=False,
            )

    @property
    def is_configured(self) -> bool:
        return self._session_factory is not None

    @property
    def engine(self) -> Optional[Engine]:
        return self._engine

    @contextmanager
    def session(self) -> Iterator[Session]:
        """Yield a transactional SQLAlchemy session or raise DatabaseUnavailableError."""
        if self._session_factory is None:
            raise DatabaseUnavailableError("DATABASE_URL is not configured.")

        db = self._session_factory()
        try:
            yield db
            db.commit()
        except Exception:
            db.rollback()
            raise
        finally:
            db.close()

    def check_connection(self) -> Tuple[bool, bool, Optional[str]]:
        """Check whether the database is configured and reachable."""
        if not self.is_configured or self._engine is None:
            return False, False, None

        try:
            with self._engine.connect() as conn:
                conn.execute(text("SELECT 1"))
            return True, True, None
        except SQLAlchemyError as exc:
            return True, False, type(exc).__name__

    def dispose(self) -> None:
        """Close pooled database connections on shutdown."""
        if self._engine is not None:
            self._engine.dispose()
