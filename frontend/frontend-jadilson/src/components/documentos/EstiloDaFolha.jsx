import { ESTILO_DOCUMENTO } from "@/lib/documentos";

const ESTILO_DA_FOLHA = `
  .folha-a4 { width: 210mm; min-height: 297mm; background-color: #fff; color: #111; box-shadow: 0 1px 3px rgb(0 0 0 / .25), 0 12px 32px rgb(0 0 0 / .18);
    background-image: linear-gradient(to bottom, transparent calc(297mm - 1px), #cfcfcf calc(297mm - 1px), #cfcfcf 297mm);
    background-size: 100% 297mm; background-repeat: repeat-y; }
  .folha-a4 .ProseMirror { outline: none; min-height: 247mm; }
  .folha-a4 .ProseMirror p.is-editor-empty:first-child::before { content: attr(data-placeholder); color: #9a9a9a; float: left; height: 0; pointer-events: none; }
  .folha-a4 .ProseMirror ::selection { background: #b8d4ff; }
  ${ESTILO_DOCUMENTO}
  .folha-a4 .ProseMirror table { table-layout: fixed; }
  .folha-a4 .ProseMirror .selectedCell { background: #dbeafe; }
  .folha-a4 .campo-auto { background: #e6f0ff; border-radius: 3px; box-shadow: 0 0 0 2px #e6f0ff; }
  .folha-a4 .ghost-ia { color: #8d8d8d; }
  .folha-a4 .ghost-ia kbd { margin-left: 6px; padding: 0 5px; border: 1px solid #cfcfcf; border-radius: 5px; font: 11px/16px system-ui, sans-serif; color: #6b6b6b; background: #f4f4f4; vertical-align: 1px; }
  .folha-a4 .sug-bloco { margin: 10px 0 14px; text-indent: 0; text-align: left; font-family: system-ui, -apple-system, "Segoe UI", sans-serif; font-size: 13px; line-height: 1.45; }
  .folha-a4 .sug-cartao { background: #f3faf5; border: 1px solid #bfe3c9; border-radius: 16px; padding: 16px; color: #14391f; }
  .folha-a4 .sug-topo { display: flex; align-items: center; gap: 8px; font-size: 12px; color: #4b6b55; font-weight: 500; }
  .folha-a4 .sug-titulo { margin: 12px 0 4px; font-size: 14px; font-weight: 600; color: #0f2c18; text-transform: none; text-align: left; }
  .folha-a4 .sug-previa { margin: 0; color: #4b6b55; text-indent: 0; }
  .folha-a4 .sug-conteudo { margin-top: 12px; padding: 12px; background: #fff; border: 1px solid #cfe9d6; border-radius: 12px; color: #111; max-height: 240px; overflow: auto; }
  .folha-a4 .sug-conteudo p, .folha-a4 .sug-conteudo h2 { text-indent: 0; margin: 0 0 8px; font-size: 13px; text-align: left; text-transform: none; }
  .folha-a4 .sug-conteudo h2 { font-weight: 600; }
  .folha-a4 .sug-rotulo { color: #2f7a47 !important; font-size: 11px !important; font-weight: 600; }
  .folha-a4 .sug-acoes { display: flex; align-items: center; gap: 8px; margin-top: 16px; }
  .folha-a4 .sug-botao { height: 36px; padding: 0 16px; border-radius: 10px; border: 1px solid #b9d9c2; background: #fff; color: #14391f; font-size: 13px; font-weight: 500; cursor: pointer; }
  .folha-a4 .sug-botao:hover { background: #eef7f0; }
  .folha-a4 .sug-primario { background: #111; border-color: #111; color: #fff; }
  .folha-a4 .sug-primario:hover { background: #2a2a2a; }
  .folha-a4 .sug-botao:disabled { opacity: .4; cursor: default; }
  .folha-a4 .sug-selo { margin-left: auto; padding: 2px 10px; border-radius: 999px; font-size: 11px; font-weight: 600; background: #e4f2e8; color: #2f6b43; }
  .folha-a4 .sug-selo.sug-atencao { background: #fdf0d2; color: #8a5a00; }
  .folha-a4 .sug-selo.sug-critica { background: #fbdcdc; color: #9b1c1c; }
  .folha-a4 .sug-trecho { margin: 10px 0 0; font-size: 12px; color: #4b6b55; font-style: italic; text-indent: 0; }
  .folha-a4 .sug-motivo { margin: 6px 0 0; font-size: 13px; color: #14391f; text-indent: 0; }
  .folha-a4 .sug-fonte { margin: 10px 0 0; font-size: 12px; font-weight: 600; color: #8a5a00; text-indent: 0; }
  .folha-a4 .sug-link { margin-left: auto; background: none; border: 0; color: #4b6b55; font-size: 12px; cursor: pointer; text-decoration: underline; text-underline-offset: 3px; }
  .folha-a4 .sug-diff-antigo { background: #fee2e2; color: #991b1b; text-decoration: line-through; text-decoration-color: #dc2626; border-radius: 3px; padding: 1px 2px; box-decoration-break: clone; -webkit-box-decoration-break: clone; }
  .folha-a4 .sug-diff-widget-inline { display: inline; margin-left: 4px; }
  .folha-a4 .sug-diff-inline { display: inline; }
  .folha-a4 .sug-diff-novo { background: #dcfce7; color: #14532d; border: 1px solid #86efac; border-radius: 4px; padding: 1px 4px; box-decoration-break: clone; -webkit-box-decoration-break: clone; }
  .folha-a4 .sug-diff-widget-bloco { display: block; margin: 6px 0 12px; text-indent: 0; text-align: left; }
  .folha-a4 .sug-diff-bloco { background: #f0fdf4; border: 1px solid #86efac; border-radius: 10px; padding: 8px 12px; }
  .folha-a4 .sug-diff-bloco-topo { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 6px; font-family: system-ui, -apple-system, "Segoe UI", sans-serif; font-size: 11px; color: #166534; }
  .folha-a4 .sug-diff-legenda { font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .folha-a4 .sug-diff-novo-bloco { display: block; background: #dcfce7; border: 0; padding: 6px 8px; border-radius: 6px; }
  .folha-a4 .sug-diff-novo-bloco p { margin: 0 0 6px; }
  .folha-a4 .sug-diff-novo-bloco p:last-child { margin-bottom: 0; }
  .folha-a4 .sug-diff-fonte { margin: 6px 0 0; font-family: system-ui, -apple-system, "Segoe UI", sans-serif; font-size: 11px; font-weight: 600; color: #8a5a00; text-indent: 0; }
  .folha-a4 .sug-diff-acoes { display: inline-flex; align-items: center; gap: 3px; margin-left: 6px; vertical-align: middle; padding: 2px; border-radius: 999px; background: #fff; border: 1px solid #d1d5db; box-shadow: 0 1px 3px rgb(0 0 0 / 0.12); font-family: system-ui, -apple-system, "Segoe UI", sans-serif; }
  .folha-a4 .sug-diff-btn { display: inline-flex; align-items: center; justify-content: center; width: 22px; height: 22px; border-radius: 999px; border: 0; cursor: pointer; transition: background-color .15s, color .15s, transform .1s; }
  .folha-a4 .sug-diff-btn:active { transform: scale(0.92); }
  .folha-a4 .sug-diff-aprovar { background: #16a34a; color: #fff; }
  .folha-a4 .sug-diff-aprovar:hover { background: #15803d; }
  .folha-a4 .sug-diff-recusar { background: #fee2e2; color: #dc2626; }
  .folha-a4 .sug-diff-recusar:hover { background: #dc2626; color: #fff; }
`;

export function EstiloDaFolha() {
  return <style>{ESTILO_DA_FOLHA}</style>;
}
