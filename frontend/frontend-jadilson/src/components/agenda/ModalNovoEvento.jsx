import { Assignees, Button, Field, Input, Modal, Select, Textarea } from "@/components/ui";
import { DURACOES_EM_MINUTOS, NOMES_TIPOS } from "@/lib/agenda";

function CampoResponsavel({ novo, contribuidores, usuarioId, aoMudar }) {
  const pessoas = contribuidores.map((pessoa) => ({
    id: String(pessoa.id),
    nome: pessoa.nome,
    role: pessoa.id === usuarioId ? "Você" : "Advogado",
  }));

  function escolher(escolhidos) {
    const ultimo = escolhidos[escolhidos.length - 1];
    aoMudar({ destinatarioId: ultimo ? String(ultimo) : "todos" });
  }

  return (
    <Field label="Atribuir evento para" id="ev-responsavel">
      <Assignees
        contribuidores={pessoas}
        selecionados={novo.destinatarioId === "todos" ? [] : [String(novo.destinatarioId)]}
        placeholder="Todos os contribuidores"
        onChange={escolher}
      />
    </Field>
  );
}

export function ModalNovoEvento({ novo, contribuidores, usuarioId, aoMudar, aoSalvar, aoCancelar }) {
  const alterar = (campo) => (evento) => aoMudar({ [campo]: evento.target.value });

  return (
    <Modal
      open={!!novo}
      onOpenChange={(aberto) => !aberto && aoCancelar()}
      titulo="Novo evento"
      descricao="Audiências, reuniões e despachos do escritório."
    >
      {novo && (
        <form onSubmit={aoSalvar} className="space-y-4">
          <Field label="Título" id="ev-titulo">
            <Input id="ev-titulo" autoFocus required maxLength={120} value={novo.titulo} onChange={alterar("titulo")} placeholder="Ex.: Audiência de conciliação" />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Tipo" id="ev-tipo">
              <Select id="ev-tipo" value={novo.tipo} onChange={alterar("tipo")}>
                {NOMES_TIPOS.map((tipo) => (
                  <option key={tipo}>{tipo}</option>
                ))}
              </Select>
            </Field>
            <Field label="Duração" id="ev-duracao">
              <Select id="ev-duracao" value={novo.duracao} onChange={alterar("duracao")}>
                {DURACOES_EM_MINUTOS.map((minutos) => (
                  <option key={minutos} value={minutos}>
                    {minutos} min
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Data" id="ev-dia">
              <Input id="ev-dia" type="date" required value={novo.dia} onChange={alterar("dia")} />
            </Field>
            <Field label="Hora" id="ev-hora">
              <Input id="ev-hora" type="time" required value={novo.hora} onChange={alterar("hora")} />
            </Field>
          </div>
          <CampoResponsavel novo={novo} contribuidores={contribuidores} usuarioId={usuarioId} aoMudar={aoMudar} />
          <Field label="Local" id="ev-local">
            <Input id="ev-local" maxLength={120} value={novo.local} onChange={alterar("local")} placeholder="Vara, escritório ou link da reunião" />
          </Field>
          <Field label="Notas" id="ev-notas">
            <Textarea id="ev-notas" maxLength={500} value={novo.descricao} onChange={alterar("descricao")} />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={aoCancelar}>
              Cancelar
            </Button>
            <Button type="submit">Salvar evento</Button>
          </div>
        </form>
      )}
    </Modal>
  );
}
