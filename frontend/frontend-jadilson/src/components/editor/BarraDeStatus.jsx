import { cn } from "@/lib/cn";
import { ZOOMS } from "@/lib/editor";

function AlternadorDoAutocompletar({ ligado, aoAlternar }) {
  return (
    <button type="button" role="switch" aria-checked={ligado} onClick={aoAlternar} className="hover:text-ink flex items-center gap-2 transition-colors">
      <span className={cn("size-2 rounded-full", ligado ? "bg-status-ok" : "bg-ink-muted")} />
      Autocompletar da IA {ligado ? "ligado" : "desligado"}
    </button>
  );
}

function SeletorDeZoom({ zoom, aoMudar }) {
  return (
    <div className="ml-auto flex items-center gap-1" role="group" aria-label="Zoom">
      {ZOOMS.map((valor) => (
        <button
          key={valor}
          type="button"
          aria-pressed={zoom === valor}
          onClick={() => aoMudar(valor)}
          className={cn("h-6 rounded-[6px] px-2", zoom === valor ? "bg-surface-muted text-ink" : "hover:text-ink")}
        >
          {valor}%
        </button>
      ))}
    </div>
  );
}

export function BarraDeStatus({ editor, paginas, autocompletar, zoom, aoMudarZoom }) {
  const { characterCount } = editor.storage;

  return (
    <div className="border-border text-12 text-ink-muted flex shrink-0 flex-wrap items-center gap-x-6 gap-y-2 border-t px-4 py-2 tabular-nums">
      <span>
        {paginas} {paginas === 1 ? "página" : "páginas"} (A4)
      </span>
      <span>{characterCount.words()} palavras</span>
      <span>{characterCount.characters()} caracteres</span>
      <AlternadorDoAutocompletar ligado={autocompletar.ligado} aoAlternar={autocompletar.alternar} />
      {autocompletar.ligado && autocompletar.iaSemResposta && (
        <span role="status" className="text-status-atencao-ink">
          IA sem resposta agora (limite do modelo gratuito). Tente de novo em instantes.
        </span>
      )}
      <SeletorDeZoom zoom={zoom} aoMudar={aoMudarZoom} />
    </div>
  );
}
