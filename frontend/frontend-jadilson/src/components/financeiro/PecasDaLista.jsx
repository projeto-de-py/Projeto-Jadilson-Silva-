import { IconArrowUpRight, IconBanknote, IconTrash } from "symbols-react";
import { Button, Card, EmptyState, Modal, Skeleton } from "@/components/ui";

export function ErroDoFinanceiro({ erro }) {
  const restrito = erro.status === 403;
  return (
    <EmptyState
      icon={IconBanknote}
      titulo={restrito ? "Área do advogado principal" : "Não foi possível carregar"}
      descricao={restrito ? "O financeiro e as assinaturas só aparecem para o advogado principal do escritório." : erro.message}
    />
  );
}

export function EsqueletoDaLista({ larguraDoTitulo = "w-48", larguraDoSubtitulo = "w-32", larguraDoSelo = "w-20" }) {
  return (
    <Card className="divide-border divide-y">
      {[1, 2, 3].map((posicao) => (
        <div key={posicao} className="flex items-center justify-between gap-4 p-6">
          <div className="flex-1 space-y-2">
            <Skeleton className={`h-4 ${larguraDoTitulo}`} />
            <Skeleton className={`h-3 ${larguraDoSubtitulo}`} />
          </div>
          <Skeleton className={`h-6 ${larguraDoSelo} rounded-badge`} />
        </div>
      ))}
    </Card>
  );
}

export function LinkExterno({ href, children }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="text-13 text-primary hover:text-primary-hover inline-flex items-center gap-1 font-medium">
      {children} <IconArrowUpRight className="size-3.5" fill="currentColor" />
    </a>
  );
}

export function BotaoExcluir({ rotulo, titulo, aoClicar }) {
  return (
    <button
      type="button"
      onClick={aoClicar}
      aria-label={rotulo}
      title={titulo}
      className="text-ink-muted hover:text-status-vencido hover:bg-surface-muted flex size-8 shrink-0 items-center justify-center rounded-input transition-colors"
    >
      <IconTrash className="size-4" fill="currentColor" />
    </button>
  );
}

export function ModalDeExclusao({ exclusao, titulo, descricao, rotuloDoBotao }) {
  const { itemParaExcluir, excluindo, cancelar, confirmar } = exclusao;

  return (
    <Modal
      open={!!itemParaExcluir}
      onOpenChange={(aberto) => !aberto && !excluindo && cancelar()}
      titulo={titulo}
      descricao={itemParaExcluir ? descricao(itemParaExcluir) : undefined}
      footer={
        <>
          <Button variant="secondary" type="button" onClick={cancelar} disabled={excluindo}>
            Cancelar
          </Button>
          <Button variant="danger" type="button" loading={excluindo} onClick={confirmar} className="gap-2">
            <IconTrash className="size-4" fill="currentColor" />
            {rotuloDoBotao}
          </Button>
        </>
      }
    />
  );
}
