import * as React from "react";
import {
  Bot,
  Brain,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  FilePen,
  FilePlus2,
  FileText,
  FolderSearch,
  Globe,
  ListChecks,
  Plug,
  Search,
  ShieldCheck,
  SpellCheck,
  Terminal,
  Wrench,
} from "lucide-react";
import { cn } from "@/lib/cn";

/* Etapas da IA (thinking states / tool calls), adaptado do componente ThinkingState:
   um cabeçalho com o resumo do que foi feito e, embaixo, uma árvore de etapas presa a um
   trilho. Cada etapa mostra o ícone, o rótulo e um detalhe; as que têm conteúdo abrem.
   Mudanças em relação ao original: textos em português, tokens do app, sem gradiente no
   texto (o "ao vivo" é um pulso de opacidade) e `aguardarUltima`, que segura a última
   etapa ativa até a resposta chegar. */

const TOOL_GROUP_HEADER_HEIGHT = 26;
const TOOL_TREE_ROW_HEIGHT = 32;
const CHIPS_TOP_PAD = 2;
const ACTIVITY_TRUNK_X = 12.5;
const ACTIVITY_BEND_RADIUS = 6;
const ACTIVITY_BRANCH_END_X = 28;
const ACTIVITY_ICON_LEFT = 32;
const ACTIVITY_ICON_SIZE = 16;
const ACTIVITY_GUTTER_WIDTH = 48;
const ACTIVITY_TEXT_GAP = 8;
const OUTPUT_LINE_HEIGHT = 18;
const OUTPUT_DETAIL_MAX_LINES = 24;
const ROW_STAGGER_MS = 65;
const FIRST_ROW_DELAY_MS = 90;
const FOLD_CLS = "duration-[140ms] ease-[cubic-bezier(0.23,1,0.32,1)]";
const THOUGHT_MAX_H = 184;
const THOUGHT_FADE = 18;
const ICONE = "size-4 shrink-0 text-muted-foreground";

const singleLine = (text) => String(text ?? "").split(/\s+/).filter(Boolean).join(" ");
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
const basename = (path) => String(path).split(/[/\\]/).filter(Boolean).pop() ?? path;

export const DEFAULT_TOOL_REGISTRY = {
  exec: { name: "exec", label: "Executar", icon: Terminal },
  read: { name: "read", label: "Ler", icon: FileText },
  write: { name: "write", label: "Escrever", icon: FilePlus2 },
  edit: { name: "edit", label: "Editar", icon: FilePen },
  search: { name: "search", label: "Buscar", icon: Search },
  glob: { name: "glob", label: "Procurar", icon: FolderSearch },
  web: { name: "web", label: "Web", icon: Globe },
  todo: { name: "todo", label: "Tarefas", icon: ListChecks },
  mcp: { name: "mcp", label: "Integração", icon: Plug },
  agent: { name: "agent", label: "Agente", icon: Bot },
  proteger: { name: "proteger", label: "Proteger", icon: ShieldCheck },
  revisar: { name: "revisar", label: "Revisar", icon: SpellCheck },
};

function nodeToCall(node) {
  if (node.type === "reasoning") return { kind: "thought" };
  if (node.command || node.type === "terminal") return { kind: "exec", command: node.command ?? node.primary ?? "" };
  const args = typeof node.args === "object" && node.args ? node.args : {};
  const path = args.path ?? args.file;
  return { kind: node.toolName ?? "tool", name: node.toolName ?? node.primary ?? node.type, path, ...args };
}

function rotuloDaEtapa(call, registry) {
  if (call.kind === "thought") return "Raciocínio";
  return registry[call.kind]?.label ?? "Ferramenta";
}

