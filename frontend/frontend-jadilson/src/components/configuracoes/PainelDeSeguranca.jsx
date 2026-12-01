import { useState } from "react";
import { IconLock } from "symbols-react";
import { Button, Card, CardContent, Field, Input, useToast } from "@/components/ui";
import { useSessao } from "@/context/sessao";
import { apiJson } from "@/lib/api";
import { CabecalhoDoPainel } from "./CabecalhoDoPainel";

const TAMANHO_MINIMO_DA_SENHA = 8;

function CampoDeSenha({ id, rotulo, valor, aoMudar, hint }) {
  return (
    <Field label={rotulo} id={id} hint={hint}>
      <Input id={id} type="password" placeholder="••••••••" value={valor} onChange={(evento) => aoMudar(evento.target.value)} required />
    </Field>
  );
}

export function PainelDeSeguranca() {
  const { csrf } = useSessao();
  const { toast } = useToast();
  const [salvando, setSalvando] = useState(false);
  const [senhaAtual, setSenhaAtual] = useState("");
  const [novaSenha, setNovaSenha] = useState("");
  const [confirmacao, setConfirmacao] = useState("");

  function motivoDeRecusa() {
    if (novaSenha.length < TAMANHO_MINIMO_DA_SENHA) {
      return { titulo: "Nova senha muito curta", descricao: `A nova senha deve ter no mínimo ${TAMANHO_MINIMO_DA_SENHA} caracteres.` };
    }
    if (novaSenha !== confirmacao) {
      return { titulo: "Confirmação divergente", descricao: "A confirmação da nova senha não coincide." };
    }
    return null;
  }

  async function atualizarSenha(evento) {
    evento.preventDefault();
    const recusa = motivoDeRecusa();
    if (recusa) {
      toast({ tipo: "erro", ...recusa });
      return;
    }

    setSalvando(true);
    try {
      await apiJson("auth/senha", { method: "POST", csrf, body: { senha_atual: senhaAtual, nova_senha: novaSenha } });
      setSenhaAtual("");
      setNovaSenha("");
      setConfirmacao("");
      toast({ tipo: "sucesso", titulo: "Senha atualizada no banco de dados" });
    } catch (erro) {
      toast({
        tipo: "erro",
        titulo: "Não foi possível alterar a senha",
        descricao: erro.message || "Verifique sua senha atual e tente novamente.",
      });
    } finally {
      setSalvando(false);
    }
  }

  return (
    <Card>
      <CabecalhoDoPainel icone={IconLock} titulo="Segurança" descricao="Atualize sua senha de acesso ao sistema." />
      <CardContent>
        <form onSubmit={atualizarSenha} className="max-w-md space-y-4">
          <CampoDeSenha id="cfg-senha-atual" rotulo="Senha atual" valor={senhaAtual} aoMudar={setSenhaAtual} />
          <CampoDeSenha id="cfg-senha-nova" rotulo="Nova senha" hint="Mínimo de 8 caracteres" valor={novaSenha} aoMudar={setNovaSenha} />
          <CampoDeSenha id="cfg-senha-confirma" rotulo="Confirmar nova senha" valor={confirmacao} aoMudar={setConfirmacao} />
          <div className="flex justify-end pt-2">
            <Button variant="primary" type="submit" loading={salvando}>
              Atualizar senha
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
