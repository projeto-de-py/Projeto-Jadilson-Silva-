import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { FormularioDeLogin } from "@/components/login/FormularioDeLogin";
import { PainelDeApresentacao } from "@/components/login/PainelDeApresentacao";
import logo from "@/assets/images/Logo_Juridico_Jadilson_Silva.png";

function Titulo({ user }) {
  return (
    <div className="flex flex-col items-center text-center">
      <img src={logo} alt="Jadilson Silva Advocacia" className="logo-marca h-16 w-auto object-contain" />
      <h1 className="font-heading text-28 font-bold tracking-tight text-ink mt-6">
        {user ? `Bem-vindo, ${user.nome}` : "Entrar"}
      </h1>
      <p className="text-ink-muted text-14 mt-2">
        {user ? "Você está conectado ao portal." : "Use seu e-mail e senha do escritório."}
      </p>
    </div>
  );
}

function SessaoAtiva({ user, aoSair, carregando }) {
  return (
    <div className="mt-8 space-y-4">
      <div className="border-border bg-surface-muted/40 rounded-card border p-4 text-center">
        <p className="text-14 font-semibold">{user.nome}</p>
        <p className="text-ink-muted text-12 mt-0.5">{user.email}</p>
      </div>
      <Button variant="secondary" onClick={aoSair} loading={carregando} className="h-14 w-full rounded-input text-16 font-semibold">
        Sair da conta
      </Button>
    </div>
  );
}

export function AuthPage({ user, onLogin, onLogout, loading, checking, error }) {
  const [aviso, setAviso] = useState("");

  return (
    <main className="bg-black relative md:h-screen md:overflow-hidden lg:grid lg:grid-cols-2">
      <PainelDeApresentacao />

      <div className="relative flex min-h-screen flex-col items-center justify-center p-6">
        <div className="w-full max-w-sm">
          <Titulo user={user} />

          <div className="mt-6 space-y-2 text-center empty:hidden">
            {error && (
              <p id="auth-error" role="alert" className="text-status-vencido-ink text-13">
                {error}
              </p>
            )}
            {aviso && !user && (
              <p role="status" className="text-ink-muted text-13">
                {aviso}
              </p>
            )}
          </div>

          {user ? (
            <SessaoAtiva user={user} aoSair={onLogout} carregando={loading} />
          ) : (
            <FormularioDeLogin aoEntrar={onLogin} aoAvisar={setAviso} ocupado={loading || checking} erro={error} />
          )}
        </div>
      </div>
    </main>
  );
}
