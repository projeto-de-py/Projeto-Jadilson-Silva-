import { useState } from "react";
import { useToast } from "@/components/ui";
import { adicionarBlocos, localizarIntervaloNoDoc, obterItemSugestao, posicaoDoBloco, removerBloco } from "@/components/ia/extensoes";
import { conteudoParaDiff } from "@/lib/ia";

const TAMANHO_MINIMO_DO_TRECHO = 3;

function querSubstituirTrecho(sugestao) {
  return (
    sugestao.tipo !== "Aviso" &&
    Boolean(sugestao.html?.trim()) &&
    Boolean(sugestao.trecho?.trim()) &&
    (sugestao.acao === "substituir" || sugestao.tipo === "Revisão" || sugestao.trecho.trim().length >= TAMANHO_MINIMO_DO_TRECHO)
  );
}

/** Decide, para cada sugestão, se vira uma troca marcada no texto (diff) ou um cartão abaixo do parágrafo. */
function prepararSugestoes(lista, doc, posicaoPadrao) {
  const trechosOcupados = [];
  const marcacoes = [];
  const preparadas = [];

  for (const sugestao of lista) {
    const intervalo = querSubstituirTrecho(sugestao) ? localizarIntervaloNoDoc(doc, sugestao.trecho, trechosOcupados) : null;

    if (intervalo) {
      trechosOcupados.push({ from: intervalo.from, to: intervalo.to });
      marcacoes.push({ id: sugestao.id, pos: intervalo.to, modo: "diff", from: intervalo.from, to: intervalo.to, inline: intervalo.inline });
      preparadas.push({ ...sugestao, _modo: "diff", _inline: intervalo.inline, _de: intervalo.from });
    } else {
      marcacoes.push({ id: sugestao.id, pos: posicaoPadrao, modo: "bloco" });
      preparadas.push({ ...sugestao, _modo: "bloco" });
    }
  }
  return { marcacoes, preparadas };
}

export function useSugestoesNoEditor(editor) {
  const { toast } = useToast();
  const [sugestoes, setSugestoes] = useState([]);

  const tirarDaLista = (sugestao) => setSugestoes((atuais) => atuais.filter((item) => item.id !== sugestao.id));

  function receber(resultado) {
    const lista = resultado.sugestoes;
    if (resultado.avisos?.length) toast({ tipo: "info", titulo: "Atenção", descricao: resultado.avisos.join(" ") });
    if (lista.length === 0) {
      toast({ tipo: "info", titulo: "Nenhuma sugestão", descricao: "A IA não encontrou nada a acrescentar neste texto." });
      return;
    }

    const { marcacoes, preparadas } = prepararSugestoes(lista, editor.state.doc, posicaoDoBloco(editor.state));
    setSugestoes((atuais) => [...atuais, ...preparadas]);
    adicionarBlocos(editor, marcacoes);

    const primeiraTroca = preparadas.find((item) => item._modo === "diff");
    if (primeiraTroca) editor.chain().setTextSelection(primeiraTroca._de).scrollIntoView().run();

    const temTroca = Boolean(primeiraTroca);
    toast({
      tipo: "sucesso",
      titulo: `${lista.length} ${lista.length === 1 ? "sugestão pronta" : "sugestões prontas"}`,
      descricao: temTroca ? "Alterações marcadas no texto: aprove no ✓ ou recuse no ✕." : "Estão no texto, logo abaixo do parágrafo.",
    });
  }

  function ignorar(sugestao) {
    removerBloco(editor, sugestao.id);
    tirarDaLista(sugestao);
  }

  function adicionar(sugestao) {
    const item = obterItemSugestao(editor, sugestao.id);
    removerBloco(editor, sugestao.id);
    tirarDaLista(sugestao);
    if (!item) return;

    if (item.modo === "diff") {
      const conteudo = conteudoParaDiff(sugestao.html, item.inline);
      editor.chain().focus().insertContentAt({ from: item.from, to: item.to }, conteudo).run();
      return;
    }
    editor.chain().focus().insertContentAt(item.pos, sugestao.html).run();
  }

  return { sugestoes, receber, ignorar, adicionar };
}
