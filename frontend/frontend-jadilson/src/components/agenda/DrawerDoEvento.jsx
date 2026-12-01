import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { IconCalendar, IconClock, IconMappin, IconTextAlignleft, IconTrash } from "symbols-react";
import { Badge, Button, Drawer } from "@/components/ui";
import { NOMES_TIPOS, TIPOS, fimDoEvento, nomeDoResponsavel } from "@/lib/agenda";

function Detalhe({ icone: Icone, className = "text-ink", children }) {
  return (
    <div className="flex items-start gap-4">
      <Icone className="text-ink-muted mt-0.5 size-4 shrink-0" fill="currentColor" />
      <dd className={`text-14 ${className}`}>{children}</dd>
    </div>
  );
}

function BotaoExcluir({ aoExcluir }) {
  return (
    <Button variant="secondary" className="gap-2 text-status-vencido-ink" onClick={aoExcluir}>
      <IconTrash className="size-4" fill="currentColor" />
      Excluir evento
    </Button>
  );
}

export function DrawerDoEvento({ evento, usuario, contribuidores, aoFechar, aoExcluir }) {
  const podeExcluir = evento && (evento.criado_por_id === usuario.id || usuario.administrador);

  return (
    <Drawer
      open={!!evento}
      onOpenChange={(aberto) => !aberto && aoFechar()}
      titulo={evento?.titulo ?? "Evento"}
      footer={podeExcluir && <BotaoExcluir aoExcluir={() => aoExcluir(evento.id)} />}
    >
      {evento && (
        <div className="space-y-6">
          <Badge tone={(TIPOS[evento.tipo] ?? TIPOS[NOMES_TIPOS[0]]).tom}>{evento.tipo}</Badge>
          <dl className="space-y-4">
            <Detalhe icone={IconCalendar} className="text-ink capitalize">
              {format(evento.data, "EEEE, d 'de' MMMM 'de' yyyy", { locale: ptBR })}
            </Detalhe>
            <Detalhe icone={IconClock} className="text-ink tabular-nums">
              {format(evento.data, "HH:mm")} – {format(fimDoEvento(evento), "HH:mm")}
            </Detalhe>
            {evento.local && <Detalhe icone={IconMappin}>{evento.local}</Detalhe>}
            <div className="flex items-start gap-4">
              <dd className="text-14 text-ink-muted">Responsável: {nomeDoResponsavel(evento, contribuidores)}</dd>
            </div>
            {evento.descricao && (
              <Detalhe icone={IconTextAlignleft} className="text-ink-muted">
                {evento.descricao}
              </Detalhe>
            )}
          </dl>
        </div>
      )}
    </Drawer>
  );
}
