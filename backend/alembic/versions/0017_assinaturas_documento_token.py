"""assinaturas: zapsign_doc_token vira documento_token (o provedor agora e so o Autentique)"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "0017_assinaturas_documento_token"
down_revision: Union[str, None] = "0016_config_escritorio_unica"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def _renomear(antiga: str, nova: str, restricao_antiga: str, restricao_nova: str) -> None:
    # Em passos separados: o SQLite refaz a tabela a cada lote, e a regra de valor unico
    # precisa ser recriada ja com o nome novo da coluna.
    with op.batch_alter_table("assinaturas") as lote:
        lote.drop_constraint(restricao_antiga, type_="unique")
    with op.batch_alter_table("assinaturas") as lote:
        lote.alter_column(antiga, new_column_name=nova, existing_type=sa.String(length=80), existing_nullable=True)
    with op.batch_alter_table("assinaturas") as lote:
        lote.create_unique_constraint(restricao_nova, [nova])


def upgrade() -> None:
    _renomear("zapsign_doc_token", "documento_token", "uq_assinaturas_zapsign_doc_token", "uq_assinaturas_documento_token")


def downgrade() -> None:
    _renomear("documento_token", "zapsign_doc_token", "uq_assinaturas_documento_token", "uq_assinaturas_zapsign_doc_token")
