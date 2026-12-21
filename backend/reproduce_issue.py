import os
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from main import app, get_db
import models

# Use the test database copy
SQLALCHEMY_DATABASE_URL = "sqlite:///./fixmycity_test.db"
engine = create_engine(SQLALCHEMY_DATABASE_URL, connect_args={"check_same_thread": False})
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

def override_get_db():
    try:
        db = TestingSessionLocal()
        yield db
    finally:
        db.close()

app.dependency_overrides[get_db] = override_get_db

# Mock email utils to avoid sending real emails
import email_utils
email_utils.send_otp_email = lambda *args, **kwargs: None

client = TestClient(app)

def reproduce():
    # Login to get a valid token
    # Let's find an existing user in the test DB
    db = TestingSessionLocal()
    user = db.query(models.User).first()
    if not user:
        print("No user found in database.")
        return
    
    # We can use the test client with a mock dependency for get_current_user or just use the login endpoint if we know credentials.
    # Since we want to reproduce the issue on a real-ish scenario, let's bypass auth check by overriding get_current_user.
    from auth_utils import get_current_user
    app.dependency_overrides[get_current_user] = lambda: user

    print(f"Reproducing with user: {user.email}")

    response = client.post(
        "/api/complaints",
        json={
            "category": "Roads",
            "description": "Potholes on Main Street",
            "location": "Main Street",
            "latitude": 19.0,
            "longitude": 72.0,
            "urgency": "High"
        }
    )
    
    print(f"Status Code: {response.status_code}")
    if response.status_code == 500:
        print("Reproduced Internal Server Error!")
        # The traceback should be in the console where we run this.
    else:
        print("Response:", response.json())

if __name__ == "__main__":
    reproduce()
