import { useToast } from "@/components/ui";
import { useSessao } from "@/context/sessao";
import { mapearPrazoApi, notificarAtualizacaoDados } from "@/data/escritorio";
import { apiJson } from "@/lib/api";

export function useAlternarPrazo(setPrazos) {
  const { csrf } = useSessao();
  const { toast } = useToast();

  return async function alternarPrazo(prazo) {
    const cumprido = !prazo.cumprido;
    const atualizarPrazo = (novoValor) =>
      setPrazos((prazos) => prazos.map((item) => (item.id === prazo.id ? novoValor(item) : item)));

    atualizarPrazo((item) => ({ ...item, cumprido }));
    try {
      const atualizado = await apiJson(`prazos/${prazo.id}/cumprido`, {
        method: "PATCH",
        csrf,
        body: { cumprido },
      });
      atualizarPrazo(() => mapearPrazoApi(atualizado));
      notificarAtualizacaoDados();
    } catch (erro) {
      atualizarPrazo((item) => ({ ...item, cumprido: prazo.cumprido }));
      toast({
        tipo: "erro",
        titulo: "Não foi possível atualizar o prazo",
        descricao: erro.message || "Tente novamente em instantes.",
      });
    }
  };
}
