import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { Banner } from "@astryxdesign/core/Banner";
import { Markdown } from "@astryxdesign/core/Markdown";
import {
  ChatComposer,
  ChatLayout,
  ChatMessage,
  ChatMessageBubble,
  ChatMessageList,
} from "@astryxdesign/core/Chat";
import { IconArrowClockwise, IconCheckmark, IconClock, IconDocumentOnDocument, IconPlus, IconTrash, IconXmark } from "symbols-react";
import { Mic } from "lucide-react";
import { LogoIA } from "@/components/ia/LogoIA";
import { DictationDune } from "@/components/ui/dictation-dune";
import { ThinkingState } from "@/components/ui/thinking-state";
import { useTemaDoApp } from "@/hooks/useTemaDoApp";
import { suportaDitadoNoNavegador, useDitadoWhisper } from "@/hooks/useDitadoWhisper";
import { conversarComIA } from "@/lib/ia";
import { useSessao } from "@/context/sessao";
import { cn } from "@/lib/cn";

// O modelo recebe só as 12 mensagens mais recentes (janela no backend); este limite apenas
// pede uma conversa nova quando o assunto já se alongou demais.
const LIMITE_TROCAS = 20;
const LIMITE_MENSAGENS = LIMITE_TROCAS * 2;
const LIMITE_CARACTERES = 60_000;
const MAX_CONVERSAS_SALVAS = 20;
const TITULO_PADRAO = "Nova conversa";

const ATALHOS_CHAT = [
  "Corrija grafia, gramática e pontuação",
  "Ajuste a formatação ao padrão da peça",
  "O que ainda falta nesta peça?",
];

// Escala de movimento do app (transitions.dev): entrada 250 ms, saída 150 ms, 40 ms entre itens.
const DURACAO_ENTRADA = 0.25;
const DURACAO_SAIDA = 0.15;
const ESCALONAMENTO = 0.04;
const CURVA_SUAVE = [0.22, 1, 0.36, 1];
const ENTRADA_SUAVE = { opacity: 0, y: 8, filter: "blur(2px)" };
const REPOUSO = { opacity: 1, y: 0, filter: "blur(0px)" };

// Mesma regra do backend (_pede_revisao): pedidos de correção passam pela revisão objetiva.
const PEDE_REVISAO = /\b(revis|corrij|corrig|erros?\b|grafia|ortograf|gramat|pontua|digita|formata|padroniz)/;
const semAcento = (texto) => texto.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Etapas que o backend realmente executa em cada pedido, mostradas enquanto a resposta não chega. */
function montarEtapas(pergunta, nomeDocumento, temTexto) {
  const revisao = PEDE_REVISAO.test(semAcento(pergunta));
  const etapas = [
    { id: "proteger", type: "tool", toolName: "proteger", primary: "Protegendo dados", secondary: "nomes, CPF e contatos viram marcadores", resumo: "protegeu os dados", tempoMs: 900 },
  ];
  if (temTexto) etapas.push({ id: "ler", type: "tool", toolName: "read", primary: "Lendo", args: { path: nomeDocumento || "Documento aberto" }, resumo: "leu o documento", tempoMs: 1100 });
  if (revisao && temTexto) {
    etapas.push({ id: "revisar", type: "tool", toolName: "revisar", primary: "Revisando", secondary: "grafia, gramática e formatação", resumo: "revisou o texto", tempoMs: 1300 });
  }
  etapas.push({
    id: "raciocinio",
    type: "reasoning",
    delays: [500, 1400, 1800],
    sentences: revisao
      ? ["Comparando o pedido com o texto da peça.", "Separando erros de digitação, gramática e formatação.", "Redigindo as correções para você aprovar no documento."]
      : ["Entendendo o que foi pedido.", "Buscando no documento os trechos que importam.", "Redigindo a resposta."],
  });
  return etapas;
}

