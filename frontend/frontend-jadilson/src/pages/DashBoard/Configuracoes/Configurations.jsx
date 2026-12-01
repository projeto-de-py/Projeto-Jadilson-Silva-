import { Tabs } from "@/components/ui";
import { PainelDeAreas } from "@/components/configuracoes/PainelDeAreas";
import { PainelDeNotificacoes } from "@/components/configuracoes/PainelDeNotificacoes";
import { PainelDeSeguranca } from "@/components/configuracoes/PainelDeSeguranca";
import { PainelDoEscritorio } from "@/components/configuracoes/PainelDoEscritorio";

const ABAS = [
  { value: "escritorio", rotulo: "Escritório", conteudo: <PainelDoEscritorio /> },
  { value: "areas", rotulo: "Áreas de Atuação", conteudo: <PainelDeAreas /> },
  { value: "notificacoes", rotulo: "Notificações", conteudo: <PainelDeNotificacoes /> },
  { value: "seguranca", rotulo: "Segurança", conteudo: <PainelDeSeguranca /> },
];

export function Configuracoes() {
  return (
    <div className="space-y-8">
      <div>
        <h2 className="font-heading text-24 font-bold tracking-tight text-ink">Configurações</h2>
        <p className="text-14 text-ink-muted">Dados do escritório, áreas de atuação, notificações e segurança da conta.</p>
      </div>

      <Tabs defaultValue="escritorio" tabs={ABAS} />
    </div>
  );
}
