import { useState } from "react";
import { useToast } from "@/components/ui";
import { useSessao } from "@/context/sessao";
import { apiJson } from "@/lib/api";

/** Pede confirmação, apaga o item pela API (DELETE) e avisa o resultado. */
export function useExclusaoDeItem({ caminhoDoItem, aposExcluir, sucesso, tituloDoErro }) {
  const { csrf } = useSessao();
  const { toast } = useToast();
  const [itemParaExcluir, setItemParaExcluir] = useState(null);
  const [excluindo, setExcluindo] = useState(false);

  async function confirmar() {
    if (!itemParaExcluir) return;
    setExcluindo(true);
    try {
      await apiJson(caminhoDoItem(itemParaExcluir), { method: "DELETE", csrf });
      toast({ tipo: "sucesso", ...sucesso });
      setItemParaExcluir(null);
      aposExcluir();
    } catch (falha) {
      toast({ tipo: "erro", titulo: tituloDoErro, descricao: falha.message || "Tente novamente em instantes." });
    } finally {
      setExcluindo(false);
    }
  }

  return { itemParaExcluir, excluindo, pedir: setItemParaExcluir, cancelar: () => setItemParaExcluir(null), confirmar };
}
