#!/usr/bin/env node
/**
 * 将 kernel/dist-pack/ 极速增量原子上传至 Cloudflare R2 (askbible-media/v3/app-pack/)：
 * - 支持两阶段灰度通道：
 *     --channel stable   （默认）写入 v3/app-pack/pack-manifest.json
 *     --channel preview  仅写入 v3/app-pack/pack-manifest-preview.json（真机先验，不波及全量）
 *     --promote-preview  零重构秒切：校验线上 pack-manifest-preview.json 并原子晋升为 pack-manifest.json
 *     --dry-run          只演练清单与差异统计，不写入 R2
 * - 先拉取线上 manifest，对 size + sha256 一致的文件 0ms 跳过；
 * - 8 路并发上传变更文件，最后原子写入目标清单，确保客户端绝不会拉到半截清单。
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DIST_DIR = path.join(ROOT, "kernel", "dist-pack");
const ACCOUNT_ID = process.env.CLOUDFLARE_ACCOUNT_ID || "652050e08d4a384c7cbe975ea02fb52c";
const BUCKET = "askbible-media";
const REMOTE_BASE = "https://media.askbible.me/v3/app-pack";
const CONCURRENCY = 8;

const argv = process.argv.slice(2);
const arg = (k, d) => {
  const i = argv.indexOf(k);
  return i >= 0 ? argv[i + 1] : d;
};
const CHANNEL = (arg("--channel", "stable") || "stable").trim().toLowerCase();
const PROMOTE_PREVIEW = argv.includes("--promote-preview");
const DRY_RUN = argv.includes("--dry-run");

if (CHANNEL !== "stable" && CHANNEL !== "preview") {
  console.error(`❌ 无效 --channel=${CHANNEL}，仅支持 stable 或 preview`);
  process.exit(2);
}

function resolveToken() {
  if (process.env.CLOUDFLARE_API_TOKEN) return process.env.CLOUDFLARE_API_TOKEN.trim();
  const tokenPath = path.join(os.homedir(), ".config", "cloudflare", "token");
  if (fs.existsSync(tokenPath)) {
    return fs.readFileSync(tokenPath, "utf8").trim();
  }
  return "";
}

function contentTypeFor(relPath) {
  const ext = path.extname(relPath).toLowerCase();
  if (ext === ".html") return "text/html; charset=utf-8";
  if (ext === ".js" || ext === ".mjs") return "application/javascript; charset=utf-8";
  if (ext === ".css") return "text/css; charset=utf-8";
  if (ext === ".json" || ext === ".webmanifest") return "application/json; charset=utf-8";
  if (ext === ".png") return "image/png";
  if (ext === ".jpg" || ext === ".jpeg") return "image/jpeg";
  if (ext === ".webp") return "image/webp";
  if (ext === ".svg") return "image/svg+xml";
  return "application/octet-stream";
}

async function fetchManifestDoc(filename) {
  try {
    const res = await fetch(`${REMOTE_BASE}/${filename}?t=${Date.now()}`, { cache: "no-store" });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

async function fetchRemoteFilesMap(channel) {
  const stableDoc = await fetchManifestDoc("pack-manifest.json");
  const files = { ...(stableDoc?.files && typeof stableDoc.files === "object" ? stableDoc.files : {}) };
  if (channel === "preview") {
    const previewDoc = await fetchManifestDoc("pack-manifest-preview.json");
    if (previewDoc?.files && typeof previewDoc.files === "object") {
      Object.assign(files, previewDoc.files);
    }
  }
  return files;
}

async function putR2Object(token, objectKey, buf, contentType) {
  const url = `https://api.cloudflare.com/client/v4/accounts/${ACCOUNT_ID}/r2/buckets/${BUCKET}/objects/${objectKey}`;
  for (let pass = 1; pass <= 3; pass++) {
    try {
      const res = await fetch(url, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": contentType,
        },
        body: buf,
      });
      if (res.ok) return;
      if (pass === 3) throw new Error(`HTTP ${res.status}`);
    } catch (err) {
      if (pass === 3) throw err;
      await new Promise((r) => setTimeout(r, pass * 800));
    }
  }
}

async function promotePreview(token) {
  const doc = await fetchManifestDoc("pack-manifest-preview.json");
  if (!doc || !doc.bundleId || !doc.entry || !doc.files || !doc.files[doc.entry]) {
    throw new Error("线上 pack-manifest-preview.json 不存在或格式无效，无法晋升为 stable");
  }
  const entryUrl = `${REMOTE_BASE}/${doc.entry}`;
  const head = await fetch(entryUrl, { method: "HEAD", cache: "no-store" });
  if (!head.ok) {
    throw new Error(`预览入口文件抽检失败 (${entryUrl} -> HTTP ${head.status})`);
  }
  if (DRY_RUN) {
    console.log(
      `[dry-run] 拟将 preview bundleId=${doc.bundleId} (${Object.keys(doc.files).length} 文件) 晋升为 stable (pack-manifest.json)`,
    );
    return;
  }
  if (!token) {
    throw new Error("缺少 CLOUDFLARE_API_TOKEN，无法写入 R2");
  }
  const raw = Buffer.from(JSON.stringify(doc, null, 2) + "\n", "utf8");
  await putR2Object(token, "v3/app-pack/pack-manifest.json", raw, "application/json; charset=utf-8");
  console.log(`✅ 已将 preview (bundleId=${doc.bundleId}) 零重构秒切为全量 stable (pack-manifest.json)`);
}

async function main() {
  const token = resolveToken();
  if (PROMOTE_PREVIEW) {
    await promotePreview(token);
    return;
  }

  if (!DRY_RUN && !token) {
    console.warn("[upload-app-pack-r2] 未检测到 CLOUDFLARE_API_TOKEN，跳过 R2 上传");
    return;
  }

  const localManifestRaw = fs.readFileSync(path.join(DIST_DIR, "pack-manifest.json"));
  const localManifest = JSON.parse(localManifestRaw.toString("utf8"));
  const localFiles = localManifest.files || {};
  const remoteFiles = await fetchRemoteFilesMap(CHANNEL);

  const toUpload = [];
  let skipped = 0;
  for (const [rel, meta] of Object.entries(localFiles)) {
    const r = remoteFiles[rel];
    if (r && r.size === meta.size && r.sha256 === meta.sha256) {
      skipped += 1;
    } else {
      toUpload.push(rel);
    }
  }

  const manifestTarget = CHANNEL === "preview" ? "pack-manifest-preview.json" : "pack-manifest.json";
  if (DRY_RUN) {
    console.log(
      `[dry-run] channel=${CHANNEL} -> v3/app-pack/${manifestTarget} (bundleId=${localManifest.bundleId} · 拟上传 ${toUpload.length} · 跳过 ${skipped})`,
    );
    return;
  }

  let cursor = 0;
  const worker = async () => {
    for (;;) {
      const i = cursor++;
      if (i >= toUpload.length) return;
      const rel = toUpload[i];
      const buf = fs.readFileSync(path.join(DIST_DIR, rel));
      await putR2Object(token, `v3/app-pack/${rel}`, buf, contentTypeFor(rel));
    }
  };
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, Math.max(1, toUpload.length)) }, worker));

  await putR2Object(token, `v3/app-pack/${manifestTarget}`, localManifestRaw, "application/json; charset=utf-8");
  console.log(
    `✅ R2 热更包增量上传完成 (${CHANNEL}): r2://${BUCKET}/v3/app-pack/${manifestTarget} (上传 ${toUpload.length} 个变更文件 · 跳过 ${skipped} 个未变文件)`,
  );
}

main().catch((err) => {
  console.error("❌ R2 热更包上传失败:", err);
  process.exit(1);
});
