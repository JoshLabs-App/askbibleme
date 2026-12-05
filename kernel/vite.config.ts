import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

function formatUtcStamp(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}`;
}

function collectFiles(dir: string, root: string, out: Record<string, { size: number; sha256: string }>): void {
  if (!existsSync(dir)) return;
  for (const name of readdirSync(dir)) {
    if (name === ".DS_Store" || name === "pack-manifest.json") continue;
    const full = join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) {
      collectFiles(full, root, out);
    } else if (st.isFile()) {
      const buf = readFileSync(full);
      const rel = relative(root, full).replaceAll("\\", "/");
      const sha256 = createHash("sha256").update(buf).digest("hex");
      out[rel] = { size: buf.byteLength, sha256 };
    }
  }
}

function packManifestPlugin(outDir: string, bundleId: string): Plugin {
  return {
    name: "askbible-pack-manifest",
    apply: "build",
    closeBundle() {
      const absOut = resolve(process.cwd(), outDir);
      if (!existsSync(absOut)) return;
      const files: Record<string, { size: number; sha256: string }> = {};
      collectFiles(absOut, absOut, files);
      const sortedFiles = Object.fromEntries(
        Object.entries(files).sort(([a], [b]) => a.localeCompare(b)),
      );
      const digest = createHash("sha256")
        .update(JSON.stringify(sortedFiles))
        .digest("hex")
        .slice(0, 7);
      const finalBundleId = `${formatUtcStamp(new Date())}-${digest}`;
      const manifest = {
        schemaVersion: 1,
        bundleId: bundleId || finalBundleId,
        builtAt: new Date().toISOString(),
        entry: "index.html",
        files: sortedFiles,
      };
      writeFileSync(
        join(absOut, "pack-manifest.json"),
        JSON.stringify(manifest, null, 2) + "\n",
        "utf8",
      );
    },
  };
}

const buildHash = process.env.ASKBIBLE_BUNDLE_ID || "";
const shortVersion = buildHash || `${formatUtcStamp(new Date())}-dev`;
const repoRoot = resolve(__dirname, "..");

/**
 * 仅 dev：kernel/public 里没有的静态数据（/scripture 经文、/read/info-edition 本章讲解、/xrefs 等）
 * 回落到仓库根 public/。线上由 askbible-edge 发这些文件，dev 不兜底时读经页显示「暂时无法取得本章经文」。
 */
function repoPublicFallbackPlugin(): Plugin {
  const rootPublic = resolve(repoRoot, "public");
  return {
    name: "askbible-repo-public-fallback",
    apply: "serve",
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (req.method !== "GET" && req.method !== "HEAD") return next();
        const urlPath = decodeURIComponent((req.url || "").split("?")[0]);
        if (urlPath === "/sw.js") {
          // 仅 dev：让浏览器里旧的 Service Worker 自毁并清缓存，避免把 SPA 的 index.html 当成 .mp4 缓存住
          res.setHeader("Content-Type", "text/javascript; charset=utf-8");
          res.setHeader("Cache-Control", "no-store");
          res.end(
            "self.addEventListener('install',()=>self.skipWaiting());" +
              "self.addEventListener('activate',e=>e.waitUntil((async()=>{" +
              "for(const k of await caches.keys())await caches.delete(k);" +
              "await self.registration.unregister();})()));",
          );
          return;
        }
        if (!/\.(json|txt|webp|png|jpg|m4a|mp3|mp4|webm)$/.test(urlPath)) return next();
        const file = resolve(rootPublic, `.${urlPath}`);
        if (!file.startsWith(`${rootPublic}/`)) return next();
        if (existsSync(resolve(__dirname, "public", `.${urlPath}`))) return next();
        if (!existsSync(file) || !statSync(file).isFile()) return next();
        const type = urlPath.endsWith(".json") ? "application/json; charset=utf-8" : undefined;
        if (type) res.setHeader("Content-Type", type);
        if (/\.(mp4|webm)$/.test(urlPath)) {
          // 视频需要 Content-Type 与 Range（Safari / 拖动进度条）
          const size = statSync(file).size;
          const buf = readFileSync(file);
          res.setHeader("Content-Type", urlPath.endsWith(".webm") ? "video/webm" : "video/mp4");
          res.setHeader("Accept-Ranges", "bytes");
          const m = /^bytes=(\d*)-(\d*)$/.exec(String(req.headers.range || ""));
          if (m) {
            const start = m[1] ? Number(m[1]) : 0;
            const end = m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
            res.statusCode = 206;
            res.setHeader("Content-Range", `bytes ${start}-${end}/${size}`);
            res.setHeader("Content-Length", end - start + 1);
            res.end(req.method === "HEAD" ? undefined : buf.subarray(start, end + 1));
            return;
          }
          res.setHeader("Content-Length", size);
          res.end(req.method === "HEAD" ? undefined : buf);
          return;
        }
        res.end(req.method === "HEAD" ? undefined : readFileSync(file));
      });
    },
  };
}

export default defineConfig({
  base: "/",
  define: {
    __ASKBIBLE_BUNDLE_ID__: JSON.stringify(shortVersion),
    __ASKBIBLE_BUILT_AT__: JSON.stringify(new Date().toISOString()),
    "process.env.NODE_ENV": JSON.stringify(process.env.NODE_ENV || "production"),
    "process.env.NEXT_PUBLIC_APP_BUILD_ID": JSON.stringify(process.env.NEXT_PUBLIC_APP_BUILD_ID || shortVersion),
  },
  plugins: [react(), repoPublicFallbackPlugin(), packManifestPlugin("dist-pack", buildHash)],
  resolve: {
    dedupe: ["react", "react-dom"],
    alias: [
      { find: "server-only", replacement: resolve(__dirname, "src/shims/server-only.ts") },
      { find: "node:fs/promises", replacement: resolve(__dirname, "src/shims/node-empty.ts") },
      { find: "fs/promises", replacement: resolve(__dirname, "src/shims/node-empty.ts") },
      { find: "node:fs", replacement: resolve(__dirname, "src/shims/node-empty.ts") },
      { find: "fs", replacement: resolve(__dirname, "src/shims/node-empty.ts") },
      { find: "node:path", replacement: resolve(__dirname, "src/shims/node-empty.ts") },
      { find: "path", replacement: resolve(__dirname, "src/shims/node-empty.ts") },
      { find: "next/navigation", replacement: resolve(__dirname, "src/shims/next-navigation.tsx") },
      { find: "next/link", replacement: resolve(__dirname, "src/shims/next-link.tsx") },
      { find: "next/image", replacement: resolve(__dirname, "src/shims/next-image.tsx") },
      { find: "next/dynamic", replacement: resolve(__dirname, "src/shims/next-dynamic.tsx") },
      { find: "next/script", replacement: resolve(__dirname, "src/shims/next-script.tsx") },
      { find: /^@\/(.*)$/, replacement: `${repoRoot}/$1` },
    ],
  },
  server: {
    fs: {
      allow: [repoRoot],
    },
  },
  build: {
    outDir: "dist-pack",
    emptyOutDir: true,
    target: "es2022",
    sourcemap: false,
    cssCodeSplit: true,
    minify: "esbuild",
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (
            id.includes("/react/") ||
            id.includes("/react-dom/") ||
            id.includes("/scheduler/")
          ) {
            return "vendor-react";
          }
          if (id.includes("opencc-js")) {
            return "vendor-opencc";
          }
          if (
            id.includes("react-markdown") ||
            id.includes("remark-") ||
            id.includes("micromark") ||
            id.includes("mdast") ||
            id.includes("unist")
          ) {
            return "vendor-markdown";
          }
          if (id.includes("/lib/i18n/") || id.includes("/components/i18n/")) {
            return "shell-i18n";
          }
          // 音乐首页界面只在音乐页用，别塞进开场必下的 shell-services（D-304）
          if (/\/components\/music\/MusicHome(Client|Visuals|BackdropScene)/.test(id)) return undefined;
          if (
            id.includes("/lib/music-companion/") ||
            id.includes("/components/music/") ||
            id.includes("/lib/member-reading-sync/") ||
            id.includes("/components/achievements/") ||
            id.includes("/lib/achievements/") ||
            id.includes("bootstrap-shell.json")
          ) {
            return "shell-services";
          }
          return undefined;
        },
      },
    },
  },
});
