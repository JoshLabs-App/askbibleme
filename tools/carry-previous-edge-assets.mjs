#!/usr/bin/env node
/**
 * O-44：发布时把线上「上一版」的 assets/ 一并带进 dist-edge-assets/assets/。
 *
 * Workers Static Assets 每次部署只保留本版文件。新版本传播的那一分钟里，
 * 还拿着旧 index.html 的页面（或已打开、稍后懒加载分包的页面）会请求旧哈希文件 → 404 → 白屏。
 * 这里按线上 /pack-manifest.json 列出的 assets/* 把缺的文件下载回来（sha256 校验），
 * 只保留一版；Cloudflare 按内容哈希去重，重复上传不计流量。
 *
 * 失败只告警不阻断发布（最坏情况等同于以前）。
 */
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT_ASSETS = path.join(ROOT, "dist-edge-assets", "assets");
const ORIGIN = process.env.ASKBIBLE_EDGE_ORIGIN || "https://askbible.me";
const MAX_TOTAL_BYTES = 12 * 1024 * 1024;

async function fetchWithRetry(url, tries = 3) {
  let lastErr;
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(20_000), cache: "no-store" });
      if (res.ok) return res;
      lastErr = new Error(`HTTP ${res.status}`);
      if (res.status === 404) break;
    } catch (e) {
      lastErr = e;
    }
    await new Promise((r) => setTimeout(r, 800 * (i + 1)));
  }
  throw lastErr;
}

async function main() {
  if (!fs.existsSync(OUT_ASSETS)) {
    console.warn("⚠️  carry-previous-edge-assets：缺少 dist-edge-assets/assets，跳过");
    return;
  }
  let manifest;
  try {
    manifest = await (await fetchWithRetry(`${ORIGIN}/pack-manifest.json?t=${Date.now()}`)).json();
  } catch (e) {
    console.warn(`⚠️  carry-previous-edge-assets：取线上清单失败（${e.message}），本次不带上一版`);
    return;
  }
  const entries = Object.entries(manifest.files || {}).filter(
    ([rel]) => rel.startsWith("assets/") && !rel.includes("..") && !rel.slice(7).includes("/"),
  );
  const missing = entries.filter(([rel]) => !fs.existsSync(path.join(OUT_ASSETS, rel.slice(7))));
  const total = missing.reduce((t, [, m]) => t + (m.size || 0), 0);
  if (total > MAX_TOTAL_BYTES) {
    console.warn(`⚠️  carry-previous-edge-assets：上一版缺 ${missing.length} 个文件共 ${total}B，超过上限，跳过`);
    return;
  }
  let carried = 0;
  let failed = 0;
  await Promise.all(
    missing.map(async ([rel, meta]) => {
      try {
        const buf = Buffer.from(await (await fetchWithRetry(`${ORIGIN}/${rel}`)).arrayBuffer());
        const sha = createHash("sha256").update(buf).digest("hex");
        if (meta.sha256 && sha !== meta.sha256) throw new Error("sha256 不符");
        fs.writeFileSync(path.join(OUT_ASSETS, rel.slice(7)), buf);
        carried++;
      } catch (e) {
        failed++;
        console.warn(`⚠️  上一版 ${rel} 未带上：${e.message}`);
      }
    }),
  );
  console.log(
    `✅ 已带上线上上一版 ${manifest.bundleId || "?"} 的 assets：${carried} 个（共 ${entries.length} 个，同名已存在 ${entries.length - missing.length}，失败 ${failed}）`,
  );
}

main().catch((e) => {
  console.warn(`⚠️  carry-previous-edge-assets 异常（不阻断发布）：${e.message}`);
});
