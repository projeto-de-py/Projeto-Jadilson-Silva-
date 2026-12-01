import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { api } from './lib/api';
import { MotionConfig } from "motion/react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { DashboardLayout } from "./app/layouts/DashboardLayout";
import { ToastProvider } from "./components/ui";
import { AuthPage } from "./pages/Login/AuthPage";

const carregarPagina = (importador, nomeExportacao) =>
  lazy(() => importador().then((modulo) => ({ default: modulo[nomeExportacao] })));

const DesignSystemPage = carregarPagina(() => import("./pages/DesignSystem/DesignSystemPage"), "DesignSystemPage");
const Home = carregarPagina(() => import("./pages/DashBoard/Home/Home"), "Home");
const Processos = carregarPagina(() => import("./pages/DashBoard/Processos/Processos"), "Processos");
const Prazos = carregarPagina(() => import("./pages/DashBoard/Prazos/Prazos"), "Prazos");
const Documentos = carregarPagina(() => import("./pages/DashBoard/Documentos/Documentos"), "Documentos");
const EditorDocumento = carregarPagina(() => import("./pages/DashBoard/Documentos/EditorDocumento"), "EditorDocumento");
const Financeiro = carregarPagina(() => import("./pages/DashBoard/Financeiro/Financeiro"), "Financeiro");
const Agenda = carregarPagina(() => import("./pages/DashBoard/Agenda/Agenda"), "Agenda");
const Clientes = carregarPagina(() => import("./pages/DashBoard/Clientes/Clientes"), "Clientes");
const Usuarios = carregarPagina(() => import("./pages/DashBoard/Usuarios/Usuarios"), "Usuarios");
const Configuracoes = carregarPagina(() => import("./pages/DashBoard/Configuracoes/Configurations"), "Configuracoes");

function App() {
  const [session, setSession] = useState(null);
  const [checking, setChecking] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const busy = useRef(false);
  const revision = useRef(0);
  const sessionRef = useRef(null);

  useEffect(() => {
    sessionRef.current = session;
  }, [session]);

  useEffect(() => {
    let active = true;
    async function restore() {
      if (busy.current) return;
      const currentRevision = revision.current;
      try {
        const current = await api('me');
        if (active && !busy.current && revision.current === currentRevision) { setSession(current); setError(''); }
      } catch (failure) {
        if (active && !busy.current && revision.current === currentRevision && failure.status === 401) setSession(null);
        else if (active && !busy.current && revision.current === currentRevision) setError(failure.message);
      } finally {
        if (active) setChecking(false);
      }
    }
    restore();
    const timer = setInterval(() => {
      if (sessionRef.current) restore();
    }, 30000);
    const visible = () => {
      if (document.visibilityState === 'visible' && sessionRef.current) restore();
    };
    document.addEventListener('visibilitychange', visible);
    return () => { active = false; clearInterval(timer); document.removeEventListener('visibilitychange', visible); };
  }, []);

  async function login(eventOrEmail, senhaArg) {
    const isEvent = eventOrEmail && typeof eventOrEmail.preventDefault === 'function';
    if (isEvent) eventOrEmail.preventDefault();
    if (busy.current || checking) return;
    busy.current = true; revision.current += 1;
    setLoading(true); setError('');
    const form = isEvent ? eventOrEmail.currentTarget : null;
    const values = form ? new FormData(form) : null;
    const email = isEvent ? values.get('email') : eventOrEmail;
    const senha = isEvent ? values.get('password') : senhaArg;
    try {
      const current = await api('login', { method: 'POST', body: { email, senha } });
      if (form) form.reset();
      setSession(current);
    } catch (failure) {
      if (form?.elements?.password) form.elements.password.value = '';
      setError(failure.message);
    } finally { busy.current = false; setLoading(false); }
  }

  async function logout() {
    if (busy.current) return;
    busy.current = true; revision.current += 1;
    setLoading(true); setError('');
    try {
      await api('logout', { method: 'POST', csrf: session.csrf_token });
      setSession(null);
    } catch (failure) {
      if (failure.status === 401) setSession(null);
      setError(failure.message);
    } finally { busy.current = false; setLoading(false); }
  }


  return (
    <MotionConfig reducedMotion="user">
      <ToastProvider>
        <BrowserRouter>
          <Suspense fallback={null}>
            <Routes>
              <Route path="/" element={session ? <Navigate to="/home" replace /> : <AuthPage onLogin={login} loading={loading} checking={checking} error={error} />} />
              <Route path="/login" element={<Navigate to="/" replace />} />
              <Route path="/design-system" element={checking ? <AuthPage checking /> : session ? <DesignSystemPage /> : <Navigate to="/" replace />} />

              <Route
                element={
                  checking ? (
                    <AuthPage checking />
                  ) : session ? (
                    <DashboardLayout user={session.usuario} csrf={session.csrf_token} onLogout={logout} loading={loading} error={error} />
                  ) : (
                    <Navigate to="/" replace />
                  )
                }
              >
                <Route path="/home" element={<Home />} />
                <Route path="/processos" element={<Processos />} />
                <Route path="/prazos" element={<Prazos />} />
                <Route path="/agenda" element={<Agenda />} />
                <Route path="/documentos" element={<Documentos />} />
                <Route path="/documentos/:id" element={<EditorDocumento />} />
                <Route path="/financeiro" element={<Financeiro />} />
                <Route path="/clientes" element={<Clientes />} />
                {/* Gestão de contas é restrita ao advogado principal (require_admin na API). */}
                <Route
                  path="/usuarios"
                  element={
                    session?.usuario?.administrador ? (
                      <Usuarios />
                    ) : (
                      <Navigate to="/home" replace />
                    )
                  }
                />
                {/* Configurações são dados GLOBAIS do escritorio: no backend o
                    PUT exige admin (require_admin) e aqui a rota também fica
                    reservada - o menu já esconde o item para não-administradores. */}
                <Route
                  path="/configuracoes"
                  element={
                    session?.usuario?.administrador ? (
                      <Configuracoes />
                    ) : (
                      <Navigate to="/home" replace />
                    )
                  }
                />
              </Route>

              <Route path="*" element={<Navigate to={session ? "/home" : "/"} replace />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
      </ToastProvider>
    </MotionConfig>
  );
}

export default App;
