import { useSyncExternalStore } from "react";

const assinar = (aoMudar) => {
  const observador = new MutationObserver(aoMudar);
  observador.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => observador.disconnect();
};

const temaAtual = () => (document.documentElement.dataset.theme === "light" ? "light" : "dark");

/** Tema do app ("light" ou "dark"), reagindo à troca feita na barra superior. */
export function useTemaDoApp() {
  return useSyncExternalStore(assinar, temaAtual, () => "dark");
}
