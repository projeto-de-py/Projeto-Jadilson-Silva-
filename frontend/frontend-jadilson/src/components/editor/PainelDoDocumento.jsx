import { Button, Select } from "@/components/ui";
import { PainelChatIA } from "@/components/ia/PainelChatIA";
import { PainelEntidades } from "@/components/ia/PainelEntidades";
import { PADRAO_PAGINA } from "@/lib/documentos";
import { ABAS_DO_PAINEL, dadosParaInserir, titulosDoDocumento } from "@/lib/editor";
import { cn } from "@/lib/cn";

function AbaDoProcesso({ editor, processos, processoId, processo, aoMudarProcesso }) {
  const dados = dadosParaInserir(processo);

  return (
    <>
      <Select value={processoId} onChange={(evento) => aoMudarProcesso(evento.target.value)} aria-label="Processo vinculado" className="text-13">
        <option value="">Escolha um processo…</option>
        {processos.map((item) => (
          <option key={item.id} value={item.id}>
            {item.cliente}
          </option>
        ))}
      </Select>
      {dados.length > 0 ? (
        <ul className="space-y-1">
          {dados.map(([rotulo, valor]) => (
            <li key={rotulo}>
              <button
                type="button"
                onClick={() => editor.chain().focus().insertContent(valor).run()}
                className="hover:bg-surface-muted w-full rounded-input px-2 py-1 text-left transition-colors"
              >
                <span className="text-11 text-ink-muted block">{rotulo} · inserir</span>
                <span className="text-13 text-ink block truncate">{valor}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-12 text-ink-muted">Vincule um processo: os campos da peça (cliente, número, vara, valor da causa) são preenchidos automaticamente.</p>
      )}
      <p className="text-12 text-ink-muted border-border border-t pt-3">
        {PADRAO_PAGINA.nome}: margens 3 cm (sup. e esq.) e 2 cm, Times New Roman 12, entrelinhas 1,5.
      </p>
    </>
  );
}

function AbaDaEstrutura({ editor, titulos }) {
  if (titulos.length === 0) {
    return <p className="text-12 text-ink-muted">Use os estilos Título e Seção para montar o índice da peça.</p>;
  }

  const irPara = (pos) => editor.chain().focus().setTextSelection(pos + 1).scrollIntoView().run();

  return (
    <ul className="space-y-0.5">
      {titulos.map((titulo, indice) => (
        <li key={`${titulo.pos}-${indice}`}>
          <button
            type="button"
            onClick={() => irPara(titulo.pos)}
            style={{ paddingLeft: `${(titulo.nivel - 1) * 12 + 8}px` }}
            className="text-12 text-ink-muted hover:bg-surface-muted hover:text-ink w-full truncate rounded-input py-1 pr-2 text-left transition-colors"
          >
            {titulo.texto || "Sem título"}
          </button>
        </li>
      ))}
    </ul>
  );
}

function AbaDeConferencia({ editor, aoAbrirJuros, aoLocalizarTrecho }) {
  return (
    <>
      <section className="space-y-2">
        <h3 className="text-13 text-ink font-semibold">Juros do contrato</h3>
        <Button variant="secondary" className="w-full" onClick={aoAbrirJuros}>
          Comparar juros (Banco Central)
        </Button>
        <p className="text-12 text-ink-muted">Compara a taxa do contrato com a média de mercado do mês e insere o parágrafo na peça.</p>
      </section>
      <section className="border-border space-y-2 border-t pt-4">
        <h3 className="text-13 text-ink font-semibold">Conferência da peça</h3>
        <PainelEntidades obterTexto={() => editor.getText()} aoLocalizar={aoLocalizarTrecho} />
      </section>
    </>
  );
}

function AbasDoDocumento({ editor, aba, aoMudarAba, processos, processoId, processo, aoMudarProcesso, aoAbrirJuros, aoLocalizarTrecho }) {
  const titulos = titulosDoDocumento(editor);

  return (
    <>
      <div role="tablist" aria-label="Painel do documento" className="border-border flex shrink-0 gap-1 border-b p-2">
        {ABAS_DO_PAINEL.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={aba === item.id}
            onClick={() => aoMudarAba(item.id)}
            className={cn(
              "text-13 h-8 flex-1 rounded-[8px] px-3 font-medium transition-colors whitespace-nowrap",
              aba === item.id ? "bg-surface-muted text-ink" : "text-ink-muted hover:text-ink",
            )}
          >
            {item.rotulo}
            {item.id === "estrutura" && titulos.length > 0 && <span className="text-11 text-ink-muted ml-1 tabular-nums">{titulos.length}</span>}
          </button>
        ))}
      </div>

      <div role="tabpanel" className="space-y-4 p-4 xl:min-h-0 xl:flex-1 xl:overflow-y-auto">
        {aba === "processo" && (
          <AbaDoProcesso editor={editor} processos={processos} processoId={processoId} processo={processo} aoMudarProcesso={aoMudarProcesso} />
        )}
        {aba === "estrutura" && <AbaDaEstrutura editor={editor} titulos={titulos} />}
        {aba === "conferir" && <AbaDeConferencia editor={editor} aoAbrirJuros={aoAbrirJuros} aoLocalizarTrecho={aoLocalizarTrecho} />}
      </div>
    </>
  );
}

export function PainelDoDocumento({ chatAberto, aoFecharChat, aoSugerir, documento, titulo, ...abas }) {
  const { editor, processo } = abas;

  return (
    <aside className="border-border flex flex-col border-t xl:min-h-0 xl:border-t-0 xl:border-l">
      <div className={cn("xl:min-h-0 xl:flex-1", chatAberto ? "flex flex-col overflow-hidden" : "hidden")}>
        <PainelChatIA
          docId={documento.id}
          processo={processo}
          textoDocumento={editor.getText()}
          area={documento.area}
          tipoPeca={titulo}
          aoSugerir={aoSugerir}
          aoFechar={aoFecharChat}
        />
      </div>
      {!chatAberto && <AbasDoDocumento {...abas} />}
    </aside>
  );
}