/** Resumo do grupo: o que já foi feito, só com as etapas que já apareceram. */
function resumoDoGrupo(nodes) {
  let comandos = 0;
  let leituras = 0;
  let buscas = 0;
  let falhas = 0;
  const editados = new Set();
  const proprios = [];
  for (const node of nodes) {
    const call = nodeToCall(node);
    if (node.status === "failed") falhas++;
    if (node.resumo) {
      if (!proprios.includes(node.resumo)) proprios.push(node.resumo);
      continue;
    }
    if (call.kind === "exec") comandos++;
    else if (call.kind === "read") leituras++;
    else if (call.kind === "search" || call.kind === "glob" || call.kind === "web") buscas++;
    else if ((call.kind === "write" || call.kind === "edit") && call.path) editados.add(call.path);
  }
  const partes = [...proprios];
  if (comandos) partes.push(`executou ${plural(comandos, "comando", "comandos")}`);
  if (editados.size) partes.push(`editou ${plural(editados.size, "arquivo", "arquivos")}`);
  if (leituras) partes.push(`leu ${plural(leituras, "documento", "documentos")}`);
  if (buscas) partes.push(`fez ${plural(buscas, "busca", "buscas")}`);
  if (falhas) partes.push(`${falhas} com erro`);
  const texto = partes.join(" · ");
  return texto ? texto[0].toUpperCase() + texto.slice(1) : "";
}

function iconeDaEtapa(node, call, registry) {
  if (React.isValidElement(node.icon)) return node.icon;
  const Icone = typeof node.icon === "function" || typeof node.icon === "object" ? node.icon : registry[call.kind]?.icon;
  if (Icone && call.kind !== "thought") return React.createElement(Icone, { className: ICONE, "aria-hidden": true });
  return call.kind === "thought" ? <Brain className={ICONE} aria-hidden="true" /> : <Wrench className={ICONE} aria-hidden="true" />;
}

/** Trilho da árvore: tronco, curva e ramo num único SVG (evita degraus de meio pixel). */
function ActivityRail({ hasPredecessor, continues, failed }) {
  const stroke = failed ? "stroke-status-vencido/60" : "stroke-border";
  const branchY = TOOL_TREE_ROW_HEIGHT / 2;
  const bendY = branchY - ACTIVITY_BEND_RADIUS;
  return (
    <svg aria-hidden="true" width={ACTIVITY_BRANCH_END_X} height={TOOL_TREE_ROW_HEIGHT} className="pointer-events-none absolute inset-y-0 left-0 h-full flex-none overflow-visible">
      <line x1={ACTIVITY_TRUNK_X} y1={hasPredecessor ? 0 : -10} x2={ACTIVITY_TRUNK_X} y2={bendY} strokeWidth={1} className={stroke} />
      <path
        d={`M${ACTIVITY_TRUNK_X} ${bendY} Q${ACTIVITY_TRUNK_X} ${branchY} ${ACTIVITY_TRUNK_X + ACTIVITY_BEND_RADIUS} ${branchY} H${ACTIVITY_BRANCH_END_X}`}
        fill="none"
        strokeWidth={1}
        className={stroke}
      />
      {continues && <line x1={ACTIVITY_TRUNK_X} y1={bendY} x2={ACTIVITY_TRUNK_X} y2="100%" strokeWidth={1} className={stroke} />}
    </svg>
  );
}

