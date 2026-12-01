import {
  IconArrowUturnBackward,
  IconArrowUturnForward,
  IconBold,
  IconHighlighter,
  IconItalic,
  IconListBullet,
  IconListNumber,
  IconQuoteOpening,
  IconStrikethrough,
  IconTablecells,
  IconTextAligncenter,
  IconTextAlignleft,
  IconTextAlignright,
  IconTextJustify,
  IconUnderline,
} from "symbols-react";
import { Select } from "@/components/ui";
import { cn } from "@/lib/cn";
import { ENTRELINHAS, ENTRELINHA_PADRAO, FONTES, TAMANHOS, TAMANHO_PADRAO, estiloDoBloco } from "@/lib/editor";

const CLASSE_DO_SELETOR = "h-8 rounded-[8px] px-3 text-13";
const ICONE = "size-4";

function Botao({ ativo, aoClicar, rotulo, children, disabled }) {
  return (
    <button
      type="button"
      title={rotulo}
      aria-label={rotulo}
      aria-pressed={ativo}
      disabled={disabled}
      onMouseDown={(evento) => evento.preventDefault()}
      onClick={aoClicar}
      className={cn(
        "flex size-8 shrink-0 items-center justify-center rounded-[8px] transition-colors disabled:opacity-40",
        ativo ? "bg-primary text-primary-foreground" : "text-ink-muted hover:bg-surface-muted hover:text-ink",
      )}
    >
      {children}
    </button>
  );
}

const Divisor = () => <span aria-hidden="true" className="bg-border mx-1 h-5 w-px shrink-0" />;

function BotaoDeTexto({ aoClicar, className, children }) {
  return (
    <button type="button" onMouseDown={(evento) => evento.preventDefault()} onClick={aoClicar} className={cn("text-12 h-8 rounded-[8px] px-2", className)}>
      {children}
    </button>
  );
}

function SeletoresDeTexto({ editor, comando, estilo }) {
  const fonteAtual = FONTES.find((fonte) => fonte.valor === estilo.fontFamily)?.valor ?? "";
  const tamanhoAtual = estilo.fontSize ? parseInt(estilo.fontSize, 10) : "";

  function mudarBloco(evento) {
    const valor = evento.target.value;
    if (valor === "p") comando().setParagraph().run();
    else comando().setHeading({ level: Number(valor[1]) }).run();
  }

  return (
    <>
      <Select aria-label="Estilo do parágrafo" className={cn(CLASSE_DO_SELETOR, "w-32")} value={estiloDoBloco(editor)} onChange={mudarBloco}>
        <option value="p">Texto normal</option>
        <option value="h1">Título</option>
        <option value="h2">Seção</option>
        <option value="h3">Subseção</option>
      </Select>
      <Select
        aria-label="Fonte"
        className={cn(CLASSE_DO_SELETOR, "w-40")}
        value={fonteAtual}
        onChange={(evento) => (evento.target.value ? comando().setFontFamily(evento.target.value).run() : comando().unsetFontFamily().run())}
      >
        <option value="">Padrão (Times New Roman)</option>
        {FONTES.map((fonte) => (
          <option key={fonte.rotulo} value={fonte.valor}>
            {fonte.rotulo}
          </option>
        ))}
      </Select>
      <Select
        aria-label="Tamanho da fonte"
        className={cn(CLASSE_DO_SELETOR, "w-16")}
        value={tamanhoAtual}
        onChange={(evento) => (evento.target.value ? comando().setFontSize(`${evento.target.value}pt`).run() : comando().unsetFontSize().run())}
      >
        <option value="">{TAMANHO_PADRAO}</option>
        {TAMANHOS.filter((tamanho) => tamanho !== TAMANHO_PADRAO).map((tamanho) => (
          <option key={tamanho} value={tamanho}>
            {tamanho}
          </option>
        ))}
      </Select>
    </>
  );
}

function BotoesDeEstilo({ editor, comando, estilo }) {
  return (
    <>
      <Botao rotulo="Negrito" ativo={editor.isActive("bold")} aoClicar={() => comando().toggleBold().run()}><IconBold className={ICONE} fill="currentColor" /></Botao>
      <Botao rotulo="Itálico" ativo={editor.isActive("italic")} aoClicar={() => comando().toggleItalic().run()}><IconItalic className={ICONE} fill="currentColor" /></Botao>
      <Botao rotulo="Sublinhado" ativo={editor.isActive("underline")} aoClicar={() => comando().toggleUnderline().run()}><IconUnderline className={ICONE} fill="currentColor" /></Botao>
      <Botao rotulo="Tachado" ativo={editor.isActive("strike")} aoClicar={() => comando().toggleStrike().run()}><IconStrikethrough className={ICONE} fill="currentColor" /></Botao>
      <Botao rotulo="Realçar" ativo={editor.isActive("highlight")} aoClicar={() => comando().toggleHighlight().run()}><IconHighlighter className={ICONE} fill="currentColor" /></Botao>
      <label className="relative flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-[8px] hover:bg-surface-muted" title="Cor do texto">
        <span className="sr-only">Cor do texto</span>
        <span className="text-13 text-ink font-bold" style={{ borderBottom: `3px solid ${estilo.color ?? "currentColor"}` }}>A</span>
        <input type="color" className="absolute inset-0 cursor-pointer opacity-0" value={estilo.color ?? "#111111"} onChange={(evento) => comando().setColor(evento.target.value).run()} />
      </label>
    </>
  );
}

