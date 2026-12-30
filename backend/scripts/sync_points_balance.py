import os
import sys

BACKEND_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

from sqlalchemy import func  # noqa: E402
from database import SessionLocal  # noqa: E402
import models  # noqa: E402


def sync_all_users_points_balance(db=None) -> dict:
    """
    Idempotent one-time cleanup:
    Syncs every user's legacy `points_balance` column to SUM(points_ledger.points)
    (0 when the user has no ledger entries). Does not delete any data.
    """
    owns_session = db is None
    if owns_session:
        db = SessionLocal()
    try:
        ledger_sums = dict(
            db.query(
                models.PointsLedger.user_id,
                func.coalesce(func.sum(models.PointsLedger.points), 0),
            )
            .group_by(models.PointsLedger.user_id)
            .all()
        )
        users = db.query(models.User).all()
        updated = 0
        for u in users:
            expected = int(ledger_sums.get(u.id, 0) or 0)
            if (u.points_balance or 0) != expected:
                u.points_balance = expected
                updated += 1
        db.commit()
        return {"total_users": len(users), "updated_users": updated}
    finally:
        if owns_session:
            db.close()


if __name__ == "__main__":
    result = sync_all_users_points_balance()
    print(f"Synced points_balance from points_ledger: {result}")
