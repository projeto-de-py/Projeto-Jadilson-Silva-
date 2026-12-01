import { cn } from "@/lib/cn";

export function BotaoDePilula({ ativo, aoClicar, children }) {
  return (
    <button
      type="button"
      aria-pressed={ativo}
      onClick={aoClicar}
      className={cn(
        "text-13 h-10 rounded-full border px-4 font-medium transition-colors",
        ativo ? "bg-primary text-primary-foreground border-transparent" : "border-border text-ink-muted hover:text-ink",
      )}
    >
      {children}
    </button>
  );
}
