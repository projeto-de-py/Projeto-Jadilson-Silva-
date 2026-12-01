import { Button, Modal } from "@/components/ui";

export function ModalExcluirDocumento({ documento, aoConfirmar, aoCancelar }) {
  return (
    <Modal
      open={!!documento}
      onOpenChange={(aberto) => !aberto && aoCancelar()}
      titulo="Excluir documento?"
      descricao={documento ? `“${documento.titulo}” será removido deste navegador.` : undefined}
      footer={
        <>
          <Button variant="secondary" onClick={aoCancelar}>
            Cancelar
          </Button>
          <Button variant="danger" onClick={() => aoConfirmar(documento)}>
            Excluir
          </Button>
        </>
      }
    />
  );
}
