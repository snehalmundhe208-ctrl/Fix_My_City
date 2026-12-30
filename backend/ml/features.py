import heapq
from datetime import datetime, timezone
from typing import Dict, List, Tuple

from sqlalchemy.orm import Session

import models

URGENCY_MAP = {"low": 1, "medium": 2, "high": 3}

NUMERIC_FEATURES = [
    "hour",
    "weekday",
    "month",
    "urgency_score",
    "upvotes",
    "description_length",
    "ward_open_backlog",
    "current_level",
]

CATEGORICAL_FEATURES = ["category", "ward"]
ALL_FEATURES = CATEGORICAL_FEATURES + NUMERIC_FEATURES


def ensure_utc(dt: datetime) -> datetime:
    if dt is None:
        return datetime.now(timezone.utc)
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def extract_complaint_features(c: models.Complaint, ward_open_backlog: int) -> Dict[str, object]:
    created_utc = ensure_utc(c.created_at)
    urg_raw = (c.urgency or "Medium").strip().lower()
    return {
        "category": (c.category or "General").strip() or "General",
        "ward": (c.ward or "Unassigned").strip() or "Unassigned",
        "hour": int(created_utc.hour),
        "weekday": int(created_utc.weekday()),
        "month": int(created_utc.month),
        "urgency_score": int(URGENCY_MAP.get(urg_raw, 2)),
        "upvotes": int(c.upvotes or 0),
        "description_length": int(len((c.description or "").strip())),
        "ward_open_backlog": int(max(0, ward_open_backlog)),
        "current_level": int(c.current_level or 1),
    }


def compute_point_in_time_backlogs(sorted_complaints: List[models.Complaint]) -> List[int]:
    """
    Chronological sweep-line: for each complaint in time order, returns the count of
    already-created complaints in the same ward that were NOT resolved before c.created_at.
    Zero future leakage.
    """
    active_heaps: Dict[str, List[datetime]] = {}
    backlogs: List[int] = []

    for c in sorted_complaints:
        c_time = ensure_utc(c.created_at)
        ward = (c.ward or "Unassigned").strip() or "Unassigned"
        heap = active_heaps.setdefault(ward, [])

        while heap and heap[0] <= c_time:
            heapq.heappop(heap)

        backlogs.append(len(heap))

        if c.status in ("Resolved", "Closed") and c.resolved_at is not None:
            close_time = ensure_utc(c.resolved_at)
        else:
            close_time = datetime.max.replace(tzinfo=timezone.utc)
        heapq.heappush(heap, close_time)

    return backlogs


def compute_single_ward_backlog(db: Session, c: models.Complaint) -> int:
    c_time = ensure_utc(c.created_at)
    ward = (c.ward or "Unassigned").strip() or "Unassigned"
    prior_rows: List[Tuple] = (
        db.query(models.Complaint.status, models.Complaint.resolved_at)
        .filter(
            models.Complaint.ward == ward,
            models.Complaint.created_at < c_time,
        )
        .all()
    )
    count = 0
    for status_val, resolved_at in prior_rows:
        if status_val in ("Resolved", "Closed") and resolved_at is not None:
            if ensure_utc(resolved_at) > c_time:
                count += 1
        else:
            count += 1
    return count
