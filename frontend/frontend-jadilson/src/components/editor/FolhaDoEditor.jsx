import { createPortal } from "react-dom";
import { EditorContent } from "@tiptap/react";
import { CartaoSugestao } from "@/components/ia/CartaoSugestao";
import { DiffSugestao } from "@/components/ia/DiffSugestao";
import { PADRAO_PAGINA } from "@/lib/documentos";

function SugestaoNaFolha({ sugestao, aoAprovar, aoRecusar }) {
  if (sugestao._modo === "diff") {
    return <DiffSugestao sugestao={sugestao} inline={Boolean(sugestao._inline)} aoAprovar={aoAprovar} aoRecusar={aoRecusar} />;
  }
  return <CartaoSugestao sugestao={sugestao} aoAdicionar={aoAprovar} aoIgnorar={aoRecusar} />;
}

/** Mesa de trabalho com a folha A4. As sugestões são desenhadas dentro da folha (portais). */
export function FolhaDoEditor({ editor, folhaRef, zoom, sugestoes, alvos, aoAprovar, aoRecusar }) {
  return (
    <div className="bg-surface-muted h-[70vh] overflow-auto p-6 xl:h-auto xl:min-h-0">
      <div className="mx-auto w-max" style={{ zoom: zoom / 100 }}>
        <div ref={folhaRef} className="folha-a4" style={{ padding: PADRAO_PAGINA.margens }}>
          <EditorContent editor={editor} />
        </div>
      </div>
      {sugestoes.map((sugestao) =>
        alvos[sugestao.id]
          ? createPortal(
              <SugestaoNaFolha key={sugestao.id} sugestao={sugestao} aoAprovar={aoAprovar} aoRecusar={aoRecusar} />,
              alvos[sugestao.id],
              sugestao.id,
            )
          : null,
      )}
    </div>
  );
}
