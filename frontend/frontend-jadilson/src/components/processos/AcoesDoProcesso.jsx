import { IconClockBadgeCheckmark, IconFolder, IconSquareAndPencil, IconTrash } from "symbols-react";
import { Button } from "@/components/ui";

export function AcoesDoProcesso({ processo, acoes }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button variant="secondary" className="h-8 gap-2 px-4 text-12" onClick={() => acoes.verAndamentos(processo)}>
        <IconClockBadgeCheckmark className="size-3.5" fill="currentColor" />
        Andamentos
      </Button>
      <Button variant="ghost" className="h-8 gap-2 px-4 text-12" onClick={() => acoes.abrirDocumentos(processo)}>
        <IconFolder className="size-3.5" fill="currentColor" />
        Documentos
      </Button>
      <Button variant="ghost" className="h-8 gap-2 px-4 text-12 text-accent hover:text-accent-hover" onClick={() => acoes.editar(processo)}>
        <IconSquareAndPencil className="size-3.5" fill="currentColor" />
        Editar processo
      </Button>
      <Button variant="ghost" className="h-8 gap-2 px-4 text-12 text-status-vencido-ink hover:text-status-vencido" onClick={() => acoes.arquivar(processo)}>
        <IconTrash className="size-3.5" fill="currentColor" />
        Remover
      </Button>
    </div>
  );
}
