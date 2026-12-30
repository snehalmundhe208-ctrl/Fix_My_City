import os
import sys
import tempfile
import uuid
from datetime import datetime, timezone

_TMP_DB = os.path.join(tempfile.gettempdir(), f"fixmycity_sync_pts_{uuid.uuid4().hex[:8]}.db")
os.environ["DEMO_MODE"] = "true"
os.environ["DEMO_DATABASE_URL"] = f"sqlite:///{_TMP_DB.replace(chr(92), '/')}"
os.environ["DISABLE_ESCALATION_WORKER"] = "true"
os.environ.setdefault("JWT_SECRET", "test-secret-for-sync-points-suite-only-123456")

BACKEND_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

import database  # noqa: E402
import models  # noqa: E402
from scripts.sync_points_balance import sync_all_users_points_balance  # noqa: E402


def run_sync_points_tests():
    database.Base.metadata.create_all(bind=database.engine)
    db = database.SessionLocal()
    try:
        u_legacy = models.User(
            id="u-legacy-450",
            name="Legacy 450 User",
            email="legacy450@gmail.com",
            role="Citizen",
            points_balance=450,
        )
        u_ledger = models.User(
            id="u-with-ledger",
            name="Ledger User",
            email="ledger@gmail.com",
            role="Citizen",
            points_balance=450,
        )
        db.add_all([u_legacy, u_ledger])
        db.flush()
        db.add_all([
            models.PointsLedger(
                user_id="u-with-ledger",
                points=15,
                reason="Verified report",
                created_at=datetime.now(timezone.utc),
            ),
            models.PointsLedger(
                user_id="u-with-ledger",
                points=25,
                reason="Resolved",
                created_at=datetime.now(timezone.utc),
            ),
        ])
        db.commit()

        res1 = sync_all_users_points_balance(db)
        assert res1["updated_users"] == 2, f"Expected 2 updated users, got {res1}"

        db.refresh(u_legacy)
        db.refresh(u_ledger)
        assert u_legacy.points_balance == 0, f"Expected 0 for empty ledger, got {u_legacy.points_balance}"
        assert u_ledger.points_balance == 40, f"Expected 40 for ledger sum, got {u_ledger.points_balance}"

        # Idempotent re-run
        res2 = sync_all_users_points_balance(db)
        assert res2["updated_users"] == 0, f"Expected 0 updated on second run, got {res2}"
        print("[PASS] Legacy 450 points_balance synced to ledger sum (0 / 40) and idempotent")
    finally:
        db.close()
        try:
            if os.path.exists(_TMP_DB):
                os.remove(_TMP_DB)
        except Exception:
            pass


if __name__ == "__main__":
    run_sync_points_tests()
    print("\nALL SYNC POINTS TESTS PASSED!")
