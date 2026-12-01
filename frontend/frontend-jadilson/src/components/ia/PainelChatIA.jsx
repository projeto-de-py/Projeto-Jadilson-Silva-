import { useState } from "react";
import { MotionConfig } from "motion/react";
import { ChatComposer, ChatLayout, ChatMessageList } from "@astryxdesign/core/Chat";
import { Mic } from "lucide-react";
import { AvisosDoChat } from "@/components/ia/chat/AvisosDoChat";
import { BotaoDeIcone, CabecalhoDoChat, GavetaDeConversas } from "@/components/ia/chat/CabecalhoEHistorico";
import { EstadoVazio, EtapasAoVivo, MensagemDoChat } from "@/components/ia/chat/MensagensDoChat";
import { PainelDeDitado } from "@/components/ia/chat/PainelDeDitado";
import { suportaDitadoNoNavegador } from "@/hooks/useDitadoWhisper";
import { useChatIA } from "@/hooks/useChatIA";
import { useTemaDoApp } from "@/hooks/useTemaDoApp";
import { mensagemDeErroDoDitado } from "@/lib/chatIA";

const MENSAGENS_RECENTES_ANIMADAS = 2;

/**
 * Painel de chat conversacional (Astryx Chat + Motion):
 * - conversas salvas por documento (histórico e nova conversa);
 * - limite de contexto por conversa, para a IA não perder o fio;
 * - alterações vão direto ao diff inline vermelho/verde da folha A4.
 */
export function PainelChatIA({ docId, processo, textoDocumento, area, tipoPeca, aoSugerir, aoFechar }) {
  const tema = useTemaDoApp();
  const chat = useChatIA({ docId, processo, textoDocumento, area, tipoPeca, aoSugerir });
  const { mensagens, uso, carregando } = chat;

  const [rascunho, setRascunho] = useState("");
  const [historicoAberto, setHistoricoAberto] = useState(false);
  const [ditando, setDitando] = useState(false);
  const [avisoMicrofone, setAvisoMicrofone] = useState(null);

  function enviar(textoBruto) {
    const conteudo = (textoBruto ?? rascunho).trim();
    if (!chat.enviar(conteudo)) return;
    setRascunho("");
    setHistoricoAberto(false);
  }

  function iniciarNovaConversa() {
    chat.novaConversa();
    setHistoricoAberto(false);
    setRascunho("");
  }

  function abrirConversa(id) {
    chat.abrirConversa(id);
    setHistoricoAberto(false);
  }

  function concluirDitado(texto) {
    const falado = texto.trim();
    if (falado) setRascunho((atual) => [atual.trim(), falado].filter(Boolean).join(" "));
    setDitando(false);
  }

  function falhaNoDitado(erroDoMicrofone) {
    setAvisoMicrofone(mensagemDeErroDoDitado(erroDoMicrofone));
    setDitando(false);
  }

  function comecarDitado() {
    setAvisoMicrofone(null);
    setDitando(true);
  }

  const botaoDeDitado =
    suportaDitadoNoNavegador() && !uso.limiteAtingido && !carregando ? (
      <BotaoDeIcone rotulo="Ditar por voz" aoClicar={comecarDitado}>
        <Mic className="size-4" aria-hidden="true" />
      </BotaoDeIcone>
    ) : undefined;

  return (
    <MotionConfig reducedMotion="user">
      <div data-astryx-theme="neutral" style={{ colorScheme: tema }} className="chat-ia-astryx flex h-full min-h-[420px] flex-col overflow-hidden">
        <CabecalhoDoChat
          quantidadeDeConversas={chat.conversas.length}
          historicoAberto={historicoAberto}
          aoAlternarHistorico={() => setHistoricoAberto((aberto) => !aberto)}
          aoNovaConversa={iniciarNovaConversa}
          aoFechar={aoFechar}
          uso={mensagens.length > 0 ? uso : null}
        />

        <GavetaDeConversas
          aberta={historicoAberto}
          conversas={chat.conversas}
          ativaId={chat.conversaAtiva?.id}
          aoAbrir={abrirConversa}
          aoExcluir={chat.excluirConversa}
        />

        <div className="min-h-0 flex-1 overflow-hidden">
          <ChatLayout
            density="compact"
            style={{ height: "100%", paddingInline: 16 }}
            emptyState={<EstadoVazio aoEscolher={enviar} />}
            composer={
              <div className="w-full space-y-2 pt-2 pb-4">
                <AvisosDoChat
                  limiteAtingido={uso.limiteAtingido}
                  erro={chat.erro}
                  podeTentarDeNovo={mensagens.at(-1)?.papel === "user"}
                  avisoMicrofone={avisoMicrofone}
                  aoNovaConversa={iniciarNovaConversa}
                  aoTentarDeNovo={chat.tentarNovamente}
                  aoDispensarErro={chat.limparErro}
                  aoDispensarMicrofone={() => setAvisoMicrofone(null)}
                />

                {ditando ? (
                  <PainelDeDitado tema={tema} aoConcluir={concluirDitado} aoCancelar={() => setDitando(false)} aoFalhar={falhaNoDitado} />
                ) : (
                  <ChatComposer
                    elevation="none"
                    value={rascunho}
                    onChange={setRascunho}
                    onSubmit={enviar}
                    onStop={chat.parar}
                    isStopShown={carregando}
                    isDisabled={uso.limiteAtingido}
                    placeholder={uso.limiteAtingido ? "Limite atingido: comece uma nova conversa." : "Pergunte ou peça para corrigir o texto..."}
                    sendActions={botaoDeDitado}
                  />
                )}
                <p className="text-11 text-ink-muted text-center">A IA pode errar. Revise as alterações antes de aprovar.</p>
              </div>
            }
          >
            {mensagens.length > 0 && (
              <div className="pt-4 pb-6">
                <ChatMessageList density="compact" gap={6} align="top" isStreaming={carregando}>
                  {mensagens.map((mensagem, indice) => (
                    <MensagemDoChat
                      key={mensagem.id}
                      mensagem={mensagem}
                      animar={indice >= mensagens.length - MENSAGENS_RECENTES_ANIMADAS}
                      aoGerarDeNovo={indice === mensagens.length - 1 && !carregando ? chat.gerarDeNovo : undefined}
                    />
                  ))}
                  {carregando && chat.etapasAoVivo && <EtapasAoVivo etapas={chat.etapasAoVivo} />}
                </ChatMessageList>
              </div>
            )}
          </ChatLayout>
        </div>
      </div>
    </MotionConfig>
  );
}
