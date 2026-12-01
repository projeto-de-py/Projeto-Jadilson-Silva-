import { useState } from "react";
import { IconCheckmarkCircleFill } from "symbols-react";
import { Button, Field, Input, Modal, Select } from "@/components/ui";
import { AREAS_DOC, MODELOS, modelosPorArea, preencherModelo } from "@/data/modelos";
import { useCarteira } from "@/data/escritorio";
import { cn } from "@/lib/cn";
import { BotaoDePilula } from "./BotaoDePilula";

function OpcaoDeModelo({ modelo, ativo, aoEscolher }) {
  return (
    <li>
      <button
        type="button"
        role="radio"
        aria-checked={ativo}
        onClick={() => aoEscolher(modelo.id)}
        className={cn("flex h-full w-full items-start gap-3 rounded-input border p-4 text-left transition-colors", ativo ? "border-primary bg-primary-soft" : "border-border hover:bg-surface-muted")}
      >
        <span className="min-w-0 flex-1">
          <span className="text-14 text-ink block font-medium">{modelo.rotulo}</span>
          <span className="text-12 text-ink-muted mt-1 block">{modelo.descricao}</span>
        </span>
        {ativo && <IconCheckmarkCircleFill className="text-primary mt-0.5 size-4 shrink-0" fill="currentColor" />}
      </button>
    </li>
  );
}

const dadosDoProcessoParaOModelo = (processo) =>
  processo ? { cliente: processo.cliente, numero: processo.numero, vara: processo.vara } : {};

export function ModalNovoDocumento({ open, onOpenChange, aoCriar, clienteInicial, pastaInicial, processosDaPasta }) {
  const { processos: todosOsProcessos } = useCarteira(open);
  const processos = processosDaPasta?.length ? processosDaPasta : todosOsProcessos;
  const [area, setArea] = useState("trabalhista");
  const [modeloId, setModeloId] = useState("reclamacao-trabalhista");
  const [processoId, setProcessoId] = useState(() => (processosDaPasta?.length === 1 ? String(processosDaPasta[0].id) : ""));
  const [titulo, setTitulo] = useState("");

  const modelo = MODELOS.find((item) => item.id === modeloId);
  const processo = processos.find((item) => String(item.id) === processoId);

  function escolherArea(id) {
    setArea(id);
    setModeloId(modelosPorArea(id)[0]?.id ?? "");
  }

  function criarDocumento(evento) {
    evento.preventDefault();
    if (!modelo) return;
    aoCriar({
      processoId: processo?.id,
      pastaId: pastaInicial,
      clienteId: pastaInicial ? undefined : processo?.clienteId ?? clienteInicial,
      titulo: titulo.trim() || `${modelo.rotulo}${processo ? ` – ${processo.cliente}` : ""}`,
      area: modelo.area,
      tipo: modelo.rotulo,
      html: preencherModelo(modelo.html, dadosDoProcessoParaOModelo(processo)),
    });
    setTitulo("");
    setProcessoId("");
  }

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      titulo="Novo documento"
      descricao="Escolha a área e o tipo de peça. O modelo já vem no padrão de formatação do escritório."
      className="max-w-2xl"
    >
      <form onSubmit={criarDocumento} className="space-y-6">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Área do direito">
          {AREAS_DOC.map((opcao) => (
            <BotaoDePilula key={opcao.id} ativo={area === opcao.id} aoClicar={() => escolherArea(opcao.id)}>
              {opcao.rotulo}
            </BotaoDePilula>
          ))}
        </div>

        <ul className="grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label="Tipo de documento">
          {modelosPorArea(area).map((item) => (
            <OpcaoDeModelo key={item.id} modelo={item} ativo={item.id === modeloId} aoEscolher={setModeloId} />
          ))}
        </ul>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Processo (opcional)" id="nd-processo" hint="Preenche cliente e número do processo.">
            <Select id="nd-processo" value={processoId} onChange={(evento) => setProcessoId(evento.target.value)}>
              <option value="">Sem vínculo</option>
              {processos.map((item) => (
                <option key={item.id} value={item.id}>
                  {processosDaPasta?.length ? item.numero : item.cliente}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Título" id="nd-titulo">
            <Input id="nd-titulo" maxLength={120} value={titulo} onChange={(evento) => setTitulo(evento.target.value)} placeholder={modelo?.rotulo} />
          </Field>
        </div>

        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button type="submit" disabled={!modelo}>
            Criar documento
          </Button>
        </div>
      </form>
    </Modal>
  );
}
