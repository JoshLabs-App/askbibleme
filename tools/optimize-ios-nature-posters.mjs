#!/usr/bin/env node
/**
 * 压缩 iOS Resources/nature/ 下的 4K 自然海报至移动高清尺寸（<= 1080px / 柔焦 <= 720px），
 * 保持原文件名与 .jpg 扩展名不变（零修改 NatureScenes.swift 与 Xcode 工程）。
 *
 * 用法：
 *   node tools/optimize-ios-nature-posters.mjs
 */
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const IOS_NATURE_DIR = path.join(ROOT, "apps/askbible-ios/AskBible/Resources/nature");
const ANDROID_POSTERS_DIR = path.join(ROOT, "apps/askbible-android/app/src/main/assets/nature/posters");
const ANDROID_SOFT_DIR = path.join(ROOT, "apps/askbible-android/app/src/main/assets/nature/posters-soft");

async function main() {
  if (!existsSync(IOS_NATURE_DIR)) {
    console.log("跳过：未找到 iOS nature 目录");
    return;
  }

  const files = readdirSync(IOS_NATURE_DIR).filter((n) => /^nature-(poster|soft)-.+\.jpg$/i.test(n)).sort();
  let beforeTotal = 0;
  let afterTotal = 0;
  let updated = 0;

  for (const name of files) {
    const filePath = path.join(IOS_NATURE_DIR, name);
    const beforeSize = statSync(filePath).size;
    beforeTotal += beforeSize;

    const isSoft = name.startsWith("nature-soft-");
    const id = name.replace(/^nature-(?:poster|soft)-/i, "");
    const androidRef = path.join(isSoft ? ANDROID_SOFT_DIR : ANDROID_POSTERS_DIR, id);

    const meta = await sharp(filePath).metadata();
    const targetMaxWidth = isSoft ? 720 : 1080;
    const quality = isSoft ? 72 : 78;

    let outBuf = null;
    if (existsSync(androidRef)) {
      const refBuf = readFileSync(androidRef);
      const refMeta = await sharp(refBuf).metadata();
      if ((refMeta.width ?? 0) <= targetMaxWidth && refBuf.length < beforeSize) {
        outBuf = refBuf;
      }
    }

    if (!outBuf && (meta.width ?? 0) > targetMaxWidth) {
      const resized = await sharp(filePath)
        .rotate()
        .resize({ width: targetMaxWidth, withoutEnlargement: true })
        .jpeg({ quality, mozjpeg: true })
        .toBuffer();
      if (resized.length < beforeSize) {
        outBuf = resized;
      }
    }

    if (outBuf && outBuf.length < beforeSize) {
      writeFileSync(filePath, outBuf);
      afterTotal += outBuf.length;
      updated += 1;
      console.log(`  ${name}: ${(beforeSize / 1024).toFixed(1)} KB -> ${(outBuf.length / 1024).toFixed(1)} KB`);
    } else {
      afterTotal += beforeSize;
    }
  }

  console.log(
    `✅ iOS nature 海报优化完成: ${updated}/${files.length} 张已压缩，总计 ${(beforeTotal / 1024 / 1024).toFixed(2)} MB -> ${(afterTotal / 1024 / 1024).toFixed(2)} MB`,
  );
}

main().catch((err) => {
  console.error("❌ optimize-ios-nature-posters 失败:", err);
  process.exit(1);
});
