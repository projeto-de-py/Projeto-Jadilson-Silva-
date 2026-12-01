import { useMemo } from "react";
import { IconBanknote } from "symbols-react";
import { Badge, Button, Card, EmptyState } from "@/components/ui";
import { useApiDados } from "@/hooks/useApiDados";
import { useExclusaoDeItem } from "@/hooks/useExclusaoDeItem";
import {
  ROTULO_COBRANCA,
  TOM_COBRANCA,
  brl,
  dataDoVencimento,
  linkSeguro,
  nomesDosClientes,
  somarPorStatus,
} from "@/lib/financeiro";
import { BotaoExcluir, EsqueletoDaLista, ErroDoFinanceiro, LinkExterno, ModalDeExclusao } from "./PecasDaLista";

const TOTAIS = [
  { rotulo: "A receber", status: "PENDENTE", cor: "text-ink" },
  { rotulo: "Vencido", status: "VENCIDA", cor: "text-status-vencido-ink" },
  { rotulo: "Recebido", status: "RECEBIDA", cor: "text-status-ok-ink" },
];

function TotaisDasCobrancas({ cobrancas }) {
  return (
    <div className="grid gap-4 sm:grid-cols-3">
      {TOTAIS.map((total) => (
        <Card key={total.rotulo} className="p-6">
          <p className="text-13 text-ink-muted">{total.rotulo}</p>
          <p className={`font-heading text-24 mt-2 font-bold tabular-nums ${total.cor}`}>{brl(somarPorStatus(cobrancas, total.status))}</p>
        </Card>
      ))}
    </div>
  );
}

function LinhaDeCobranca({ cobranca, nomeDoCliente, aoExcluir }) {
  const fatura = linkSeguro(cobranca.link_fatura);
  const parcelada = cobranca.total_parcelas > 1;

  return (
    <li className="flex flex-col gap-3 p-6 sm:flex-row sm:items-center">
      <div className="min-w-0 flex-1">
        <p className="text-14 text-ink truncate font-semibold">{nomeDoCliente}</p>
        <p className="text-12 text-ink-muted truncate">
          {cobranca.descricao || "Honorários"} · {cobranca.forma === "PIX" ? "Pix" : "Boleto"}
          {parcelada ? ` · parcela ${cobranca.parcela}/${cobranca.total_parcelas}` : ""}
        </p>
      </div>
      <div className="text-right">
        <p className="text-14 text-ink font-semibold tabular-nums">{brl(cobranca.valor)}</p>
        <p className="text-12 text-ink-muted tabular-nums">vence {dataDoVencimento(cobranca.vencimento)}</p>
      </div>
      <Badge tone={TOM_COBRANCA[cobranca.status] ?? "neutral"} className="self-start sm:self-center">
        {ROTULO_COBRANCA[cobranca.status] ?? cobranca.status}
      </Badge>
      {fatura && <LinkExterno href={fatura}>Fatura</LinkExterno>}
      {cobranca.status !== "RECEBIDA" && (
        <BotaoExcluir rotulo={`Excluir cobrança de ${nomeDoCliente}`} titulo="Excluir cobrança" aoClicar={() => aoExcluir(cobranca)} />
      )}
    </li>
  );
}

export function ListaDeCobrancas({ aoNovaCobranca }) {
  const cobrancas = useApiDados("financeiro/cobrancas?limite=200");
  const clientes = useApiDados("clientes?limite=100");
  const nomes = useMemo(() => nomesDosClientes(clientes.dados), [clientes.dados]);
  const nomeDoCliente = (cobranca) => nomes[cobranca.cliente_id] ?? `Cliente #${cobranca.cliente_id}`;

  const exclusao = useExclusaoDeItem({
    caminhoDoItem: (cobranca) => `financeiro/cobrancas/${cobranca.id}`,
    aposExcluir: cobrancas.recarregar,
    sucesso: { titulo: "Cobrança excluída", descricao: "Ela foi removida do app e do Asaas." },
    tituloDoErro: "Não foi possível excluir a cobrança",
  });

  if (cobrancas.erro) return <ErroDoFinanceiro erro={cobrancas.erro} />;
  const itens = cobrancas.dados ?? [];

  return (
    <div className="space-y-6">
      <TotaisDasCobrancas cobrancas={itens} />

      {cobrancas.carregando ? (
        <EsqueletoDaLista />
      ) : itens.length === 0 ? (
        <EmptyState
          icon={IconBanknote}
          titulo="Nenhuma cobrança ainda"
          descricao="Emita a primeira cobrança de honorários por Pix ou boleto."
          acao={<Button onClick={aoNovaCobranca}>Nova cobrança</Button>}
        />
      ) : (
        <Card>
          <ul className="divide-border divide-y">
            {itens.map((cobranca) => (
              <LinhaDeCobranca key={cobranca.id} cobranca={cobranca} nomeDoCliente={nomeDoCliente(cobranca)} aoExcluir={exclusao.pedir} />
            ))}
          </ul>
        </Card>
      )}

      <ModalDeExclusao
        exclusao={exclusao}
        titulo="Excluir cobrança?"
        rotuloDoBotao="Excluir cobrança"
        descricao={(cobranca) =>
          `A cobrança de ${brl(cobranca.valor)} de ${nomes[cobranca.cliente_id] ?? `cliente #${cobranca.cliente_id}`} será removida do app e do Asaas. Esta ação não pode ser desfeita.`
        }
      />
    </div>
  );
}
