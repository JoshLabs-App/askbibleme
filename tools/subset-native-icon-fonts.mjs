#!/usr/bin/env node
/**
 * 无损子集化双端原生图标字体（MaterialIcons.ttf / MaterialCommunityIcons.ttf）：
 * - 扫描 iOS (.swift) 与 Android (.kt) 源码中实际使用的全部 PUA 码位；
 * - 用 hb-subset 仅保留使用到的码位并保留完整 name 表（确保 CTFontManager 与 Android Typeface 零改动兼容）；
 * - 用 hb-shape 逐一校验所有码位在双端字体中均存在非 .notdef 字形，并保持双端字节一致。
 *
 * 用法：
 *   node tools/subset-native-icon-fonts.mjs           # 子集化并同步至 iOS / Android
 *   node tools/subset-native-icon-fonts.mjs --check   # 仅校验双端字体覆盖全部源码码位且字节一致
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SCAN_DIRS = [
  { dir: path.join(ROOT, "apps/askbible-ios/AskBible"), ext: ".swift" },
  { dir: path.join(ROOT, "apps/askbible-android/app/src/main/java"), ext: ".kt" },
  { dir: path.join(ROOT, "apps/askbible-android/core/src/main/kotlin"), ext: ".kt" },
];

const FONT_TARGETS = [
  {
    name: "MaterialIcons.ttf",
    range: [0xe000, 0xf8ff],
    iosPath: path.join(ROOT, "apps/askbible-ios/AskBible/Resources/Fonts/MaterialIcons.ttf"),
    androidPath: path.join(ROOT, "apps/askbible-android/app/src/main/assets/fonts/MaterialIcons.ttf"),
    fallbackSource: null,
  },
  {
    name: "MaterialCommunityIcons.ttf",
    range: [0xf0000, 0xfffff],
    iosPath: path.join(ROOT, "apps/askbible-ios/AskBible/Resources/Fonts/MaterialCommunityIcons.ttf"),
    androidPath: path.join(ROOT, "apps/askbible-android/app/src/main/assets/fonts/MaterialCommunityIcons.ttf"),
    fallbackSource: path.join(ROOT, "node_modules/@mdi/font/fonts/materialdesignicons-webfont.ttf"),
  },
];

function findBin(name) {
  for (const cand of [`/opt/homebrew/bin/${name}`, `/usr/local/bin/${name}`, name]) {
    try {
      execFileSync(cand, ["--version"], { stdio: "ignore" });
      return cand;
    } catch {
      // Try next candidate
    }
  }
  return null;
}

function walkFiles(dir, ext, out = []) {
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkFiles(full, ext, out);
    else if (entry.isFile() && entry.name.endsWith(ext)) out.push(full);
  }
  return out;
}

function collectCodepoints() {
  const mi = new Set();
  const mci = new Set();

  const record = (cp) => {
    if (cp >= 0xe000 && cp <= 0xf8ff) mi.add(cp);
    else if (cp >= 0xf0000 && cp <= 0xfffff) mci.add(cp);
  };

  for (const { dir, ext } of SCAN_DIRS) {
    for (const file of walkFiles(dir, ext)) {
      const src = readFileSync(file, "utf8");
      // Swift \u{xxxx}
      for (const m of src.matchAll(/\\u\{([0-9a-fA-F]+)\}/g)) {
        record(Number.parseInt(m[1], 16));
      }
      // Kotlin surrogate pair \uD8xx\uDCxx
      for (const m of src.matchAll(/\\u([dD][89abAB][0-9a-fA-F]{2})\\u([dD][c-fC-F][0-9a-fA-F]{2})/g)) {
        const hi = Number.parseInt(m[1], 16);
        const lo = Number.parseInt(m[2], 16);
        record(0x10000 + ((hi - 0xd800) << 10) + (lo - 0xdc00));
      }
      // Kotlin BMP \uXXXX
      for (const m of src.matchAll(/\\u([0-9a-fA-F]{4})/g)) {
        record(Number.parseInt(m[1], 16));
      }
      // Raw UTF-8 PUA characters in source
      for (const ch of src) {
        record(ch.codePointAt(0));
      }
    }
  }

  return {
    "MaterialIcons.ttf": [...mi].sort((a, b) => a - b),
    "MaterialCommunityIcons.ttf": [...mci].sort((a, b) => a - b),
  };
}

function hasAllGlyphs(hbShape, fontPath, codepoints) {
  const missing = [];
  for (const cp of codepoints) {
    const hex = cp.toString(16).toUpperCase();
    const out = execFileSync(hbShape, ["--no-glyph-names", "--output-format=json", fontPath, "-u", hex], {
      encoding: "utf8",
    });
    const parsed = JSON.parse(out);
    if (!Array.isArray(parsed) || parsed.length === 0 || Number(parsed[0].g) === 0) {
      missing.push(`U+${hex}`);
    }
  }
  return missing;
}

function main() {
  const checkOnly = process.argv.includes("--check");
  const hbSubset = findBin("hb-subset");
  const hbShape = findBin("hb-shape");
  if (!hbShape || (!checkOnly && !hbSubset)) {
    console.error("❌ 缺少 hb-subset / hb-shape（可通过 brew install harfbuzz 安装）");
    process.exit(1);
  }

  const codepointsByFont = collectCodepoints();

  if (checkOnly) {
    for (const target of FONT_TARGETS) {
      const cps = codepointsByFont[target.name];
      if (!existsSync(target.iosPath) || !existsSync(target.androidPath)) {
        console.error(`❌ 缺少字体文件: ${target.name}`);
        process.exit(1);
      }
      const iosBuf = readFileSync(target.iosPath);
      const androidBuf = readFileSync(target.androidPath);
      if (!iosBuf.equals(androidBuf)) {
        console.error(`❌ 双端 ${target.name} 字节不一致，请重跑 node tools/subset-native-icon-fonts.mjs`);
        process.exit(1);
      }
      const missing = hasAllGlyphs(hbShape, target.iosPath, cps);
      if (missing.length > 0) {
        console.error(`❌ ${target.name} 缺少源码用到的图标码位: ${missing.join(", ")}`);
        process.exit(1);
      }
      console.log(`✅ [check] ${target.name}: ${(iosBuf.length / 1024).toFixed(1)} KB, ${cps.length} 个图标码位全覆盖`);
    }
    return;
  }

  const tmpDir = mkdtempSync(path.join(tmpdir(), "askbible-font-subset-"));
  try {
    for (const target of FONT_TARGETS) {
      const cps = codepointsByFont[target.name];
      const beforeBytes = statSync(target.iosPath).size;
      const candidates = [target.iosPath, target.androidPath];
      if (target.fallbackSource && existsSync(target.fallbackSource)) {
        candidates.push(target.fallbackSource);
      }
      const sourcePath = candidates.find((p) => existsSync(p) && hasAllGlyphs(hbShape, p, cps).length === 0);
      if (!sourcePath) {
        const missing = hasAllGlyphs(hbShape, target.iosPath, cps);
        throw new Error(`${target.name} 在现有源字体中找不到码位: ${missing.join(", ")}`);
      }

      const outTmp = path.join(tmpDir, target.name);
      const unicodesArg = cps.map((cp) => `U+${cp.toString(16).toUpperCase()}`).join(",");
      execFileSync(hbSubset, [
        sourcePath,
        `--unicodes=${unicodesArg}`,
        "--name-IDs=*",
        `--output-file=${outTmp}`,
      ]);

      const missingAfter = hasAllGlyphs(hbShape, outTmp, cps);
      if (missingAfter.length > 0) {
        throw new Error(`${target.name} 子集化后校验缺字: ${missingAfter.join(", ")}`);
      }

      const outBuf = readFileSync(outTmp);
      writeFileSync(target.iosPath, outBuf);
      writeFileSync(target.androidPath, outBuf);
      console.log(
        `✅ ${target.name}: ${(beforeBytes / 1024).toFixed(1)} KB -> ${(outBuf.length / 1024).toFixed(1)} KB（${cps.length} 个码位，已同步双端）`,
      );
    }
  } finally {
    rmSync(tmpDir, { recursive: true, force: true });
  }
}

main();
