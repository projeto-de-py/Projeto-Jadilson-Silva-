import { useMemo, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { motion } from "motion/react";
import {
  IconClock,
  IconFolder,
  IconFolderBadgePlus,
  IconHammer,
  IconPerson2,
  IconPersonBadgePlus,
  IconXmark,
} from "symbols-react";
import { Button } from "@/components/ui";
import { ModalCadastrarCliente } from "@/components/modais/ModalCadastrarCliente";
import { ModalCadastrarProcesso } from "@/components/modais/ModalCadastrarProcesso";
import { AtalhosDaHome } from "@/components/home/AtalhosDaHome";
import { PainelDeClientes, PainelDePrazos, PainelDeProcessos } from "@/components/home/PaineisDaHome";
import { variantesDaPagina, variantesDeEntrada } from "@/components/home/animacoes";
import { useCarteira } from "@/data/escritorio";
import {
  contarUrgencias,
  prazosEmAberto,
  processosComProximoPrazo,
  proximosPrazos,
  resumoDosClientes,
  saudacao,
} from "@/lib/inicio";
import { AREAS, useArea } from "@/context/area-context";
import { cn } from "@/lib/cn";

function normalizarTexto(texto = "") {
  return String(texto)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

// Filtro global de área (o mesmo da sidebar): casa por texto sem acento.
function correspondeArea(textoArea, areaSelecionada) {
  if (!areaSelecionada || areaSelecionada === "todas") return true;
  return normalizarTexto(textoArea).includes(normalizarTexto(areaSelecionada));
}

function CabecalhoDaHome({ nome, aoCriarCliente, aoCriarProcesso, filtroArea }) {
  return (
    <motion.div variants={variantesDeEntrada} className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="font-heading text-28 font-bold tracking-tight text-ink">
            {saudacao()}, Dr. {nome}
          </h2>
          {filtroArea}
        </div>
        <p className="text-14 text-ink-muted">Acesso rápido a clientes, prazos e processos salvos no banco de dados.</p>
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <Button variant="secondary" onClick={aoCriarCliente} className="gap-2">
          <IconPersonBadgePlus className="size-4 text-accent" fill="currentColor" />
          Novo Cliente
        </Button>
        <Button variant="primary" onClick={aoCriarProcesso} className="gap-2">
          <IconFolderBadgePlus className="size-4" fill="currentColor" />
          Novo Processo
        </Button>
      </div>
    </motion.div>
  );
}

export function Home() {
  const { user } = useOutletContext();
  const { area, setArea } = useArea();
  const {
    processos: todosProcessos,
    prazos: todosPrazos,
    clientes: todosClientes,
    carregando,
    erro,
  } = useCarteira();
  const [modalClienteAberto, setModalClienteAberto] = useState(false);
  const [modalProcessoAberto, setModalProcessoAberto] = useState(false);

  const areaAtiva = AREAS.find((a) => a.id === area) ?? AREAS[0];

  const processosFiltrados = useMemo(
    () => todosProcessos.filter((proc) => correspondeArea(proc.area, area) || correspondeArea(proc.tipoAcao, area)),
    [todosProcessos, area],
  );

  const idsCasosVisiveis = useMemo(() => new Set(processosFiltrados.map((p) => p.id)), [processosFiltrados]);

  const prazosAbertos = useMemo(() => {
    const abertos = prazosEmAberto(todosPrazos);
    if (area === "todas") return abertos;
    return abertos.filter(
      (p) => idsCasosVisiveis.has(p.casoId) || correspondeArea(p.area, area) || correspondeArea(p.titulo, area),
    );
  }, [todosPrazos, area, idsCasosVisiveis]);

  const processosComPrazo = useMemo(
    () => processosComProximoPrazo(processosFiltrados, prazosAbertos),
    [processosFiltrados, prazosAbertos],
  );
  const proximos = useMemo(() => proximosPrazos(prazosAbertos), [prazosAbertos]);

  const clientesFiltrados = useMemo(
    () => (area === "todas" ? todosClientes : todosClientes.filter((c) => c.areas?.some((a) => correspondeArea(a, area)))),
    [todosClientes, area],
  );
  const resumoClientes = useMemo(() => resumoDosClientes(clientesFiltrados), [clientesFiltrados]);
  const { urgentes, pertoDeVencer } = contarUrgencias(prazosAbertos);

  const atalhos = [
    { para: "/prazos", rotulo: "Prazos vencidos ou para hoje", valor: urgentes, icone: IconClock, destaque: urgentes > 0 },
    { para: "/prazos", rotulo: "Perto de vencer (até 3 dias)", valor: pertoDeVencer, icone: IconHammer },
    { para: "/processos", rotulo: "Processos ativos", valor: processosFiltrados.length, icone: IconFolder },
    { para: "/clientes", rotulo: "Clientes ativos", valor: resumoClientes.length, icone: IconPerson2 },
  ];

  const chipDeArea =
    area !== "todas" ? (
      <button
        type="button"
        onClick={() => setArea("todas")}
        aria-label={`Remover filtro de área ${areaAtiva.rotulo}`}
        className="border-border bg-surface-muted hover:border-primary/40 text-ink inline-flex items-center gap-2 rounded-badge border px-3 py-1 text-12 font-medium transition-colors"
      >
        <span className={cn("size-2 rounded-full", areaAtiva.cor)} aria-hidden="true" />
        {areaAtiva.rotulo}
        <IconXmark className="text-ink-muted size-3" fill="currentColor" />
      </button>
    ) : null;

  return (
    <motion.div className="space-y-9" variants={variantesDaPagina} initial="oculto" animate="visivel">
      <CabecalhoDaHome
        nome={user.nome}
        aoCriarCliente={() => setModalClienteAberto(true)}
        aoCriarProcesso={() => setModalProcessoAberto(true)}
        filtroArea={chipDeArea}
      />

      <motion.div variants={variantesDeEntrada}>
        <AtalhosDaHome atalhos={atalhos} />
      </motion.div>

      <motion.div variants={variantesDeEntrada}>
        <PainelDeProcessos processos={processosComPrazo} carregando={carregando} erro={erro} />
      </motion.div>

      <div className="grid gap-6 xl:grid-cols-[1.3fr_1fr]">
        <motion.div variants={variantesDeEntrada}>
          <PainelDePrazos prazos={proximos} carregando={carregando} erro={erro} />
        </motion.div>
        <motion.div variants={variantesDeEntrada}>
          <PainelDeClientes clientes={resumoClientes} carregando={carregando} erro={erro} />
        </motion.div>
      </div>

      <ModalCadastrarCliente open={modalClienteAberto} onOpenChange={setModalClienteAberto} />
      <ModalCadastrarProcesso open={modalProcessoAberto} onOpenChange={setModalProcessoAberto} />
    </motion.div>
  );
}
