import { useState } from "react";
import { useToast } from "@/components/ui";
import { useSessao } from "@/context/sessao";
import { notificarAtualizacaoDados } from "@/data/escritorio";
import { apiJson } from "@/lib/api";

export function useRemocaoDeCliente(setClientes) {
  const { csrf } = useSessao();
  const { toast } = useToast();
  const [clienteParaRemover, setClienteParaRemover] = useState(null);
  const [removendo, setRemovendo] = useState(false);

  const cancelar = () => setClienteParaRemover(null);

  async function confirmar() {
    if (!clienteParaRemover) return;
    setRemovendo(true);
    try {
      await apiJson(`clientes/${clienteParaRemover.id}`, { method: "DELETE", csrf });
      setClientes((clientes) => clientes.filter((cliente) => cliente.id !== clienteParaRemover.id));
      notificarAtualizacaoDados();
      toast({
        tipo: "sucesso",
        titulo: "Cliente removido",
        descricao: `${clienteParaRemover.nome} foi removido do banco de dados.`,
      });
      setClienteParaRemover(null);
    } catch (erro) {
      toast({
        tipo: "erro",
        titulo: "Não foi possível remover o cliente",
        descricao: erro.message || "Tente novamente em instantes.",
      });
    } finally {
      setRemovendo(false);
    }
  }

  return { clienteParaRemover, removendo, pedirRemocao: setClienteParaRemover, cancelar, confirmar };
}
