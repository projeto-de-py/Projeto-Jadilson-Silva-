import { useRef } from "react";
import { IconArrowUpDocument, IconChevronLeft, IconDocumentBadgePlus, IconFolderBadgePlus, IconSquareAndPencil } from "symbols-react";
import { Button } from "@/components/ui";

function TituloDaPasta({ pasta, aoVoltar }) {
  return (
    <>
      <button type="button" onClick={aoVoltar} className="text-13 text-ink-muted hover:text-ink inline-flex items-center gap-1 transition-colors">
        <IconChevronLeft className="size-3.5" fill="currentColor" />
        Todas as pastas
      </button>
      <h2 className="font-heading text-24 text-ink truncate font-bold tracking-tight">{pasta.nome}</h2>
      <p className="text-14 text-ink-muted">
        {pasta.tipo === "cliente" ? "Documentos deste cliente, organizados por processo." : "Documentos desta pasta."}
      </p>
    </>
  );
}

function TituloGeral() {
  return (
    <>
      <h2 className="font-heading text-24 text-ink font-bold tracking-tight">Documentos</h2>
      <p className="text-14 text-ink-muted">
        Uma pasta por cliente com processo, mais as suas próprias pastas. Abra uma para ver e redigir as peças.
      </p>
    </>
  );
}

export function CabecalhoDeDocumentos({ pasta, aoVoltar, aoEditarPasta, aoNovaPasta, aoImportar, aoNovoDocumento }) {
  const campoDeArquivo = useRef(null);

  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div className="min-w-0">{pasta ? <TituloDaPasta pasta={pasta} aoVoltar={aoVoltar} /> : <TituloGeral />}</div>
      <div className="flex flex-wrap gap-2">
        {pasta ? (
          <Button variant="secondary" className="gap-2" onClick={() => aoEditarPasta(pasta)}>
            <IconSquareAndPencil className="size-4" fill="currentColor" />
            Personalizar pasta
          </Button>
        ) : (
          <Button variant="secondary" className="gap-2" onClick={aoNovaPasta}>
            <IconFolderBadgePlus className="size-4" fill="currentColor" />
            Nova pasta
          </Button>
        )}
        <input ref={campoDeArquivo} type="file" accept=".docx,.txt,.html,.htm,.pdf" className="hidden" onChange={aoImportar} />
        <Button variant="secondary" className="gap-2" onClick={() => campoDeArquivo.current?.click()}>
          <IconArrowUpDocument className="size-4" fill="currentColor" />
          Importar documento
        </Button>
        <Button variant="primary" className="gap-2" onClick={aoNovoDocumento}>
          <IconDocumentBadgePlus className="size-4" fill="currentColor" />
          Novo documento
        </Button>
      </div>
    </div>
  );
}
