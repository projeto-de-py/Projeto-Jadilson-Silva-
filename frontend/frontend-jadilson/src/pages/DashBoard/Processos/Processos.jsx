import { useState, useMemo } from "react";
import { useNavigate, useOutletContext, useSearchParams } from "react-router-dom";
import { motion } from "motion/react";
import {
  IconFolderBadgePlus,
  IconMagnifyingglass,
  IconClockBadgeCheckmark,
  IconArrowDownDocument,
  IconSquareAndPencil,
  IconListBullet,
  IconRectangle3Group,
  IconPerson,
  IconPerson2,
  IconScalemass,
  IconTrash,
} from "symbols-react";
import { Card, Button, Badge, Input, Select, Drawer, HairlineEmptyState } from "@/components/ui";
import { ModalCadastrarProcesso } from "@/components/modais/ModalCadastrarProcesso";
import { ModalAcessoCaso } from "@/components/modais/ModalAcessoCaso";
import { MODELOS, preencherModelo } from "@/data/modelos";
import { useDocumentos } from "@/lib/documentos";
import { exportarProcessoPdf } from "@/lib/exportarPdf";
import { PainelDataJud } from "@/components/consultas/PainelDataJud";
import { PainelAndamentos } from "@/components/andamentos/PainelAndamentos";
import { ModalArquivarProcesso } from "@/components/processos/ModalArquivarProcesso";
import { useArquivarProcesso } from "@/hooks/useArquivarProcesso";
import { useArea } from "@/context/area-context";
import { ETAPA_PARA_STATUS_API, mapearCasoApi } from "@/data/escritorio";
import { useConsultaPaginada } from "@/data/consulta";
import { cn } from "@/lib/cn";

const ETAPAS = [
  { id: "Petição inicial", tom: "neutral", ponto: "bg-ink-muted" },
  { id: "Instrução", tom: "primary", ponto: "bg-primary" },
  { id: "Sentença", tom: "atencao", ponto: "bg-status-atencao" },
  { id: "Recursal", tom: "vencido", ponto: "bg-status-vencido" },
  { id: "Concluído", tom: "ok", ponto: "bg-status-ok" },
];
const TOM = Object.fromEntries(ETAPAS.map((e) => [e.id, e.tom]));

