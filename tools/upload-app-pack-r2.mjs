#!/usr/bin/env node
/**
 * 将 kernel/dist-pack/ 极速增量原子上传至 Cloudflare R2 (askbible-media/v4/app-pack/)：
 * - 轨道隔离：
 *     --track v4         （默认）写入 v4/app-pack/（新版不死壳专用，携带 shellProtocolVersion）
 *     --track v3         已为已上架旧版手机永久冻结，必须显式附带 --unlock-legacy-v3 才允许解冻
 * - 支持两阶段灰度通道：
 *     --channel stable   （默认）写入 <track>/pack-manifest.json
 *     --channel preview  仅写入 <track>/pack-manifest-preview.json（真机先验，不波及全量）
 *     --promote-preview  零重构秒切：校验线上 pack-manifest-preview.json 并原子晋升为 pack-manifest.json
 *     --dry-run          只演练清单与差异统计，不写入 R2
 * - 先拉取线上 manifest，对 size + sha256 一致的文件 0ms 跳过；
 * - 8 路并发上传变更文件，最后原子写入目标清单，确保客户端绝不会拉到半截清单。
 */
import { SIGNED_MANIFEST_FILENAME, SIGNED_PREVIEW_MANIFEST_FILENAME, verifyEnvelope } from "./lib/pack-signing.mjs";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DIST_DIR = path.join(ROOT, "kernel", "dist-pack");
const ACCOUNT_ID = process.env.CLOUDFLARE_ACCOUNT_ID || "652050e08d4a384c7cbe975ea02fb52c";
const BUCKET = "askbible-media";
const CONCURRENCY = 8;

const argv = process.argv.slice(2);
const arg = (k, d) => {
  const i = argv.indexOf(k);
  return i >= 0 ? argv[i + 1] : d;
};
const TRACK = (arg("--track", "v4") || "v4").trim().toLowerCase();
const UNLOCK_LEGACY_V3 = argv.includes("--unlock-legacy-v3");
const CHANNEL = (arg("--channel", "stable") || "stable").trim().toLowerCase();
const PROMOTE_PREVIEW = argv.includes("--promote-preview");
const DRY_RUN = argv.includes("--dry-run");

if (TRACK !== "v4" && TRACK !== "v3") {
  console.error(`❌ 无效 --track=${TRACK}，仅支持 v4 或 v3`);
  process.exit(2);
}
if (TRACK === "v3" && !UNLOCK_LEGACY_V3) {
  console.error(
    "❌ 拒绝写入：v3/app-pack 已为已上架旧版 iOS/Android 永久冻结，严禁日常发布覆写（必须显式传递 --unlock-legacy-v3 才允许操作）。",
  );
  process.exit(2);
}
if (CHANNEL !== "stable" && CHANNEL !== "preview") {
  console.error(`❌ 无效 --channel=${CHANNEL}，仅支持 stable 或 preview`);
  process.exit(2);
}

const REMOTE_PREFIX = `${TRACK}/app-pack`;
const REMOTE_BASE = `https://media.askbible.me/${REMOTE_PREFIX}`;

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

