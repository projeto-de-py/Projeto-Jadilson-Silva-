import { useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { IconFolderBadgePlus } from "symbols-react";
import { Button, HairlineEmptyState, useToast } from "@/components/ui";
import { CabecalhoDeDocumentos } from "@/components/documentos/CabecalhoDeDocumentos";
import { CartaoPasta } from "@/components/documentos/CartaoPasta";
import { FiltrosDeDocumentos } from "@/components/documentos/FiltrosDeDocumentos";
import { ConteudoDaPasta, ResultadosDaBusca, SecaoDePastas } from "@/components/documentos/ListasDeDocumentos";
import { ModalExcluirDocumento } from "@/components/documentos/ModalExcluirDocumento";
import { ModalMoverDocumento } from "@/components/documentos/ModalMoverDocumento";
import { ModalNovoDocumento } from "@/components/documentos/ModalNovoDocumento";
import { ModalPasta } from "@/components/documentos/ModalPasta";
import { useCarteira } from "@/data/escritorio";
import { useImportarDocumento } from "@/hooks/useImportarDocumento";
import { useDocumentos } from "@/lib/documentos";
import { agruparEmPastas, destinoDoDocumento, maisRecentesPrimeiro } from "@/lib/pastasDocumentos";
import { usePastasPersonalizadas } from "@/lib/pastasPersonalizadas";

const clienteDaPasta = (pasta) => (pasta?.tipo === "cliente" ? Number(pasta.id) : undefined);
const personalizadaDaPasta = (pasta) => (pasta?.tipo === "personalizada" ? pasta.id : undefined);

const MENSAGEM_SEM_CLIENTES = "Nenhum cliente com processo ainda. A pasta aparece quando o primeiro processo for cadastrado.";
const MENSAGEM_SEM_MINHAS_PASTAS = "Crie pastas para organizar do seu jeito, como Modelos ou Contratos.";

function BotaoNovaPasta({ aoClicar }) {
  return (
    <li>
      <button
        type="button"
        onClick={aoClicar}
        className="border-border text-ink-muted hover:text-ink hover:border-ink/40 flex h-full min-h-56 w-full flex-col items-center justify-center gap-3 rounded-card border border-dashed transition-colors"
      >
        <IconFolderBadgePlus className="size-6" fill="currentColor" />
        <span className="text-14 font-medium">Nova pasta</span>
      </button>
    </li>
  );
}

function PastaNaoEncontrada({ carregando, aoVerTodas }) {
  return (
    <HairlineEmptyState
      titulo={carregando ? "Abrindo a pasta…" : "Pasta não encontrada"}
      descricao={carregando ? "Carregando os clientes." : "Essa pasta não existe mais ou você não tem acesso a ela."}
      acao={carregando ? null : <Button onClick={aoVerTodas}>Ver todas as pastas</Button>}
    />
  );
}

export function Documentos() {
  const { docs, criar, excluir, mover } = useDocumentos();
  const { processos, clientes, carregando } = useCarteira();
  const minhas = usePastasPersonalizadas();
  const navegar = useNavigate();
  const [parametros, setParametros] = useSearchParams();
  const { toast } = useToast();

  const [busca, setBusca] = useState("");
  const [area, setArea] = useState("todas");
  const [novoDocumentoAberto, setNovoDocumentoAberto] = useState(false);
  const [documentoParaExcluir, setDocumentoParaExcluir] = useState(null);
  const [documentoParaMover, setDocumentoParaMover] = useState(null);
  const [edicaoDePasta, setEdicaoDePasta] = useState(null); // { pasta } — pasta nula = pasta nova

  const pastas = useMemo(
    () => agruparEmPastas(docs, processos, clientes, minhas.personalizadas, minhas.cores),
    [docs, processos, clientes, minhas.personalizadas, minhas.cores],
  );
  const pastaId = parametros.get("cliente");
  const pasta = pastaId ? pastas.find((item) => item.id === pastaId) : null;
  const pastasDeClientes = maisRecentesPrimeiro(pastas.filter((item) => item.tipo !== "personalizada"));
  const minhasPastas = maisRecentesPrimeiro(pastas.filter((item) => item.tipo === "personalizada"));
  const pastaPorDocumento = useMemo(() => new Map(pastas.flatMap((item) => item.docs.map((doc) => [doc.id, item.nome]))), [pastas]);
  const buscando = busca.trim() !== "" || area !== "todas";

  const importarDocumento = useImportarDocumento({
    criarDocumento: criar,
    destino: { clienteId: clienteDaPasta(pasta), pastaId: personalizadaDaPasta(pasta) },
  });

  function filtrarEOrdenar(lista) {
    const termo = busca.toLowerCase();
    const corresponde = (doc) =>
      (area === "todas" || doc.area === area) && (doc.titulo.toLowerCase().includes(termo) || doc.tipo.toLowerCase().includes(termo));
    return lista.filter(corresponde).sort((a, b) => b.atualizadoEm - a.atualizadoEm);
  }

  function abrirPasta(id) {
    setParametros(id ? { cliente: id } : {});
    setBusca("");
    setArea("todas");
  }

  function salvarPasta({ nome, cor }) {
    const atual = edicaoDePasta.pasta;
    if (!atual) {
      const nova = minhas.criar(nome, cor);
      toast({ tipo: "sucesso", titulo: "Pasta criada", descricao: `“${nova.nome}” está em Minhas pastas.` });
    } else if (atual.tipo === "personalizada") {
      minhas.atualizar(atual.id, { nome, cor });
    } else {
      minhas.definirCor(atual.id, cor);
    }
    setEdicaoDePasta(null);
  }

  function excluirPasta() {
    const { pasta: alvo } = edicaoDePasta;
    minhas.excluir(alvo.id);
    if (pastaId === alvo.id) abrirPasta(null);
    setEdicaoDePasta(null);
    toast({ tipo: "sucesso", titulo: "Pasta excluída", descricao: "Os documentos voltaram para a pasta do cliente deles." });
  }

  function pastaAtualDoDocumento(doc) {
    if (minhas.personalizadas.some((item) => item.id === doc.pastaId)) return doc.pastaId;
    return doc.clienteId != null ? String(doc.clienteId) : null;
  }

  function moverDocumento(destino) {
    mover(documentoParaMover.id, destinoDoDocumento(destino));
    toast({
      tipo: "sucesso",
      titulo: "Documento movido",
      descricao: destino ? `Agora está em “${destino.nome}”.` : "Voltou para a pasta automática.",
    });
    setDocumentoParaMover(null);
  }

  function excluirDocumento(doc) {
    excluir(doc.id);
    setDocumentoParaExcluir(null);
  }

  function criarDocumento(dados) {
    const doc = criar(dados);
    setNovoDocumentoAberto(false);
    navegar(`/documentos/${doc.id}`);
  }

  const abrirDocumento = (doc) => navegar(`/documentos/${doc.id}`);
  const abrirNovoDocumento = () => setNovoDocumentoAberto(true);
  const acoesDeDocumento = { aoAbrir: abrirDocumento, aoMover: setDocumentoParaMover, aoExcluir: setDocumentoParaExcluir };

  return (
    <div className="space-y-8">
      <CabecalhoDeDocumentos
        pasta={pasta}
        aoVoltar={() => abrirPasta(null)}
        aoEditarPasta={(alvo) => setEdicaoDePasta({ pasta: alvo })}
        aoNovaPasta={() => setEdicaoDePasta({ pasta: null })}
        aoImportar={importarDocumento}
        aoNovoDocumento={abrirNovoDocumento}
      />

      <FiltrosDeDocumentos busca={busca} aoMudarBusca={setBusca} area={area} aoMudarArea={setArea} dentroDeUmaPasta={!!pasta} />

      {pastaId && !pasta ? (
        <PastaNaoEncontrada carregando={carregando} aoVerTodas={() => abrirPasta(null)} />
      ) : pasta ? (
        <ConteudoDaPasta pasta={pasta} processos={processos} docs={filtrarEOrdenar(pasta.docs)} aoCriar={abrirNovoDocumento} {...acoesDeDocumento} />
      ) : buscando ? (
        <ResultadosDaBusca docs={filtrarEOrdenar(docs)} nomeDaPasta={(doc) => pastaPorDocumento.get(doc.id)} {...acoesDeDocumento} />
      ) : (
        <div className="space-y-10">
          <SecaoDePastas titulo="Clientes" vazia={pastasDeClientes.length === 0} mensagemVazia={carregando ? "Carregando os clientes…" : MENSAGEM_SEM_CLIENTES}>
            {pastasDeClientes.map((item) => (
              <li key={item.id}>
                <CartaoPasta pasta={item} aoAbrir={() => abrirPasta(item.id)} aoPersonalizar={() => setEdicaoDePasta({ pasta: item })} />
              </li>
            ))}
          </SecaoDePastas>
          <SecaoDePastas titulo="Minhas pastas" vazia={minhasPastas.length === 0} mensagemVazia={MENSAGEM_SEM_MINHAS_PASTAS}>
            {minhasPastas.map((item) => (
              <li key={item.id}>
                <CartaoPasta pasta={item} aoAbrir={() => abrirPasta(item.id)} aoPersonalizar={() => setEdicaoDePasta({ pasta: item })} />
              </li>
            ))}
            <BotaoNovaPasta aoClicar={() => setEdicaoDePasta({ pasta: null })} />
          </SecaoDePastas>
        </div>
      )}

      <ModalNovoDocumento
        key={pasta?.id ?? "raiz"}
        open={novoDocumentoAberto}
        onOpenChange={setNovoDocumentoAberto}
        clienteInicial={clienteDaPasta(pasta)}
        pastaInicial={personalizadaDaPasta(pasta)}
        processosDaPasta={pasta?.processos}
        aoCriar={criarDocumento}
      />

      {edicaoDePasta && (
        <ModalPasta
          key={edicaoDePasta.pasta?.id ?? "nova"}
          pasta={edicaoDePasta.pasta}
          aoSalvar={salvarPasta}
          aoExcluir={excluirPasta}
          aoFechar={() => setEdicaoDePasta(null)}
        />
      )}

      <ModalMoverDocumento
        doc={documentoParaMover}
        pastas={pastas}
        pastaAtualId={documentoParaMover ? pastaAtualDoDocumento(documentoParaMover) : null}
        aoFechar={() => setDocumentoParaMover(null)}
        aoEscolher={moverDocumento}
      />

      <ModalExcluirDocumento documento={documentoParaExcluir} aoConfirmar={excluirDocumento} aoCancelar={() => setDocumentoParaExcluir(null)} />
    </div>
  );
}
