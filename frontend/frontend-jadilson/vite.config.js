import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import tailwindcss from "@tailwindcss/vite";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ_PROJETO = fileURLToPath(new URL(".", import.meta.url));
const PASTA_SRC = fileURLToPath(new URL("./src", import.meta.url));

function carregarMapaLucide() {
  const arquivo = path.join(RAIZ_PROJETO, "node_modules/lucide-react/dist/esm/lucide-react.mjs");
  const mapa = new Map();
  if (!fs.existsSync(arquivo)) return mapa;

  const conteudo = fs.readFileSync(arquivo, "utf8");
  const regexLinha = /export\s*\{([^}]+)\}\s*from\s*['"]\.\/icons\/([^'"]+)\.mjs['"]/g;
  for (const match of conteudo.matchAll(regexLinha)) {
    const [, exportsBloco, arquivoIcone] = match;
    for (const item of exportsBloco.split(",")) {
      const partes = item.trim().match(/^default\s+as\s+(\w+)$/);
      if (partes) mapa.set(partes[1], `lucide-react/icons/${arquivoIcone}`);
    }
  }
  return mapa;
}

function carregarMapaSymbols() {
  const arquivo = path.join(RAIZ_PROJETO, "node_modules/symbols-react/src/index.js");
  const mapa = new Map();
  if (!fs.existsSync(arquivo)) return mapa;

  const conteudo = fs.readFileSync(arquivo, "utf8");
  const regexLinha = /export\s*\{\s*(\w+)\s*\}\s*from\s*['"]\.\/icons\/([^'"]+)['"]/g;
  for (const [, nome, arquivoIcone] of conteudo.matchAll(regexLinha)) {
    mapa.set(nome, `symbols-react/src/icons/${arquivoIcone}.js`);
  }
  return mapa;
}

function reescreverImportacoes(codigo, pacote, mapa, estilo) {
  const regex = new RegExp(`import\\s*\\{([^}]+)\\}\\s*from\\s*["']${pacote}["'];?`, "g");
  return codigo.replace(regex, (trechoOriginal, bloco) => {
    const diretas = [];
    const restantes = [];

    for (const bruto of bloco.split(",")) {
      const item = bruto.trim();
      if (!item) continue;
      const partes = item.match(/^(\w+)(?:\s+as\s+(\w+))?$/);
      if (!partes) return trechoOriginal;

      const [, original, alias] = partes;
      const destino = mapa.get(original);
      if (!destino) {
        restantes.push(item);
        continue;
      }

      const nomeLocal = alias || original;
      if (estilo === "default") {
        diretas.push(`import ${nomeLocal} from "${destino}";`);
      } else {
        const clausula = alias ? `${original} as ${alias}` : original;
        diretas.push(`import { ${clausula} } from "${destino}";`);
      }
    }

    if (restantes.length > 0) {
      diretas.push(`import { ${restantes.join(", ")} } from "${pacote}";`);
    }
    return diretas.join("\n");
  });
}

/**
 * Evita carregar os barrels inteiros de `symbols-react` (6.280 arquivos) e
 * `lucide-react` (~2.400 arquivos) em cada build, reescrevendo para imports
 * diretos dos ícones efetivamente usados.
 */
function otimizarImportacoesIcones() {
  let mapaLucide;
  let mapaSymbols;

  return {
    name: "otimizar-importacoes-icones",
    enforce: "pre",
    buildStart() {
      mapaLucide = carregarMapaLucide();
      mapaSymbols = carregarMapaSymbols();
    },
    transform(code, id) {
      if (id.includes("node_modules") || !/\.[jt]sx?$/.test(id)) return null;

      let atualizado = code;
      if (atualizado.includes("symbols-react") && mapaSymbols?.size) {
        atualizado = reescreverImportacoes(atualizado, "symbols-react", mapaSymbols, "named");
      }
      if (atualizado.includes("lucide-react") && mapaLucide?.size) {
        atualizado = reescreverImportacoes(atualizado, "lucide-react", mapaLucide, "default");
      }

      return atualizado === code ? null : { code: atualizado, map: null };
    },
  };
}

// https://vite.dev/config/
export default defineConfig({
  server: {
    host: "127.0.0.1",
    port: 5173,
    strictPort: true, // recusa outra porta (evita Vite "fantasma" em 5173)
    proxy: {
      // Cookie de sessao exige mesma origem: o browser so ve localhost:5173
      "/api": {
        target: "http://127.0.0.1:8000",
        changeOrigin: false,
      },
    },
  },
  plugins: [otimizarImportacoesIcones(), react(), tailwindcss()],
  build: {
    // O unico chunk acima de 500 kB e o `html2pdf` (bundle terceirizado que
    // inclui o gerador de PDF). Ele ja e carregado sob demanda em
    // `src/lib/documentos.js`, entao nao entra no download inicial.
    chunkSizeWarningLimit: 800,
    // Separa bibliotecas grandes em chunks cacheaveis. Sem isso o bundle
    // principal passava de 1,7 MB.
    rolldownOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes("node_modules")) return undefined;
          if (id.includes("html2pdf")) return "html2pdf";
          if (id.includes("jspdf")) return "jspdf";
          if (id.includes("html2canvas")) return "html2canvas";
          if (id.includes("mammoth")) return "docx";
          if (id.includes("@tiptap") || id.includes("prosemirror")) return "editor";
          if (id.includes("recharts") || id.includes("d3-")) return "charts";
          if (id.includes("motion") || id.includes("framer")) return "motion";
          if (id.includes("symbols-react")) return "symbols";
          if (id.includes("@radix-ui")) return "radix";
          if (id.includes("react")) return "react-vendor";
          return undefined;
        },
      },
    },
  },
  resolve: {
    alias: {
      "@": PASTA_SRC,
    },
  },
});
