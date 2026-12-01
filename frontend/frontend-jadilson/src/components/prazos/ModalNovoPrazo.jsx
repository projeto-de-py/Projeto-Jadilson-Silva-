import { useState } from "react";
import { Button, Field, Input, Modal, Select, Textarea, useToast } from "@/components/ui";
import { useSessao } from "@/context/sessao";
import { mapearPrazoApi } from "@/data/escritorio";
import { apiJson } from "@/lib/api";

const hojeEmIso = () => new Date().toISOString().slice(0, 10);

function CampoProcesso({ processos, valor, aoMudar, desabilitado }) {
  const valorExibido = valor || (processos[0]?.id ? String(processos[0].id) : "");

  return (
    <Field label="Processo vinculado" id="np-caso">
      <Select id="np-caso" value={valorExibido} onChange={(evento) => aoMudar(evento.target.value)} disabled={desabilitado || processos.length === 0}>
        {processos.length === 0 ? (
          <option value="">Nenhum processo cadastrado</option>
        ) : (
          processos.map((processo) => (
            <option key={processo.id} value={processo.id}>
              {processo.cliente} · {processo.numero}
            </option>
          ))
        )}
      </Select>
    </Field>
  );
}

export function ModalNovoPrazo({ open, onOpenChange, processos, processoInicial = "", aoSalvar }) {
  const { csrf } = useSessao();
  const { toast } = useToast();
  const [salvando, setSalvando] = useState(false);
  const [casoId, setCasoId] = useState(processoInicial || "");
  const [titulo, setTitulo] = useState("");
  const [dataLimite, setDataLimite] = useState(hojeEmIso);
  const [tipo, setTipo] = useState("PROCESSUAL");
  const [descricao, setDescricao] = useState("");

  async function salvar(evento) {
    evento.preventDefault();
    const idDoProcesso = Number(casoId || processos[0]?.id || 0);
    if (!idDoProcesso) {
      toast({
        tipo: "erro",
        titulo: "Cadastre um processo primeiro",
        descricao: "Um prazo precisa estar vinculado a um processo cadastrado.",
      });
      return;
    }
    if (!titulo.trim() || !dataLimite) return;

    setSalvando(true);
    try {
      const criado = await apiJson("prazos", {
        method: "POST",
        csrf,
        body: {
          caso_id: idDoProcesso,
          titulo: titulo.trim(),
          data_limite: dataLimite,
          tipo,
          descricao: descricao.trim() || null,
        },
      });
      const prazo = mapearPrazoApi(criado);
      aoSalvar(prazo);
      window.dispatchEvent(new CustomEvent("notificacoes:atualizar"));
      toast({
        tipo: "sucesso",
        titulo: "Prazo salvo no banco de dados",
        descricao: `${prazo.titulo} vinculado a ${prazo.cliente}.`,
      });
      setTitulo("");
      setDescricao("");
      onOpenChange(false);
    } catch (erro) {
      toast({
        tipo: "erro",
        titulo: "Erro ao salvar prazo",
        descricao: erro.message || "Verifique os dados informados.",
      });
    } finally {
      setSalvando(false);
    }
  }

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      titulo="Novo Prazo"
      descricao="Registre um prazo processual ou audiência vinculado a um processo."
      className="max-w-lg"
      footer={
        <>
          <Button variant="ghost" type="button" onClick={() => onOpenChange(false)} disabled={salvando}>
            Cancelar
          </Button>
          <Button variant="primary" type="submit" form="form-novo-prazo" loading={salvando}>
            Salvar Prazo
          </Button>
        </>
      }
    >
      <form id="form-novo-prazo" onSubmit={salvar} className="space-y-4 pt-2">
        <CampoProcesso processos={processos} valor={casoId} aoMudar={setCasoId} desabilitado={salvando} />

        <Field label="Título do prazo" id="np-titulo">
          <Input
            id="np-titulo"
            placeholder="Ex.: Contestação - Revisional Bancária"
            value={titulo}
            onChange={(evento) => setTitulo(evento.target.value)}
            disabled={salvando}
            required
          />
        </Field>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Data limite" id="np-data">
            <Input
              id="np-data"
              type="date"
              value={dataLimite}
              onChange={(evento) => setDataLimite(evento.target.value)}
              disabled={salvando}
              required
            />
          </Field>

          <Field label="Tipo" id="np-tipo">
            <Select id="np-tipo" value={tipo} onChange={(evento) => setTipo(evento.target.value)} disabled={salvando}>
              <option value="PROCESSUAL">Prazo processual</option>
              <option value="AUDIENCIA">Audiência</option>
            </Select>
          </Field>
        </div>

        <Field label="Observações (opcional)" id="np-desc">
          <Textarea
            id="np-desc"
            rows={2}
            placeholder="Detalhes sobre documentos ou providências necessárias..."
            value={descricao}
            onChange={(evento) => setDescricao(evento.target.value)}
            disabled={salvando}
          />
        </Field>
      </form>
    </Modal>
  );
}
