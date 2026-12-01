import { useEffect, useState } from "react";
import { IconScalemass } from "symbols-react";
import { Card, CardContent, Switch, useToast } from "@/components/ui";
import { useSessao } from "@/context/sessao";
import { apiJson } from "@/lib/api";
import { AREAS_ATUACAO, areasAtivasDaApi } from "@/lib/configuracoes";
import { CabecalhoDoPainel, LinhaDeOpcao } from "./CabecalhoDoPainel";

export function PainelDeAreas() {
  const { csrf } = useSessao();
  const { toast } = useToast();
  const [ativas, setAtivas] = useState(() => areasAtivasDaApi({}));

  useEffect(() => {
    apiJson("auth/escritorio")
      .then((dados) => dados && setAtivas(areasAtivasDaApi(dados)))
      .catch(() => {}); // sem resposta do servidor, todas ficam ativas
  }, []);

  async function alternar(area) {
    const novoValor = !ativas[area.id];
    const definir = (valor) => setAtivas((atuais) => ({ ...atuais, [area.id]: valor }));

    definir(novoValor);
    try {
      await apiJson("auth/escritorio", { method: "PUT", csrf, body: { [area.campoApi]: novoValor } });
      toast({ tipo: "info", titulo: novoValor ? "Área ativada" : "Área desativada", descricao: area.titulo });
    } catch {
      definir(!novoValor);
    }
  }

  return (
    <Card>
      <CabecalhoDoPainel
        icone={IconScalemass}
        titulo="Áreas de Atuação"
        descricao="Defina as especialidades do escritório — usadas para sugerir tipos de ação e minutas."
      />
      <CardContent className="space-y-4">
        {AREAS_ATUACAO.map((area) => (
          <LinhaDeOpcao key={area.id} titulo={area.titulo} descricao={area.descricao}>
            <Switch checked={ativas[area.id]} onCheckedChange={() => alternar(area)} aria-label={`Ativar ${area.titulo}`} />
          </LinhaDeOpcao>
        ))}
      </CardContent>
    </Card>
  );
}