function BotoesDeAlinhamento({ editor, comando, estilo }) {
  const alinhamentos = [
    { valor: "left", rotulo: "Alinhar à esquerda", icone: IconTextAlignleft },
    { valor: "center", rotulo: "Centralizar", icone: IconTextAligncenter },
    { valor: "right", rotulo: "Alinhar à direita", icone: IconTextAlignright },
    { valor: "justify", rotulo: "Justificar", icone: IconTextJustify },
  ];

  return (
    <>
      {alinhamentos.map(({ valor, rotulo, icone: Icone }) => (
        <Botao key={valor} rotulo={rotulo} ativo={editor.isActive({ textAlign: valor })} aoClicar={() => comando().setTextAlign(valor).run()}>
          <Icone className={ICONE} fill="currentColor" />
        </Botao>
      ))}
      <Select
        aria-label="Entrelinhas"
        className={cn(CLASSE_DO_SELETOR, "w-20")}
        value={estilo.lineHeight ?? ""}
        onChange={(evento) => (evento.target.value ? comando().setLineHeight(evento.target.value).run() : comando().unsetLineHeight().run())}
      >
        <option value="">{ENTRELINHA_PADRAO.replace(".", ",")}</option>
        {ENTRELINHAS.filter((entrelinha) => entrelinha !== ENTRELINHA_PADRAO).map((entrelinha) => (
          <option key={entrelinha} value={entrelinha}>
            {entrelinha.replace(".", ",")}
          </option>
        ))}
      </Select>
    </>
  );
}

function BotoesDeBlocos({ editor, comando }) {
  return (
    <>
      <Botao rotulo="Lista com marcadores" ativo={editor.isActive("bulletList")} aoClicar={() => comando().toggleBulletList().run()}><IconListBullet className={ICONE} fill="currentColor" /></Botao>
      <Botao rotulo="Lista numerada" ativo={editor.isActive("orderedList")} aoClicar={() => comando().toggleOrderedList().run()}><IconListNumber className={ICONE} fill="currentColor" /></Botao>
      <Botao rotulo="Citação longa (recuo de 4 cm)" ativo={editor.isActive("blockquote")} aoClicar={() => comando().toggleBlockquote().run()}><IconQuoteOpening className={ICONE} fill="currentColor" /></Botao>
      <Botao rotulo="Inserir tabela" aoClicar={() => comando().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()}><IconTablecells className={ICONE} fill="currentColor" /></Botao>
      {editor.isActive("table") && (
        <>
          <BotaoDeTexto aoClicar={() => comando().addRowAfter().run()} className="text-ink-muted hover:text-ink">+ linha</BotaoDeTexto>
          <BotaoDeTexto aoClicar={() => comando().addColumnAfter().run()} className="text-ink-muted hover:text-ink">+ coluna</BotaoDeTexto>
          <BotaoDeTexto aoClicar={() => comando().deleteTable().run()} className="text-status-vencido-ink">Excluir tabela</BotaoDeTexto>
        </>
      )}
    </>
  );
}

export function BarraDeFormatacao({ editor }) {
  const comando = () => editor.chain().focus();
  const estilo = editor.getAttributes("textStyle");

  return (
    <div className="border-border bg-surface flex shrink-0 flex-wrap items-center gap-1 border-b p-2" role="toolbar" aria-label="Formatação">
      <Botao rotulo="Desfazer" aoClicar={() => comando().undo().run()} disabled={!editor.can().undo()}><IconArrowUturnBackward className={ICONE} fill="currentColor" /></Botao>
      <Botao rotulo="Refazer" aoClicar={() => comando().redo().run()} disabled={!editor.can().redo()}><IconArrowUturnForward className={ICONE} fill="currentColor" /></Botao>
      <Divisor />
      <SeletoresDeTexto editor={editor} comando={comando} estilo={estilo} />
      <Divisor />
      <BotoesDeEstilo editor={editor} comando={comando} estilo={estilo} />
      <Divisor />
      <BotoesDeAlinhamento editor={editor} comando={comando} estilo={estilo} />
      <Divisor />
      <BotoesDeBlocos editor={editor} comando={comando} />
    </div>
  );
}
