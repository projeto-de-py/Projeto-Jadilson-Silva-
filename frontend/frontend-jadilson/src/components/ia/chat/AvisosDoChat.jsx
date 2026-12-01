import { AnimatePresence, motion } from "motion/react";
import { Banner } from "@astryxdesign/core/Banner";
import { IconPlus } from "symbols-react";
import { CURVA_SUAVE, DURACAO_ENTRADA, DURACAO_SAIDA } from "./animacoes";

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

function AvisoDeLimite({ aoNovaConversa }) {
  return (
    <Banner
      status="warning"
      title="Limite desta conversa atingido"
      description="Para a IA não perder o contexto nem misturar assuntos, comece uma nova conversa. Esta fica salva no histórico."
      endContent={
        <button
          type="button"
          onClick={aoNovaConversa}
          className="bg-primary text-primary-foreground text-12 hover:bg-primary-hover inline-flex h-8 items-center gap-1 rounded-input px-3 font-medium transition-colors"
        >
          <IconPlus className="size-3" fill="currentColor" />
          Nova conversa
        </button>
      }
    />
  );
}

function AvisoDeErro({ erro, podeTentarDeNovo, aoTentarDeNovo, aoDispensar }) {
  return (
    <Banner
      status="error"
      title="Não foi possível obter a resposta"
      description={erro}
      isDismissable
      onDismiss={aoDispensar}
      endContent={
        podeTentarDeNovo && (
          <button
            type="button"
            onClick={aoTentarDeNovo}
            className="border-border text-ink text-12 hover:bg-surface-muted inline-flex h-8 items-center rounded-input border px-3 font-medium transition-colors"
          >
            Tentar de novo
          </button>
        )
      }
    />
  );
}

export function AvisosDoChat({ limiteAtingido, erro, podeTentarDeNovo, avisoMicrofone, aoNovaConversa, aoTentarDeNovo, aoDispensarErro, aoDispensarMicrofone }) {
  return (
    <AnimatePresence initial={false}>
      {limiteAtingido && (
        <AvisoAnimado key="limite">
          <AvisoDeLimite aoNovaConversa={aoNovaConversa} />
        </AvisoAnimado>
      )}
      {erro && !limiteAtingido && (
        <AvisoAnimado key="erro">
          <AvisoDeErro erro={erro} podeTentarDeNovo={podeTentarDeNovo} aoTentarDeNovo={aoTentarDeNovo} aoDispensar={aoDispensarErro} />
        </AvisoAnimado>
      )}
      {avisoMicrofone && !limiteAtingido && (
        <AvisoAnimado key="microfone">
          <Banner status="warning" title="Ditado indisponível" description={avisoMicrofone} isDismissable onDismiss={aoDispensarMicrofone} />
        </AvisoAnimado>
      )}
    </AnimatePresence>
  );
}
