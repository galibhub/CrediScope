"""SQLAlchemy 2.x repository for prediction history records."""

from typing import List, Optional, Sequence, Tuple
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.db.models import PredictionRecord


class PredictionRepository:
    """Data-access operations for PredictionRecord."""

    @staticmethod
    def create(db: Session, record: PredictionRecord) -> PredictionRecord:
        db.add(record)
        db.flush()
        db.refresh(record)
        return record

    @staticmethod
    def create_many(
        db: Session,
        records: Sequence[PredictionRecord],
    ) -> List[PredictionRecord]:
        items = list(records)
        db.add_all(items)
        db.flush()
        for item in items:
            db.refresh(item)
        return items

    @staticmethod
    def get_by_id(db: Session, record_id: UUID) -> Optional[PredictionRecord]:
        stmt = select(PredictionRecord).where(PredictionRecord.id == record_id)
        return db.scalar(stmt)

    @staticmethod
    def list_paginated(
        db: Session,
        *,
        page: int,
        page_size: int,
        predicted_class: Optional[int] = None,
        source: Optional[str] = None,
    ) -> Tuple[List[PredictionRecord], int]:
        filters = []
        if predicted_class is not None:
            filters.append(PredictionRecord.predicted_class == predicted_class)
        if source is not None:
            filters.append(PredictionRecord.source == source)

        count_stmt = select(func.count(PredictionRecord.id))
        items_stmt = select(PredictionRecord)
        if filters:
            count_stmt = count_stmt.where(*filters)
            items_stmt = items_stmt.where(*filters)

        total = int(db.scalar(count_stmt) or 0)

        offset = (page - 1) * page_size
        items_stmt = (
            items_stmt.order_by(
                PredictionRecord.created_at.desc(),
                PredictionRecord.id.desc(),
            )
            .offset(offset)
            .limit(page_size)
        )
        items = list(db.scalars(items_stmt).all())
        return items, total

    @staticmethod
    def delete_by_id(db: Session, record_id: UUID) -> bool:
        record = PredictionRepository.get_by_id(db, record_id)
        if record is None:
            return False
        db.delete(record)
        db.flush()
        return True
