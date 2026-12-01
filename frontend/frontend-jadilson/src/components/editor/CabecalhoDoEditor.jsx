import { Link } from "react-router-dom";
import { IconArrowDownDocument, IconCheckmark, IconChevronLeft, IconSquareAndArrowUp } from "symbols-react";
import { Badge, Button } from "@/components/ui";
import { LogoIA } from "@/components/ia/LogoIA";

function EstadoDeSalvamento({ salvo }) {
  return (
    <span className="text-12 text-ink-muted flex items-center gap-1" role="status">
      {salvo ? (
        <>
          <IconCheckmark className="size-3 text-status-ok" fill="currentColor" /> Salvo
        </>
      ) : (
        "Salvando…"
      )}
    </span>
  );
}

export function CabecalhoDoEditor({
  titulo,
  aoMudarTitulo,
  area,
  tipoDoDocumento,
  salvo,
  chatAberto,
  aoAlternarChat,
  quantidadeDeSugestoes,
  aoEnviarParaAssinatura,
  aoExportarPdf,
}) {
  return (
    <div className="flex shrink-0 flex-wrap items-center gap-4">
      <Link to="/documentos" aria-label="Voltar para documentos" className="text-ink-muted hover:bg-surface-muted hover:text-ink flex size-10 items-center justify-center rounded-input transition-colors">
        <IconChevronLeft className="size-4" fill="currentColor" />
      </Link>
      <div className="min-w-0 flex-1">
        <input
          value={titulo}
          onChange={(evento) => aoMudarTitulo(evento.target.value)}
          aria-label="Título do documento"
          maxLength={120}
          className="font-heading text-24 text-ink focus:border-border w-full truncate rounded-input border border-transparent bg-transparent px-2 py-1 font-bold tracking-tight focus:outline-none"
        />
        <div className="flex items-center gap-2 px-2">
          {area && <Badge tone={area.tom}>{area.rotulo}</Badge>}
          <span className="text-12 text-ink-muted">{tipoDoDocumento}</span>
          <EstadoDeSalvamento salvo={salvo} />
        </div>
      </div>
      <Button variant={chatAberto ? "primary" : "secondary"} className="gap-2" onClick={aoAlternarChat}>
        <LogoIA tamanho={20} cor={chatAberto ? "var(--color-primary-foreground)" : undefined} />
        Perguntar à IA
        {quantidadeDeSugestoes > 0 && (
          <span className="bg-primary text-primary-foreground text-11 flex size-5 items-center justify-center rounded-full tabular-nums">{quantidadeDeSugestoes}</span>
        )}
      </Button>
      <Button variant="secondary" className="gap-2" onClick={aoEnviarParaAssinatura}>
        <IconSquareAndArrowUp className="size-4" fill="currentColor" />
        Enviar para assinatura
      </Button>
      <Button variant="primary" className="gap-2" onClick={aoExportarPdf}>
        <IconArrowDownDocument className="size-4" fill="currentColor" />
        Exportar PDF
      </Button>
    </div>
  );
}