const INLINE_RE = /(`[^`]+`)|(\*\*[^*]+\*\*)|(\*[^*\n]+\*)/g;

/** Formatação mínima do raciocínio: `código`, **negrito** e *itálico*, em tom discreto. */
function textoDoRaciocinio(text) {
  const out = [];
  let last = 0;
  let key = 0;
  let m;
  INLINE_RE.lastIndex = 0;
  while ((m = INLINE_RE.exec(text)) !== null) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const [, code, bold, italic] = m;
    if (code) out.push(<code key={key++} className="bg-muted text-muted-foreground rounded-sm px-1 py-px font-mono text-[11px]">{code.slice(1, -1)}</code>);
    else if (bold) out.push(<strong key={key++} className="text-foreground/80 font-semibold">{bold.slice(2, -2)}</strong>);
    else if (italic) out.push(<em key={key++}>{italic.slice(1, -1)}</em>);
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

function OutputDetail({ lines: raw }) {
  const lines = [...raw];
  while (lines.length && !lines[lines.length - 1].trim()) lines.pop();
  const sobra = Math.max(0, lines.length - OUTPUT_DETAIL_MAX_LINES);
  if (!lines.length) return null;
  return (
    <div className="text-muted-foreground flex flex-col overflow-x-auto py-[6px] text-[12px] select-text">
      {lines.slice(0, OUTPUT_DETAIL_MAX_LINES).map((line, i) => (
        <div key={i} className="whitespace-pre-wrap" style={{ minHeight: OUTPUT_LINE_HEIGHT, lineHeight: `${OUTPUT_LINE_HEIGHT}px` }}>
          {line || " "}
        </div>
      ))}
      {sobra > 0 && <div style={{ height: OUTPUT_LINE_HEIGHT }}>… mais {sobra} linhas</div>}
    </div>
  );
}

function ToolChipRow({
  first,
  last,
  failed,
  label,
  labelSuffix,
  icon,
  detail,
  fileBadgeName,
  isActive,
  expandable,
  open,
  onToggle,
  body,
  index,
  bodyPadLeft = ACTIVITY_GUTTER_WIDTH + ACTIVITY_TEXT_GAP,
}) {
  return (
    <div
      className="relative flex w-full flex-col"
      style={{ animation: "agent-row-in 360ms cubic-bezier(0.16,1,0.3,1) both", animationDelay: `${FIRST_ROW_DELAY_MS + (index ?? 0) * ROW_STAGGER_MS}ms` }}
    >
      <ActivityRail hasPredecessor={!first} continues={!last || !!open} failed={failed} />
      <span
        className={cn("absolute z-[1] flex items-center justify-center", failed && "text-status-vencido-ink")}
        style={{ left: ACTIVITY_ICON_LEFT, top: TOOL_TREE_ROW_HEIGHT / 2 - ACTIVITY_ICON_SIZE / 2, width: ACTIVITY_ICON_SIZE, height: ACTIVITY_ICON_SIZE }}
      >
        {isActive ? (
          <span aria-hidden="true" className="border-muted-foreground/30 border-t-foreground/70 size-3.5 animate-spin rounded-full border-[1.5px] motion-reduce:animate-none" />
        ) : (
          icon
        )}
      </span>
      <div className="flex min-w-0 flex-1 flex-col" style={{ marginLeft: ACTIVITY_GUTTER_WIDTH + ACTIVITY_TEXT_GAP }}>
        <button
          type="button"
          disabled={!expandable}
          aria-expanded={expandable ? open : undefined}
          onClick={onToggle}
          className={cn("group/chip flex w-full items-center gap-2 text-left", expandable ? "cursor-pointer" : "cursor-default")}
          style={{ height: TOOL_TREE_ROW_HEIGHT }}
        >
          <span
            className={cn(
              "flex h-[18px] shrink-0 items-center text-[12px] leading-[18px] font-medium tracking-tight transition-colors",
              failed ? "text-status-vencido-ink" : "text-muted-foreground",
              expandable && !failed && "group-hover/chip:text-foreground",
            )}
          >
            {label}
            {labelSuffix && <span className="ml-1.5">{labelSuffix}</span>}
          </span>
          {fileBadgeName ? (
            <span className="bg-muted/70 text-foreground/85 group-hover/chip:bg-muted flex h-[22px] max-w-[60%] min-w-0 shrink items-center gap-1.5 overflow-hidden rounded-[5px] pr-1.5 pl-px text-[12px] transition-colors">
              <span className="bg-background flex size-5 shrink-0 items-center justify-center rounded-[4px]">
                <FileText className="text-muted-foreground size-3.5" aria-hidden="true" />
              </span>
              <span className="truncate">{fileBadgeName}</span>
            </span>
          ) : detail ? (
            <span className="text-foreground/85 max-w-[60%] min-w-0 shrink truncate text-[12px] leading-[18px]">{detail}</span>
          ) : null}
          {expandable && (
            <span className="text-muted-foreground/80 flex size-[18px] shrink-0 items-center justify-center opacity-0 transition-opacity duration-150 group-hover/chip:opacity-100 group-focus-visible/chip:opacity-100">
              {open ? <ChevronDown className="size-3" aria-hidden="true" /> : <ChevronRight className="size-3" aria-hidden="true" />}
            </span>
          )}
        </button>
      </div>
      {expandable && (
        <div className={cn("grid transition-[grid-template-rows,opacity]", FOLD_CLS, open ? "grid-rows-[1fr] opacity-100" : "pointer-events-none grid-rows-[0fr] opacity-0")}>
          <div className="min-h-0 overflow-hidden">
            <div style={{ paddingLeft: bodyPadLeft }}>
              <div className="flex min-w-0 flex-col">{body}</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function NestedReasoningBlock({ sentences, delays, isActive, isFinished, durationSeconds = 4.2, onFinished, first, last }) {
  const [revealed, setRevealed] = React.useState(isFinished ? sentences.length : 0);
  const [manualOpen, setManualOpen] = React.useState(false);
  const [fade, setFade] = React.useState({ top: false, bottom: true });
  const viewportRef = React.useRef(null);
  const contentRef = React.useRef(null);
  const onFinishedRef = React.useRef(onFinished);
  const [contentH, setContentH] = React.useState(0);
  const [liveSecs, setLiveSecs] = React.useState(0);

  React.useEffect(() => {
    onFinishedRef.current = onFinished;
  });

  React.useEffect(() => {
    const el = contentRef.current;
    if (!el) return undefined;
    const measure = () => setContentH(el.offsetHeight);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  React.useEffect(() => {
    if (!isActive || isFinished) return undefined;
    const cadence = delays || sentences.map(() => 1800);
    let cumulative = 0;
    const timers = cadence.map((delay, idx) => {
      cumulative += delay;
      return setTimeout(() => setRevealed(idx + 1), cumulative);
    });
    timers.push(setTimeout(() => onFinishedRef.current?.(), cumulative + 600));
    return () => timers.forEach(clearTimeout);
  }, [isActive, isFinished, delays, sentences]);

  React.useEffect(() => {
    if (!isActive || isFinished) return undefined;
    const start = Date.now();
    const t = setInterval(() => setLiveSecs((Date.now() - start) / 1000), 100);
    return () => clearInterval(t);
  }, [isActive, isFinished]);

  const shownSecs = isFinished ? (liveSecs > 0 ? liveSecs : durationSeconds) : liveSecs;
  const open = isFinished ? manualOpen : true;
  const count = isFinished ? sentences.length : revealed;
  const capped = contentH > THOUGHT_MAX_H;
  const scrollable = isFinished && manualOpen;

  React.useEffect(() => {
    const el = viewportRef.current;
    if (!scrollable || !el) return;
    el.scrollTop = el.scrollHeight;
  }, [scrollable]);

  const translate = scrollable ? 0 : capped ? THOUGHT_MAX_H - THOUGHT_FADE - contentH : 0;
  const mask = capped
    ? `linear-gradient(to bottom, transparent 0, #000 ${scrollable && fade.top ? THOUGHT_FADE : 0}px, #000 calc(100% - ${scrollable && fade.bottom ? THOUGHT_FADE : 0}px), transparent 100%)`
    : "none";

  return (
    <ToolChipRow
      first={first}
      last={last}
      failed={false}
      label="Raciocínio"
      labelSuffix={<span className="text-muted-foreground/60 font-mono text-[11px] tabular-nums">{shownSecs.toFixed(1).replace(".", ",")}s</span>}
      icon={<Brain className={ICONE} aria-hidden="true" />}
      isActive={isActive}
      expandable
      open={open}
      onToggle={() => isFinished && setManualOpen((v) => !v)}
      bodyPadLeft={ACTIVITY_ICON_LEFT + ACTIVITY_ICON_SIZE}
      body={
        <div className="py-1 pl-3">
          <div
            ref={viewportRef}
            onScroll={
              scrollable
                ? () => {
                    const el = viewportRef.current;
                    if (el) setFade({ top: el.scrollTop > 1, bottom: el.scrollTop + el.clientHeight < el.scrollHeight - 1 });
                  }
                : undefined
            }
            className={cn("overflow-hidden pr-1", scrollable && "overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden")}
            style={{ height: capped ? THOUGHT_MAX_H : undefined, WebkitMaskImage: mask, maskImage: mask }}
          >
            <div ref={contentRef} className="flex flex-col gap-1 transition-transform duration-300" style={{ transform: `translateY(${translate}px)` }}>
              {sentences.slice(0, count).map((line, i) => (
                <p key={i} className="text-muted-foreground m-0 text-[12.5px] leading-[20px] text-pretty" style={{ animation: "agent-fade 250ms cubic-bezier(0.23,1,0.32,1) both" }}>
                  {textoDoRaciocinio(line)}
                </p>
              ))}
            </div>
          </div>
        </div>
      }
    />
  );
}

