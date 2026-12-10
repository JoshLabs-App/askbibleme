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

const rawAppBuildId = (process.env.NEXT_PUBLIC_APP_BUILD_ID || "").trim();
const derivedBuildHash =
  rawAppBuildId && rawAppBuildId !== "development" && rawAppBuildId !== "unknown"
    ? `${formatUtcStamp(new Date())}-${rawAppBuildId.slice(0, 7)}`
    : "";
const buildHash = (process.env.ASKBIBLE_BUNDLE_ID || "").trim() || derivedBuildHash;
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

/**
 * 冷开按地址预下载本页代码（D-304）：打包时算出每类地址要的路由代码块（含依赖与 CSS），
 * 写成内联脚本放进 index.html，页面一打开就和外壳代码并行下载，不再等外壳执行完才拉。
 */
function routePreloadPlugin(): Plugin {
  const groups: Array<[string, string[]]> = [
    ["^(?:/web)?/read", ["routes/ShellReadRoutes.tsx"]],
    ["^(?:/web)?/explore/figures(/|$)", ["routes/ShellExploreRoutes.tsx", "components/explore/ExploreFiguresPageClient.tsx", "components/explore/ExploreFigureDetailClient.tsx"]],
    ["^(?:/web)?/explore/?$", ["routes/ShellExploreRoutes.tsx", "components/explore/ExploreHomeContent.tsx"]],
    ["^(?:/web)?/(panorama|journey)$", ["routes/ShellExploreRoutes.tsx", "components/panorama/BiblePanoramaClient.tsx"]],
    ["^/($|download/?$|app/?$|tv/?$|login/?$|register/?$)", ["routes/SiteRoutes.tsx"]],
    ["^/(?!($|download/?$|app/?$|tv/?$|login/?$|register/?$))", ["routes/AppShellFrame.tsx"]],
  ];
  return {
    name: "askbible-route-preload",
    apply: "build",
    transformIndexHtml: {
      order: "post",
      handler(html, ctx) {
        const bundle = ctx.bundle;
        if (!bundle) return html;
        const chunks = Object.values(bundle).filter((c): c is import("rollup").OutputChunk => c.type === "chunk");
        const entry = chunks.find((c) => c.isEntry);
        const already = new Set<string>();
        const walk = (name: string, out: Set<string>) => {
          if (out.has(name)) return;
          out.add(name);
          const c = bundle[name];
          if (c && c.type === "chunk") c.imports.forEach((n) => walk(n, out));
        };
        if (entry) walk(entry.fileName, already);
        const table: Array<[string, string[]]> = [];
        for (const [re, mods] of groups) {
          const files = new Set<string>();
          for (const m of mods) {
            const c = chunks.find((x) => x.facadeModuleId?.endsWith(m)) ?? chunks.find((x) => x.moduleIds.some((id) => id.endsWith(m)));
            if (!c) continue;
            const deps = new Set<string>();
            walk(c.fileName, deps);
            for (const d of deps) {
              if (already.has(d)) continue;
              files.add(d);
              const meta = (bundle[d] as { viteMetadata?: { importedCss?: Set<string> } }).viteMetadata;
              meta?.importedCss?.forEach((css) => files.add(css));
            }
          }
          if (files.size) table.push([re, [...files]]);
        }
        const script = `<script>(function(){try{if("AskBibleBridge" in window)return;var t=${JSON.stringify(table)},p=location.pathname,seen={};for(var i=0;i<t.length;i++){if(!new RegExp(t[i][0]).test(p))continue;for(var j=0;j<t[i][1].length;j++){var f=t[i][1][j];if(seen[f])continue;seen[f]=1;var l=document.createElement("link");if(/\\.css$/.test(f)){l.rel="preload";l.as="style"}else{l.rel="modulepreload";l.crossOrigin=""}l.href="/"+f;document.head.appendChild(l)}}}catch(e){}})();</script>`;
        return html.replace("</head>", `${script}\n</head>`);
      },
    },
  };
}

/**
 * 构建期裁剪线上内核永不使用的后台/模板文案（admin / shellTemplatePage），
 * 以及 app/globals.css 中的管理后台独立样式块，不修改仓库源文件。
 */
function stripKernelUnusedAssetsPlugin(): Plugin {
  return {
    name: "askbible-strip-kernel-unused",
    apply: "build",
    enforce: "pre",
    transform(code, id) {
      const cleanId = id.split("?")[0].replaceAll("\\", "/");
      if (cleanId.endsWith("/locales/zh-CN.json") || cleanId.endsWith("/locales/en.json")) {
        try {
          const obj = JSON.parse(code) as Record<string, unknown>;
          if ("admin" in obj || "shellTemplatePage" in obj) {
            delete obj.admin;
            delete obj.shellTemplatePage;
            return { code: JSON.stringify(obj), map: null };
          }
        } catch {
          // Non-JSON or already transformed module: leave untouched
        }
      }
      if (cleanId.endsWith("/app/globals.css")) {
        const stripped = code
          .replace(/\[data-admin-shell="light"\]\s*\{[^}]*\}/g, "")
          .replace(/\s*--brand-admin-[a-z-]+:\s*[^;]+;/g, "")
          .replace(/\[data-admin-shell\]\s+pre,\s*/g, "");
        if (stripped !== code) return { code: stripped, map: null };
      }
      return null;
    },
  };
}

export default defineConfig({
  base: "/",
  define: {
    __ASKBIBLE_BUNDLE_ID__: JSON.stringify(shortVersion),
    __ASKBIBLE_BUILT_AT__: JSON.stringify(new Date().toISOString()),
    // 第几次发布（V1001 起，deploy-direct.sh 读线上上一次 +1）；本机开发为空（JOSHUA 2026-12-10「不要 deb3dc8 这种号，而是 V1001」）
    __ASKBIBLE_RELEASE_NO__: JSON.stringify((process.env.ASKBIBLE_RELEASE_NO || "").trim()),
    "process.env.NODE_ENV": JSON.stringify(process.env.NODE_ENV || "production"),
    "process.env.NEXT_PUBLIC_APP_BUILD_ID": JSON.stringify(process.env.NEXT_PUBLIC_APP_BUILD_ID || shortVersion),
  },
  plugins: [react(), repoPublicFallbackPlugin(), stripKernelUnusedAssetsPlugin(), routePreloadPlugin(), packManifestPlugin("dist-pack", buildHash)],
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
          if (id.includes("/lib/music-companion/shipped-store") || id.includes("/data/music-companion.json")) return undefined;
          if (
            id.includes("/lib/music-companion/") ||
            id.includes("/components/music/") ||
            id.includes("/lib/member-reading-sync/") ||
            id.includes("/components/achievements/") ||
            id.includes("/lib/achievements/") ||
            id.includes("bootstrap-shell.json")
          ) {
            // D-304：不再强制合成 shell-services 大包，交给 Rollup 按实际引用拆分（开场必下 267KB→230KB gzip）
            return undefined;
          }
          return undefined;
        },
      },
    },
  },
});
