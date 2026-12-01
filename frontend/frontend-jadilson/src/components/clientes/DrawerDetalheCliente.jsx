import { IconFolder, IconSquareAndPencil } from "symbols-react";
import { Badge, Button, Drawer } from "@/components/ui";
import { rotuloDoTipo } from "@/lib/clientes";

function LinhaDeDado({ rotulo, valor, truncar = false }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="text-ink-muted">{rotulo}</span>
      <span className={`text-ink font-medium ${truncar ? "truncate" : ""}`}>{valor}</span>
    </div>
  );
}

function ListaDeProcessos({ processos, aoAbrirProcesso }) {
  if (processos.length === 0) {
    return (
      <p className="border-border text-ink-muted rounded-input border border-dashed px-4 py-4 text-center text-12">
        Nenhum processo vinculado a este cliente.
      </p>
    );
  }

  return (
    <ul className="space-y-2">
      {processos.map((processo) => (
        <li key={processo.id}>
          <button
            type="button"
            onClick={() => aoAbrirProcesso(processo)}
            className="border-border bg-surface hover:border-primary/40 flex w-full items-center justify-between gap-3 rounded-input border px-4 py-3 text-left transition-colors"
          >
            <div className="min-w-0">
              <p className="text-13 font-semibold text-ink tabular-nums truncate">{processo.numero}</p>
              <p className="text-12 text-ink-muted truncate">{processo.tipoAcao}</p>
            </div>
            <Badge tone="neutral" className="shrink-0">{processo.status}</Badge>
          </button>
        </li>
      ))}
    </ul>
  );
}

export function DrawerDetalheCliente({ cliente, processos, aoFechar, aoEditar, aoAbrirProcesso }) {
  return (
    <Drawer
      open={!!cliente}
      onOpenChange={(aberto) => !aberto && aoFechar()}
      titulo={cliente?.nome}
      descricao={cliente ? `${rotuloDoTipo(cliente.tipo)} · ${cliente.documento}` : undefined}
      footer={
        cliente && (
          <Button variant="secondary" onClick={() => aoEditar(cliente)} className="gap-2">
            <IconSquareAndPencil className="size-4" fill="currentColor" />
            Editar cliente
          </Button>
        )
      }
    >
      {cliente && (
        <div className="space-y-6">
          <div className="bg-surface-muted/50 border-border space-y-2.5 rounded-card border p-4 text-13">
            <LinhaDeDado rotulo="Telefone" valor={cliente.telefone} />
            {cliente.email && <LinhaDeDado rotulo="E-mail" valor={cliente.email} truncar />}
            <LinhaDeDado rotulo="Cidade" valor={cliente.cidade} />
          </div>

          <div className="space-y-3">
            <h3 className="text-14 font-semibold text-ink flex items-center gap-2">
              <IconFolder className="size-4 text-primary" fill="currentColor" />
              Processos ({processos.length})
            </h3>
            <ListaDeProcessos processos={processos} aoAbrirProcesso={aoAbrirProcesso} />
          </div>
        </div>
      )}
    </Drawer>
  );
}
