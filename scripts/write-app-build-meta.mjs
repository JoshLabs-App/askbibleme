/**
 * 构建/开发启动前写入 `public/app-build.json`，供静态 CDN 与 `getAppBuildId()` 对齐。
 * - 正式发布使用发布脚本传入的提交 SHA，其他构建回退到部署标识或随机 UUID
 * - `--dev`：固定 `development`（与 AppUpdateNotifier 跳过逻辑一致）
 * - 同时写入 `builtAt` ISO 时间戳，用于侧栏展示版本号与构建时间
 */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, "..");
const outPath = path.join(root, "public", "app-build.json");

const isDev = process.argv.includes("--dev");

const id = isDev
  ? "development"
  : (process.env.NEXT_PUBLIC_APP_BUILD_ID?.trim() || crypto.randomUUID());
const builtAt = new Date().toISOString();
// 第几次发布（V1108 起，deploy-direct.sh 注入）
const releaseNo = Number(process.env.ASKBIBLE_RELEASE_NO) > 0 ? Number(process.env.ASKBIBLE_RELEASE_NO) : undefined;

fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, `${JSON.stringify({ id, builtAt, releaseNo })}\n`, "utf8");
const genOutPath = path.join(root, "lib", "generated", "app-build-meta.json");
fs.mkdirSync(path.dirname(genOutPath), { recursive: true });
fs.writeFileSync(genOutPath, `${JSON.stringify({ id, builtAt, releaseNo })}\n`, "utf8");
console.log(`[write-app-build-meta] wrote ${outPath} id=${id} builtAt=${builtAt}`);
