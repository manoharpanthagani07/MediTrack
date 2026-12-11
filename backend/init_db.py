"""
Database initialization script for MediTrack.
Ensures the MySQL database `meditrack_db` exists and creates all SQLAlchemy tables.
"""

import pymysql
from app.config import get_settings
from app.database import Base, engine
import app.models  # noqa: F401 - register all ORM models


def ensure_database_exists():
    settings = get_settings()
    conn = pymysql.connect(
        host=settings.DB_HOST,
        port=settings.DB_PORT,
        user=settings.DB_USER,
        password=settings.DB_PASSWORD,
        charset="utf8mb4",
    )
    try:
        with conn.cursor() as cursor:
            cursor.execute(
                f"CREATE DATABASE IF NOT EXISTS `{settings.DB_NAME}` "
                "CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
            )
        conn.commit()
    finally:
        conn.close()


def init_tables():
    ensure_database_exists()
    Base.metadata.create_all(bind=engine)
    print("Database and tables verified successfully.")


if __name__ == "__main__":
    init_tables()
