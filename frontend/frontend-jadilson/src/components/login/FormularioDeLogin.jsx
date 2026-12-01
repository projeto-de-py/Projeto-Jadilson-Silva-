import { useState } from "react";
import { IconEye, IconEyeSlash } from "symbols-react";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/cn";

const CLASSE_DO_CAMPO = [
  "squircle bg-surface-muted text-ink placeholder:text-ink-muted h-14 w-full rounded-input border border-border px-5 text-16",
  "transition-shadow focus:ring-2 focus:ring-ink/40 focus:outline-none",
  "disabled:cursor-not-allowed disabled:opacity-50",
].join(" ");

const AVISO_SENHA_ESQUECIDA = "Procure o administrador do escritório para redefinir sua senha.";

function CampoDeTexto({ id, rotulo, className, ...atributos }) {
  return (
    <>
      <label htmlFor={id} className="sr-only">
        {rotulo}
      </label>
      <input id={id} required className={cn(CLASSE_DO_CAMPO, className)} {...atributos} />
    </>
  );
}

export function FormularioDeLogin({ aoEntrar, aoAvisar, ocupado, erro }) {
  const [senhaVisivel, setSenhaVisivel] = useState(false);
  const descricaoDoErro = erro ? "auth-error" : undefined;

  function enviar(evento) {
    aoAvisar("");
    aoEntrar(evento);
  }

  function avisarSenhaEsquecida(evento) {
    evento.preventDefault();
    aoAvisar(AVISO_SENHA_ESQUECIDA);
  }

  return (
    <form onSubmit={enviar} className="mt-8 space-y-4">
      <div>
        <CampoDeTexto
          id="auth-email"
          rotulo="E-mail"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="E-mail profissional"
          disabled={ocupado}
          aria-describedby={descricaoDoErro}
        />
      </div>

      <div className="relative">
        <CampoDeTexto
          id="auth-password"
          rotulo="Senha"
          name="password"
          type={senhaVisivel ? "text" : "password"}
          autoComplete="current-password"
          placeholder="Senha"
          disabled={ocupado}
          aria-describedby={descricaoDoErro}
          className="pr-14"
        />
        <button
          type="button"
          onClick={() => setSenhaVisivel((visivel) => !visivel)}
          aria-label={senhaVisivel ? "Ocultar senha" : "Mostrar senha"}
          className="text-ink-muted hover:text-ink absolute top-1/2 right-4 -translate-y-1/2 rounded-full p-2 transition-colors"
        >
          {senhaVisivel ? (
            <IconEyeSlash fill="currentColor" aria-hidden="true" className="size-4 shrink-0" />
          ) : (
            <IconEye fill="currentColor" aria-hidden="true" className="size-4 shrink-0" />
          )}
        </button>
      </div>

      <div className="flex justify-end">
        <a href="#recuperar" onClick={avisarSenhaEsquecida} className="text-ink-muted hover:text-ink text-13 transition-colors">
          Esqueceu a senha?
        </a>
      </div>

      <Button type="submit" variant="primary" loading={ocupado} className="h-14 w-full rounded-input text-16 font-semibold">
        Entrar
      </Button>
    </form>
  );
}
