import { useState } from "react";
import { Button, Field, Input, Modal, Select, useToast } from "@/components/ui";
import { SeletorCliente } from "@/components/financeiro/SeletorCliente";
import { apiJson } from "@/lib/api";
import { cn } from "@/lib/cn";
import { converterMoedaParaApi, formatarEntradaMonetaria } from "@/lib/moeda";
import { useSessao } from "@/context/sessao";

const FORMAS_PAGAMENTO = [
  { codigo: "PIX", rotulo: "Pix" },
  { codigo: "BOLETO", rotulo: "Boleto" },
];

const MAXIMO_PARCELAS = 24;
const OPCOES_PARCELAS = Array.from({ length: MAXIMO_PARCELAS }, (_, indice) => indice + 1);
const DESCRICAO_PADRAO = "Honorários advocatícios";

export function ModalNovaCobranca({ open, onOpenChange, aoCriada }) {
  const { csrf } = useSessao();
  const { toast } = useToast();
  const dataMinima = obterDataAtualIso();

  const [clienteId, setClienteId] = useState("");
  const [valor, setValor] = useState("");
  const [vencimento, setVencimento] = useState(dataMinima);
  const [formaPagamento, setFormaPagamento] = useState("PIX");
  const [parcelas, setParcelas] = useState("1");
  const [descricao, setDescricao] = useState(DESCRICAO_PADRAO);
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);

  function aoAlterarValor(evento) {
    setValor(formatarEntradaMonetaria(evento.target.value));
  }

  async function emitirCobranca(evento) {
    evento.preventDefault();
    setErro("");

    const valorApi = converterMoedaParaApi(valor);
    const erroValidacao = validarCobranca({ clienteId, valorApi });
    if (erroValidacao) {
      setErro(erroValidacao);
      return;
    }

    setEnviando(true);
    try {
      const cobrancasCriadas = await apiJson("financeiro/cobrancas", {
        method: "POST",
        csrf,
        body: montarPayloadCobranca({
          clienteId,
          valorApi,
          vencimento,
          formaPagamento,
          parcelas,
          descricao,
        }),
      });
      toast({
        tipo: "sucesso",
        titulo: obterTituloConfirmacao(cobrancasCriadas.length),
        descricao: "O cliente já pode pagar pelo link da fatura.",
      });
      aoCriada();
      onOpenChange(false);
      setValor("");
    } catch (falha) {
      setErro(falha.message);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      titulo="Nova cobrança"
      descricao="Honorários por Pix ou boleto, à vista ou parcelados."
      className="max-w-xl"
    >
      <form onSubmit={emitirCobranca} className="space-y-6">
        <SeletorCliente valor={clienteId} aoMudar={setClienteId} id="cob-cliente" />

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Valor total (R$)" id="cob-valor">
            <Input
              id="cob-valor"
              inputMode="numeric"
              placeholder="1.500,00"
              value={valor}
              onChange={aoAlterarValor}
              required
            />
          </Field>
          <Field label="1º vencimento" id="cob-venc">
            <Input
              id="cob-venc"
              type="date"
              min={dataMinima}
              value={vencimento}
              onChange={(evento) => setVencimento(evento.target.value)}
              required
            />
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <p className="text-14 font-medium">Forma de pagamento</p>
            <div
              role="group"
              aria-label="Forma de pagamento"
              className="bg-surface-muted border-border flex rounded-input border p-1"
            >
              {FORMAS_PAGAMENTO.map(({ codigo, rotulo }) => (
                <button
                  key={codigo}
                  type="button"
                  aria-pressed={formaPagamento === codigo}
                  onClick={() => setFormaPagamento(codigo)}
                  className={cn(
                    "text-13 h-8 flex-1 rounded-input font-medium transition-colors",
                    formaPagamento === codigo
                      ? "bg-primary text-primary-foreground"
                      : "text-ink-muted hover:text-ink",
                  )}
                >
                  {rotulo}
                </button>
              ))}
            </div>
          </div>
          <Field label="Parcelas" id="cob-parcelas">
            <Select
              id="cob-parcelas"
              value={parcelas}
              onChange={(evento) => setParcelas(evento.target.value)}
            >
              {OPCOES_PARCELAS.map((quantidade) => (
                <option key={quantidade} value={String(quantidade)}>
                  {formatarRotuloParcela(quantidade)}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        <Field label="Descrição" id="cob-desc" hint="Aparece na fatura do cliente.">
          <Input
            id="cob-desc"
            maxLength={200}
            value={descricao}
            onChange={(evento) => setDescricao(evento.target.value)}
          />
        </Field>

        {erro && (
          <p role="alert" className="text-status-vencido-ink text-13">
            {erro}
          </p>
        )}

        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button type="submit" loading={enviando}>
            Emitir cobrança
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function obterDataAtualIso() {
  return new Date().toISOString().slice(0, 10);
}

function validarCobranca({ clienteId, valorApi }) {
  if (!clienteId) return "Escolha o cliente.";
  if (!valorApi) return "Informe um valor maior que zero. Ex.: 1.500,00";
  return "";
}

function montarPayloadCobranca({
  clienteId,
  valorApi,
  vencimento,
  formaPagamento,
  parcelas,
  descricao,
}) {
  return {
    cliente_id: Number(clienteId),
    valor: valorApi,
    vencimento,
    forma: formaPagamento,
    parcelas: Number(parcelas),
    descricao: descricao.trim() || null,
  };
}

function obterTituloConfirmacao(totalCriadas) {
  return totalCriadas > 1 ? `${totalCriadas} parcelas emitidas` : "Cobrança emitida";
}

function formatarRotuloParcela(quantidade) {
  return quantidade === 1 ? "À vista" : `${quantidade}x`;
}
