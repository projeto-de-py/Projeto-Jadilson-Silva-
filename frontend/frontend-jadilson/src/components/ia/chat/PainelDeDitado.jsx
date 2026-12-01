import { useEffect, useMemo, useState } from "react";
import { motion } from "motion/react";
import { DictationDune } from "@/components/ui/dictation-dune";
import { useDitadoWhisper } from "@/hooks/useDitadoWhisper";
import { useSessao } from "@/context/sessao";
import { CURVA_SUAVE, DURACAO_ENTRADA } from "./animacoes";

const lerToken = (nome, reserva) => {
  if (typeof window === "undefined") return reserva;
  return getComputedStyle(document.documentElement).getPropertyValue(nome).trim() || reserva;
};

function legendaDoDitado(estado, permissao) {
  if (estado === "finalizando") return "Transcrevendo o final do ditado…";
  if (permissao === "prompt" || permissao === "desconhecida") return "Permita o acesso ao microfone quando o navegador pedir.";
  return "Fale normalmente. Pare no botão ou com Esc.";
}

/** Permissão do microfone ("granted", "denied", "prompt" ou "desconhecida" se o navegador não informa). */
function usePermissaoDoMicrofone() {
  const [permissao, setPermissao] = useState("desconhecida");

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

  return permissao;
}

/**
 * Ditado por voz no lugar da caixa de mensagem. Ao abrir, já começa a ouvir: é nesse momento que o
 * navegador pede acesso ao microfone. A fala é transcrita pelo Whisper do servidor, trecho a trecho;
 * ao parar (botão ou Esc), o texto vai para a caixa de mensagem.
 */
export function PainelDeDitado({ tema, aoConcluir, aoCancelar, aoFalhar }) {
  const { csrf } = useSessao();
  const ditado = useDitadoWhisper({ csrf });
  const { iniciar, parar, cancelar, erro } = ditado;
  const permissao = usePermissaoDoMicrofone();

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
          {legendaDoDitado(ditado.estado, permissao)}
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
