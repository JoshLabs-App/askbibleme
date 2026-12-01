#!/usr/bin/env node
/**
 * App 安装包与随包资源体积硬门禁（tools/check-app-size.mjs）
 * 违反任意一条直接 exit 1 阻断提交与发布，杜绝 50MB+ 肥胖安装包复发：
 * 1. Android / iOS 严禁随包内置按需扩展大库（verse-timings.sqlite / info-edition.sqlite / ust-en.sqlite / kjv.sqlite / *.mp3 / *.wav）
 * 2. Android assets 原始未压缩总预算 <= 29 MB，nature 场景资源 <= 2.5 MB
 * 3. kernel 静态包总预算 <= 4.5 MB
 * 4. Android build.gradle.kts 必须开启 R8 裁剪（isMinifyEnabled = true / isShrinkResources = true / arm64-v8a），严禁引入 material-icons-extended 或 sqlite noCompress
 * 5. .android-deploy.json 必须锁死 max_apk_mb <= 18（若磁盘存在已打出的 APK，实测体积必须 <= max_apk_mb）
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const FORBIDDEN_BUNDLED_NAMES = new Set([
  "verse-timings.sqlite",
  "info-edition.sqlite",
  "ust-en.sqlite",
  "kjv.sqlite",
]);
const FORBIDDEN_BUNDLED_EXTS = new Set([".mp3", ".wav", ".flac", ".m4a", ".ogg"]);

const MAX_ANDROID_ASSETS_RAW_MB = 29.0;
const MAX_NATURE_RAW_MB = 2.5;
const MAX_KERNEL_PACK_RAW_MB = 4.5;
const MAX_DEPLOY_APK_BUDGET_MB = 18;

function dirStats(absDir, list = []) {
  if (!fs.existsSync(absDir)) return { bytes: 0, files: list };
  let bytes = 0;
  for (const e of fs.readdirSync(absDir, { withFileTypes: true })) {
    if (e.name === ".DS_Store") continue;
    const full = path.join(absDir, e.name);
    if (e.isDirectory()) {
      bytes += dirStats(full, list).bytes;
    } else if (e.isFile()) {
      const sz = fs.statSync(full).size;
      bytes += sz;
      list.push({ full, name: e.name, bytes: sz });
    }
  }
  return { bytes, files: list };
}

const errors = [];

// 1. 扫描 Android assets 与 iOS Resources 禁入文件与原始体积
const androidAssetsDir = path.join(ROOT, "apps/askbible-android/app/src/main/assets");
const iosResDir = path.join(ROOT, "apps/askbible-ios/AskBible/Resources");

for (const [label, dir] of [
  ["Android assets", androidAssetsDir],
  ["iOS Resources", iosResDir],
]) {
  const { files } = dirStats(dir);
  for (const f of files) {
    const ext = path.extname(f.name).toLowerCase();
    if (FORBIDDEN_BUNDLED_NAMES.has(f.name)) {
      errors.push(`[${label}] 严禁随包内置按需扩展库 ${f.name}（${(f.bytes / 1048576).toFixed(2)} MB），必须走 R2 首次按需下载`);
    }
    if (FORBIDDEN_BUNDLED_EXTS.has(ext) && f.bytes > 100 * 1024) {
      errors.push(`[${label}] 严禁随包内置 >100KB 音频大文件 ${path.relative(ROOT, f.full)}（${(f.bytes / 1048576).toFixed(2)} MB）`);
    }
  }
}

const androidAssets = dirStats(androidAssetsDir);
const androidAssetsMb = androidAssets.bytes / 1048576;
if (androidAssetsMb > MAX_ANDROID_ASSETS_RAW_MB) {
  errors.push(`Android assets 原始总体积超标：${androidAssetsMb.toFixed(2)} MB > ${MAX_ANDROID_ASSETS_RAW_MB} MB`);
}

const natureStats = dirStats(path.join(androidAssetsDir, "nature"));
const natureMb = natureStats.bytes / 1048576;
if (natureMb > MAX_NATURE_RAW_MB) {
  errors.push(`Android assets/nature 体积超标：${natureMb.toFixed(2)} MB > ${MAX_NATURE_RAW_MB} MB`);
}

const kernelPack = dirStats(path.join(ROOT, "apps/askbible-android/app/src/main/assets/app-pack"));
const kernelPackMb = kernelPack.bytes / 1048576;
if (kernelPackMb > MAX_KERNEL_PACK_RAW_MB) {
  errors.push(`内置静态内核 app-pack 体积超标：${kernelPackMb.toFixed(2)} MB > ${MAX_KERNEL_PACK_RAW_MB} MB`);
}

// 2. 静态检查 Android build.gradle.kts 防膨胀配置
const gradlePath = path.join(ROOT, "apps/askbible-android/app/build.gradle.kts");
if (fs.existsSync(gradlePath)) {
  const rawGradle = fs.readFileSync(gradlePath, "utf8");
  const gradle = rawGradle.replace(/\/\/[^\n]*/g, "").replace(/\/\*[\s\S]*?\*\//g, "");
  if (!/isMinifyEnabled\s*=\s*true/.test(gradle)) {
    errors.push("build.gradle.kts 必须开启 release R8 裁剪（isMinifyEnabled = true）");
  }
  if (!/isShrinkResources\s*=\s*true/.test(gradle)) {
    errors.push("build.gradle.kts 必须开启资源裁剪（isShrinkResources = true）");
  }
  if (!/abiFilters\s*\+?=\s*"arm64-v8a"/.test(gradle)) {
    errors.push("build.gradle.kts 必须锁定单架构 abiFilters += \"arm64-v8a\"，禁止混入 x86/x86_64 冗余原生库");
  }
  if (/material-icons-extended/.test(gradle)) {
    errors.push("build.gradle.kts 严禁引入 androidx.compose.material:material-icons-extended（会导致 15MB+ DEX 膨胀）");
  }
  if (/noCompress[^\n]*sqlite/i.test(gradle)) {
    errors.push("build.gradle.kts 严禁对 sqlite 设置 noCompress（会导致 20MB+ 未压缩体积膨胀）");
  }
}

