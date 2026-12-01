import { useEffect, useState } from "react";
import { apiJson } from "@/lib/api";
import { corpoDoEvento, eventoDaApi } from "@/lib/agenda";

export function useAgenda(csrf) {
  const [eventos, setEventos] = useState([]);
  const [contribuidores, setContribuidores] = useState([]);
  const [erro, setErro] = useState("");
  const [carregando, setCarregando] = useState(true);

  useEffect(() => {
    let ativo = true;
    Promise.all([apiJson("agenda/eventos"), apiJson("agenda/contribuidores")])
      .then(([listaDeEventos, listaDeContribuidores]) => {
        if (!ativo) return;
        setEventos(listaDeEventos.map((evento) => eventoDaApi(evento)));
        setContribuidores(listaDeContribuidores);
      })
      .catch((falha) => {
        if (ativo) setErro(falha.message || "Não foi possível carregar a agenda.");
      })
      .finally(() => {
        if (ativo) setCarregando(false);
      });
    return () => {
      ativo = false;
    };
  }, []);

  async function criarEvento(novo) {
    setErro("");
    try {
      const criado = await apiJson("agenda/eventos", { method: "POST", csrf, body: corpoDoEvento(novo) });
      setEventos((atuais) => [...atuais, eventoDaApi(criado, novo.tipo)]);
      window.dispatchEvent(new CustomEvent("notificacoes:atualizar"));
      return true;
    } catch (falha) {
      setErro(falha.message || "Não foi possível salvar o evento.");
      return false;
    }
  }

  async function excluirEvento(id) {
    setErro("");
    try {
      await apiJson(`agenda/eventos/${id}`, { method: "DELETE", csrf });
      setEventos((atuais) => atuais.filter((evento) => evento.id !== id));
      return true;
    } catch (falha) {
      setErro(falha.message || "Não foi possível excluir o evento.");
      return false;
    }
  }

  return { eventos, contribuidores, erro, carregando, criarEvento, excluirEvento };
}
