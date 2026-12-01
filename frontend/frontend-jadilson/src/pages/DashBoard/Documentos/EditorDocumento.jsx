import { useCallback, useMemo, useRef, useState } from "react";
import { Navigate, useParams } from "react-router-dom";
import { useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import TextAlign from "@tiptap/extension-text-align";
import { TextStyleKit } from "@tiptap/extension-text-style";
import Highlight from "@tiptap/extension-highlight";
import { Table, TableCell, TableHeader, TableRow } from "@tiptap/extension-table";
import CharacterCount from "@tiptap/extension-character-count";
import Placeholder from "@tiptap/extension-placeholder";
import { useToast } from "@/components/ui";
import { CaixaIA } from "@/components/ia/CaixaIA";
import { SugestoesIA, TextoFantasma } from "@/components/ia/extensoes";
import { ModalAssinatura } from "@/components/financeiro/ModalAssinatura";
import { ModalCompararJuros } from "@/components/consultas/ModalCompararJuros";
import { EstiloDaFolha } from "@/components/documentos/EstiloDaFolha";
import { BarraDeFormatacao } from "@/components/editor/BarraDeFormatacao";
import { BarraDeStatus } from "@/components/editor/BarraDeStatus";
import { CabecalhoDoEditor } from "@/components/editor/CabecalhoDoEditor";
import { FolhaDoEditor } from "@/components/editor/FolhaDoEditor";
import { PainelDoDocumento } from "@/components/editor/PainelDoDocumento";
import { useSessao } from "@/context/sessao";
import { useCarteira } from "@/data/escritorio";
import { AREAS_DOC } from "@/data/modelos";
import {
  useAlvosDasSugestoes,
  useAutoCompletarIA,
  usePaginasDaFolha,
  usePreencherCamposDoProcesso,
  useSalvamentoAutomatico,
} from "@/hooks/useEditorDeDocumento";
import { useSugestoesNoEditor } from "@/hooks/useSugestoesNoEditor";
import { CampoAuto } from "@/lib/camposDocumento";
import { exportarDocumentoPdf, useDocumentos } from "@/lib/documentos";
import { paragrafoEscapado, posicaoDoTrecho } from "@/lib/editor";
import { cn } from "@/lib/cn";

export function EditorDocumento() {
  const { id } = useParams();
  const { docs, carregando, carregado, atualizar } = useDocumentos();
  // `id` vem da URL (string); comparar como texto evita redirecionar para a
  // lista se um dia a lista voltar a expor `d.id` como número.
  const documento = useMemo(() => docs.find((item) => String(item.id) === id), [docs, id]);
  // A lista vem da API: no primeiro render (ou num F5 dentro do editor) a
  // lista ainda esta vazia e redirecionar aqui perderia o documento.
  if (!documento && (!carregado || carregando)) {
    return (
      <div className="flex h-full items-center justify-center text-13 text-ink-muted">
        Carregando documento…
      </div>
    );
  }
  if (!documento) return <Navigate to="/documentos" replace />;
  return <Editor key={documento.id} documento={documento} atualizar={atualizar} />;
}

function Editor({ documento, atualizar }) {
  const { processos, clientes } = useCarteira();
  const { toast } = useToast();
  const { csrf } = useSessao();

  const [titulo, setTitulo] = useState(documento.titulo);
  const [processoId, setProcessoId] = useState(documento.processoId ? String(documento.processoId) : "");
  const [zoom, setZoom] = useState(100);
  const [aba, setAba] = useState("processo");
  const [chatAberto, setChatAberto] = useState(false);
  const [caixaIAAberta, setCaixaIAAberta] = useState(false);
  const [assinaturaAberta, setAssinaturaAberta] = useState(false);
  const [jurosAberto, setJurosAberto] = useState(false);
  const folhaRef = useRef(null);

  const salvarHtml = useCallback((html) => atualizar(documento.id, { html }), [atualizar, documento.id]);
  const { salvo, agendarSalvamento } = useSalvamentoAutomatico(salvarHtml);
  const { alvos, registrarAlvo } = useAlvosDasSugestoes();

  const editor = useEditor({
    extensions: [
      StarterKit.configure({ heading: { levels: [1, 2, 3] } }),
      TextStyleKit,
      TextAlign.configure({ types: ["heading", "paragraph"] }),
      Highlight,
      Table.configure({ resizable: false }),
      TableRow,
      TableHeader,
      TableCell,
      CharacterCount,
      Placeholder.configure({ placeholder: "Comece a escrever a peça…" }),
      SugestoesIA.configure({ aoRegistrar: registrarAlvo }),
      TextoFantasma,
      CampoAuto,
    ],
    content: documento.html,
    shouldRerenderOnTransaction: true,
    editorProps: { attributes: { class: "doc", spellcheck: "true", lang: "pt-BR" } },
    onUpdate: ({ editor: atual }) => agendarSalvamento(atual),
  });

  usePreencherCamposDoProcesso({ editor, processoId, processos, clientes, aoPreencher: salvarHtml });
  const autocompletar = useAutoCompletarIA({ editor, area: documento.area, csrf });
  const paginas = usePaginasDaFolha(folhaRef, editor);
  const sugestoes = useSugestoesNoEditor(editor);

  if (!editor) return null;

  const processo = processos.find((item) => String(item.id) === processoId);
  const area = AREAS_DOC.find((item) => item.id === documento.area);

  function mudarProcesso(valor) {
    setProcessoId(valor);
    atualizar(documento.id, { processoId: valor });
  }

  function mudarTitulo(valor) {
    setTitulo(valor);
    atualizar(documento.id, { titulo: valor });
  }

  function localizarTrecho(trecho) {
    const posicao = posicaoDoTrecho(editor.state.doc, trecho);
    if (posicao === null) {
      toast({ tipo: "info", titulo: "Trecho não localizado", descricao: "O texto pode ter mudado desde a conferência." });
      return;
    }
    editor.chain().focus().setTextSelection({ from: posicao, to: posicao + trecho.length }).scrollIntoView().run();
  }

  const inserirParagrafo = (texto) => editor.chain().focus().insertContent(paragrafoEscapado(texto)).run();

  return (
    <div className="flex flex-col gap-4 xl:h-[calc(100vh-12rem)]">
      <CabecalhoDoEditor
        titulo={titulo}
        aoMudarTitulo={mudarTitulo}
        area={area}
        tipoDoDocumento={documento.tipo}
        salvo={salvo}
        chatAberto={chatAberto}
        aoAlternarChat={() => setChatAberto((aberto) => !aberto)}
        quantidadeDeSugestoes={sugestoes.sugestoes.length}
        aoEnviarParaAssinatura={() => setAssinaturaAberta(true)}
        aoExportarPdf={() => exportarDocumentoPdf(titulo, editor.getHTML())}
      />

      <div className="bg-surface border-border flex flex-col overflow-hidden rounded-card border xl:min-h-0 xl:flex-1">
        <BarraDeFormatacao editor={editor} />

        <div
          className={cn(
            "grid xl:min-h-0 xl:flex-1 xl:grid-rows-[minmax(0,1fr)]",
            chatAberto ? "xl:grid-cols-[minmax(0,1fr)_390px]" : "xl:grid-cols-[minmax(0,1fr)_320px]",
          )}
        >
          <FolhaDoEditor
            editor={editor}
            folhaRef={folhaRef}
            zoom={zoom}
            sugestoes={sugestoes.sugestoes}
            alvos={alvos}
            aoAprovar={sugestoes.adicionar}
            aoRecusar={sugestoes.ignorar}
          />
          <PainelDoDocumento
            chatAberto={chatAberto}
            aoFecharChat={() => setChatAberto(false)}
            aoSugerir={sugestoes.receber}
            documento={documento}
            titulo={titulo}
            editor={editor}
            aba={aba}
            aoMudarAba={setAba}
            processos={processos}
            processoId={processoId}
            processo={processo}
            aoMudarProcesso={mudarProcesso}
            aoAbrirJuros={() => setJurosAberto(true)}
            aoLocalizarTrecho={localizarTrecho}
          />
        </div>

        <BarraDeStatus editor={editor} paginas={paginas} autocompletar={autocompletar} zoom={zoom} aoMudarZoom={setZoom} />
      </div>

      <ModalCompararJuros open={jurosAberto} onOpenChange={setJurosAberto} aoInserir={inserirParagrafo} />
      <ModalAssinatura open={assinaturaAberta} onOpenChange={setAssinaturaAberta} tituloInicial={titulo} obterHtml={() => editor.getHTML()} />

      <CaixaIA
        open={caixaIAAberta}
        onOpenChange={setCaixaIAAberta}
        processoId={processoId}
        aoMudarProcesso={mudarProcesso}
        textoDocumento={editor.getText()}
        area={documento.area}
        tipoPeca={documento.tipo}
        aoSugerir={sugestoes.receber}
      />

      <EstiloDaFolha />
    </div>
  );
}