function etapasConcluidas(etapas, inicio) {
  const segundos = Math.max(0.1, (Date.now() - inicio) / 1000);
  return etapas.map((e) => (e.type === "reasoning" ? { ...e, durationSeconds: segundos } : e));
}

function mensagemDeErroDoDitado(erro) {
  const texto = `${erro?.name || ""} ${erro?.message || ""}`;
  if (/NotAllowed|Permission/i.test(texto)) {
    return "O acesso ao microfone foi negado. Libere no ícone de cadeado da barra de endereço e tente de novo.";
  }
  if (/NotFound|NotReadable/i.test(texto)) return "Nenhum microfone disponível. Confira se ele está conectado e não está em uso por outro programa.";
  if (typeof erro?.status === "number") return erro.message; // resposta da transcrição no servidor
  return "Não foi possível usar o microfone agora.";
}

const horaAgora = () => new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
const chaveStorage = (docId) => `jadilson-chat-ia:${docId || "geral"}`;

function carregarConversas(docId) {
  try {
    const bruto = localStorage.getItem(chaveStorage(docId));
    const lista = bruto ? JSON.parse(bruto) : [];
    return Array.isArray(lista) ? lista : [];
  } catch {
    return [];
  }
}

function salvarConversas(docId, conversas) {
  try {
    localStorage.setItem(chaveStorage(docId), JSON.stringify(conversas.slice(0, MAX_CONVERSAS_SALVAS)));
  } catch {
    // Ignora se o storage estiver cheio ou indisponível.
  }
}

