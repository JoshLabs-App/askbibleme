#!/usr/bin/env node
/**
 * 将 kernel/dist-pack/ 原子上传至 Cloudflare R2 (askbible-media/v3/app-pack/)：
 * - 先上传所有静态资源文件，最后上传 pack-manifest.json，确保客户端绝不会拉到半截未齐套清单；
 * - 每个文件支持 3 轮退避重试。
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DIST_DIR = path.join(ROOT, "kernel", "dist-pack");
const ACCOUNT_ID = process.env.CLOUDFLARE_ACCOUNT_ID || "652050e08d4a384c7cbe975ea02fb52c";
const BUCKET = "askbible-media";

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
  if (ext === ".svg") return "image/svg+xml";
  return "application/octet-stream";
}

function walkFiles(dir, cur = dir, list = []) {
  for (const e of fs.readdirSync(cur, { withFileTypes: true })) {
    if (e.name.startsWith(".")) continue;
    const full = path.join(cur, e.name);
    if (e.isDirectory()) walkFiles(dir, full, list);
    else if (e.isFile()) list.push(path.relative(dir, full).split(path.sep).join("/"));
  }
  return list;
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
      await new Promise((r) => setTimeout(r, pass * 1200));
    }
  }
}

async function main() {
  const token = resolveToken();
  if (!token) {
    console.warn("[upload-app-pack-r2] 未检测到 CLOUDFLARE_API_TOKEN，跳过 R2 上传");
    return;
  }
  const allRel = walkFiles(DIST_DIR);
  const regularFiles = allRel.filter((p) => p !== "pack-manifest.json");
  for (const rel of regularFiles) {
    const buf = fs.readFileSync(path.join(DIST_DIR, rel));
    await putR2Object(token, `v3/app-pack/${rel}`, buf, contentTypeFor(rel));
  }
  const manifestBuf = fs.readFileSync(path.join(DIST_DIR, "pack-manifest.json"));
  await putR2Object(token, "v3/app-pack/pack-manifest.json", manifestBuf, "application/json; charset=utf-8");
  console.log(`✅ R2 热更包上传完成: r2://${BUCKET}/v3/app-pack/ (${allRel.length} files)`);
}

main().catch((err) => {
  console.error("❌ R2 热更包上传失败:", err);
  process.exit(1);
});
