import { useEffect, useMemo, useRef, useState } from "react";
import { useSessao } from "@/context/sessao";
import { conversarComIA } from "@/lib/ia";
import {
  carregarConversas,
  criarNovaConversa,
  etapasConcluidas,
  gravarNaLista,
  horaAgora,
  montarEtapas,
  salvarConversas,
  tituloDaConversa,
  usoDaConversa,
} from "@/lib/chatIA";

/** Conversas salvas por documento: qual está aberta, quais existem e gravação no navegador. */
function useConversasSalvas(docId) {
  const [conversas, setConversas] = useState(() => carregarConversas(docId));
  const [conversaAtivaId, setConversaAtivaId] = useState(() => conversas[0]?.id ?? null);

  useEffect(() => {
    salvarConversas(docId, conversas);
  }, [docId, conversas]);

  const conversaAtiva = useMemo(() => conversas.find((conversa) => conversa.id === conversaAtivaId) ?? null, [conversas, conversaAtivaId]);
  const mensagens = useMemo(() => conversaAtiva?.mensagens ?? [], [conversaAtiva]);

  const gravar = (idAlvo, novasMensagens, tituloSugerido) =>
    setConversas((atuais) => gravarNaLista(atuais, idAlvo, novasMensagens, tituloSugerido));

  function excluir(id) {
    const restantes = conversas.filter((conversa) => conversa.id !== id);
    setConversas(restantes);
    if (conversaAtivaId === id) setConversaAtivaId(restantes[0]?.id ?? null);
  }

  return { conversas, conversaAtiva, mensagens, definirAtiva: setConversaAtivaId, gravar, excluir };
}

/** Pedido à IA com as etapas ao vivo, controle de erro, parada e "gerar de novo". */
export function useChatIA({ docId, processo, textoDocumento, area, tipoPeca, aoSugerir }) {
  const { csrf } = useSessao();
  const salvas = useConversasSalvas(docId);
  const { conversaAtiva, mensagens } = salvas;
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState(null);
  const [etapasAoVivo, setEtapasAoVivo] = useState(null);
  const abortarRef = useRef(null);

  const uso = usoDaConversa(mensagens);

  function parar() {
    abortarRef.current?.abort();
    abortarRef.current = null;
    setCarregando(false);
  }

  function novaConversa() {
    parar();
    salvas.definirAtiva(criarNovaConversa().id);
    setErro(null);
  }

  function abrirConversa(id) {
    parar();
    salvas.definirAtiva(id);
    setErro(null);
  }

  async function pedirResposta(idAlvo, historico, tituloSugerido) {
    setErro(null);
    setCarregando(true);
    const controle = new AbortController();
    abortarRef.current = controle;
    const pergunta = historico.findLast((mensagem) => mensagem.papel === "user")?.conteudo || "";
    const etapas = montarEtapas(pergunta, tipoPeca, Boolean(textoDocumento?.trim()));
    const inicio = Date.now();
    setEtapasAoVivo(etapas);

    try {
      const resposta = await conversarComIA({ mensagens: historico, processo, textoDocumento, area, tipoPeca, csrf, sinal: controle.signal });
      const alteracoes = resposta.sugestoes?.length || 0;
      const respostaDaIA = {
        id: `a-${Date.now()}`,
        papel: "assistant",
        conteudo: resposta.resposta,
        hora: horaAgora(),
        alteracoes,
        etapas: etapasConcluidas(etapas, inicio),
      };
      salvas.gravar(idAlvo, [...historico, respostaDaIA], tituloSugerido);
      if (alteracoes > 0 || resposta.avisos?.length) {
        aoSugerir?.({ sugestoes: resposta.sugestoes || [], avisos: resposta.avisos || [] });
      }
    } catch (falha) {
      if (falha?.name !== "AbortError") setErro(falha?.message || "Não foi possível obter resposta da IA agora.");
    } finally {
      if (abortarRef.current === controle) abortarRef.current = null;
      setCarregando(false);
      setEtapasAoVivo(null);
    }
  }

  /** Devolve false quando o envio foi bloqueado (vazio, já respondendo ou limite atingido). */
  function enviar(conteudo) {
    if (!conteudo || carregando || uso.limiteAtingido) return false;

    const idAlvo = conversaAtiva?.id ?? criarNovaConversa().id;
    if (!conversaAtiva) salvas.definirAtiva(idAlvo);

    const historico = [...mensagens, { id: `u-${Date.now()}`, papel: "user", conteudo, hora: horaAgora() }];
    const titulo = tituloDaConversa(conteudo);
    salvas.gravar(idAlvo, historico, titulo);
    pedirResposta(idAlvo, historico, titulo);
    return true;
  }

  // A pergunta já está salva na conversa: repete só o pedido, sem duplicar a mensagem.
  function tentarNovamente() {
    if (!conversaAtiva || mensagens.at(-1)?.papel !== "user" || carregando) return;
    pedirResposta(conversaAtiva.id, mensagens, conversaAtiva.titulo);
  }

  // Descarta a última resposta e pede outra para a mesma pergunta.
  function gerarDeNovo() {
    if (!conversaAtiva || mensagens.at(-1)?.papel !== "assistant" || carregando) return;
    const semUltima = mensagens.slice(0, -1);
    salvas.gravar(conversaAtiva.id, semUltima);
    pedirResposta(conversaAtiva.id, semUltima, conversaAtiva.titulo);
  }

  return {
    conversas: salvas.conversas,
    conversaAtiva,
    mensagens,
    uso,
    carregando,
    erro,
    limparErro: () => setErro(null),
    etapasAoVivo,
    enviar,
    parar,
    novaConversa,
    abrirConversa,
    excluirConversa: salvas.excluir,
    tentarNovamente,
    gerarDeNovo,
  };
}
