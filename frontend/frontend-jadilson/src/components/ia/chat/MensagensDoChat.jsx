import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { Markdown } from "@astryxdesign/core/Markdown";
import { ChatMessage, ChatMessageBubble } from "@astryxdesign/core/Chat";
import { IconArrowClockwise, IconCheckmark, IconDocumentOnDocument } from "symbols-react";
import { LogoIA } from "@/components/ia/LogoIA";
import { ThinkingState } from "@/components/ui/thinking-state";
import { ATALHOS_CHAT } from "@/lib/chatIA";
import { CURVA_SUAVE, DURACAO_ENTRADA, ENTRADA_SUAVE, ESCALONAMENTO, REPOUSO } from "./animacoes";
import { BotaoDeIcone } from "./CabecalhoEHistorico";

const TEMPO_DO_AVISO_COPIADO_MS = 1600;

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
    const temporizador = setTimeout(() => setCopiado(false), TEMPO_DO_AVISO_COPIADO_MS);
    return () => clearTimeout(temporizador);
  }, [copiado]);

  async function copiar() {
    try {
      await navigator.clipboard.writeText(texto || "");
      setCopiado(true);
    } catch {
      // sem permissão de área de transferência: só não mostra a confirmação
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

function RespostaDaIA({ mensagem, aoGerarDeNovo }) {
  const { alteracoes } = mensagem;

  return (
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
  );
}

function PerguntaDoUsuario({ mensagem }) {
  return (
    <ChatMessage sender="user">
      <ChatMessageBubble>
        <div className="text-13 break-words whitespace-pre-wrap" title={mensagem.hora}>
          {mensagem.conteudo}
        </div>
      </ChatMessageBubble>
    </ChatMessage>
  );
}

export function MensagemDoChat({ mensagem, animar, aoGerarDeNovo }) {
  return (
    <motion.div
      initial={animar ? ENTRADA_SUAVE : false}
      animate={REPOUSO}
      transition={{ duration: DURACAO_ENTRADA, ease: CURVA_SUAVE }}
      className="w-full"
    >
      {mensagem.papel === "assistant" ? <RespostaDaIA mensagem={mensagem} aoGerarDeNovo={aoGerarDeNovo} /> : <PerguntaDoUsuario mensagem={mensagem} />}
    </motion.div>
  );
}

/** Etapas ao vivo enquanto a IA trabalha; a última fica ativa até a resposta chegar. */
export function EtapasAoVivo({ etapas }) {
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

export function EstadoVazio({ aoEscolher }) {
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
        {ATALHOS_CHAT.map((atalho, indice) => (
          <motion.li
            key={atalho}
            initial={ENTRADA_SUAVE}
            animate={REPOUSO}
            transition={{ duration: DURACAO_ENTRADA, ease: CURVA_SUAVE, delay: ESCALONAMENTO * (indice + 2) }}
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
