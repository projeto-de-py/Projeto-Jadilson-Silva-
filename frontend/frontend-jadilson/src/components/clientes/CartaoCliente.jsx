import {
  IconBuilding2,
  IconEnvelope,
  IconFolder,
  IconMappin,
  IconPerson,
  IconPhone,
  IconSquareAndPencil,
  IconTrash,
} from "symbols-react";
import { Badge, Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui";
import { rotuloDoTipo } from "@/lib/clientes";

const BOTAO_ICONE = "text-ink-muted hover:bg-surface-muted flex size-8 items-center justify-center rounded-input transition-colors";

function Contato({ icone: Icone, className = "", children }) {
  return (
    <div className="flex items-center gap-2">
      <Icone className={`size-3.5 shrink-0 ${className}`} fill="currentColor" />
      <span className="truncate">{children}</span>
    </div>
  );
}

function AcoesDoCartao({ cliente, aoEditar, aoRemover }) {
  return (
    <div className="flex shrink-0 items-center gap-1.5">
      <Badge tone={cliente.tipo === "PF" ? "neutral" : "primary"} className="text-12 font-medium">
        {cliente.tipo}
      </Badge>
      <button
        type="button"
        onClick={() => aoEditar(cliente)}
        aria-label={`Editar cliente ${cliente.nome}`}
        title="Editar cliente"
        className={`${BOTAO_ICONE} hover:text-ink`}
      >
        <IconSquareAndPencil className="size-4" fill="currentColor" />
      </button>
      <button
        type="button"
        onClick={() => aoRemover(cliente)}
        aria-label={`Remover cliente ${cliente.nome}`}
        title="Remover cliente"
        className={`${BOTAO_ICONE} hover:text-status-vencido`}
      >
        <IconTrash className="size-4" fill="currentColor" />
      </button>
    </div>
  );
}

export function CartaoCliente({ cliente, aoEditar, aoRemover, aoVerProcessos }) {
  const TipoIcone = cliente.tipo === "PF" ? IconPerson : IconBuilding2;

  return (
    <Card className="hover:border-accent/40 transition-colors duration-fast flex flex-col justify-between">
      <CardHeader className="pb-4">
        <div className="flex items-start justify-between gap-4">
          <div className="flex min-w-0 items-center gap-4">
            <div className="bg-surface-muted border-border text-primary flex size-12 shrink-0 items-center justify-center rounded-badge border text-16 font-semibold">
              <TipoIcone className="size-5" fill="currentColor" />
            </div>
            <div className="min-w-0">
              <CardTitle className="truncate text-16 font-semibold">{cliente.nome}</CardTitle>
              <CardDescription className="text-12">
                {rotuloDoTipo(cliente.tipo)} · {cliente.documento}
              </CardDescription>
            </div>
          </div>
          <AcoesDoCartao cliente={cliente} aoEditar={aoEditar} aoRemover={aoRemover} />
        </div>
      </CardHeader>

      <CardContent className="space-y-4 pt-0 text-13">
        <div className="space-y-2 border-t border-border/60 pt-4 text-ink-muted">
          <Contato icone={IconPhone} className="text-accent">{cliente.telefone}</Contato>
          {cliente.email && <Contato icone={IconEnvelope}>{cliente.email}</Contato>}
          <Contato icone={IconMappin}>{cliente.cidade}</Contato>
          {cliente.observacoes && (
            <p className="text-12 text-ink-muted/80 pt-1 line-clamp-2">{cliente.observacoes}</p>
          )}
        </div>

        <button
          type="button"
          onClick={() => aoVerProcessos(cliente)}
          className="bg-surface-muted/60 hover:bg-surface-muted flex w-full items-center justify-between rounded-input px-4 py-2 text-12 transition-colors"
        >
          <span className="text-ink-muted flex items-center gap-2">
            <IconFolder className="size-3.5" fill="currentColor" />
            Processos Ativos
          </span>
          <span className="font-semibold text-ink">{cliente.processosAtivos}</span>
        </button>
      </CardContent>
    </Card>
  );
}
