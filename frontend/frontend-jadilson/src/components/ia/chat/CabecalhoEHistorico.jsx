import { AnimatePresence, motion } from "motion/react";
import { IconClock, IconPlus, IconTrash, IconXmark } from "symbols-react";
import { LogoIA } from "@/components/ia/LogoIA";
import { cn } from "@/lib/cn";
import { LIMITE_TROCAS, formatarDataCurta } from "@/lib/chatIA";
import { CURVA_SUAVE, DURACAO_ENTRADA, DURACAO_SAIDA } from "./animacoes";

export function BotaoDeIcone({ rotulo, ativo, aoClicar, children, ...resto }) {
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

function ContadorDeTrocas({ uso }) {
  return (
    <span
      title={`Contexto usado nesta conversa: ${uso.trocas} de ${LIMITE_TROCAS} trocas`}
      className={cn("text-11 mr-1 tabular-nums", uso.limiteAtingido ? "text-status-atencao-ink font-semibold" : "text-ink-muted")}
    >
      {uso.trocas}/{LIMITE_TROCAS}
    </span>
  );
}

export function CabecalhoDoChat({ quantidadeDeConversas, historicoAberto, aoAlternarHistorico, aoNovaConversa, aoFechar, uso }) {
  return (
    <header className="shrink-0">
      <div className="border-border flex h-14 items-center justify-between gap-2 border-b px-4">
        <div className="flex min-w-0 items-center gap-2">
          <LogoIA tamanho={20} />
          <h3 className="text-14 text-ink truncate font-semibold">Assistente Jurídico</h3>
        </div>
        <div className="flex items-center gap-1">
          {uso && <ContadorDeTrocas uso={uso} />}
          <BotaoDeIcone
            rotulo={`Conversas salvas${quantidadeDeConversas ? ` (${quantidadeDeConversas})` : ""}`}
            ativo={historicoAberto}
            aoClicar={aoAlternarHistorico}
            aria-expanded={historicoAberto}
          >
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

function ItemDaConversa({ conversa, ativa, aoAbrir, aoExcluir }) {
  return (
    <li className={cn("group flex items-center rounded-input transition-colors", ativa ? "bg-surface-muted" : "hover:bg-surface-muted/60")}>
      <button
        type="button"
        onClick={() => aoAbrir(conversa.id)}
        aria-current={ativa || undefined}
        className="focus-visible:ring-ring min-w-0 flex-1 rounded-input px-3 py-2 text-left focus-visible:ring-2 focus-visible:outline-none"
      >
        <span className={cn("text-13 block truncate font-medium", ativa ? "text-ink" : "text-ink-muted group-hover:text-ink")}>{conversa.titulo}</span>
        <span className="text-11 text-ink-muted block">
          {formatarDataCurta(conversa.atualizadaEm)} · {Math.ceil(conversa.mensagens.length / 2)} msg
        </span>
      </button>
      <button
        type="button"
        onClick={() => aoExcluir(conversa.id)}
        aria-label={`Excluir a conversa ${conversa.titulo}`}
        className="text-ink-muted hover:text-status-vencido-ink focus-visible:ring-ring mr-1 flex size-8 shrink-0 items-center justify-center rounded-input opacity-0 transition focus-visible:opacity-100 focus-visible:ring-2 focus-visible:outline-none group-hover:opacity-100"
      >
        <IconTrash className="size-4" fill="currentColor" />
      </button>
    </li>
  );
}

export function GavetaDeConversas({ aberta, conversas, ativaId, aoAbrir, aoExcluir }) {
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
                {conversas.map((conversa) => (
                  <ItemDaConversa key={conversa.id} conversa={conversa} ativa={conversa.id === ativaId} aoAbrir={aoAbrir} aoExcluir={aoExcluir} />
                ))}
              </ul>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
