import { useState } from "react";
import { IconFolderBadgePlus } from "symbols-react";
import { Button, Dropdown, Field, Input, Modal, Select, Textarea } from "@/components/ui";
import { CamposDoPrimeiroPrazo } from "@/components/processos/CamposDoPrimeiroPrazo";
import { useClientesCadastrados, useSalvarProcesso } from "@/hooks/useSalvarProcesso";
import {
  FORMULARIO_VAZIO,
  OPCOES_DE_ESTAGIO,
  TIPOS_ACAO,
  VARAS_COMUNS,
  comOpcaoAtual,
  formatarNumeroProcesso,
  formatarValorCausa,
  formularioDoProcesso,
  validarProcesso,
} from "@/lib/formularioProcesso";

function CampoDeLista({ id, rotulo, valor, opcoes, aoMudar, desabilitado }) {
  return (
    <Field label={rotulo} id={id}>
      <Select id={id} value={valor} onChange={(evento) => aoMudar(evento.target.value)} disabled={desabilitado}>
        {opcoes.map((opcao) => (
          <option key={opcao} value={opcao}>
            {opcao}
          </option>
        ))}
      </Select>
    </Field>
  );
}

/**
 * Cadastra um processo novo ou, com `processo`, edita o existente (o formulário abre preenchido
 * e só os campos alterados vão ao servidor). Para editar, monte o modal só enquanto ele estiver
 * aberto (`key` = id do processo): o formulário nasce com os dados do processo escolhido.
 */
export function ModalCadastrarProcesso({ open, onOpenChange, onProcessoSalvo, processo = null }) {
  const clientesCadastrados = useClientesCadastrados(open);
  const { salvar, salvando, editando } = useSalvarProcesso({ processo, clientesCadastrados, aoSalvar: onProcessoSalvo });
  const [formulario, setFormulario] = useState(() => formularioDoProcesso(processo));
  const [erros, setErros] = useState({});

  function mudarCampo(campo, valor) {
    setFormulario((atual) => ({ ...atual, [campo]: valor }));
    if (erros[campo]) setErros((atuais) => ({ ...atuais, [campo]: undefined }));
  }

  async function enviar(evento) {
    evento.preventDefault();
    const novosErros = validarProcesso(formulario);
    setErros(novosErros);
    if (Object.keys(novosErros).length > 0) return;

    if (!(await salvar(formulario))) return;
    if (!editando) setFormulario(FORMULARIO_VAZIO);
    onOpenChange(false);
  }

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      titulo={editando ? "Editar processo" : "Novo Processo"}
      descricao={
        editando
          ? "Altere os dados do processo. Só o que mudar é salvo."
          : "Cadastre uma nova ação judicial ou procedimento no banco de dados para acompanhamento."
      }
      className="max-w-2xl"
      footer={
        <>
          <Button variant="ghost" type="button" onClick={() => onOpenChange(false)} disabled={salvando}>
            Cancelar
          </Button>
          <Button variant="primary" type="submit" form="form-cadastrar-processo" loading={salvando}>
            {!editando && <IconFolderBadgePlus className="size-4" fill="currentColor" />}
            {editando ? "Salvar alterações" : "Cadastrar Processo"}
          </Button>
        </>
      }
    >
      <form id="form-cadastrar-processo" onSubmit={enviar} className="space-y-5 pt-2">
        <Field label="Número do Processo (CNJ)" id="proc-numero" hint="Formato: 0000000-00.0000.0.00.0000" error={erros.numeroProcesso}>
          <Input
            id="proc-numero"
            placeholder="0000042-30.2026.8.00.0100"
            value={formulario.numeroProcesso}
            inputMode="numeric"
            autoComplete="off"
            maxLength={25}
            onChange={(evento) => mudarCampo("numeroProcesso", formatarNumeroProcesso(evento.target.value))}
            disabled={salvando}
            autoFocus
          />
        </Field>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Cliente / Parte" id="proc-cliente" error={erros.cliente}>
            <Dropdown
              id="proc-cliente"
              searchable
              allowCustom
              placeholder="Selecione ou digite o nome"
              options={clientesCadastrados.map((cliente) => ({
                value: cliente.nome,
                label: cliente.nome,
                description: cliente.documento || cliente.email || undefined,
              }))}
              value={formulario.cliente}
              onChange={(valor) => mudarCampo("cliente", valor)}
              disabled={salvando}
              error={!!erros.cliente}
            />
          </Field>

          <Field label="Valor da Causa" id="proc-valor" hint="Opcional">
            <Input
              id="proc-valor"
              placeholder="R$ 50.000,00"
              value={formulario.valorCausa}
              inputMode="numeric"
              onChange={(evento) => mudarCampo("valorCausa", formatarValorCausa(evento.target.value))}
              disabled={salvando}
            />
          </Field>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <CampoDeLista
            id="proc-tipo"
            rotulo="Área / Tipo de Ação"
            valor={formulario.tipoAcao}
            opcoes={comOpcaoAtual(TIPOS_ACAO, formulario.tipoAcao)}
            aoMudar={(valor) => mudarCampo("tipoAcao", valor)}
            desabilitado={salvando}
          />
          <CampoDeLista
            id="proc-vara"
            rotulo="Vara / Foro"
            valor={formulario.vara}
            opcoes={comOpcaoAtual(VARAS_COMUNS, formulario.vara)}
            aoMudar={(valor) => mudarCampo("vara", valor)}
            desabilitado={salvando}
          />
        </div>

        <Field label="Estágio do Processo" id="proc-status">
          <Select id="proc-status" value={formulario.status} onChange={(evento) => mudarCampo("status", evento.target.value)} disabled={salvando}>
            {OPCOES_DE_ESTAGIO.map((estagio) => (
              <option key={estagio.valor} value={estagio.valor}>
                {estagio.rotulo}
              </option>
            ))}
          </Select>
        </Field>

        {!editando && <CamposDoPrimeiroPrazo formulario={formulario} aoMudar={mudarCampo} desabilitado={salvando} />}

        <Field label="Objeto da Ação / Descrição Sumária" id="proc-desc" hint="Breve contextualização para a equipe e para geração de minutas">
          <Textarea
            id="proc-desc"
            placeholder="Resumo dos fatos, pedidos principais e observações relevantes..."
            value={formulario.descricao}
            onChange={(evento) => mudarCampo("descricao", evento.target.value)}
            disabled={salvando}
            rows={3}
          />
        </Field>
      </form>
    </Modal>
  );
}
