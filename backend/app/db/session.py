"""Async PyMongo client lifecycle and connectivity checks."""

import inspect
from typing import Any, Optional

from pymongo import ASCENDING, DESCENDING, AsyncMongoClient


class DatabaseUnavailableError(RuntimeError):
    """Raised when MongoDB is not configured or cannot be reached."""


class DatabaseManager:
    """Owns the official PyMongo Async client and predictions collection."""

    def __init__(self, uri: Optional[str], database_name: str = "crediscope") -> None:
        self._uri = uri
        self.database_name = database_name
        self.client: Optional[AsyncMongoClient] = None
        self.database: Any = None
        self.predictions: Any = None
        self.batches: Any = None

    @property
    def is_configured(self) -> bool:
        return bool(self._uri)

    async def initialize(self) -> None:
        if not self._uri:
            return
        self.client = AsyncMongoClient(
            self._uri,
            serverSelectionTimeoutMS=3000,
            connectTimeoutMS=3000,
        )
        self.database = self.client[self.database_name]
        self.predictions = self.database["predictions"]
        self.batches = self.database["prediction_batches"]
        try:
            await self.client.admin.command("ping")
            await self.predictions.create_index(
                [("created_at", DESCENDING), ("_id", DESCENDING)],
                name="ix_predictions_created_at_id",
            )
            await self.predictions.create_index(
                [("batch_id", ASCENDING), ("original_row_number", ASCENDING)],
                name="ix_predictions_batch_row",
            )
            await self.batches.create_index(
                [("created_at", DESCENDING), ("_id", DESCENDING)],
                name="ix_prediction_batches_created_at_id",
            )
            await self.predictions.create_index(
                [("predicted_class", ASCENDING), ("created_at", DESCENDING)],
                name="ix_predictions_class_created_at",
            )
            await self.predictions.create_index(
                [("source", ASCENDING), ("created_at", DESCENDING)],
                name="ix_predictions_source_created_at",
            )
        except Exception:
            await self.close()
            raise

    async def check_connection(self) -> tuple[bool, bool, Optional[str]]:
        if not self.is_configured:
            return False, False, None
        if self.client is None:
            return True, False, "client_not_initialized"
        try:
            await self.client.admin.command("ping")
            return True, True, None
        except Exception as exc:
            return True, False, type(exc).__name__

    async def close(self) -> None:
        if self.client is not None:
            close_result = self.client.close()
            if inspect.isawaitable(close_result):
                await close_result
            self.client = None
            self.database = None
            self.predictions = None
            self.batches = None
