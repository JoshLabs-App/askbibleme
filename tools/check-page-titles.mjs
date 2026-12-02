#!/usr/bin/env node
/**
 * 页面标题门禁（D-270）：<h1> 只准挂 .ab-page-title / .ab-doc-title 或既有语义类，
 * 不准在 h1 上写死字号（text-[NNpx] / text-[clamp(...)] / text-xl 等）或颜色（text-[#..] / rgba）。
 * 存量例外冻结在 FROZEN，只减不增。
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const SCAN = ["components", "app", "kernel/src"];
const FROZEN = new Set([
  "components/bible/ReadPlanDevotional.tsx",
  "components/install/AppDownloadClient.tsx",
  "components/install/AppInstallGuidePage.tsx",
  "components/pwa/OfflinePageClient.tsx",
  "components/legacy/LegacyArticleMarkdown.tsx",
  "app/app/page.tsx",
  "app/error.tsx",
  "app/not-found.tsx",
  "app/(app-shell)/(narrow-parchment)/joshmoney/privacy/page.tsx",
]);
const BAD =
  /<h1\b[^>]*(?:className=\{?["'`][^"'`]*(?:text-\[(?:\d|#|rgba|clamp)|text-(?:xs|sm|base|lg|xl|[2-9]xl)\b)|style=\{\{[^}]*(?:fontSize|color))/;

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (name === "node_modules" || name.startsWith(".") || name === "dist" || name === "generated") continue;
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) walk(p, out);
    else if (/\.tsx$/.test(name) && !/\.test\.tsx$/.test(name)) out.push(p);
  }
  return out;
}

const hits = [];
for (const d of SCAN) {
  for (const f of walk(join(root, d))) {
    const rel = relative(root, f);
    if (FROZEN.has(rel) || rel.includes("DesignReference")) continue;
    const lines = readFileSync(f, "utf8").split("\n");
    lines.forEach((line, i) => {
      if (BAD.test(line)) hits.push(`${rel}:${i + 1}`);
    });
  }
}
if (hits.length) {
  console.error("❌ 页面标题门禁：以下 <h1> 写死了字号或颜色，请改用 .ab-page-title / .ab-doc-title（kernel/src/tokens/page-titles.css）：");
  for (const h of hits) console.error("   " + h);
  process.exit(1);
}
console.log(`✅ 页面标题门禁通过（存量冻结 ${FROZEN.size} 个文件）`);
