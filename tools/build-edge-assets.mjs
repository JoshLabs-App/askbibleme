#!/usr/bin/env node
/**
 * 组装 Cloudflare Workers Static Assets 发布目录（dist-edge-assets/）：
 * 1. 复制 public/ 下静态经文、串珠、时间戳、伴读分片、SQLite WASM Worker、v2 catalog 等纯静态资源
 *    （跳过由 R2 承载的大体积媒体 uploads，遵守 verify-media 规则）；
 * 2. 将 kernel/dist-pack/ 覆盖写入根目录 `/` 并同步镜像至 `/v4/app-pack/`（供 Web 与新版双端 AppPackStore 共用；永久冻结不覆写 `/v3/app-pack/`）；
 * 3. 写入与当前构建 SHA / bundleId 一致的 `/app-build.json`。
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PUBLIC_DIR = path.join(ROOT, "public");
const KERNEL_DIST = path.join(ROOT, "kernel", "dist-pack");
const OUT_DIR = path.join(ROOT, "dist-edge-assets");

const SKIP_PUBLIC_SUBPATHS = new Set([
  "music/uploads",
  "nature/uploads",
  "nature/audio-uploads",
  "golden-verses/bg-uploads",
  "audio",
  "read/info-edition-v1-published.json",
  "sw.js",
]);

function shouldSkipRel(relPath, skipSubpaths) {
  const norm = relPath.split(path.sep).join("/");
  if (norm.endsWith(".DS_Store") || norm.endsWith(".part")) return true;
  if (!skipSubpaths) return false;
  for (const skip of skipSubpaths) {
    if (norm === skip || norm.startsWith(`${skip}/`)) return true;
  }
  return false;
}

function copyTreeFiltered(srcRoot, dstRoot, skipSubpaths = null, curDir = srcRoot) {
  if (!fs.existsSync(curDir)) return 0;
  let count = 0;
  for (const entry of fs.readdirSync(curDir, { withFileTypes: true })) {
    const absSrc = path.join(curDir, entry.name);
    const rel = path.relative(srcRoot, absSrc);
    if (shouldSkipRel(rel, skipSubpaths)) continue;
    const absDst = path.join(dstRoot, rel);
    if (entry.isDirectory()) {
      count += copyTreeFiltered(srcRoot, dstRoot, skipSubpaths, absSrc);
    } else if (entry.isFile()) {
      fs.mkdirSync(path.dirname(absDst), { recursive: true });
      fs.copyFileSync(absSrc, absDst);
      count += 1;
    }
  }
  return count;
}

if (!fs.existsSync(path.join(KERNEL_DIST, "pack-manifest.json"))) {
  console.error("❌ 缺少 kernel/dist-pack/pack-manifest.json，请先构建静态内核并运行 tools/build-app-pack.mjs");
  process.exit(1);
}

fs.rmSync(OUT_DIR, { recursive: true, force: true });
fs.mkdirSync(OUT_DIR, { recursive: true });

const publicCount = copyTreeFiltered(PUBLIC_DIR, OUT_DIR, SKIP_PUBLIC_SUBPATHS);
const kernelRootCount = copyTreeFiltered(KERNEL_DIST, OUT_DIR, null);
const kernelV4Count = copyTreeFiltered(KERNEL_DIST, path.join(OUT_DIR, "v4", "app-pack"), null);

const manifest = JSON.parse(fs.readFileSync(path.join(KERNEL_DIST, "pack-manifest.json"), "utf8"));
const buildId = process.env.NEXT_PUBLIC_APP_BUILD_ID || manifest.bundleId;
const builtAt = manifest.builtAt || new Date().toISOString();

fs.writeFileSync(
  path.join(OUT_DIR, "app-build.json"),
  JSON.stringify({ id: buildId, bundleId: manifest.bundleId, builtAt }, null, 2) + "\n",
  "utf8",
);

fs.writeFileSync(
  path.join(OUT_DIR, "_headers"),
  [
    "/assets/*",
    "  Cache-Control: public, max-age=31536000, immutable",
    "",
    "/icons/*",
    "  Cache-Control: public, max-age=86400, stale-while-revalidate=604800",
    "",
    "/fonts/*",
    "  Cache-Control: public, max-age=31536000, immutable",
    "",
  ].join("\n"),
  "utf8",
);

console.log(
  `✅ dist-edge-assets 组装完成 (public=${publicCount}, kernelRoot=${kernelRootCount}, v4AppPack=${kernelV4Count}, id=${buildId}, bundleId=${manifest.bundleId})`,
);
