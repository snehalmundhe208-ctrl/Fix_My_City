import os
from dotenv import load_dotenv
from sqlalchemy import create_engine
from sqlalchemy.orm import declarative_base, sessionmaker

DB_DIR = os.path.dirname(os.path.abspath(__file__))
load_dotenv(os.path.join(DB_DIR, ".env"))

DEMO_MODE = (os.getenv("DEMO_MODE") or "").strip().lower() in ("1", "true", "yes")

if DEMO_MODE:
    default_demo_sqlite = "sqlite:///" + os.path.join(DB_DIR, "fixmycity_demo.db").replace("\\", "/")
    DATABASE_URL = (os.getenv("DEMO_DATABASE_URL") or "").strip() or default_demo_sqlite
else:
    DATABASE_URL = (os.getenv("DATABASE_URL") or "").strip()
    if not DATABASE_URL:
        raise RuntimeError(
            "DATABASE_URL environment variable is required. "
            "Set DATABASE_URL in backend/.env before starting the server."
        )

if DATABASE_URL.startswith("postgres://"):
    DATABASE_URL = "postgresql+psycopg2://" + DATABASE_URL[len("postgres://"):]
elif DATABASE_URL.startswith("postgresql://"):
    DATABASE_URL = "postgresql+psycopg2://" + DATABASE_URL[len("postgresql://"):]

if DATABASE_URL.startswith("sqlite"):
    engine = create_engine(
        DATABASE_URL,
        connect_args={"check_same_thread": False, "timeout": 30},
    )
else:
    engine = create_engine(
        DATABASE_URL,
        pool_pre_ping=True,
        pool_recycle=300,
        pool_size=10,
        max_overflow=10,
    )

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
