import { useMemo, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { motion } from "motion/react";
import { IconClock, IconFolder, IconFolderBadgePlus, IconHammer, IconPerson2, IconPersonBadgePlus } from "symbols-react";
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

function CabecalhoDaHome({ nome, aoCriarCliente, aoCriarProcesso }) {
  return (
    <motion.div variants={variantesDeEntrada} className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
      <div className="space-y-1.5">
        <h2 className="font-heading text-28 font-bold tracking-tight text-ink">
          {saudacao()}, Dr. {nome}
        </h2>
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
  const { processos, prazos, clientes } = useCarteira();
  const [modalClienteAberto, setModalClienteAberto] = useState(false);
  const [modalProcessoAberto, setModalProcessoAberto] = useState(false);

  const prazosAbertos = useMemo(() => prazosEmAberto(prazos), [prazos]);
  const processosComPrazo = useMemo(() => processosComProximoPrazo(processos, prazosAbertos), [processos, prazosAbertos]);
  const proximos = useMemo(() => proximosPrazos(prazosAbertos), [prazosAbertos]);
  const resumoClientes = useMemo(() => resumoDosClientes(clientes), [clientes]);
  const { urgentes, pertoDeVencer } = contarUrgencias(prazosAbertos);

  const atalhos = [
    { para: "/prazos", rotulo: "Prazos vencidos ou para hoje", valor: urgentes, icone: IconClock, destaque: urgentes > 0 },
    { para: "/prazos", rotulo: "Perto de vencer (até 3 dias)", valor: pertoDeVencer, icone: IconHammer },
    { para: "/processos", rotulo: "Processos ativos", valor: processos.length, icone: IconFolder },
    { para: "/clientes", rotulo: "Clientes ativos", valor: resumoClientes.length, icone: IconPerson2 },
  ];

  return (
    <motion.div className="space-y-9" variants={variantesDaPagina} initial="oculto" animate="visivel">
      <CabecalhoDaHome
        nome={user.nome}
        aoCriarCliente={() => setModalClienteAberto(true)}
        aoCriarProcesso={() => setModalProcessoAberto(true)}
      />

      <motion.div variants={variantesDeEntrada}>
        <AtalhosDaHome atalhos={atalhos} />
      </motion.div>

      <motion.div variants={variantesDeEntrada}>
        <PainelDeProcessos processos={processosComPrazo} />
      </motion.div>

      <div className="grid gap-6 xl:grid-cols-[1.3fr_1fr]">
        <motion.div variants={variantesDeEntrada}>
          <PainelDePrazos prazos={proximos} />
        </motion.div>
        <motion.div variants={variantesDeEntrada}>
          <PainelDeClientes clientes={resumoClientes} />
        </motion.div>
      </div>

      <ModalCadastrarCliente open={modalClienteAberto} onOpenChange={setModalClienteAberto} />
      <ModalCadastrarProcesso open={modalProcessoAberto} onOpenChange={setModalProcessoAberto} />
    </motion.div>
  );
}
