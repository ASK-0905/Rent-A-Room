import os
from typing import Any, Dict, Tuple

import certifi
from dotenv import load_dotenv
from sqlalchemy import create_engine, text
from sqlalchemy.engine import URL, make_url
from sqlalchemy.orm import sessionmaker

# Load environment variables from backend/.env
load_dotenv()

_SSL_QUERY_KEYS = {
    "ssl",
    "ssl_ca",
    "ssl-ca",
    "ssl_mode",
    "ssl-mode",
    "ssl_verify_cert",
    "ssl_verify_identity",
}


def build_database_config() -> Tuple[Any, Dict[str, Any]]:
    """
    Build SQLAlchemy database URL and PyMySQL connect_args from environment variables.
    Supports both TiDB Cloud (TLS-enabled on port 4000) and standard local MySQL.
    """
    raw_url = (
        os.getenv("DATABASE_URL")
        or os.getenv("MYSQL_DATABASE_URL")
        or ""
    ).strip()

    db_host = os.getenv("DB_HOST", "").strip()
    db_port = os.getenv("DB_PORT", "").strip()
    db_user = os.getenv("DB_USER", "").strip()
    db_password = os.getenv("DB_PASSWORD", "")
    db_name = os.getenv("DB_NAME", "rent_a_room_db").strip() or "rent_a_room_db"

    ssl_mode_env = os.getenv("DB_SSL_MODE", "auto").strip().lower()
    ssl_ca_env = (os.getenv("DB_SSL_CA") or os.getenv("TIDB_SSL_CA") or "").strip()

    had_ssl_query_param = False

    if db_host and db_user and not raw_url:
        port_num = int(db_port) if db_port else 4000
        url: Any = URL.create(
            drivername="mysql+pymysql",
            username=db_user,
            password=db_password,
            host=db_host,
            port=port_num,
            database=db_name,
        )
    else:
        if not raw_url:
            raw_url = "mysql+pymysql://root:root@localhost:3306/rent_a_room_db"
        if raw_url.startswith("mysql://"):
            raw_url = "mysql+pymysql://" + raw_url[len("mysql://") :]

        parsed = make_url(raw_url)
        clean_query = {}
        for key, value in parsed.query.items():
            if key.lower() in _SSL_QUERY_KEYS:
                had_ssl_query_param = True
                if key.lower() in {"ssl_ca", "ssl-ca"} and not ssl_ca_env:
                    ssl_ca_env = str(value)
            else:
                clean_query[key] = value
        url = parsed.set(query=clean_query)

    host_lower = (url.host or "").lower()
    port_val = url.port or 3306
    is_tidb_cloud = host_lower.endswith("tidbcloud.com") or port_val == 4000

    if ssl_mode_env in {"false", "0", "disable", "disabled", "off"}:
        use_ssl = False
    elif ssl_mode_env in {"true", "1", "require", "required", "verify_ca", "verify_identity", "on"}:
        use_ssl = True
    else:
        # Auto-enable TLS for TiDB Cloud, custom CA paths, or URLs specifying SSL options
        use_ssl = is_tidb_cloud or bool(ssl_ca_env) or had_ssl_query_param

    connect_args: Dict[str, Any] = {}
    if use_ssl:
        ca_path = ssl_ca_env or certifi.where()
        if not os.path.isfile(ca_path):
            raise FileNotFoundError(
                f"Configured SSL CA certificate file was not found: {ca_path}"
            )
        connect_args["ssl_ca"] = ca_path
        connect_args["ssl_verify_cert"] = True
        connect_args["ssl_verify_identity"] = ssl_mode_env not in {"require", "required", "verify_ca"}

    return url, connect_args


DATABASE_URL, CONNECT_ARGS = build_database_config()

# Create SQLAlchemy engine with pool health checks and TiDB Cloud idle-timeout recycle
engine = create_engine(
    DATABASE_URL,
    connect_args=CONNECT_ARGS,
    pool_pre_ping=True,
    pool_recycle=300,
    pool_size=5,
    max_overflow=10,
    echo=False,
)

# Session factory for database transactions
SessionLocal = sessionmaker(
    autocommit=False,
    autoflush=False,
    bind=engine,
)


def get_db():
    """FastAPI dependency that yields a database session and closes it safely."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def check_database_connection() -> bool:
    """Verify database connectivity by executing a lightweight SELECT 1 query."""
    with engine.connect() as connection:
        connection.execute(text("SELECT 1"))
    return True