// 3. 检查 .android-deploy.json 与实际编译出的 APK 大小上限
const deployCfgPath = path.join(ROOT, ".android-deploy.json");
if (fs.existsSync(deployCfgPath)) {
  const cfg = JSON.parse(fs.readFileSync(deployCfgPath, "utf8"));
  const maxApkMb = Number(cfg.max_apk_mb || 0);
  if (!maxApkMb || maxApkMb > MAX_DEPLOY_APK_BUDGET_MB) {
    errors.push(`.android-deploy.json 必须显式配置 max_apk_mb <= ${MAX_DEPLOY_APK_BUDGET_MB}（当前：${cfg.max_apk_mb ?? "未设置"}）`);
  }
  const builtApk = path.join(ROOT, "apps/askbible-android", cfg.apk_rel_path || "app/build/outputs/apk/web/app-web.apk");
  if (fs.existsSync(builtApk)) {
    const apkMb = fs.statSync(builtApk).size / 1048576;
    if (apkMb > maxApkMb) {
      errors.push(`实测编译 APK 体积超标：${apkMb.toFixed(2)} MB > 上限 ${maxApkMb} MB`);
    }
  }
}

if (errors.length > 0) {
  console.error("❌ [check-app-size] 安装包体积硬门禁未通过：");
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}

console.log(
  `✅ 安装包体积硬门禁通过 (Android assets=${androidAssetsMb.toFixed(1)}/${MAX_ANDROID_ASSETS_RAW_MB}MB · nature=${natureMb.toFixed(2)}/${MAX_NATURE_RAW_MB}MB · app-pack=${kernelPackMb.toFixed(2)}/${MAX_KERNEL_PACK_RAW_MB}MB · APK上限<=${MAX_DEPLOY_APK_BUDGET_MB}MB)`,
);
