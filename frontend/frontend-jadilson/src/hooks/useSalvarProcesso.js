import { useEffect, useState } from "react";
import { useToast } from "@/components/ui";
import { useSessao } from "@/context/sessao";
import { mapearCasoApi, notificarAtualizacaoDados } from "@/data/escritorio";
import { apiJson } from "@/lib/api";
import {
  corpoDaCriacao,
  corpoDaEdicao,
  corpoDoPrimeiroPrazo,
  formularioDoProcesso,
  querCriarPrazo,
} from "@/lib/formularioProcesso";

export function useClientesCadastrados(ativo) {
  const [clientes, setClientes] = useState([]);

  useEffect(() => {
    if (!ativo) return;
    apiJson("clientes?pagina=1&limite=100")
      .then((resposta) => {
        if (Array.isArray(resposta?.itens)) setClientes(resposta.itens);
        else setClientes(Array.isArray(resposta) ? resposta : []);
      })
      .catch(() => setClientes([]));
  }, [ativo]);

  return clientes;
}

const mesmoNome = (a, b) => a?.trim().toLowerCase() === b.trim().toLowerCase();

/**
 * Cria ou edita um processo. `salvar(formulario)` devolve true quando deu certo,
 * para o modal poder fechar; em caso de erro mostra o aviso e devolve false.
 */
export function useSalvarProcesso({ processo, clientesCadastrados, aoSalvar }) {
  const { csrf } = useSessao();
  const { toast } = useToast();
  const [salvando, setSalvando] = useState(false);
  const editando = Boolean(processo);

  async function descobrirIdDoCliente(nome) {
    const existente = clientesCadastrados.find((cliente) => mesmoNome(cliente.nome, nome));
    if (existente) return existente.id;
    const criado = await apiJson("clientes", { method: "POST", csrf, body: { nome: nome.trim() } });
    return criado.id;
  }

  async function editar(formulario) {
    const inicial = formularioDoProcesso(processo);
    const corpo = corpoDaEdicao(formulario, inicial);
    if (formulario.cliente !== inicial.cliente) corpo.cliente_id = await descobrirIdDoCliente(formulario.cliente);
    if (Object.keys(corpo).length === 0) return;

    const atualizado = mapearCasoApi(await apiJson(`casos/${processo.id}`, { method: "PATCH", csrf, body: corpo }));
    aoSalvar?.(atualizado);
    notificarAtualizacaoDados();
    toast({ tipo: "sucesso", titulo: "Processo atualizado", descricao: `As alterações em ${atualizado.numero} foram salvas.` });
  }

  async function criarPrimeiroPrazo(formulario, casoId) {
    if (!querCriarPrazo(formulario)) return null;
    try {
      await apiJson("prazos", { method: "POST", csrf, body: corpoDoPrimeiroPrazo(formulario, casoId) });
      return null;
    } catch (falha) {
      return falha;
    }
  }

  async function criar(formulario) {
    const clienteId = await descobrirIdDoCliente(formulario.cliente);
    const criado = await apiJson("casos", { method: "POST", csrf, body: corpoDaCriacao(formulario, clienteId) });
    const erroDoPrazo = await criarPrimeiroPrazo(formulario, criado.id);
    const novoProcesso = mapearCasoApi(criado);

    aoSalvar?.(novoProcesso);
    notificarAtualizacaoDados();
    window.dispatchEvent(new CustomEvent("notificacoes:atualizar"));

    toast({
      tipo: "sucesso",
      titulo: "Processo salvo no banco de dados",
      descricao: `O processo ${novoProcesso.numero} foi adicionado à carteira.`,
    });
    if (erroDoPrazo) {
      toast({
        tipo: "erro",
        titulo: "O processo foi salvo, mas o prazo não",
        descricao: erroDoPrazo.message || "Cadastre o prazo novamente na tela de Prazos.",
      });
    }
  }

  async function salvar(formulario) {
    setSalvando(true);
    try {
      await (editando ? editar(formulario) : criar(formulario));
      return true;
    } catch (erro) {
      toast({
        tipo: "erro",
        titulo: editando ? "Erro ao salvar o processo" : "Erro ao cadastrar processo",
        descricao: erro.message || "Verifique os dados informados e tente novamente.",
      });
      return false;
    } finally {
      setSalvando(false);
    }
  }

  return { salvar, salvando, editando };
}
