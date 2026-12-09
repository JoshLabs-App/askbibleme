#!/usr/bin/env node
/**
 * 补传 data/nature-settings.json 引用、但 R2 上还没有的自然场景视频（D-33 / O-30）。
 *
 *   node scripts/upload-missing-nature-videos-r2.mjs --dry-run   # 只看缺哪些
 *   node scripts/upload-missing-nature-videos-r2.mjs             # 补传缺的
 *
 * iOS / 安卓非默认场景直接从 R2 读 `nature/uploads/<hash>-720.mp4`（与配置里的 src 同路径），
 * 文件名带 hash、内容不会变，所以只按「线上 404」判断要不要传，已在的不重传。
 * 认证走 wrangler OAuth（与 upload-mobile-config-r2.mjs 一致）。ship:data 会自动调用。
 */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const settingsPath = path.join(repoRoot, "data", "nature-settings.json");
const bucket = process.env.R2_BUCKET || "askbible-media";
const verifyBase =
  (process.env.R2_VERIFY_BASE_URL || "https://media.askbible.me").replace(/\/+$/, "");
const dryRun = process.argv.includes("--dry-run");

function guessContentType(key) {
  if (key.endsWith(".mp4")) return "video/mp4";
  if (key.endsWith(".webp")) return "image/webp";
  if (key.endsWith(".jpg") || key.endsWith(".jpeg")) return "image/jpeg";
  if (key.endsWith(".png")) return "image/png";
  if (key.endsWith(".mp3")) return "audio/mpeg";
  return "application/octet-stream";
}

/** 配置里所有 /nature/{uploads,stills,thumbs,preview-posters,audio-uploads}/* 资源。 */
function referencedAssets() {
  const settings = JSON.parse(fs.readFileSync(settingsPath, "utf8"));
  const srcs = new Set();
  for (const v of settings.videos ?? []) {
    for (const field of [v.src, v.stillSrc, v.thumbSrc, v.previewFrameSrc]) {
      if (typeof field === "string" && field.startsWith("/nature/")) {
        srcs.add(field.trim());
      }
    }
  }
  for (const clip of settings.ambientClips ?? []) {
    if (typeof clip.src === "string" && clip.src.startsWith("/nature/")) {
      srcs.add(clip.src.trim());
    }
  }
  return [...srcs].sort();
}

async function remoteStatus(key) {
  let lastErr = null;
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      const res = await fetch(`${verifyBase}/${key}`, {
        method: "HEAD",
        cache: "no-store",
        signal: AbortSignal.timeout(10000),
      });
      return { status: res.status, length: Number(res.headers.get("content-length") ?? -1) };
    } catch (err) {
      lastErr = err;
      if (attempt < 3) await new Promise((r) => setTimeout(r, 400 * attempt));
    }
  }
  throw lastErr;
}

function putWithWrangler(absPath, key) {
  const contentType = guessContentType(key);
  const args = [
    "--no-install",
    "wrangler",
    "r2",
    "object",
    "put",
    `${bucket}/${key}`,
    "--file",
    absPath,
    "--content-type",
    contentType,
    "--cache-control",
    "public, max-age=86400",
    "--remote",
  ];
  let lastErr = "";
  for (let attempt = 1; attempt <= 2; attempt += 1) {
    const res = spawnSync("npx", args, { cwd: repoRoot, encoding: "utf8" });
    if (res.status === 0) return;
    lastErr = (res.stderr || res.stdout || "").slice(0, 400);
  }
  throw new Error(`上传失败 ${key}：${lastErr}`);
}

async function main() {
  const srcs = referencedAssets();
  const missing = [];
  for (const src of srcs) {
    const key = src.slice(1);
    const { status } = await remoteStatus(key);
    if (status === 200) continue;
    if (status !== 404) throw new Error(`查询 ${key} 返回 HTTP ${status}，先别传`);
    const abs = path.join(repoRoot, "public", key);
    if (!fs.existsSync(abs)) throw new Error(`R2 缺 ${key}，本地也没有 ${path.relative(repoRoot, abs)}`);
    missing.push({ abs, key, bytes: fs.statSync(abs).size });
  }

  if (missing.length === 0) {
    console.log(`自然场景静态资源：配置引用 ${srcs.length} 个，R2 上全都有。`);
    return;
  }
  console.log(`${dryRun ? "[dry-run] " : ""}自然场景静态资源：R2 缺 ${missing.length} 个，补传到 ${bucket}`);
  for (const { abs, key, bytes } of missing) {
    console.log(`  ${String(bytes).padStart(9)} B  ${key}`);
    if (!dryRun) putWithWrangler(abs, key);
  }
  if (dryRun) return;

  let bad = 0;
  for (const { key, bytes } of missing) {
    const { status, length } = await remoteStatus(key);
    const ok = status === 200 && length === bytes;
    if (!ok) bad += 1;
    console.log(`  ${ok ? "✓" : "✗"} HTTP ${status} ${length}B  ${key}`);
  }
  if (bad > 0) {
    console.error(`\n${bad} 个回读不对，App 里这些场景可能无法正常显示或播放。`);
    process.exitCode = 1;
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.stack || e.message : String(e));
  process.exit(1);
});
