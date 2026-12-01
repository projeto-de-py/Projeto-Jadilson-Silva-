import { IconMagnifyingglass } from "symbols-react";
import { Input, Select } from "@/components/ui";

export function FiltrosClientes({ busca, aoMudarBusca, tipo, aoMudarTipo }) {
  return (
    <div className="bg-surface border-border flex flex-col gap-4 rounded-card border p-4 sm:flex-row sm:items-center">
      <div className="relative flex-1">
        <IconMagnifyingglass
          fill="currentColor"
          className="text-ink-muted pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
        />
        <Input
          placeholder="Buscar por nome, CPF/CNPJ, e-mail ou cidade..."
          className="ps-9"
          value={busca}
          onChange={(evento) => aoMudarBusca(evento.target.value)}
        />
      </div>

      <div className="flex items-center gap-2 sm:w-52">
        <Select value={tipo} onChange={(evento) => aoMudarTipo(evento.target.value)} className="h-10 text-14">
          <option value="TODOS">Todos os tipos</option>
          <option value="PF">Pessoa Física (PF)</option>
          <option value="PJ">Pessoa Jurídica (PJ)</option>
        </Select>
      </div>
    </div>
  );
}
