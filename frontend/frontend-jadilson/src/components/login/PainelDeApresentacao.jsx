import { IconCalendarBadgeCheckmark, IconScalemass, IconWandAndSparkles } from "symbols-react";
import { RotatingText } from "@/components/ui/RotatingText";
import logo from "@/assets/images/Logo_Juridico_Jadilson_Silva.png";
import imagemLogin from "@/assets/images/Login_imagem.png";

const RECURSOS = [
  {
    icone: IconCalendarBadgeCheckmark,
    titulo: "Prazos monitorados todo dia",
    descricao: "Vencidos, de hoje e dos próximos 7 dias, sempre em primeiro plano.",
  },
  {
    icone: IconWandAndSparkles,
    titulo: "Redator IA para suas peças",
    descricao: "Rascunhos de contestação, recurso e manifestação prontos para revisar.",
  },
  {
    icone: IconScalemass,
    titulo: "Bancário, previdenciário e consumidor",
    descricao: "Toda a carteira do escritório organizada por área, em um só lugar.",
  },
];

const FOCOS = ["prioridade", "prazo", "área", "cliente"];

function Recurso({ recurso: { icone: Icone, titulo, descricao } }) {
  return (
    <li className="flex items-start gap-4">
      <span className="bg-black/40 border-white/15 text-white/80 flex size-10 shrink-0 items-center justify-center rounded-badge border backdrop-blur">
        <Icone fill="currentColor" aria-hidden="true" className="size-4 shrink-0" />
      </span>
      <div>
        <p className="text-14 font-semibold text-white">{titulo}</p>
        <p className="text-13 text-white/65 mt-1">{descricao}</p>
      </div>
    </li>
  );
}

export function PainelDeApresentacao() {
  return (
    <div className="border-border relative hidden h-full flex-col justify-between overflow-hidden border-r p-12 lg:flex">
      <img
        src={imagemLogin}
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 size-full object-cover object-[20%_center]"
      />
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-black/45" />
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-linear-to-r from-transparent to-black/60" />

      <img src={logo} alt="Jadilson Silva Advocacia" className="relative z-10 h-14 w-auto object-contain object-left" />

      <div className="relative z-10 max-w-sm space-y-8">
        <h2 className="font-heading text-28 font-bold tracking-tight text-white leading-tight">
          Sua carteira processual, organizada por <RotatingText textos={FOCOS} />.
        </h2>
        <ul className="space-y-6">
          {RECURSOS.map((recurso) => (
            <Recurso key={recurso.titulo} recurso={recurso} />
          ))}
        </ul>
      </div>

      <p className="text-12 relative z-10 text-white/60">Escritório de advocacia · Paulo Afonso/BA</p>
    </div>
  );
}
