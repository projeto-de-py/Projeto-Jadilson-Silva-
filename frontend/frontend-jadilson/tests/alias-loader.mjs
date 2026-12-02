/**
 * Loader de ESM que resolve o alias `@/` do Vite para `src/` nos testes de
 * node (o `node --test` nao conhece o alias definido no vite.config.js).
 *
 * Registrado por `tests/setup-alias.mjs` antes dos imports dinamicos das
 * libs sob teste.
 */
export function resolve(specifier, context, nextResolve) {
  if (specifier.startsWith("@/")) {
    const caminho = specifier.slice(2);
    const url = new URL(`../src/${caminho}`, import.meta.url);
    const semExtensao = !/\.(js|jsx|mjs|cjs|json)$/.test(url.pathname);
    return nextResolve(semExtensao ? `${url.href}.js` : url.href, context);
  }
  return nextResolve(specifier, context);
}
