import { AnimatePresence } from "motion/react";
import { IconCheckmarkCircleFill } from "symbols-react";
import { cn } from "@/lib/cn";
import { GRUPOS_DE_PRAZO, prazosDoGrupo } from "./gruposDePrazo";
import { LinhaPrazo } from "./LinhaPrazo";

function SecaoDePrazos({ titulo, icone: Icone, corDoIcone, descricao, children }) {
  return (
    <section className="space-y-4">
      <div className="flex items-center gap-2">
        <Icone className={cn("size-4", corDoIcone)} fill="currentColor" />
        <h3 className="text-14 font-semibold text-ink">{titulo}</h3>
        {descricao && <span className="text-ink-muted text-12">· {descricao}</span>}
      </div>
      <div className="space-y-2">
        <AnimatePresence initial={false}>{children}</AnimatePresence>
      </div>
    </section>
  );
}

export function ListaDePrazos({ abertos, cumpridos, aoAlternar }) {
  return (
    <div className="space-y-8">
      {GRUPOS_DE_PRAZO.map((grupo) => {
        const prazos = prazosDoGrupo(abertos, grupo.id);
        if (prazos.length === 0) return null;
        return (
          <SecaoDePrazos key={grupo.id} titulo={grupo.titulo} icone={grupo.icone} corDoIcone={grupo.cor} descricao={grupo.descricao}>
            {prazos.map((prazo) => (
              <LinhaPrazo key={prazo.id} prazo={prazo} barra={grupo.barra} aoAlternar={() => aoAlternar(prazo)} />
            ))}
          </SecaoDePrazos>
        );
      })}

      {cumpridos.length > 0 && (
        <SecaoDePrazos titulo="Cumpridos" icone={IconCheckmarkCircleFill} corDoIcone="text-status-ok">
          {cumpridos.map((prazo) => (
            <LinhaPrazo key={prazo.id} prazo={prazo} barra="bg-status-ok" cumprido aoAlternar={() => aoAlternar(prazo)} />
          ))}
        </SecaoDePrazos>
      )}
    </div>
  );
}
