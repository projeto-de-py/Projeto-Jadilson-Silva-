import { useCallback, useEffect, useRef, useState } from "react";
import { useToast } from "@/components/ui";
import { completarTexto } from "@/lib/ia";
import { definirFantasma } from "@/components/ia/extensoes";
import { dadosDoProcesso, preencherCampos } from "@/lib/camposDocumento";
import { contarPaginas } from "@/lib/editor";

const ATRASO_DO_SALVAMENTO_MS = 600;
const ATRASO_DO_AUTOCOMPLETAR_MS = 800;
const MIN_CARACTERES_PARA_COMPLETAR = 12;
const CHAVE_DO_AUTOCOMPLETAR = "autocompletar-ia";

/** Grava o HTML 600 ms depois da última edição. `salvo` diz se já foi gravado. */
export function useSalvamentoAutomatico(salvarHtml) {
  const [salvo, setSalvo] = useState(true);
  const temporizador = useRef(null);
  const salvarRef = useRef(salvarHtml);

  useEffect(() => {
    salvarRef.current = salvarHtml;
  });
  useEffect(() => () => clearTimeout(temporizador.current), []);

  const agendarSalvamento = useCallback((editor) => {
    setSalvo(false);
    clearTimeout(temporizador.current);
    temporizador.current = setTimeout(() => {
      salvarRef.current(editor.getHTML());
      setSalvo(true);
    }, ATRASO_DO_SALVAMENTO_MS);
  }, []);

  return { salvo, agendarSalvamento };
}

/** Ao vincular ou trocar o processo, preenche os marcadores da peça (lib/camposDocumento.js). */
export function usePreencherCamposDoProcesso({ editor, processoId, processos, clientes, aoPreencher }) {
  const { toast } = useToast();
  const dadosAplicados = useRef({});

  useEffect(() => {
    if (!editor) return;
    const processo = processos.find((item) => String(item.id) === processoId);
    if (processoId && !processo) return; // a carteira ainda está carregando

    const cliente = processo ? clientes.find((item) => item.id === processo.clienteId) : null;
    const novosDados = dadosDoProcesso(processo, cliente);
    const camposAtualizados = preencherCampos(editor, novosDados, dadosAplicados.current);
    dadosAplicados.current = novosDados;
    if (!camposAtualizados) return;

    aoPreencher(editor.getHTML());
    toast(
      processo
        ? {
            tipo: "sucesso",
            titulo: "Peça preenchida",
            descricao: `${camposAtualizados} ${camposAtualizados === 1 ? "campo atualizado" : "campos atualizados"} com os dados de ${processo.cliente}.`,
          }
        : { tipo: "info", titulo: "Processo desvinculado", descricao: "Os campos preenchidos voltaram a ser marcadores." },
    );
  }, [editor, processoId, processos, clientes, aoPreencher, toast]);
}

function lerPreferenciaDoAutocompletar() {
  try {
    return localStorage.getItem(CHAVE_DO_AUTOCOMPLETAR) !== "desligado";
  } catch {
    return true;
  }
}

function guardarPreferenciaDoAutocompletar(ligado) {
  try {
    localStorage.setItem(CHAVE_DO_AUTOCOMPLETAR, ligado ? "ligado" : "desligado");
  } catch {
    // sem persistência: vale só até recarregar a página
  }
}

/** Ao parar de digitar no fim de um parágrafo, pede a continuação à IA e mostra como texto fantasma. */
export function useAutoCompletarIA({ editor, area, csrf }) {
  const [ligado, setLigado] = useState(lerPreferenciaDoAutocompletar);
  const [iaSemResposta, setIaSemResposta] = useState(false);

  useEffect(() => {
    if (!editor || !ligado) return undefined;
    let temporizador;
    let numeroDoPedido = 0;
    let controle = null;

    const aoEditar = () => {
      clearTimeout(temporizador);
      controle?.abort(); // qualquer tecla cancela o pedido anterior
      numeroDoPedido += 1;
      const meuPedido = numeroDoPedido;

      temporizador = setTimeout(async () => {
        const { state } = editor;
        const { $from, empty } = state.selection;
        if (!empty || !$from.parent.isTextblock || $from.parentOffset !== $from.parent.content.size) return;
        const textoAntes = $from.parent.textContent;
        if (textoAntes.trim().length < MIN_CARACTERES_PARA_COMPLETAR) return;

        const docDoPedido = state.doc;
        controle = new AbortController();
        let continuacao = null;
        try {
          continuacao = await completarTexto({ textoAntes, area, csrf, sinal: controle.signal });
          if (meuPedido === numeroDoPedido) setIaSemResposta(false);
        } catch {
          if (meuPedido === numeroDoPedido) setIaSemResposta(true);
        }

        // Só mostra se nada mudou enquanto a resposta chegava e o cursor ainda está no editor.
        const aindaValeu =
          continuacao && meuPedido === numeroDoPedido && editor.state.doc === docDoPedido && document.activeElement === editor.view.dom;
        if (aindaValeu) definirFantasma(editor, { texto: continuacao, pos: editor.state.selection.to });
      }, ATRASO_DO_AUTOCOMPLETAR_MS);
    };

    editor.on("update", aoEditar);
    return () => {
      editor.off("update", aoEditar);
      clearTimeout(temporizador);
      controle?.abort();
      numeroDoPedido += 1;
    };
  }, [editor, ligado, area, csrf]);

  function alternar() {
    const proximo = !ligado;
    setLigado(proximo);
    if (!proximo && editor) definirFantasma(editor, null);
    guardarPreferenciaDoAutocompletar(proximo);
  }

  return { ligado, iaSemResposta, alternar };
}

/** Páginas A4 estimadas a partir da altura real da folha. */
export function usePaginasDaFolha(folhaRef, editor) {
  const [paginas, setPaginas] = useState(1);

  useEffect(() => {
    const folha = folhaRef.current;
    if (!folha) return undefined;
    const medir = () => setPaginas(contarPaginas(folha.scrollHeight));
    medir();
    const observador = new ResizeObserver(medir);
    observador.observe(folha);
    return () => observador.disconnect();
  }, [folhaRef, editor]);

  return paginas;
}

/** Elementos onde cada cartão de sugestão é desenhado (id da sugestão -> elemento). */
export function useAlvosDasSugestoes() {
  const [alvos, setAlvos] = useState({});

  const registrarAlvo = useCallback((id, elemento) => {
    setAlvos((atuais) => {
      if (!elemento) {
        if (!(id in atuais)) return atuais;
        const resto = { ...atuais };
        delete resto[id];
        return resto;
      }
      return atuais[id] === elemento ? atuais : { ...atuais, [id]: elemento };
    });
  }, []);

  return { alvos, registrarAlvo };
}
