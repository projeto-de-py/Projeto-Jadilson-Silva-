import { CardDescription, CardHeader, CardTitle } from "@/components/ui";

export function CabecalhoDoPainel({ icone: Icone, titulo, descricao, acoes }) {
  const textos = (
    <div className="space-y-1">
      <CardTitle className="flex items-center gap-2 text-18">
        <Icone className="size-5 text-accent" fill="currentColor" />
        {titulo}
      </CardTitle>
      <CardDescription>{descricao}</CardDescription>
    </div>
  );

  return (
    <CardHeader>
      {acoes ? (
        <div className="flex flex-wrap items-center justify-between gap-4">
          {textos}
          <div className="flex flex-wrap items-center gap-2">{acoes}</div>
        </div>
      ) : (
        textos
      )}
    </CardHeader>
  );
}

export function LinhaDeOpcao({ titulo, descricao, children }) {
  return (
    <div className="border-border bg-surface-muted/40 flex items-center justify-between gap-4 rounded-input border p-4">
      <div>
        <p className="text-14 font-semibold text-ink">{titulo}</p>
        <p className="text-13 text-ink-muted">{descricao}</p>
      </div>
      {children}
    </div>
  );
}