export function Processos() {
  const { area } = useArea();
  const { user } = useOutletContext();
  const [modalAberto, setModalAberto] = useState(false);
  const [casoAcesso, setCasoAcesso] = useState(null);
  const navegar = useNavigate();
  const { docs, criar } = useDocumentos();
  const [linhaAberta, setLinhaAberta] = useState(null);
  // Busca e processo aberto vivem na URL (?busca=...&id=...) para o link ser compartilhavel.
  const [parametros, setParametros] = useSearchParams();
  const [busca, setBusca] = useState(() => parametros.get("busca") || "");
  const [filtroStatus, setFiltroStatus] = useState("TODOS");
  const [visao, setVisao] = useState("lista");

  // RF09: busca, estágio e área são enviados ao servidor — a tela não filtra
  // mais só os primeiros 100 casos carregados na memória.
  const consulta = useConsultaPaginada("casos", {
    q: busca.trim() || undefined,
    status: ETAPA_PARA_STATUS_API[filtroStatus],
    area: area && area !== "todas" ? area : undefined,
  });
  const processos = useMemo(
    () => consulta.itens.map(mapearCasoApi),
    [consulta.itens],
  );
  const processosFiltrados = processos;
  const { carregando, erro } = consulta;

  function mudarBusca(valor) {
    setBusca(valor);
    const proximos = new URLSearchParams(parametros);
    if (valor.trim()) proximos.set("busca", valor);
    else proximos.delete("busca");
    setParametros(proximos, { replace: true });
  }

  function abrirLinha(proc) {
    setLinhaAberta(proc);
    const proximos = new URLSearchParams(parametros);
    proximos.set("id", String(proc.id));
    setParametros(proximos, { replace: true });
  }

  function fecharLinha() {
    setLinhaAberta(null);
    if (!parametros.has("id")) return;
    const restantes = new URLSearchParams(parametros);
    restantes.delete("id");
    setParametros(restantes, { replace: true });
  }

  // Deep-link: /processos?id=... abre o painel do processo. Derivado da URL
  // (sem efeito): enquanto a lista carrega, `processos` ainda nao o contem.
  const idNaUrl = parametros.get("id");
  const processoLinha = useMemo(() => {
    if (linhaAberta) return linhaAberta;
    if (!idNaUrl) return null;
    return processos.find((proc) => String(proc.id) === idNaUrl) ?? null;
  }, [linhaAberta, idNaUrl, processos]);

  // A listagem vem paginada do servidor; apos arquivar basta recarregar.
  const arquivamento = useArquivarProcesso({
    setProcessos: () => consulta.recarregar(),
    aoArquivar: (proc) => {
      if (processoLinha?.id === proc.id) fecharLinha();
    },
  });

  function editarDocumento(proc) {
    const existente = docs.find((d) => d.processoId === proc.id || d.html.includes(proc.numero));
    if (existente) {
      navegar(`/documentos/${existente.id}`);
      return;
    }
    const areaDoc = proc.tipoAcao.toLowerCase();
    const idModelo = areaDoc.startsWith("bancário")
      ? "revisional-contrato"
      : areaDoc.startsWith("previdenciário")
        ? "aposentadoria"
        : areaDoc.startsWith("trabalhista")
          ? "reclamacao-trabalhista"
          : "em-branco";
    const modelo = MODELOS.find((m) => m.id === idModelo);
    const novo = criar({
      processoId: proc.id,
      titulo: `${modelo.rotulo} – ${proc.cliente}`,
      area: modelo.area,
      tipo: modelo.rotulo,
      html: preencherModelo(modelo.html, { cliente: proc.cliente, numero: proc.numero, vara: proc.vara }),
    });
    navegar(`/documentos/${novo.id}`);
  }

  const acoes = (proc) => (
    <div className="flex flex-wrap items-center gap-2">
      <Button variant="secondary" className="h-8 gap-2 px-4 text-12" onClick={() => abrirLinha(proc)}>
        <IconClockBadgeCheckmark className="size-3.5" fill="currentColor" />
        Andamentos
      </Button>
      {user?.administrador && (
        <Button
          variant="ghost"
          className="h-8 gap-2 px-4 text-12"
          onClick={() => setCasoAcesso(proc)}
        >
          <IconPerson2 className="size-3.5" fill="currentColor" />
          Acesso ao caso
        </Button>
      )}
      {user?.administrador && (
        <Button
          variant="ghost"
          className="h-8 gap-2 px-4 text-12 text-status-vencido-ink hover:text-status-vencido-ink"
          onClick={() => arquivamento.pedirArquivamento(proc)}
        >
          <IconTrash className="size-3.5" fill="currentColor" />
          Arquivar
        </Button>
      )}
      <Button variant="ghost" className="h-8 gap-2 px-4 text-12" onClick={() => exportarProcessoPdf(proc)}>
        <IconArrowDownDocument className="size-3.5" fill="currentColor" />
        PDF
      </Button>
      <Button variant="ghost" className="h-8 gap-2 px-4 text-12 text-accent hover:text-accent-hover" onClick={() => editarDocumento(proc)}>
        <IconSquareAndPencil className="size-3.5" fill="currentColor" />
        Editar documento
      </Button>
    </div>
  );

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-heading text-24 font-bold tracking-tight text-ink">Gestão de Processos</h2>
          <p className="text-14 text-ink-muted">
            {processosFiltrados.length} {processosFiltrados.length === 1 ? "processo" : "processos"} · acompanhe por lista ou pelo funil de etapas.
          </p>
        </div>
        <Button variant="primary" onClick={() => setModalAberto(true)} className="shrink-0 gap-2">
          <IconFolderBadgePlus className="size-4" fill="currentColor" />
          Novo Processo
        </Button>
      </div>

      {/* Filtros + alternância de visão */}
      <div className="bg-surface border-border flex flex-col gap-4 rounded-card border p-4 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <IconMagnifyingglass
            fill="currentColor"
            className="text-ink-muted pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
          />
          <Input
            placeholder="Buscar por número CNJ, cliente, tipo de ação ou vara..."
            className="ps-9"
            value={busca}
            onChange={(e) => mudarBusca(e.target.value)}
          />
        </div>
        {visao === "lista" && (
          <div className="sm:w-52">
            <Select value={filtroStatus} onChange={(e) => setFiltroStatus(e.target.value)} className="h-10 text-14">
              <option value="TODOS">Todos os estágios</option>
              {ETAPAS.map((e) => (
                <option key={e.id} value={e.id}>{e.id}</option>
              ))}
            </Select>
          </div>
        )}
        <div role="group" aria-label="Modo de visualização" className="bg-surface-muted border-border flex rounded-input border p-0.5">
          {[
            { id: "lista", rotulo: "Lista", icone: IconListBullet },
            { id: "funil", rotulo: "Funil", icone: IconRectangle3Group },
          ].map((v) => (
            <button
              key={v.id}
              type="button"
              aria-pressed={visao === v.id}
              onClick={() => setVisao(v.id)}
              className={cn(
                "inline-flex h-10 items-center gap-2 rounded-input px-4 text-13 font-medium transition-colors",
                visao === v.id ? "bg-primary text-primary-foreground" : "text-ink-muted hover:text-ink",
              )}
            >
              <v.icone className="size-3.5" fill="currentColor" />
              {v.rotulo}
            </button>
          ))}
        </div>
      </div>

      {processosFiltrados.length === 0 ? (
        erro ? (
          <div role="alert" className="border-border rounded-card border px-6 py-10 text-center">
            <p className="text-14 font-medium text-status-vencido-ink">
              Não foi possível carregar os processos
            </p>
            <p className="text-13 text-ink-muted mt-1">{erro}</p>
          </div>
        ) : carregando ? (
          <p role="status" className="text-14 text-ink-muted px-6 py-10 text-center">
            Carregando processos…
          </p>
        ) : (
          <HairlineEmptyState
            titulo="Nenhum processo encontrado"
            descricao={
              busca
                ? "Nenhum processo corresponde aos termos pesquisados."
                : "Nenhum processo cadastrado no banco de dados. Adicione o primeiro processo para começar."
            }
            acao={
              <Button variant="primary" onClick={() => setModalAberto(true)} className="gap-2">
                <IconFolderBadgePlus className="size-4" fill="currentColor" />
                Novo Processo
              </Button>
            }
          />
        )
      ) : visao === "lista" ? (
        <div className="grid gap-4">
          {processosFiltrados.map((proc, i) => (
            <motion.div
              key={proc.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: Math.min(i, 8) * 0.04, duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            >
              <Card className="hover:border-primary/40 p-6 transition-colors">
                <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-heading text-16 font-semibold tabular-nums text-ink">{proc.numero}</span>
                      <Badge tone={TOM[proc.status] || "neutral"}>{proc.status}</Badge>
                      <span className="border-border bg-surface-muted text-ink-muted rounded-badge border px-2 py-0.5 text-12 font-medium">
                        {proc.tipoAcao}
                      </span>
                    </div>
                    <p className="text-14 text-ink flex items-center gap-2 font-medium">
                      <IconPerson className="size-3.5 text-accent" fill="currentColor" />
                      {proc.cliente}
                    </p>
                    <p className="text-13 text-ink-muted truncate">
                      {proc.vara} · {proc.valorCausa}
                    </p>
                    {proc.descricao && (
                      <p className="text-13 text-ink-muted/80 line-clamp-2">{proc.descricao}</p>
                    )}
                  </div>
                  <div className="border-border/60 shrink-0 border-t pt-4 lg:border-t-0 lg:pt-0">{acoes(proc)}</div>
                </div>
              </Card>
            </motion.div>
          ))}
        </div>
      ) : (
        <div className="-mx-1 overflow-x-auto pb-2">
          <div className="flex min-w-max gap-4 px-1">
            {ETAPAS.map((etapa) => {
              const coluna = processosFiltrados.filter((p) => p.status === etapa.id);
              return (
                <section key={etapa.id} className="bg-surface/60 border-border w-72 shrink-0 rounded-card border p-4">
                  <header className="flex items-center justify-between px-1 pb-4">
                    <h3 className="text-13 text-ink flex items-center gap-2 font-semibold">
                      <span className={cn("size-2 rounded-full", etapa.ponto)} />
                      {etapa.id}
                    </h3>
                    <span className="bg-surface-muted text-ink-muted rounded-badge px-2 py-0.5 text-11 tabular-nums">{coluna.length}</span>
                  </header>
                  <div className="space-y-2">
                    {coluna.length === 0 && (
                      <p className="border-border text-ink-muted rounded-input border border-dashed px-4 py-6 text-center text-12">
                        Nenhum processo
                      </p>
                    )}
                    {coluna.map((proc) => (
                      <motion.button
                        key={proc.id}
                        layout
                        type="button"
                        whileHover={{ y: -2 }}
                        onClick={() => abrirLinha(proc)}
                        className="bg-surface border-border hover:border-primary/50 block w-full rounded-input border p-4 text-left transition-colors"
                      >
                        <p className="text-12 text-ink-muted tabular-nums">{proc.numero}</p>
                        <p className="text-14 text-ink mt-1 font-semibold leading-snug">{proc.cliente}</p>
                        <p className="text-12 text-ink-muted mt-1 truncate">{proc.tipoAcao}</p>
                        <p className="text-12 text-accent mt-2 flex items-center gap-2 font-medium">
                          <IconScalemass className="size-3" fill="currentColor" />
                          {proc.valorCausa}
                        </p>
                      </motion.button>
                    ))}
                  </div>
                </section>
              );
            })}
          </div>
        </div>
      )}

      <Drawer
        open={!!processoLinha}
        onOpenChange={(v) => !v && fecharLinha()}
        titulo="Andamentos"
        descricao={processoLinha ? `${processoLinha.numero} · ${processoLinha.cliente}` : undefined}
        footer={processoLinha && acoes(processoLinha)}
      >
        {processoLinha && (
          <div className="space-y-8">
            <PainelAndamentos key={processoLinha.id} casoId={processoLinha.id} />
            <PainelDataJud key={processoLinha.id} numeroInicial={processoLinha.numero} />
          </div>
        )}
      </Drawer>

      {/* O modal emite `dados:atualizar`; o hook de consulta recarrega sozinho. */}
      <ModalCadastrarProcesso open={modalAberto} onOpenChange={setModalAberto} />
      <ModalAcessoCaso
        key={casoAcesso?.id ?? "fechado"}
        open={Boolean(casoAcesso)}
        onOpenChange={(aberto) => !aberto && setCasoAcesso(null)}
        casoId={casoAcesso?.id}
        casoTitulo={casoAcesso ? `${casoAcesso.numero} · ${casoAcesso.cliente}` : undefined}
      />

      <ModalArquivarProcesso
        processo={arquivamento.processoParaArquivar}
        arquivando={arquivamento.arquivando}
        aoConfirmar={arquivamento.confirmar}
        aoCancelar={arquivamento.cancelar}
      />
    </div>
  );
}
