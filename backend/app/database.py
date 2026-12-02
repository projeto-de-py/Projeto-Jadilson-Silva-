"""Engine, sessao e base do SQLAlchemy."""

from sqlalchemy import create_engine, event
from sqlalchemy.orm import DeclarativeBase, sessionmaker

from app.config import get_settings

settings = get_settings()

connect_args: dict = {}
if settings.database_url.startswith("sqlite"):
    connect_args = {"check_same_thread": False}


def ativar_fks_sqlite(dbapi_connection, _conexao) -> None:
    """Liga `PRAGMA foreign_keys=ON` em uma conexao SQLite.

    O SQLite nasce com as FKs DESLIGADAS por conexao; sem este pragma os
    `ON DELETE SET NULL`/`CASCADE` (ex.: `documentos.cliente_id`) nunca
    disparariam em dev/testes. No MySQL elas sao implicitas - por isto a
    funcao so e registrada quando a URL comeca com "sqlite".
    """
    cursor = dbapi_connection.cursor()
    try:
        cursor.execute("PRAGMA foreign_keys=ON")
    finally:
        cursor.close()


engine = create_engine(
    settings.database_url,
    pool_pre_ping=True,  # reconecta conexoes mortas do MySQL
    # TiDB Cloud encerra conexoes ociosas (~30 min): recicla antes disso
    # para o pool nunca devolver uma conexao ja morta (o pre_ping cobre o
    # resto). Nao remover ao mudar de banco.
    pool_recycle=300,
    connect_args=connect_args,
)

if settings.database_url.startswith("sqlite"):
    event.listen(engine, "connect", ativar_fks_sqlite)

SessionLocal = sessionmaker(
    bind=engine,
    autoflush=False,
    expire_on_commit=False,
)


class Base(DeclarativeBase):
    """Base de todos os models (SQLAlchemy 2.0 declarativo)."""


def get_db():
    """Dependencia do FastAPI: uma sessao por request."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