function criarNovaConversa() {
  return {
    id: `conv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    titulo: TITULO_PADRAO,
    atualizadaEm: new Date().toISOString(),
    mensagens: [],
  };
}

function formatarDataCurta(iso) {
  try {
    const d = new Date(iso);
    return `${d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })} · ${d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}`;
  } catch {
    return "";
  }
}

/**
 * Painel de chat conversacional (Astryx Chat + Motion):
 * - conversas salvas por documento (histórico e nova conversa);
 * - limite de contexto por conversa, para a IA não perder o fio;
 * - alterações vão direto ao diff inline vermelho/verde da folha A4.
 */
export function PainelChatIA({ docId, processo, textoDocumento, area, tipoPeca, aoSugerir, aoFechar }) {
  const { csrf } = useSessao();
  const tema = useTemaDoApp();
  const [conversas, setConversas] = useState(() => carregarConversas(docId));
  const [conversaAtivaId, setConversaAtivaId] = useState(() => carregarConversas(docId)[0]?.id ?? null);
  const [historicoAberto, setHistoricoAberto] = useState(false);
  const [rascunho, setRascunho] = useState("");
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState(null);
  const [etapasAoVivo, setEtapasAoVivo] = useState(null);
  const [ditando, setDitando] = useState(false);
  const [avisoMicrofone, setAvisoMicrofone] = useState(null);
  const abortarRef = useRef(null);

  const conversaAtiva = useMemo(() => conversas.find((c) => c.id === conversaAtivaId) ?? null, [conversas, conversaAtivaId]);
  const mensagens = useMemo(() => conversaAtiva?.mensagens ?? [], [conversaAtiva]);

  useEffect(() => {
    salvarConversas(docId, conversas);
  }, [docId, conversas]);

  const totalChars = useMemo(() => mensagens.reduce((acc, m) => acc + (m.conteudo?.length || 0), 0), [mensagens]);
  const trocasFeitas = mensagens.filter((m) => m.papel === "user").length;
  const limiteAtingido = mensagens.length >= LIMITE_MENSAGENS || totalChars >= LIMITE_CARACTERES;
  const percentualUso = Math.min(100, Math.round(Math.max(mensagens.length / LIMITE_MENSAGENS, totalChars / LIMITE_CARACTERES) * 100));

  function parar() {
    abortarRef.current?.abort();
    abortarRef.current = null;
    setCarregando(false);
  }

  function iniciarNovaConversa() {
    parar();
    const nova = criarNovaConversa();
    setConversaAtivaId(nova.id);
    setHistoricoAberto(false);
    setErro(null);
    setRascunho("");
  }

  function abrirConversa(id) {
    parar();
    setConversaAtivaId(id);
    setHistoricoAberto(false);
    setErro(null);
  }

  function excluirConversa(id) {
    setConversas((atual) => {
      const restante = atual.filter((c) => c.id !== id);
      if (conversaAtivaId === id) setConversaAtivaId(restante[0]?.id ?? null);
      return restante;
    });
  }

  function gravarMensagensNaConversa(idAlvo, novasMensagens, tituloSugerido) {
    const agora = new Date().toISOString();
    setConversas((atual) => {
      const existe = atual.some((c) => c.id === idAlvo);
      const atualizada = existe
        ? atual.map((c) =>
            c.id === idAlvo
              ? { ...c, titulo: c.titulo === TITULO_PADRAO && tituloSugerido ? tituloSugerido : c.titulo, atualizadaEm: agora, mensagens: novasMensagens }
              : c,
          )
        : [{ id: idAlvo, titulo: tituloSugerido || TITULO_PADRAO, atualizadaEm: agora, mensagens: novasMensagens }, ...atual];
      return [...atualizada].sort((a, b) => (a.atualizadaEm < b.atualizadaEm ? 1 : -1));
    });
  }

  async function pedirResposta(idAlvo, historico, tituloSugerido) {
    setErro(null);
    setCarregando(true);
    const ctrl = new AbortController();
    abortarRef.current = ctrl;
    const pergunta = historico.findLast((m) => m.papel === "user")?.conteudo || "";
    const etapas = montarEtapas(pergunta, tipoPeca, Boolean(textoDocumento?.trim()));
    const inicio = Date.now();
    setEtapasAoVivo(etapas);

    try {
      const resp = await conversarComIA({ mensagens: historico, processo, textoDocumento, area, tipoPeca, csrf, sinal: ctrl.signal });
      const alteracoes = resp.sugestoes?.length || 0;
      const msgIA = {
        id: `a-${Date.now()}`,
        papel: "assistant",
        conteudo: resp.resposta,
        hora: horaAgora(),
        alteracoes,
        etapas: etapasConcluidas(etapas, inicio),
      };
      gravarMensagensNaConversa(idAlvo, [...historico, msgIA], tituloSugerido);
      if (alteracoes > 0 || resp.avisos?.length) aoSugerir?.({ sugestoes: resp.sugestoes || [], avisos: resp.avisos || [] });
    } catch (e) {
      if (e?.name !== "AbortError") setErro(e?.message || "Não foi possível obter resposta da IA agora.");
    } finally {
      if (abortarRef.current === ctrl) abortarRef.current = null;
      setCarregando(false);
      setEtapasAoVivo(null);
    }
  }

  function concluirDitado(texto) {
    const falado = texto.trim();
    if (falado) setRascunho((atual) => [atual.trim(), falado].filter(Boolean).join(" "));
    setDitando(false);
  }

  function falhaNoDitado(erroMic) {
    setAvisoMicrofone(mensagemDeErroDoDitado(erroMic));
    setDitando(false);
  }

  async function enviar(textoBruto) {
    const conteudo = (textoBruto ?? rascunho).trim();
    if (!conteudo || carregando || limiteAtingido) return;

    const idAlvo = conversaAtiva?.id ?? criarNovaConversa().id;
    if (!conversaAtiva) setConversaAtivaId(idAlvo);

    const historico = [...mensagens, { id: `u-${Date.now()}`, papel: "user", conteudo, hora: horaAgora() }];
    const tituloSugerido = conteudo.length > 42 ? `${conteudo.slice(0, 42)}…` : conteudo;

    gravarMensagensNaConversa(idAlvo, historico, tituloSugerido);
    setRascunho("");
    setHistoricoAberto(false);
    await pedirResposta(idAlvo, historico, tituloSugerido);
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
    gravarMensagensNaConversa(conversaAtiva.id, semUltima);
    pedirResposta(conversaAtiva.id, semUltima, conversaAtiva.titulo);
  }

  return (
    <MotionConfig reducedMotion="user">
      <div data-astryx-theme="neutral" style={{ colorScheme: tema }} className="chat-ia-astryx flex h-full min-h-[420px] flex-col overflow-hidden">
        <CabecalhoDoChat
          conversas={conversas.length}
          historicoAberto={historicoAberto}
          aoAlternarHistorico={() => setHistoricoAberto((v) => !v)}
          aoNovaConversa={iniciarNovaConversa}
          aoFechar={aoFechar}
          uso={mensagens.length > 0 ? { trocas: trocasFeitas, percentual: percentualUso, limiteAtingido } : null}
        />

        <GavetaDeConversas
          aberta={historicoAberto}
          conversas={conversas}
          ativaId={conversaAtiva?.id}
          aoAbrir={abrirConversa}
          aoExcluir={excluirConversa}
        />

        <div className="min-h-0 flex-1 overflow-hidden">
          <ChatLayout
            density="compact"
            style={{ height: "100%", paddingInline: 16 }}
            emptyState={<EstadoVazio aoEscolher={enviar} />}
            composer={
              <div className="w-full space-y-2 pt-2 pb-4">
                <AnimatePresence initial={false}>
                  {limiteAtingido && (
                    <AvisoAnimado key="limite">
                      <Banner
                        status="warning"
                        title="Limite desta conversa atingido"
                        description="Para a IA não perder o contexto nem misturar assuntos, comece uma nova conversa. Esta fica salva no histórico."
                        endContent={
                          <button
                            type="button"
                            onClick={iniciarNovaConversa}
                            className="bg-primary text-primary-foreground text-12 hover:bg-primary-hover inline-flex h-8 items-center gap-1 rounded-input px-3 font-medium transition-colors"
                          >
                            <IconPlus className="size-3" fill="currentColor" />
                            Nova conversa
                          </button>
                        }
                      />
                    </AvisoAnimado>
                  )}
                  {erro && !limiteAtingido && (
                    <AvisoAnimado key="erro">
                      <Banner
                        status="error"
                        title="Não foi possível obter a resposta"
                        description={erro}
                        isDismissable
                        onDismiss={() => setErro(null)}
                        endContent={
                          mensagens.at(-1)?.papel === "user" && (
                            <button
                              type="button"
                              onClick={tentarNovamente}
                              className="border-border text-ink text-12 hover:bg-surface-muted inline-flex h-8 items-center rounded-input border px-3 font-medium transition-colors"
                            >
                              Tentar de novo
                            </button>
                          )
                        }
                      />
                    </AvisoAnimado>
                  )}
                  {avisoMicrofone && !limiteAtingido && (
                    <AvisoAnimado key="microfone">
                      <Banner status="warning" title="Ditado indisponível" description={avisoMicrofone} isDismissable onDismiss={() => setAvisoMicrofone(null)} />
                    </AvisoAnimado>
                  )}
                </AnimatePresence>

                {ditando ? (
                  <PainelDeDitado tema={tema} aoConcluir={concluirDitado} aoCancelar={() => setDitando(false)} aoFalhar={falhaNoDitado} />
                ) : (
                  <ChatComposer
                    elevation="none"
                    value={rascunho}
                    onChange={setRascunho}
                    onSubmit={enviar}
                    onStop={parar}
                    isStopShown={carregando}
                    isDisabled={limiteAtingido}
                    placeholder={limiteAtingido ? "Limite atingido: comece uma nova conversa." : "Pergunte ou peça para corrigir o texto..."}
                    sendActions={
                      suportaDitadoNoNavegador() && !limiteAtingido && !carregando ? (
                        <BotaoDeIcone
                          rotulo="Ditar por voz"
                          aoClicar={() => {
                            setAvisoMicrofone(null);
                            setDitando(true);
                          }}
                        >
                          <Mic className="size-4" aria-hidden="true" />
                        </BotaoDeIcone>
                      ) : undefined
                    }
                  />
                )}
                <p className="text-11 text-ink-muted text-center">A IA pode errar. Revise as alterações antes de aprovar.</p>
              </div>
            }
          >
            {mensagens.length > 0 && (
              <div className="pt-4 pb-6">
                <ChatMessageList density="compact" gap={6} align="top" isStreaming={carregando}>
                  {mensagens.map((m, i) => (
                    <MensagemDoChat
                      key={m.id}
                      mensagem={m}
                      animar={i >= mensagens.length - 2}
                      aoGerarDeNovo={i === mensagens.length - 1 && !carregando ? gerarDeNovo : undefined}
                    />
                  ))}
                  {carregando && etapasAoVivo && <EtapasAoVivo etapas={etapasAoVivo} />}
                </ChatMessageList>
              </div>
            )}
          </ChatLayout>
        </div>
      </div>
    </MotionConfig>
  );
}

function BotaoDeIcone({ rotulo, ativo, aoClicar, children, ...resto }) {
  return (
    <button
      type="button"
      title={rotulo}
      aria-label={rotulo}
      onClick={aoClicar}
      className={cn(
        "focus-visible:ring-ring flex size-8 items-center justify-center rounded-input transition-colors focus-visible:ring-2 focus-visible:outline-none",
        ativo ? "bg-surface-muted text-ink" : "text-ink-muted hover:bg-surface-muted hover:text-ink",
      )}
      {...resto}
    >
      {children}
    </button>
  );
}

function CabecalhoDoChat({ conversas, historicoAberto, aoAlternarHistorico, aoNovaConversa, aoFechar, uso }) {
  return (
    <header className="shrink-0">
      <div className="border-border flex h-14 items-center justify-between gap-2 border-b px-4">
        <div className="flex min-w-0 items-center gap-2">
          <LogoIA tamanho={20} />
          <h3 className="text-14 text-ink truncate font-semibold">Assistente Jurídico</h3>
        </div>
        <div className="flex items-center gap-1">
          {uso && (
            <span
              title={`Contexto usado nesta conversa: ${uso.trocas} de ${LIMITE_TROCAS} trocas`}
              className={cn("text-11 mr-1 tabular-nums", uso.limiteAtingido ? "text-status-atencao-ink font-semibold" : "text-ink-muted")}
            >
              {uso.trocas}/{LIMITE_TROCAS}
            </span>
          )}
          <BotaoDeIcone rotulo={`Conversas salvas${conversas ? ` (${conversas})` : ""}`} ativo={historicoAberto} aoClicar={aoAlternarHistorico} aria-expanded={historicoAberto}>
            <IconClock className="size-4" fill="currentColor" />
          </BotaoDeIcone>
          <BotaoDeIcone rotulo="Nova conversa" aoClicar={aoNovaConversa}>
            <IconPlus className="size-4" fill="currentColor" />
          </BotaoDeIcone>
          {aoFechar && (
            <BotaoDeIcone rotulo="Fechar o assistente" aoClicar={aoFechar}>
              <IconXmark className="size-4" fill="currentColor" />
            </BotaoDeIcone>
          )}
        </div>
      </div>
      <div className="bg-border h-0.5 w-full" aria-hidden="true">
        {uso && (
          <motion.div
            className={cn("h-full", uso.percentual >= 75 ? "bg-status-atencao" : "bg-ink-muted")}
            initial={false}
            animate={{ width: `${uso.percentual}%` }}
            transition={{ duration: DURACAO_ENTRADA, ease: CURVA_SUAVE }}
          />
        )}
      </div>
    </header>
  );
}

function GavetaDeConversas({ aberta, conversas, ativaId, aoAbrir, aoExcluir }) {
  return (
    <AnimatePresence initial={false}>
      {aberta && (
        <motion.div
          key="historico"
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: "auto", opacity: 1, transition: { duration: DURACAO_ENTRADA, ease: CURVA_SUAVE } }}
          exit={{ height: 0, opacity: 0, transition: { duration: DURACAO_SAIDA, ease: CURVA_SUAVE } }}
          className="border-border bg-surface-muted/30 shrink-0 overflow-hidden border-b"
        >
          <div className="max-h-56 overflow-y-auto p-2">
            <p className="text-11 text-ink-muted px-2 pt-1 pb-2 font-medium">Conversas deste documento</p>
            {conversas.length === 0 ? (
              <p className="text-12 text-ink-muted px-2 pb-2">Nenhuma conversa salva ainda.</p>
            ) : (
              <ul className="space-y-1">
                {conversas.map((c) => (
                  <li key={c.id} className={cn("group flex items-center rounded-input transition-colors", c.id === ativaId ? "bg-surface-muted" : "hover:bg-surface-muted/60")}>
                    <button type="button" onClick={() => aoAbrir(c.id)} aria-current={c.id === ativaId || undefined} className="focus-visible:ring-ring min-w-0 flex-1 rounded-input px-3 py-2 text-left focus-visible:ring-2 focus-visible:outline-none">
                      <span className={cn("text-13 block truncate font-medium", c.id === ativaId ? "text-ink" : "text-ink-muted group-hover:text-ink")}>{c.titulo}</span>
                      <span className="text-11 text-ink-muted block">
                        {formatarDataCurta(c.atualizadaEm)} · {Math.ceil(c.mensagens.length / 2)} msg
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => aoExcluir(c.id)}
                      aria-label={`Excluir a conversa ${c.titulo}`}
                      className="text-ink-muted hover:text-status-vencido-ink focus-visible:ring-ring mr-1 flex size-8 shrink-0 items-center justify-center rounded-input opacity-0 transition focus-visible:opacity-100 focus-visible:ring-2 focus-visible:outline-none group-hover:opacity-100"
                    >
                      <IconTrash className="size-4" fill="currentColor" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function EstadoVazio({ aoEscolher }) {
  return (
    <div className="flex w-full flex-col items-center gap-4 px-2 py-2 text-center">
      <motion.span
        initial={ENTRADA_SUAVE}
        animate={REPOUSO}
        transition={{ duration: DURACAO_ENTRADA, ease: CURVA_SUAVE }}
        className="bg-surface-muted border-border flex size-10 items-center justify-center rounded-input border"
      >
        <LogoIA tamanho={22} />
      </motion.span>
      <motion.div
        initial={ENTRADA_SUAVE}
        animate={REPOUSO}
        transition={{ duration: DURACAO_ENTRADA, ease: CURVA_SUAVE, delay: ESCALONAMENTO }}
        className="space-y-1"
      >
        <h4 className="text-14 text-ink font-semibold">Como posso ajudar nesta peça?</h4>
        <p className="text-12 text-ink-muted mx-auto max-w-[36ch]">Converse sobre a peça ou peça para reescrever e corrigir trechos direto no documento.</p>
      </motion.div>
      <ul className="flex w-full flex-col gap-2">
        {ATALHOS_CHAT.map((atalho, i) => (
          <motion.li
            key={atalho}
            initial={ENTRADA_SUAVE}
            animate={REPOUSO}
            transition={{ duration: DURACAO_ENTRADA, ease: CURVA_SUAVE, delay: ESCALONAMENTO * (i + 2) }}
          >
            <button
              type="button"
              onClick={() => aoEscolher(atalho)}
              className="border-border bg-surface-muted/40 hover:bg-surface-muted hover:border-ink/20 text-13 text-ink focus-visible:ring-ring min-h-10 w-full rounded-input border px-4 py-2 text-left transition-colors focus-visible:ring-2 focus-visible:outline-none"
            >
              {atalho}
            </button>
          </motion.li>
        ))}
      </ul>
    </div>
  );
}

function AvisoAnimado({ children }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0, transition: { duration: DURACAO_ENTRADA, ease: CURVA_SUAVE } }}
      exit={{ opacity: 0, transition: { duration: DURACAO_SAIDA } }}
      className="bg-surface rounded-card overflow-hidden"
    >
      {children}
    </motion.div>
  );
}

function MensagemDoChat({ mensagem, animar, aoGerarDeNovo }) {
  const assistente = mensagem.papel === "assistant";
  const { alteracoes } = mensagem;
  return (
    <motion.div
      initial={animar ? ENTRADA_SUAVE : false}
      animate={REPOUSO}
      transition={{ duration: DURACAO_ENTRADA, ease: CURVA_SUAVE }}
      className="w-full"
    >
      {assistente ? (
        <ChatMessage sender="assistant" avatar={<AvatarDaIA />}>
          <ChatMessageBubble variant="ghost">
            {mensagem.etapas?.length > 0 && <ThinkingState nodes={mensagem.etapas} autoPlay={false} className="-ml-1 mb-2" />}
            <div className="text-13 text-ink min-w-0 break-words" title={mensagem.hora}>
              <Markdown density="compact">{mensagem.conteudo || ""}</Markdown>
            </div>
            {alteracoes > 0 && (
              <p className="bg-status-ok-soft text-status-ok-ink border-status-ok/30 text-12 mt-3 rounded-input border px-3 py-2 font-medium">
                {alteracoes === 1 ? "1 alteração marcada no texto." : `${alteracoes} alterações marcadas no texto.`} Aprove no ✓ ou recuse no ✕.
              </p>
            )}
            <AcoesDaResposta texto={mensagem.conteudo} aoGerarDeNovo={aoGerarDeNovo} />
          </ChatMessageBubble>
        </ChatMessage>
      ) : (
        <ChatMessage sender="user">
          <ChatMessageBubble>
            <div className="text-13 break-words whitespace-pre-wrap" title={mensagem.hora}>
              {mensagem.conteudo}
            </div>
          </ChatMessageBubble>
        </ChatMessage>
      )}
    </motion.div>
  );
}

function AvatarDaIA({ estado }) {
  return (
    <span className="bg-surface-muted border-border mt-0.5 flex size-8 items-center justify-center rounded-full border">
      <LogoIA estado={estado} tamanho={16} />
    </span>
  );
}

function AcoesDaResposta({ texto, aoGerarDeNovo }) {
  const [copiado, setCopiado] = useState(false);

  useEffect(() => {
    if (!copiado) return undefined;
    const timer = setTimeout(() => setCopiado(false), 1600);
    return () => clearTimeout(timer);
  }, [copiado]);

  async function copiar() {
    try {
      await navigator.clipboard.writeText(texto || "");
      setCopiado(true);
    } catch {
      // Sem permissão de área de transferência: não há o que fazer além de não confirmar.
    }
  }

  return (
    <div className="-ml-2 mt-2 flex items-center gap-1">
      <BotaoDeIcone rotulo={copiado ? "Copiado" : "Copiar resposta"} aoClicar={copiar}>
        {copiado ? <IconCheckmark className="size-3.5" fill="currentColor" /> : <IconDocumentOnDocument className="size-3.5" fill="currentColor" />}
      </BotaoDeIcone>
      {aoGerarDeNovo && (
        <BotaoDeIcone rotulo="Gerar outra resposta" aoClicar={aoGerarDeNovo}>
          <IconArrowClockwise className="size-3.5" fill="currentColor" />
        </BotaoDeIcone>
      )}
      <span aria-live="polite" className="text-11 text-ink-muted">
        {copiado ? "Copiado" : ""}
      </span>
    </div>
  );
}

/** Etapas ao vivo enquanto a IA trabalha; a última fica ativa até a resposta chegar. */
function EtapasAoVivo({ etapas }) {
  return (
    <motion.div initial={ENTRADA_SUAVE} animate={REPOUSO} exit={{ opacity: 0 }} transition={{ duration: DURACAO_ENTRADA, ease: CURVA_SUAVE }} className="w-full">
      <ChatMessage sender="assistant" avatar={<AvatarDaIA estado="trabalhando" />}>
        <ChatMessageBubble variant="ghost">
          <div role="status" aria-label="A IA está trabalhando no pedido" className="-ml-1">
            <ThinkingState nodes={etapas} aguardarUltima />
          </div>
        </ChatMessageBubble>
      </ChatMessage>
    </motion.div>
  );
}

const lerToken = (nome, reserva) => {
  if (typeof window === "undefined") return reserva;
  return getComputedStyle(document.documentElement).getPropertyValue(nome).trim() || reserva;
};

/**
 * Ditado por voz no lugar da caixa de mensagem. Ao abrir, já começa a ouvir: é nesse momento que o
 * navegador pede acesso ao microfone. A fala é transcrita pelo Whisper do servidor, trecho a trecho;
 * ao parar (botão ou Esc), o texto vai para a caixa de mensagem.
 */
function PainelDeDitado({ tema, aoConcluir, aoCancelar, aoFalhar }) {
  const { csrf } = useSessao();
  const ditado = useDitadoWhisper({ csrf });
  const { iniciar, parar, cancelar, erro } = ditado;
  const [permissao, setPermissao] = useState("desconhecida");

  useEffect(() => {
    iniciar();
  }, [iniciar]);

  useEffect(() => {
    if (erro) aoFalhar(erro);
  }, [erro, aoFalhar]);

  async function terminar() {
    const falado = await parar();
    if (falado !== null) aoConcluir(falado);
  }

  function desistir() {
    cancelar();
    aoCancelar();
  }

  useEffect(() => {
    let ativo = true;
    navigator.permissions
      ?.query({ name: "microphone" })
      .then((estado) => ativo && setPermissao(estado.state))
      .catch(() => {});
    return () => {
      ativo = false;
    };
  }, []);

  // As cores do canvas precisam de valores resolvidos (não aceitam var()); relê ao trocar o tema.
  const cores = useMemo(
    () => ({
      color: lerToken("--color-ink", "#fafafa"),
      muted: lerToken("--color-ink-muted", "#a3a3a3"),
      surface: lerToken("--color-surface-muted", "#141414"),
      border: lerToken("--color-border", "#222222"),
      buttonColor: lerToken("--color-surface", "#0a0a0a"),
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [tema],
  );

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0, transition: { duration: DURACAO_ENTRADA, ease: CURVA_SUAVE } }}
      className="border-border rounded-card border"
    >
      <div className="flex items-center justify-between gap-2 px-4 pt-3">
        <p className="text-12 text-ink-muted min-w-0" aria-live="polite">
          {ditado.estado === "finalizando"
            ? "Transcrevendo o final do ditado…"
            : permissao === "prompt" || permissao === "desconhecida"
              ? "Permita o acesso ao microfone quando o navegador pedir."
              : "Fale normalmente. Pare no botão ou com Esc."}
        </p>
        <button
          type="button"
          onClick={desistir}
          className="text-12 text-ink-muted hover:text-ink hover:bg-surface-muted focus-visible:ring-ring h-8 shrink-0 rounded-input px-3 font-medium transition-colors focus-visible:ring-2 focus-visible:outline-none"
        >
          Cancelar
        </button>
      </div>
      <DictationDune
        listening={ditado.estado === "ouvindo"}
        processing={ditado.estado === "finalizando"}
        level={ditado.nivel}
        value={ditado.texto}
        onStart={iniciar}
        onStop={terminar}
        processingLabel="transcrevendo"
        {...cores}
        style={{ height: 172, minHeight: 0 }}
      />
    </motion.div>
  );
}
