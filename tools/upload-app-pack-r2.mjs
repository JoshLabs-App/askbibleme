#!/usr/bin/env node
/**
 * 将 kernel/dist-pack/ 极速增量原子上传至 Cloudflare R2 (askbible-media/v3/app-pack/)：
 * - 先拉取线上 v3/app-pack/pack-manifest.json，对 size + sha256 一致的文件 0ms 跳过；
 * - 8 路并发上传变更文件，最后原子写入 pack-manifest.json，确保客户端绝不会拉到半截清单。
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DIST_DIR = path.join(ROOT, "kernel", "dist-pack");
const ACCOUNT_ID = process.env.CLOUDFLARE_ACCOUNT_ID || "652050e08d4a384c7cbe975ea02fb52c";
const BUCKET = "askbible-media";
const REMOTE_MANIFEST_URL = "https://media.askbible.me/v3/app-pack/pack-manifest.json";
const CONCURRENCY = 8;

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

async function fetchRemoteFilesMap() {
  try {
    const res = await fetch(`${REMOTE_MANIFEST_URL}?t=${Date.now()}`, { cache: "no-store" });
    if (!res.ok) return {};
    const doc = await res.json();
    return doc?.files && typeof doc.files === "object" ? doc.files : {};
  } catch {
    return {};
  }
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

async function main() {
  const token = resolveToken();
  if (!token) {
    console.warn("[upload-app-pack-r2] 未检测到 CLOUDFLARE_API_TOKEN，跳过 R2 上传");
    return;
  }
  const localManifestRaw = fs.readFileSync(path.join(DIST_DIR, "pack-manifest.json"));
  const localManifest = JSON.parse(localManifestRaw.toString("utf8"));
  const localFiles = localManifest.files || {};
  const remoteFiles = await fetchRemoteFilesMap();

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

  await putR2Object(token, "v3/app-pack/pack-manifest.json", localManifestRaw, "application/json; charset=utf-8");
  console.log(
    `✅ R2 热更包增量上传完成: r2://${BUCKET}/v3/app-pack/ (上传 ${toUpload.length} 个变更文件 · 跳过 ${skipped} 个未变文件)`,
  );
}

main().catch((err) => {
  console.error("❌ R2 热更包上传失败:", err);
  process.exit(1);
});
