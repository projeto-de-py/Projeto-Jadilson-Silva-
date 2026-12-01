import { useState } from "react";
import { IconBell, IconTrash } from "symbols-react";
import { Button, Card, CardContent, Switch, useToast } from "@/components/ui";
import { useSessao } from "@/context/sessao";
import { apiJson } from "@/lib/api";
import { carregarPreferenciasDeNotificacao, salvarPreferenciasDeNotificacao } from "@/lib/configuracoes";
import { CabecalhoDoPainel, LinhaDeOpcao } from "./CabecalhoDoPainel";

const TESTE_DE_TODAS = "todas";

const avisarPainelParaAtualizar = () => window.dispatchEvent(new CustomEvent("notificacoes:atualizar"));

function mensagemDeRemovidas(resposta) {
  return resposta?.removidas > 0
    ? `${resposta.removidas} notificação(ões) removida(s) do painel.`
    : "O painel já estava sem notificações.";
}

export function PainelDeNotificacoes() {
  const { csrf } = useSessao();
  const { toast } = useToast();
  const [preferencias, setPreferencias] = useState(carregarPreferenciasDeNotificacao);
  const [testando, setTestando] = useState(null);
  const [limpando, setLimpando] = useState(false);

  function alternar(id) {
    const proximas = preferencias.map((item) => (item.id === id ? { ...item, ativo: !item.ativo } : item));
    setPreferencias(proximas);
    salvarPreferenciasDeNotificacao(proximas);
  }

  async function testar(id = null) {
    const tipos = id ? [id] : preferencias.filter((item) => item.ativo).map((item) => item.id);
    if (tipos.length === 0) {
      toast({
        tipo: "info",
        titulo: "Nenhuma notificação ativa",
        descricao: "Ative pelo menos uma opção ou teste um item individualmente.",
      });
      return;
    }

    setTestando(id || TESTE_DE_TODAS);
    try {
      await apiJson("notificacoes/testar", { method: "POST", csrf, body: { tipos } });
      avisarPainelParaAtualizar();
    } catch (erro) {
      toast({
        tipo: "erro",
        titulo: "Falha ao testar notificação",
        descricao: erro.message || "Não foi possível criar a notificação de teste.",
      });
    } finally {
      setTestando(null);
    }
  }

  async function limpar() {
    setLimpando(true);
    try {
      const resposta = await apiJson("notificacoes/limpar", { method: "POST", csrf, body: {} });
      avisarPainelParaAtualizar();
      toast({ tipo: "sucesso", titulo: "Notificações limpas", descricao: mensagemDeRemovidas(resposta) });
    } catch (erro) {
      toast({
        tipo: "erro",
        titulo: "Falha ao limpar notificações",
        descricao: erro.message || "Não foi possível limpar as notificações.",
      });
    } finally {
      setLimpando(false);
    }
  }

  return (
    <Card>
      <CabecalhoDoPainel
        icone={IconBell}
        titulo="Notificações"
        descricao="Escolha o que deve gerar alertas no painel e por e-mail."
        acoes={
          <>
            <Button type="button" variant="ghost" size="sm" loading={limpando} onClick={limpar} className="gap-2">
              <IconTrash className="size-4" fill="currentColor" />
              Limpar notificações
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              loading={testando === TESTE_DE_TODAS}
              onClick={() => testar()}
              className="gap-2"
            >
              <IconBell className="size-4" fill="currentColor" />
              Testar notificações ativas
            </Button>
          </>
        }
      />
      <CardContent className="space-y-4">
        {preferencias.map((item) => (
          <LinhaDeOpcao key={item.id} titulo={item.titulo} descricao={item.descricao}>
            <div className="flex items-center gap-3">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                loading={testando === item.id}
                onClick={() => testar(item.id)}
                aria-label={`Testar notificação: ${item.titulo}`}
              >
                Testar
              </Button>
              <Switch checked={item.ativo} onCheckedChange={() => alternar(item.id)} aria-label={`Ativar ${item.titulo}`} />
            </div>
          </LinhaDeOpcao>
        ))}
      </CardContent>
    </Card>
  );
}
