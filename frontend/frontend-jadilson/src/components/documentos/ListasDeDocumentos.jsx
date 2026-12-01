import { Button, HairlineEmptyState } from "@/components/ui";
import { agruparPorProcesso } from "@/lib/pastasDocumentos";
import { CartaoDocumento } from "./CartaoDocumento";

const GRADE_DE_CARTOES = "grid gap-6 sm:grid-cols-2 xl:grid-cols-3";

export function SecaoDePastas({ titulo, vazia, mensagemVazia, children }) {
  return (
    <section className="space-y-4" aria-label={titulo}>
      <h3 className="text-14 text-ink-muted border-border border-b pb-2 font-semibold">{titulo}</h3>
      {vazia && <p className="text-13 text-ink-muted">{mensagemVazia}</p>}
      <ul className="grid gap-x-6 gap-y-8 sm:grid-cols-2 xl:grid-cols-3">{children}</ul>
    </section>
  );
}

function CabecalhoDoProcesso({ processo, quantidade }) {
  return (
    <div className="border-border flex flex-wrap items-baseline gap-x-3 border-b pb-2">
      <h3 className="text-14 text-ink font-semibold">{processo ? processo.numero : "Sem processo vinculado"}</h3>
      {processo && <span className="text-12 text-ink-muted">{processo.tipoAcao}</span>}
      <span className="text-12 text-ink-muted ml-auto tabular-nums">{quantidade}</span>
    </div>
  );
}

function PastaVazia({ aoCriar }) {
  return (
    <HairlineEmptyState
      titulo="Esta pasta ainda não tem documentos"
      descricao="Crie uma peça a partir de um modelo, importe um arquivo ou mova um documento para cá."
      acao={<Button onClick={aoCriar}>Novo documento</Button>}
    />
  );
}

export function ConteudoDaPasta({ pasta, processos, docs, aoAbrir, aoMover, aoExcluir, aoCriar }) {
  if (pasta.docs.length === 0) return <PastaVazia aoCriar={aoCriar} />;

  if (docs.length === 0) {
    return (
      <HairlineEmptyState
        titulo="Nenhum documento corresponde à busca"
        descricao="Tente outro termo ou limpe o filtro de área."
      />
    );
  }

  return (
    <div className="space-y-8">
      {agruparPorProcesso(docs, processos).map(({ chave, processo, docs: doProcesso }) => (
        <section key={chave} className="space-y-4" aria-label={processo ? `Processo ${processo.numero}` : "Sem processo vinculado"}>
          <CabecalhoDoProcesso processo={processo} quantidade={doProcesso.length} />
          <ul className={GRADE_DE_CARTOES}>
            {doProcesso.map((doc) => (
              <CartaoDocumento key={doc.id} doc={doc} aoAbrir={() => aoAbrir(doc)} aoMover={() => aoMover(doc)} aoExcluir={() => aoExcluir(doc)} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

export function ResultadosDaBusca({ docs, nomeDaPasta, aoAbrir, aoMover, aoExcluir }) {
  if (docs.length === 0) {
    return <HairlineEmptyState titulo="Nenhum documento encontrado" descricao="Nenhum documento corresponde à busca." />;
  }

  return (
    <ul className={GRADE_DE_CARTOES}>
      {docs.map((doc) => (
        <CartaoDocumento key={doc.id} doc={doc} cliente={nomeDaPasta(doc)} aoAbrir={() => aoAbrir(doc)} aoMover={() => aoMover(doc)} aoExcluir={() => aoExcluir(doc)} />
      ))}
    </ul>
  );
}
