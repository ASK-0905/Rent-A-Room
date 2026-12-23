r"""
Migrate all Rent A Room tables and records from a local MySQL database
to the TiDB Cloud database configured in backend/.env.

Usage (from backend/):
    .\venv\Scripts\python.exe scripts\migrate_local_to_tidb.py ^
        --source "mysql+pymysql://root:LOCAL_PASSWORD@localhost:3306/rent_a_room_db"
"""

import argparse
import os
import sys
from pathlib import Path

from sqlalchemy import create_engine, inspect, text
from sqlalchemy.engine import make_url
from sqlalchemy.orm import sessionmaker

# Ensure backend/ is on sys.path when executed as scripts/migrate_local_to_tidb.py
BACKEND_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BACKEND_DIR))

from app.database.base import Base  # noqa: E402
from app.database.connection import build_database_config  # noqa: E402
from app.models import enquiry as enquiry_models  # noqa: E402, F401
from app.models import room as room_models  # noqa: E402, F401
from app.models import room_image as room_image_models  # noqa: E402, F401
from app.models import user as user_models  # noqa: E402, F401

TABLE_MIGRATION_ORDER = [
    ("users", "user_id"),
    ("user_roles", "role_id"),
    ("rooms", "room_id"),
    ("room_images", "image_id"),
    ("enquiries", "enquiry_id"),
]


def ensure_target_database_exists(target_url, connect_args):
    """Create the target database schema in TiDB Cloud if it does not exist yet."""
    db_name = target_url.database
    if not db_name:
        raise ValueError("Target database name is missing in .env configuration.")

    server_url = target_url.set(database=None)
    server_engine = create_engine(server_url, connect_args=connect_args, pool_pre_ping=True)
    try:
        with server_engine.connect() as conn:
            safe_db = db_name.replace("`", "")
            conn.execute(
                text(
                    f"CREATE DATABASE IF NOT EXISTS `{safe_db}` "
                    "CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci"
                )
            )
            conn.commit()
    finally:
        server_engine.dispose()


def migrate_data(source_url_str: str) -> None:
    if source_url_str.startswith("mysql://"):
        source_url_str = "mysql+pymysql://" + source_url_str[len("mysql://") :]

    source_url = make_url(source_url_str)
    target_url, target_connect_args = build_database_config()

    if (
        (source_url.host or "").lower() == (target_url.host or "").lower()
        and (source_url.port or 3306) == (target_url.port or 3306)
        and source_url.database == target_url.database
    ):
        raise SystemExit(
            "Source and target point to the same database. "
            "Update backend/.env with your TiDB Cloud credentials before running migration."
        )

    print(f"Source DB : {source_url.host}:{source_url.port or 3306}/{source_url.database}")
    print(f"Target DB : {target_url.host}:{target_url.port or 4000}/{target_url.database}")

    ensure_target_database_exists(target_url, target_connect_args)

    source_engine = create_engine(source_url, pool_pre_ping=True)
    target_engine = create_engine(
        target_url,
        connect_args=target_connect_args,
        pool_pre_ping=True,
    )

    try:
        # Create all 5 tables and foreign key relationships in TiDB Cloud
        Base.metadata.create_all(bind=target_engine)

        source_inspector = inspect(source_engine)
        existing_source_tables = set(source_inspector.get_table_names())

        SourceSession = sessionmaker(bind=source_engine)
        TargetSession = sessionmaker(bind=target_engine)

        with SourceSession() as src_db, TargetSession() as tgt_db:
            for table_name, pk_col in TABLE_MIGRATION_ORDER:
                if table_name not in existing_source_tables:
                    print(f"  [skip] {table_name}: not found in source database")
                    continue

                table = Base.metadata.tables[table_name]
                src_rows = src_db.execute(table.select()).mappings().all()

                existing_pks = {
                    row[0]
                    for row in tgt_db.execute(
                        text(f"SELECT `{pk_col}` FROM `{table_name}`")
                    ).all()
                }

                to_insert = [
                    dict(row) for row in src_rows if row[pk_col] not in existing_pks
                ]

                if to_insert:
                    tgt_db.execute(table.insert(), to_insert)
                    tgt_db.commit()

                # Reset AUTO_INCREMENT past current max PK so new inserts do not collide
                max_pk_row = tgt_db.execute(
                    text(f"SELECT COALESCE(MAX(`{pk_col}`), 0) FROM `{table_name}`")
                ).scalar()
                next_auto_inc = int(max_pk_row or 0) + 1
                tgt_db.execute(
                    text(f"ALTER TABLE `{table_name}` AUTO_INCREMENT = {next_auto_inc}")
                )
                tgt_db.commit()

                tgt_count = tgt_db.execute(
                    text(f"SELECT COUNT(*) FROM `{table_name}`")
                ).scalar()
                print(
                    f"  [ok]   {table_name:<12} | source={len(src_rows):<4} | "
                    f"inserted={len(to_insert):<4} | target_total={tgt_count}"
                )

        print("\nMigration to TiDB Cloud completed successfully!")
    finally:
        source_engine.dispose()
        target_engine.dispose()


def main():
    parser = argparse.ArgumentParser(
        description="Migrate local MySQL data to TiDB Cloud configured in backend/.env."
    )
    parser.add_argument(
        "--source",
        default=os.getenv("SOURCE_MYSQL_URL", ""),
        help="Source local MySQL SQLAlchemy URL (e.g. mysql+pymysql://root:pass@localhost:3306/rent_a_room_db)",
    )
    args = parser.parse_args()

    if not args.source:
        raise SystemExit(
            "Missing --source URL. Example:\n"
            '  .\\venv\\Scripts\\python.exe scripts\\migrate_local_to_tidb.py '
            '--source "mysql+pymysql://root:YOUR_LOCAL_PASSWORD@localhost:3306/rent_a_room_db"'
        )

    migrate_data(args.source)


if __name__ == "__main__":
    main()
