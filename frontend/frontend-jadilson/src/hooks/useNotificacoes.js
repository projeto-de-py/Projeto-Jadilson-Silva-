import { useCallback, useEffect, useRef, useState } from "react";
import { apiJson } from "@/lib/api";
import { useToast } from "@/components/ui";
import { tocarSomNotificacao } from "@/lib/somNotificacao";

const STORAGE_ALERTADOS_KEY = "notificacoes_alertadas_ids";
const MAX_IDS_GUARDADOS = 200;
const MAX_TOASTS_POR_LOTE = 4;
const INTERVALO_ATUALIZACAO_MS = 15_000;

function carregarIdsAlertados() {
  try {
    const salvos = localStorage.getItem(STORAGE_ALERTADOS_KEY);
    if (!salvos) return new Set();
    const lista = JSON.parse(salvos);
    return new Set(Array.isArray(lista) ? lista : []);
  } catch {
    return new Set();
  }
}

function salvarIdsAlertados(ids) {
  try {
    const recentes = Array.from(ids).slice(-MAX_IDS_GUARDADOS);
    localStorage.setItem(STORAGE_ALERTADOS_KEY, JSON.stringify(recentes));
  } catch {
    // storage cheio ou bloqueado: o alerta só pode repetir numa próxima visita
  }
}

const tipoDoToast = (severidade) => (severidade === "critica" ? "erro" : "info");

export function useNotificacoes(csrf) {
  const { toast } = useToast();
  const [itens, setItens] = useState([]);
  const [naoLidas, setNaoLidas] = useState(0);
  const [erro, setErro] = useState("");
  // Verdadeiro ate a PRIMEIRA resposta da API: evita que o painel exiba
  // "Voce nao tem notificacoes." (estado vazio falso) antes do carregamento.
  const [carregando, setCarregando] = useState(true);
  const alertadosRef = useRef(carregarIdsAlertados());

  const alertarNovas = useCallback(
    (lista) => {
      const novas = lista.filter((item) => !item.lida_em && !alertadosRef.current.has(item.id));
      if (novas.length === 0) return;

      for (const item of novas.slice(0, MAX_TOASTS_POR_LOTE)) {
        toast({ tipo: tipoDoToast(item.severidade), titulo: item.titulo, descricao: item.mensagem, som: false });
      }
      tocarSomNotificacao();

      for (const item of novas) alertadosRef.current.add(item.id);
      salvarIdsAlertados(alertadosRef.current);
    },
    [toast],
  );

  const atualizar = useCallback(async () => {
    try {
      const [pagina, contagem] = await Promise.all([
        apiJson("notificacoes?pagina=1&limite=50"),
        apiJson("notificacoes/nao-lidas/contagem"),
      ]);
      const lista = Array.isArray(pagina?.itens) ? pagina.itens : [];

      alertarNovas(lista);
      setItens(lista);
      setNaoLidas(contagem?.nao_lidas ?? 0);
      setErro("");
    } catch (falha) {
      setErro(falha.message || "Não foi possível carregar as notificações.");
    } finally {
      setCarregando(false);
    }
  }, [alertarNovas]);

  useEffect(() => {
    const inicial = window.setTimeout(() => atualizar(), 0);
    const intervalo = window.setInterval(atualizar, INTERVALO_ATUALIZACAO_MS);
    window.addEventListener("notificacoes:atualizar", atualizar);
    return () => {
      window.clearTimeout(inicial);
      window.clearInterval(intervalo);
      window.removeEventListener("notificacoes:atualizar", atualizar);
    };
  }, [atualizar]);

  const marcarLida = useCallback(async (id) => {
    await apiJson(`notificacoes/${id}/lida`, { method: "POST", csrf, body: {} });
    await atualizar();
  }, [atualizar, csrf]);

  const marcarTodas = useCallback(async () => {
    await apiJson("notificacoes/lidas", { method: "POST", csrf, body: {} });
    await atualizar();
  }, [atualizar, csrf]);

  const limparTodas = useCallback(async () => {
    await apiJson("notificacoes/limpar", { method: "POST", csrf, body: {} });
    alertadosRef.current.clear();
    salvarIdsAlertados(alertadosRef.current);
    await atualizar();
  }, [atualizar, csrf]);

  return { itens, naoLidas, erro, carregando, atualizar, marcarLida, marcarTodas, limparTodas };
}
