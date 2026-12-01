"""Unicidade da configuracao geral do escritorio

Revision ID: 0016_config_escritorio_unica
Revises: 0015_documentos
A aplicacao le a configuracao com LIMIT 1 e cria a linha sob demanda
(_obter_ou_criar) - sem esta UNIQUE uma corrida poderia gravar duas linhas e
a escolha passaria a depender da ordenacao. A coluna `chave` e fixa
("unico"): toda linha valida leva o mesmo valor, entao o UNIQUE equivale a
"no maximo UMA linha" em MySQL e SQLite.
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "0016_config_escritorio_unica"
down_revision: Union[str, None] = "0015_documentos"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    with op.batch_alter_table("configuracoes_escritorio") as batch_op:
        batch_op.add_column(
            sa.Column(
                "chave", sa.String(length=20), nullable=False, server_default="unico"
            )
        )
        batch_op.create_unique_constraint(
            "uq_config_escritorio_chave", ["chave"]
        )


def downgrade() -> None:
    with op.batch_alter_table("configuracoes_escritorio") as batch_op:
        batch_op.drop_constraint("uq_config_escritorio_chave", type_="unique")
        batch_op.drop_column("chave")
