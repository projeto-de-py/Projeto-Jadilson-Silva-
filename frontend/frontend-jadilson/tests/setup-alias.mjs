/** Registra o alias `@/` -> `src/` para os testes de node. Importar PRIMEIRO. */
import { register } from "node:module";

register("./alias-loader.mjs", import.meta.url);
