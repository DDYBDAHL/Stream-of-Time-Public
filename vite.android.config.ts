import { cpSync, existsSync, readFileSync, renameSync, rmSync } from "node:fs";
import { resolve } from "node:path";
import tailwindcss from "@tailwindcss/vite";
import viteReact from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

const ANDROID_SCRIPTURE_FILES: Record<string, string> = {
  "/bibles/bsb.json": "scripture/bibles/bsb.json",
  "/bibles/web.json": "scripture/bibles/web.json",
  "/bibles/asv.json": "scripture/bibles/asv.json",
  "/bibles/kjv.json": "scripture/bibles/kjv.json",
  "/quran/itani.json": "scripture/quran/itani.json",
  "/quran/pickthall.json": "scripture/quran/pickthall.json",
  "/quran/arabic.json": "scripture/quran/arabic.json",
  "/api/scripture/bibles/bsb": "scripture/bibles/bsb.json",
  "/api/scripture/bibles/web": "scripture/bibles/web.json",
  "/api/scripture/bibles/asv": "scripture/bibles/asv.json",
  "/api/scripture/bibles/kjv": "scripture/bibles/kjv.json",
  "/api/scripture/quran/itani": "scripture/quran/itani.json",
  "/api/scripture/quran/pickthall": "scripture/quran/pickthall.json",
  "/api/scripture/quran/arabic": "scripture/quran/arabic.json",
};

function androidDevIndexPlugin(): Plugin {
  return {
    name: "android-dev-index",
    apply: "serve",
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const pathname = req.url?.split("?")[0] ?? "";
        const scriptureRel = ANDROID_SCRIPTURE_FILES[pathname];
        if (scriptureRel) {
          const fullPath = resolve(import.meta.dirname, scriptureRel);
          if (existsSync(fullPath)) {
            res.setHeader("Content-Type", "application/json; charset=utf-8");
            res.end(readFileSync(fullPath));
            return;
          }
        }
        if (req.url === "/" || req.url?.startsWith("/?")) {
          const queryIdx = req.url.indexOf("?");
          const query = queryIdx >= 0 ? req.url.slice(queryIdx) : "";
          req.url = `/android.html${query}`;
        }
        next();
      });
    },
  };
}

function finalizeAndroidDistPlugin(): Plugin {
  const outDir = resolve(import.meta.dirname, "dist-android");
  return {
    name: "android-finalize-dist",
    apply: "build",
    closeBundle() {
      const androidHtml = resolve(outDir, "android.html");
      const indexHtml = resolve(outDir, "index.html");
      if (existsSync(androidHtml)) {
        renameSync(androidHtml, indexHtml);
      }
      for (const collection of ["bibles", "quran"] as const) {
        const srcDir = resolve(import.meta.dirname, "scripture", collection);
        if (existsSync(srcDir)) {
          cpSync(srcDir, resolve(outDir, collection), { recursive: true });
        }
      }
      rmSync(resolve(outDir, "og.jpg"), { force: true });
      rmSync(resolve(outDir, "sw.js"), { force: true });
      rmSync(resolve(outDir, "manifest.webmanifest"), { force: true });
      rmSync(resolve(outDir, "icons"), { recursive: true, force: true });
    },
  };
}

export default defineConfig({
  base: "/",
  server: {
    host: "0.0.0.0",
    port: 8082,
    strictPort: true,
  },
  resolve: {
    tsconfigPaths: true,
  },
  plugins: [
    androidDevIndexPlugin(),
    finalizeAndroidDistPlugin(),
    tailwindcss(),
    viteReact(),
  ],
  build: {
    outDir: "dist-android",
    emptyOutDir: true,
    rollupOptions: {
      input: resolve(import.meta.dirname, "android.html"),
    },
  },
});
