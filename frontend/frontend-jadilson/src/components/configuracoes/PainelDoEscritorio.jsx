import { useEffect, useState } from "react";
import { IconBuildingColumns, IconCheckmark } from "symbols-react";
import { Button, Card, CardContent, Field, Input, Textarea, useToast } from "@/components/ui";
import { useSessao } from "@/context/sessao";
import { apiJson } from "@/lib/api";
import { ESCRITORIO_PADRAO, escritorioDaApi } from "@/lib/configuracoes";
import { CabecalhoDoPainel } from "./CabecalhoDoPainel";

function CampoDeTexto({ id, rotulo, campo, formulario, aoMudar, ...atributos }) {
  return (
    <Field label={rotulo} id={id}>
      <Input id={id} value={formulario[campo]} onChange={(evento) => aoMudar(campo, evento.target.value)} {...atributos} />
    </Field>
  );
}

export function PainelDoEscritorio() {
  const { csrf } = useSessao();
  const { toast } = useToast();
  const [salvando, setSalvando] = useState(false);
  const [formulario, setFormulario] = useState(ESCRITORIO_PADRAO);

  useEffect(() => {
    apiJson("auth/escritorio")
      .then((dados) => dados && setFormulario(escritorioDaApi(dados)))
      .catch(() => {}); // sem resposta do servidor, ficam os dados padrão
  }, []);

  const mudarCampo = (campo, valor) => setFormulario((atual) => ({ ...atual, [campo]: valor }));

  async function salvar(evento) {
    evento.preventDefault();
    setSalvando(true);
    try {
      await apiJson("auth/escritorio", { method: "PUT", csrf, body: formulario });
      toast({ tipo: "sucesso", titulo: "Dados do escritório salvos no banco de dados" });
    } catch (erro) {
      toast({
        tipo: "erro",
        titulo: "Falha ao salvar dados do escritório",
        descricao: erro.message || "Tente novamente em instantes.",
      });
    } finally {
      setSalvando(false);
    }
  }

  const campo = { formulario, aoMudar: mudarCampo };

  return (
    <Card>
      <CabecalhoDoPainel
        icone={IconBuildingColumns}
        titulo="Dados do Escritório"
        descricao="Informações exibidas em relatórios e minutas geradas."
      />
      <CardContent>
        <form onSubmit={salvar} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <CampoDeTexto id="cfg-nome" rotulo="Nome do Escritório" campo="nome" {...campo} />
            <CampoDeTexto id="cfg-oab" rotulo="OAB Responsável" campo="oab" {...campo} />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <CampoDeTexto id="cfg-email" rotulo="E-mail de Contato" campo="email" type="email" {...campo} />
            <CampoDeTexto id="cfg-telefone" rotulo="Telefone / WhatsApp" campo="telefone" {...campo} />
          </div>

          <CampoDeTexto id="cfg-endereco" rotulo="Endereço" campo="endereco" {...campo} />

          <Field
            label="Assinatura padrão em documentos"
            id="cfg-assinatura"
            hint="Usada ao final de minutas e relatórios gerados pelo Redator IA"
          >
            <Textarea
              id="cfg-assinatura"
              rows={3}
              value={formulario.assinatura}
              onChange={(evento) => mudarCampo("assinatura", evento.target.value)}
            />
          </Field>

          <div className="flex justify-end pt-2">
            <Button variant="primary" type="submit" loading={salvando} className="gap-2">
              <IconCheckmark className="size-4" fill="currentColor" />
              Salvar alterações
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