function TracePillRow({ node, isActive, toolRegistry, first, last, index }) {
  const [open, setOpen] = React.useState(false);
  const call = nodeToCall(node);
  const failed = node.status === "failed";
  const filePath = call.kind === "read" || call.kind === "write" || call.kind === "edit" ? call.path : undefined;
  const custom = node.renderContent ? node.renderContent() : null;
  const linhas = node.output ? String(node.output).split("\n") : [];
  const hasBody = Boolean(custom || linhas.length || node.details?.length || node.sources?.length);

  return (
    <ToolChipRow
      first={first}
      last={last}
      failed={failed}
      index={index}
      label={node.primary || rotuloDaEtapa(call, toolRegistry)}
      icon={iconeDaEtapa(node, call, toolRegistry)}
      detail={filePath ? undefined : singleLine(node.secondary ?? call.command ?? "")}
      fileBadgeName={filePath ? basename(filePath) : undefined}
      isActive={isActive}
      expandable={hasBody}
      open={open}
      onToggle={hasBody ? () => setOpen((v) => !v) : undefined}
      body={
        <>
          {custom}
          {!custom && linhas.length > 0 && <OutputDetail lines={linhas} />}
          {node.details?.length > 0 && (
            <div className="flex flex-col py-[6px] text-[12px]">
              {node.details.map((line, i) => (
                <div
                  key={i}
                  className={cn(
                    "whitespace-pre-wrap",
                    line.tone === "add" && "text-status-ok-ink",
                    (line.tone === "del" || line.tone === "error") && "text-status-vencido-ink",
                    (!line.tone || line.tone === "muted" || line.tone === "ctx") && "text-muted-foreground",
                  )}
                  style={{ minHeight: OUTPUT_LINE_HEIGHT, lineHeight: `${OUTPUT_LINE_HEIGHT}px` }}
                >
                  {line.text}
                </div>
              ))}
            </div>
          )}
          {node.sources?.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 py-1">
              {node.sources.map((src, i) => (
                <a
                  key={i}
                  href={src.url || "#"}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="border-border/70 bg-background text-muted-foreground hover:border-border hover:text-foreground inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] transition-colors"
                >
                  <Globe className="size-2.5 opacity-70" aria-hidden="true" />
                  <span>{src.name}</span>
                  <ExternalLink className="size-2.5 opacity-50" aria-hidden="true" />
                </a>
              ))}
            </div>
          )}
        </>
      }
    />
  );
}

