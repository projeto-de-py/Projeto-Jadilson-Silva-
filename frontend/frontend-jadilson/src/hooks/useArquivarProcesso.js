import { useState } from "react";
import { useToast } from "@/components/ui";
import { useSessao } from "@/context/sessao";
import { notificarAtualizacaoDados } from "@/data/escritorio";
import { apiJson } from "@/lib/api";

export function useArquivarProcesso({ setProcessos, aoArquivar }) {
  const { csrf } = useSessao();
  const { toast } = useToast();
  const [processoParaArquivar, setProcessoParaArquivar] = useState(null);
  const [arquivando, setArquivando] = useState(false);

  const cancelar = () => setProcessoParaArquivar(null);

  async function confirmar() {
    if (!processoParaArquivar) return;
    setArquivando(true);
    try {
      await apiJson(`casos/${processoParaArquivar.id}/arquivar`, { method: "POST", csrf });
      setProcessos((processos) => processos.filter((processo) => processo.id !== processoParaArquivar.id));
      aoArquivar(processoParaArquivar);
      notificarAtualizacaoDados();
      toast({
        tipo: "sucesso",
        titulo: "Processo arquivado",
        descricao: `O processo ${processoParaArquivar.numero} foi removido da listagem ativa.`,
      });
      setProcessoParaArquivar(null);
    } catch (erro) {
      toast({
        tipo: "erro",
        titulo: "Não foi possível remover o processo",
        descricao: erro.message || "Tente novamente em instantes.",
      });
    } finally {
      setArquivando(false);
    }
  }

  return { processoParaArquivar, arquivando, pedirArquivamento: setProcessoParaArquivar, cancelar, confirmar };
}