// D-377：R2 对象原来不带 Cache-Control，Cloudflare 边缘按默认规则把 sw.js 等非哈希文件缓存几小时，
// 新包上线后 media 域名仍给旧文件、sha 不符（2026-12-12 发布后 check:pack 查实）。一律 no-transform 防改写。
function cacheControlFor(objectKey) {
  if (/pack-manifest[^/]*\.json$/.test(objectKey)) return "no-store, no-cache, must-revalidate, no-transform";
  if (/\/assets\/[^/]+-[A-Za-z0-9_-]{8,}\.[a-z0-9]+$/.test(objectKey)) return "public, max-age=31536000, immutable, no-transform";
  return "public, max-age=0, must-revalidate, no-transform";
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
          "Cache-Control": cacheControlFor(objectKey),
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
  if (
    !doc ||
    !doc.bundleId ||
    !doc.entry ||
    !doc.files ||
    !doc.files[doc.entry] ||
    !Number.isInteger(doc.shellProtocolVersion) ||
    doc.shellProtocolVersion < 1
  ) {
    throw new Error("线上 pack-manifest-preview.json 不存在、缺少 shellProtocolVersion 或格式无效，无法晋升为 stable");
  }
  const entryUrl = `${REMOTE_BASE}/${doc.entry}`;
  const head = await fetch(entryUrl, { method: "HEAD", cache: "no-store" });
  if (!head.ok) {
    throw new Error(`预览入口文件抽检失败 (${entryUrl} -> HTTP ${head.status})`);
  }
  if (DRY_RUN) {
    console.log(
      `[dry-run] 拟将 ${REMOTE_PREFIX} preview bundleId=${doc.bundleId} (${Object.keys(doc.files).length} 文件) 晋升为 stable (pack-manifest.json)`,
    );
    return;
  }
  if (!token) {
    throw new Error("缺少 CLOUDFLARE_API_TOKEN，无法写入 R2");
  }
  const raw = Buffer.from(JSON.stringify(doc, null, 2) + "\n", "utf8");
  if (TRACK === "v4") {
    // 新壳拒收比在用包更旧的清单：预览包若比线上 stable 还旧（期间 stable 发过热修），晋升了也没人装，直接拦下
    const liveRes = await fetch(`${REMOTE_BASE}/${SIGNED_MANIFEST_FILENAME}?t=${Date.now()}`, { cache: "no-store" });
    if (!liveRes.ok && liveRes.status !== 404) throw new Error(`读取线上签名清单失败 HTTP ${liveRes.status}`);
    const livePayload = liveRes.ok ? verifyEnvelope(await liveRes.json()) : null;
    if (livePayload && String(doc.builtAt) < String(JSON.parse(livePayload).builtAt)) {
      throw new Error(`预览包 builtAt=${doc.builtAt} 比线上 stable 旧，拒绝晋升`);
    }
    // O-71：签名清单原样晋升（签名覆盖的是 payload 原文，复制不改字节即仍有效）
    const signedRes = await fetch(`${REMOTE_BASE}/${SIGNED_PREVIEW_MANIFEST_FILENAME}?t=${Date.now()}`, { cache: "no-store" });
    const signedRaw = signedRes.ok ? Buffer.from(await signedRes.arrayBuffer()) : null;
    const payload = signedRaw ? verifyEnvelope(JSON.parse(signedRaw.toString("utf8"))) : null;
    if (!payload || JSON.parse(payload).bundleId !== doc.bundleId) {
      throw new Error(`线上 ${SIGNED_PREVIEW_MANIFEST_FILENAME} 缺失、验签失败或与预览清单不是同一个包，拒绝晋升`);
    }
    await putR2Object(token, `${REMOTE_PREFIX}/${SIGNED_MANIFEST_FILENAME}`, signedRaw, "application/json; charset=utf-8");
  }
  await putR2Object(token, `${REMOTE_PREFIX}/pack-manifest.json`, raw, "application/json; charset=utf-8");
  console.log(`✅ 已将 ${REMOTE_PREFIX} preview (bundleId=${doc.bundleId}) 零重构秒切为全量 stable (pack-manifest.json)`);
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
  if (!Number.isInteger(localManifest?.shellProtocolVersion) || localManifest.shellProtocolVersion < 1) {
    throw new Error(`本地 pack-manifest.json 缺少有效的 shellProtocolVersion (${localManifest?.shellProtocolVersion})`);
  }
  if (!localManifest?.entry || !localManifest?.files?.[localManifest.entry]) {
    throw new Error("本地 pack-manifest.json 缺少入口文件登记，禁止上传");
  }
  // O-71：v4 新壳只认签名清单，没签或签错的包一律不准上传
  let signedRaw = null;
  if (TRACK === "v4") {
    const signedPath = path.join(DIST_DIR, SIGNED_MANIFEST_FILENAME);
    if (!fs.existsSync(signedPath)) {
      throw new Error(`缺少 ${SIGNED_MANIFEST_FILENAME}：本机没有签名私钥（00/projects/01AskBible/pack-signing/），禁止上传未签名热更包`);
    }
    signedRaw = fs.readFileSync(signedPath);
    const payload = verifyEnvelope(JSON.parse(signedRaw.toString("utf8")));
    if (payload === null || payload !== localManifestRaw.toString("utf8")) {
      throw new Error(`${SIGNED_MANIFEST_FILENAME} 验签失败或与 pack-manifest.json 不一致，禁止上传`);
    }
    // 新壳会拒收比在用包更旧的清单（防回滚）；上传更旧的包等于白传，直接拦下——要回滚请用旧代码重新出包
    const liveRes = await fetch(`${REMOTE_BASE}/${SIGNED_MANIFEST_FILENAME}?t=${Date.now()}`, { cache: "no-store" });
    if (!liveRes.ok && liveRes.status !== 404) throw new Error(`读取线上签名清单失败 HTTP ${liveRes.status}`);
    const livePayload = liveRes.ok ? verifyEnvelope(await liveRes.json()) : null;
    const liveBuiltAt = livePayload ? JSON.parse(livePayload).builtAt : "";
    if (liveBuiltAt && String(localManifest.builtAt) < String(liveBuiltAt)) {
      throw new Error(`本地包 builtAt=${localManifest.builtAt} 比线上 ${liveBuiltAt} 旧，新壳会拒收，禁止上传`);
    }
  }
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
      `[dry-run] channel=${CHANNEL} -> ${REMOTE_PREFIX}/${manifestTarget} (bundleId=${localManifest.bundleId} · proto=${localManifest.shellProtocolVersion} · 拟上传 ${toUpload.length} · 跳过 ${skipped})`,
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
      await putR2Object(token, `${REMOTE_PREFIX}/${rel}`, buf, contentTypeFor(rel));
    }
  };
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, Math.max(1, toUpload.length)) }, worker));

  if (signedRaw) {
    const signedTarget = CHANNEL === "preview" ? SIGNED_PREVIEW_MANIFEST_FILENAME : SIGNED_MANIFEST_FILENAME;
    await putR2Object(token, `${REMOTE_PREFIX}/${signedTarget}`, signedRaw, "application/json; charset=utf-8");
  }
  await putR2Object(token, `${REMOTE_PREFIX}/${manifestTarget}`, localManifestRaw, "application/json; charset=utf-8");
  console.log(
    `✅ R2 热更包增量上传完成 (${CHANNEL}): r2://${BUCKET}/${REMOTE_PREFIX}/${manifestTarget} (上传 ${toUpload.length} 个变更文件 · 跳过 ${skipped} 个未变文件)`,
  );
}

main().catch((err) => {
  console.error("❌ R2 热更包上传失败:", err);
  process.exit(1);
});
