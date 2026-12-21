import os
import shutil
from fastapi.testclient import TestClient
from sqlalchemy import create_mock_engine, create_engine
from sqlalchemy.orm import sessionmaker
import sys

# Add the current directory to sys.path to import backend modules
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

from main import app, get_db, get_current_user
import models
import database

try:
    # 1. Copy the DB
    DB_PATH = "fixmycity.db"
    REPRO_DB_PATH = "repro.db"
    if os.path.exists(DB_PATH):
        shutil.copy(DB_PATH, REPRO_DB_PATH)

    SQLALCHEMY_DATABASE_URL = f"sqlite:///./{REPRO_DB_PATH}"
    repro_engine = create_engine(SQLALCHEMY_DATABASE_URL, connect_args={"check_same_thread": False})
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=repro_engine)

    # Override get_db
    def override_get_db():
        try:
            db = TestingSessionLocal()
            yield db
        finally:
            db.close()

    # Mock current user
    dummy_user = models.User(
        id="test-user-id",
        name="Test User",
        email="test@example.com",
        role="Citizen",
        ward="Ward 12",
        phone="1234567890",
        points_balance=None # Force the error
    )

    def override_get_current_user():
        return dummy_user

    app.dependency_overrides[get_db] = override_get_db
    app.dependency_overrides[get_current_user] = override_get_current_user

    client = TestClient(app)

    # Attempt to reproduce the error
    print("Testing POST /api/complaints...")
    response = client.post(
        "/api/complaints",
        json={
            "category": "Roads",
            "description": "Reproduction of internal server error",
            "location": "Test Location",
            "ward": "Ward 12",
            "urgency": "Medium"
        }
    )
    print(f"Status Code: {response.status_code}")
    if response.status_code >= 500:
        print("Reproduced error!")
        print(f"Response: {response.text}")
    elif response.status_code == 200:
        print("Success! Fix verified.")
    else:
        print(f"Response: {response.text}")

except Exception as e:
    import traceback
    traceback.print_exc()
finally:
    # Clean up
    try:
        # Dispose engine to release file lock
        if 'repro_engine' in locals():
            repro_engine.dispose()
        if os.path.exists("repro.db"):
            os.remove("repro.db")
    except Exception as e:
        print(f"Cleanup failed: {e}")

