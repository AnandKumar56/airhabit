import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import fs from "fs";
import path from "path";
import { defineConfig, type Plugin } from "vite";

const LEAFLET_CORE_RE = /node_modules[\\/]leaflet[\\/]/;
const REACT_CORE_RE = /node_modules[\\/](react|react-dom|scheduler)[\\/]/;

/**
 * Inlines the small entry CSS stylesheet into dist/index.html during production builds
 * while keeping lazy-loaded component stylesheets external.
 */
function inlineEntryCssPlugin(): Plugin {
  return {
    name: "inline-entry-css",
    apply: "build",
    enforce: "post",
    transformIndexHtml: {
      order: "post",
      handler(html, ctx) {
        const bundle = ctx.bundle;
        if (!bundle) return html;
        const linkRe =
          /<link\s+rel="stylesheet"[^>]*href="\/assets\/(index-[^"]+\.css)"[^>]*>\s*/g;
        return html.replace(linkRe, (match, fileName: string) => {
          const assetKey = `assets/${fileName}`;
          const asset = bundle[assetKey];
          if (asset && asset.type === "asset" && typeof asset.source === "string") {
            delete bundle[assetKey];
            return `<style>${asset.source}</style>\n    `;
          }
          return match;
        });
      },
    },
  };
}

export default defineConfig(() => {
  const rootDir = import.meta.dirname;
  return {
    plugins: [
      react(),
      tailwindcss(),
      inlineEntryCssPlugin(),
      {
        name: "copy-unbundled-src-assets",
        apply: "build",
        closeBundle(error?: Error): void {
          if (error) return;
          const distDir = path.resolve(rootDir, "dist");
          const srcAssets = path.resolve(rootDir, "src/assets");
          const distAssets = path.resolve(distDir, "src/assets");
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, { recursive: true, force: true });
          }
        },
      },
    ],
    resolve: {
      alias: {
        "@": path.resolve(rootDir, "."),
      },
    },
    build: {
      cssCodeSplit: true,
      modulePreload: {
        resolveDependencies: (_url: string, deps: string[]) =>
          deps.filter(
            (dep) =>
              !dep.includes("vendor-leaflet") &&
              !dep.includes("IndiaCorridorMap") &&
              !dep.includes("leaflet")
          ),
      },
      rollupOptions: {
        output: {
          manualChunks(id: string) {
            if (id.endsWith(".css")) return undefined;
            if (LEAFLET_CORE_RE.test(id)) return "vendor-leaflet";
            if (REACT_CORE_RE.test(id)) return "vendor-react";
            return undefined;
          },
        },
      },
    },
    server: {
      hmr: process.env.DISABLE_HMR !== "true",
      watch: process.env.DISABLE_HMR === "true" ? null : {},
    },
  };
});
