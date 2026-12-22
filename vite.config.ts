import { defineConfig, loadEnv } from "vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import { nitro } from "nitro/vite";
import viteReact from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import tsConfigPaths from "vite-tsconfig-paths";

// Configuração independente da Lovable.
// Build: Cloudflare Workers (preset cloudflare-module) via Nitro.
export default defineConfig(({ mode }) => {
  // Expõe as variáveis VITE_* também no código de servidor (como fazia a config da Lovable).
  const env = loadEnv(mode, process.cwd(), "VITE_");
  const define = Object.fromEntries(
    Object.entries(env).map(([key, value]) => [`import.meta.env.${key}`, JSON.stringify(value)]),
  );

  return {
    define,
    server: { host: "::", port: 8080 },
    css: { transformer: "lightningcss" },
    resolve: {
      alias: { "@": `${process.cwd()}/src` },
      dedupe: [
        "react",
        "react-dom",
        "react/jsx-runtime",
        "react/jsx-dev-runtime",
        "@tanstack/react-query",
        "@tanstack/query-core",
      ],
    },
    plugins: [
      tailwindcss(),
      tsConfigPaths({ projects: ["./tsconfig.json"] }),
      tanstackStart({
        // Redireciona a entrada de servidor do TanStack Start para src/server.ts (wrapper de erros de SSR).
        server: { entry: "server" },
        importProtection: {
          behavior: "error",
          client: { files: ["**/server/**"], specifiers: ["server-only"] },
        },
      }),
      nitro({
        preset: "cloudflare-module",
        cloudflare: {
          nodeCompat: true,
          deployConfig: true,
          wrangler: {
            name: "botao-do-agora",
            // Mantém as variáveis cadastradas no painel da Cloudflare a cada deploy.
            keep_vars: true,
            // Logs do Worker no painel, para investigar erros em produção.
            observability: { enabled: true },
          },
        },
      }),
      viteReact(),
    ],
  };
});
