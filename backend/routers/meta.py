from fastapi import APIRouter

import database

router = APIRouter(tags=["Meta"])


@router.get("/api/meta")
def get_meta():
    return {
        "demo_mode": bool(database.DEMO_MODE),
    }
