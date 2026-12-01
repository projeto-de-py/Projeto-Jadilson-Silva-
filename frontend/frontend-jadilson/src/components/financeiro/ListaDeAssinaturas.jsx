import { useMemo } from "react";
import { IconDocumentOnDocument } from "symbols-react";
import { Badge, Card, EmptyState } from "@/components/ui";
import { useApiDados } from "@/hooks/useApiDados";
import { useExclusaoDeItem } from "@/hooks/useExclusaoDeItem";
import { ROTULO_ASSINATURA, TOM_ASSINATURA, dataDoEnvio, linkSeguro, nomesDosClientes } from "@/lib/financeiro";
import { BotaoExcluir, EsqueletoDaLista, ErroDoFinanceiro, LinkExterno, ModalDeExclusao } from "./PecasDaLista";

function LinhaDeAssinatura({ assinatura, nomeDoCliente, aoExcluir }) {
  const link = linkSeguro(assinatura.link_assinatura);

  return (
    <li className="flex flex-col gap-3 p-6 sm:flex-row sm:items-center">
      <div className="min-w-0 flex-1">
        <p className="text-14 text-ink truncate font-semibold">{assinatura.titulo}</p>
        <p className="text-12 text-ink-muted truncate">
          {nomeDoCliente} · enviado em {dataDoEnvio(assinatura.criado_em)}
        </p>
      </div>
      <Badge tone={TOM_ASSINATURA[assinatura.status] ?? "neutral"}>{ROTULO_ASSINATURA[assinatura.status] ?? assinatura.status}</Badge>
      {link && assinatura.status === "ENVIADO" && <LinkExterno href={link}>Link do cliente</LinkExterno>}
      {assinatura.status !== "ASSINADO" && (
        <BotaoExcluir rotulo={`Excluir documento ${assinatura.titulo}`} titulo="Excluir documento" aoClicar={() => aoExcluir(assinatura)} />
      )}
    </li>
  );
}

export function ListaDeAssinaturas() {
  const assinaturas = useApiDados("assinaturas?limite=200");
  const clientes = useApiDados("clientes?limite=100");
  const nomes = useMemo(() => nomesDosClientes(clientes.dados), [clientes.dados]);

  const exclusao = useExclusaoDeItem({
    caminhoDoItem: (assinatura) => `assinaturas/${assinatura.id}`,
    aposExcluir: assinaturas.recarregar,
    sucesso: { titulo: "Documento excluído", descricao: "Ele foi removido do app e do serviço de assinatura." },
    tituloDoErro: "Não foi possível excluir o documento",
  });

  if (assinaturas.erro) return <ErroDoFinanceiro erro={assinaturas.erro} />;
  if (assinaturas.carregando) return <EsqueletoDaLista larguraDoTitulo="w-56" larguraDoSubtitulo="w-40" larguraDoSelo="w-24" />;
  if (!assinaturas.dados?.length) {
    return (
      <EmptyState
        icon={IconDocumentOnDocument}
        titulo="Nenhum documento enviado para assinatura"
        descricao="Abra um documento no editor e use “Enviar para assinatura”."
      />
    );
  }

  return (
    <Card>
      <ul className="divide-border divide-y">
        {assinaturas.dados.map((assinatura) => (
          <LinhaDeAssinatura
            key={assinatura.id}
            assinatura={assinatura}
            nomeDoCliente={nomes[assinatura.cliente_id] ?? assinatura.signatario_nome}
            aoExcluir={exclusao.pedir}
          />
        ))}
      </ul>

      <ModalDeExclusao
        exclusao={exclusao}
        titulo="Excluir documento?"
        rotuloDoBotao="Excluir documento"
        descricao={(assinatura) =>
          `"${assinatura.titulo}" será removido do app e do serviço de assinatura, e o link enviado ao cliente deixa de funcionar. Esta ação não pode ser desfeita.`
        }
      />
    </Card>
  );
}
