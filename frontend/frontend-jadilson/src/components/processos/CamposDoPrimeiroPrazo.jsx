import { Field, Input, Select } from "@/components/ui";

export function CamposDoPrimeiroPrazo({ formulario, aoMudar, desabilitado }) {
  const alterar = (campo) => (evento) => aoMudar(campo, evento.target.value);

  return (
    <div className="rounded-card border border-border bg-surface-muted/30 p-4 sm:p-5 space-y-4">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <span className="text-13 font-semibold text-ink">Primeiro prazo (opcional)</span>
        <span className="text-12 text-ink-muted">Cria automaticamente um alerta na Central de Prazos</span>
      </div>

      <Field label="Título do prazo" id="proc-prazo-titulo">
        <Input
          id="proc-prazo-titulo"
          placeholder="Ex.: Contestação, Réplica, Audiência..."
          value={formulario.prazoTitulo}
          onChange={alterar("prazoTitulo")}
          disabled={desabilitado}
        />
      </Field>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Data limite" id="proc-prazo-data">
          <Input id="proc-prazo-data" type="date" value={formulario.prazoData} onChange={alterar("prazoData")} disabled={desabilitado} />
        </Field>

        <Field label="Tipo de prazo" id="proc-prazo-tipo">
          <Select id="proc-prazo-tipo" value={formulario.prazoTipo} onChange={alterar("prazoTipo")} disabled={desabilitado}>
            <option value="PROCESSUAL">Prazo processual</option>
            <option value="AUDIENCIA">Audiência</option>
          </Select>
        </Field>
      </div>
    </div>
  );
}
