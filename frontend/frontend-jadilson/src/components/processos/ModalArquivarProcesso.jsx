import { IconTrash } from "symbols-react";
import { Button, Modal } from "@/components/ui";

export function ModalArquivarProcesso({ processo, arquivando, aoConfirmar, aoCancelar }) {
  return (
    <Modal
      open={!!processo}
      onOpenChange={(aberto) => !aberto && !arquivando && aoCancelar()}
      titulo="Remover processo?"
      descricao={
        processo
          ? `Tem certeza de que deseja remover o processo "${processo.numero}" (${processo.cliente})? Ele será arquivado e sairá da listagem ativa.`
          : undefined
      }
      footer={
        <>
          <Button variant="secondary" type="button" onClick={aoCancelar} disabled={arquivando}>
            Cancelar
          </Button>
          <Button variant="danger" type="button" loading={arquivando} onClick={aoConfirmar} className="gap-2">
            <IconTrash className="size-4" fill="currentColor" />
            Remover processo
          </Button>
        </>
      }
    />
  );
}
