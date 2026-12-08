# from sqlalchemy import create_engine
# from sqlalchemy.ext.declarative import declarative_base
# from sqlalchemy.orm import sessionmaker, Session
# from typing import Generator
# from config import settings

# # Create engine with connection pooling
# engine = create_engine(
#     settings.DATABASE_URL,
#     pool_size=settings.DATABASE_POOL_SIZE,
#     max_overflow=settings.DATABASE_MAX_OVERFLOW,
#     pool_pre_ping=True,
#     pool_recycle=3600,
#     echo=False
# )

# # Create session factory
# SessionLocal = sessionmaker(
#     autocommit=False,
#     autoflush=False,
#     bind=engine
# )

# # Base class for models
# Base = declarative_base()

# def get_db() -> Generator[Session, None, None]:
#     """Dependency for getting database session"""
#     db = SessionLocal()
#     try:
#         yield db
#     finally:
#         db.close()


# from sqlalchemy import create_engine
# from sqlalchemy.ext.declarative import declarative_base
# from sqlalchemy.orm import sessionmaker

# # SQLALCHEMY_DATABASE_URL = "mysql+pymysql://root:Pinnacle@localhost:3306/payroll"
# SQLALCHEMY_DATABASE_URL = (
#     "postgresql+psycopg://avfaapp:avfaapp%24123@122.166.169.82:4555/payroll_app_pinnaclesystems"
# )

# engine = create_engine(SQLALCHEMY_DATABASE_URL)
# SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
# Base = declarative_base()


from functools import lru_cache

from fastapi import HTTPException, Query
from sqlalchemy import create_engine, text
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.engine import make_url
from config import settings

SQLALCHEMY_DATABASE_URL = settings.DATABASE_URL

engine = create_engine(
    SQLALCHEMY_DATABASE_URL,
    pool_pre_ping=True,
    pool_recycle=3600,
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


@lru_cache(maxsize=100)
def _get_tenant_session_factory(database_name: str):
    tenant_url = make_url(settings.DATABASE_URL).set(database=database_name)
    tenant_engine = create_engine(
        tenant_url,
        pool_pre_ping=True,
        pool_recycle=3600,
    )
    return sessionmaker(autocommit=False, autoflush=False, bind=tenant_engine)


def get_tenant_session_factory(database_name: str):
    normalized_database_name = settings.database_name_from_client(database_name)
    return _get_tenant_session_factory(normalized_database_name)


def get_db(database_name: str = Query(..., alias="db_name")):
    try:
        session_factory = get_tenant_session_factory(database_name)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    db: Session = session_factory()
    try:
        yield db
    finally:
        db.close()


def test_connection():
    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
            print("✅ Database connection successful!")

            version = conn.execute(text("SELECT version()")).scalar()
            print("PostgreSQL Version:", version)

    except Exception as e:
        print("❌ Database connection failed!")
        print(e)


if __name__ == "__main__":
    test_connection()