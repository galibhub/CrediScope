#!/usr/bin/env python3
"""Safely check the configured showcase MongoDB; optional CRUD is staging-only."""

from __future__ import annotations

import argparse
import asyncio
import socket
import sys
from datetime import datetime, timezone
from pathlib import Path
from uuid import uuid4
from urllib.parse import urlsplit

BACKEND_DIR = Path(__file__).resolve().parents[1] / "backend"
sys.path.insert(0, str(BACKEND_DIR))

from app.core.config import Settings  # noqa: E402
from app.db.session import DatabaseManager  # noqa: E402
from pymongo.errors import OperationFailure  # noqa: E402
from pymongo.uri_parser import parse_uri  # noqa: E402


def failure_category(exc: Exception) -> str:
    if isinstance(exc, OperationFailure):
        if exc.code == 18:
            return "authentication_failed"
        if exc.code == 13:
            return "authorization_denied"
        return f"mongodb_operation_code_{exc.code}"

    message = str(exc).lower()
    if any(token in message for token in ("tls", "ssl", "certificate", "handshake")):
        return "tls_or_certificate_failure"
    if any(token in message for token in ("getaddrinfo", "dns", "srv", "nxdomain")):
        return "dns_or_srv_resolution_failure"
    if any(token in message for token in ("timed out", "timeout", "server selection")):
        return "network_or_server_selection_timeout"
    return type(exc).__name__


async def run(crud: bool) -> int:
    settings = Settings.from_env()
    uri = settings.mongodb_uri
    database_name = settings.mongodb_database
    if not uri:
        print("MongoDB is not configured: MONGODB_URI is empty or missing (value not shown).")
        return 2

    if crud and not database_name.endswith(("_staging", "_showcase")):
        print("Refusing the diagnostic write: choose a database ending in _staging or _showcase.")
        print(f"Selected database: {database_name}. No database write was attempted.")
        return 2

    print(f"Selected database: {database_name}")
    try:
        parsed = parse_uri(uri, validate=True)
        scheme = urlsplit(uri).scheme
        seeds = parsed.get("nodelist") or []
        resolved = 0
        for host, port in seeds:
            try:
                if socket.getaddrinfo(host, port, type=socket.SOCK_STREAM):
                    resolved += 1
            except OSError:
                pass
        if seeds and resolved != len(seeds):
            print(f"DNS did not resolve every seed: {resolved}/{len(seeds)}. No write was attempted.")
            return 3
        tls_enabled = parsed.get("options", {}).get("tls")
        if tls_enabled is None:
            tls_enabled = parsed.get("options", {}).get("ssl")
        if tls_enabled is None:
            tls_enabled = scheme == "mongodb+srv"
        print(f"URI parse: OK; scheme={scheme}; DNS seeds resolved={resolved}/{len(seeds)}; TLS enabled={bool(tls_enabled)}")
    except Exception as exc:
        print(f"URI/DNS validation failed: category={failure_category(exc)}; exception={type(exc).__name__}")
        print("The URI value was not displayed. No database write was attempted.")
        return 3

    manager = DatabaseManager(uri, database_name)
    marker = f"showcase-diagnostic-{uuid4()}" if crud else None
    try:
        await manager.initialize()
        configured, connected, error_type = await manager.check_connection()
        if not configured or not connected:
            print(f"Authenticated ping failed: {error_type or 'not_configured'}")
            return 4
        print("Authenticated MongoDB ping: OK")

        required = {
            "predictions": {
                "ix_predictions_created_at_id",
                "ix_predictions_batch_row",
                "ix_predictions_class_created_at",
                "ix_predictions_source_created_at",
            },
            "prediction_batches": {"ix_prediction_batches_created_at_id"},
        }
        for name, collection in (("predictions", manager.predictions), ("prediction_batches", manager.batches)):
            cursor = await collection.list_indexes()
            indexes = await cursor.to_list(length=50)
            present = {item["name"] for item in indexes}
            missing = required[name] - present
            if missing:
                print(f"Index verification failed for {name}: missing {', '.join(sorted(missing))}")
                return 5
            await collection.find_one({}, projection={"_id": 1})
            print(f"Read and required indexes on {name}: OK; index_count={len(indexes)}")

        if crud:
            document = {
                "_id": marker,
                "created_at": datetime.now(timezone.utc),
                "predicted_class": 0,
                "estimated_probability": 0.01,
                "source": "single",
                "diagnostic_record": True,
            }
            try:
                await manager.predictions.insert_one(document)
                found = await manager.predictions.find_one({"_id": marker})
                if found is None or found.get("diagnostic_record") is not True:
                    print("Diagnostic write/read verification failed.")
                    return 6
                print("Staging-only unique synthetic write/read: OK")
                await manager.predictions.delete_one({"_id": marker})
                if await manager.predictions.find_one({"_id": marker}) is not None:
                    print("Diagnostic cleanup verification failed.")
                    return 7
                marker = None
                print("Diagnostic record delete/cleanup: OK")
            finally:
                if marker is not None and manager.predictions is not None:
                    await manager.predictions.delete_one({"_id": marker})

        return 0
    except Exception as exc:
        print(f"MongoDB check failed: category={failure_category(exc)}; exception={type(exc).__name__}")
        print("No connection string, credential, or server response body was printed.")
        return 8
    finally:
        await manager.close()


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--crud",
        action="store_true",
        help="run one unique create/read/delete check; allowed only on *_staging or *_showcase databases",
    )
    args = parser.parse_args()
    return asyncio.run(run(args.crud))


if __name__ == "__main__":
    raise SystemExit(main())