/**
 * Cabeçalho com o resumo + árvore de etapas.
 * - autoPlay: revela as etapas uma a uma (ao vivo); sem ele, mostra tudo já concluído e recolhido.
 * - aguardarUltima: a última etapa fica ativa até virar false (ex.: até a resposta chegar).
 * - node.tempoMs: quanto a etapa fica ativa antes da próxima (padrão 1,7 s).
 * - node.resumo: texto da etapa no resumo do cabeçalho ("protegeu os dados").
 */
export const ThinkingState = React.forwardRef(function ThinkingState(
  { nodes = [], tools = DEFAULT_TOOL_REGISTRY, autoPlay = true, aguardarUltima = false, defaultExpanded, workingLabel, onSettled, className, style, ...props },
  ref,
) {
  const total = nodes.length;
  const [activeIndex, setActiveIndex] = React.useState(autoPlay ? 0 : total);
  const [isWorking, setIsWorking] = React.useState(autoPlay);
  const [manualExpanded, setManualExpanded] = React.useState(defaultExpanded ?? null);
  const aguardarRef = React.useRef(aguardarUltima);
  const onSettledRef = React.useRef(onSettled);

  React.useEffect(() => {
    aguardarRef.current = aguardarUltima;
    onSettledRef.current = onSettled;
  });

  const advanceStep = React.useCallback(() => {
    setActiveIndex((prev) => {
      const next = prev + 1;
      if (next >= total) {
        if (aguardarRef.current) return prev;
        setIsWorking(false);
      }
      return next;
    });
  }, [total]);

  React.useEffect(() => {
    if (!autoPlay || !isWorking || activeIndex >= total) return undefined;
    const node = nodes[activeIndex];
    if (node?.type === "reasoning") return undefined;
    if (activeIndex === total - 1 && aguardarUltima) return undefined;
    const timer = setTimeout(advanceStep, node?.tempoMs ?? 1700);
    return () => clearTimeout(timer);
  }, [activeIndex, autoPlay, isWorking, total, nodes, advanceStep, aguardarUltima]);

  // Quando a espera acaba com a última etapa ainda ativa, conclui o grupo.
  React.useEffect(() => {
    if (!aguardarUltima && autoPlay && isWorking && activeIndex === total - 1) advanceStep();
  }, [aguardarUltima, autoPlay, isWorking, activeIndex, total, advanceStep]);

  React.useEffect(() => {
    if (!isWorking && autoPlay) onSettledRef.current?.();
  }, [isWorking, autoPlay]);

  const revealedCount = Math.min(activeIndex + 1, total);
  const summary = React.useMemo(() => resumoDoGrupo(nodes.slice(0, revealedCount)), [nodes, revealedCount]);
  const activeType = nodes[Math.min(activeIndex, total - 1)]?.type;
  const hasThought = nodes.some((n) => n.type === "reasoning");
  const title =
    workingLabel ?? (summary || (isWorking ? (activeType === "reasoning" ? "Pensando…" : "Trabalhando…") : hasThought ? "Pensou sobre o pedido" : "Concluído"));
  const expanded = manualExpanded !== null ? manualExpanded : isWorking;

  return (
    <div ref={ref} className={cn("text-foreground flex w-full flex-col font-sans select-none", className)} style={style} {...props}>
      <style>{`
        @keyframes agent-fade { from{opacity:0;transform:translateY(2px)} to{opacity:1;transform:translateY(0)} }
        @keyframes agent-row-in { from{opacity:0;transform:translateY(4px)} to{opacity:1;transform:translateY(0)} }
        @media (prefers-reduced-motion: reduce) { [style*="agent-row-in"], [style*="agent-fade"] { animation: none !important; } }
      `}</style>

      <button
        type="button"
        aria-expanded={expanded}
        onClick={() => setManualExpanded((prev) => !(prev !== null ? prev : isWorking))}
        className="group text-muted-foreground hover:text-foreground focus-visible:ring-ring flex w-full cursor-pointer items-center gap-1.5 rounded-xs pr-1 text-left text-[12px] leading-[18px] transition-colors duration-150 focus-visible:ring-2 focus-visible:outline-none"
        style={{ height: TOOL_GROUP_HEADER_HEIGHT }}
      >
        <span className="relative h-[18px] w-[22px] shrink-0">
          <ChevronDown
            aria-hidden="true"
            className={cn("text-muted-foreground absolute size-3.5 transition-transform ease-out", FOLD_CLS)}
            style={{ left: ACTIVITY_TRUNK_X - 7, top: 2, transform: `rotate(${expanded ? 0 : -90}deg)` }}
          />
        </span>
        <span className="min-w-0 truncate [overflow:clip]">
          {isWorking ? <span className="texto-shimmer font-medium">{title}</span> : <span className="font-normal">{title}</span>}
        </span>
      </button>

      <div className={cn("grid transition-[grid-template-rows,opacity] ease-out", FOLD_CLS, expanded ? "grid-rows-[1fr] opacity-100" : "pointer-events-none grid-rows-[0fr] opacity-0")}>
        <div className="min-h-0 overflow-hidden">
          <div className="flex flex-col" style={{ paddingTop: CHIPS_TOP_PAD }}>
            {nodes.slice(0, revealedCount).map((node, idx) => {
              const isNodeActive = idx === activeIndex && isWorking;
              const isNodeFinished = idx < activeIndex || !isWorking;
              if (node.type === "reasoning" && node.sentences) {
                return (
                  <NestedReasoningBlock
                    key={node.id ?? idx}
                    sentences={node.sentences}
                    delays={node.delays}
                    durationSeconds={node.durationSeconds}
                    isActive={isNodeActive}
                    isFinished={isNodeFinished}
                    onFinished={advanceStep}
                    first={idx === 0}
                    last={idx === total - 1}
                  />
                );
              }
              return <TracePillRow key={node.id ?? idx} node={node} isActive={isNodeActive} toolRegistry={tools} first={idx === 0} last={idx === total - 1} index={idx} />;
            })}
          </div>
        </div>
      </div>
    </div>
  );
});
