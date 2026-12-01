import { useState } from "react";
import { IconPlus } from "symbols-react";
import { Button, Tabs } from "@/components/ui";
import { ListaDeAssinaturas } from "@/components/financeiro/ListaDeAssinaturas";
import { ListaDeCobrancas } from "@/components/financeiro/ListaDeCobrancas";
import { ModalNovaCobranca } from "@/components/financeiro/ModalNovaCobranca";

export function Financeiro() {
  const [modalAberto, setModalAberto] = useState(false);
  const [versao, setVersao] = useState(0);

  const abrirModal = () => setModalAberto(true);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-heading text-24 font-bold tracking-tight text-ink">Financeiro</h2>
          <p className="text-14 text-ink-muted">Cobrança de honorários (Pix e boleto) e documentos enviados para assinatura.</p>
        </div>
        <Button variant="primary" className="gap-2" onClick={abrirModal}>
          <IconPlus className="size-4" fill="currentColor" />
          Nova cobrança
        </Button>
      </div>

      <Tabs
        tabs={[
          { value: "cobrancas", rotulo: "Cobranças", conteudo: <ListaDeCobrancas key={versao} aoNovaCobranca={abrirModal} /> },
          { value: "assinaturas", rotulo: "Assinaturas", conteudo: <ListaDeAssinaturas /> },
        ]}
      />

      <ModalNovaCobranca open={modalAberto} onOpenChange={setModalAberto} aoCriada={() => setVersao((atual) => atual + 1)} />
    </div>
  );
}
