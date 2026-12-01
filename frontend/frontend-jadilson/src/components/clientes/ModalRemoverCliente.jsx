import { IconTrash } from "symbols-react";
import { Button, Modal } from "@/components/ui";

export function ModalRemoverCliente({ cliente, removendo, aoConfirmar, aoCancelar }) {
  return (
    <Modal
      open={!!cliente}
      onOpenChange={(aberto) => !aberto && !removendo && aoCancelar()}
      titulo="Remover cliente?"
      descricao={cliente ? `Tem certeza de que deseja remover "${cliente.nome}" do banco de dados?` : undefined}
      footer={
        <>
          <Button variant="secondary" type="button" onClick={aoCancelar} disabled={removendo}>
            Cancelar
          </Button>
          <Button variant="danger" type="button" loading={removendo} onClick={aoConfirmar} className="gap-2">
            <IconTrash className="size-4" fill="currentColor" />
            Remover cliente
          </Button>
        </>
      }
    />
  );
}
