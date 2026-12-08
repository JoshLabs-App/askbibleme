#!/usr/bin/env node
// 模块边界 + 文件体积门禁（零依赖）。规则见 docs/OWNERSHIP.md。
// 已有违规记在 scripts/boundaries-baseline.json，只拦「新增」违规；修掉的会提示从基线删除。
// 用法：node scripts/check-boundaries.mjs           检查
//       node scripts/check-boundaries.mjs --update  把当前违规写成新基线（只在确认后用）
import { readFileSync, writeFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, relative, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const baselinePath = join(root, 'scripts/boundaries-baseline.json');
const MAX_LINES = 800;
const SCAN = ['app', 'components', 'hooks', 'lib', 'store', 'kernel/src', 'workers', 'middleware.ts'];
const SKIP = /(^|\/)(node_modules|\.next|dist|dist-pack|generated|__tests__)(\/|$)|\.test\.|\.d\.ts$/;
const EXT = /\.(ts|tsx|mjs|js)$/;

// [来源目录前缀, 禁止引用的目标前缀, 说明]
const RULES = [
  ['lib/', ['components/', 'app/', 'hooks/', 'store/'], 'lib 只放纯逻辑，不得反向依赖界面层'],
  ['hooks/', ['app/'], 'hooks 不得依赖路由页面'],
  ['components/', ['app/'], '组件不得依赖路由页面'],
  ['store/', ['components/', 'app/'], 'store 不得依赖界面层'],
  ['workers/', ['components/', 'app/', 'hooks/', 'store/', 'kernel/'], 'Worker 不得引用前端代码'],
  ['kernel/src/', ['app/'], '内核不得引用 Next 路由页面'],
];

function walk(p, out) {
  const abs = join(root, p);
  if (!existsSync(abs) || SKIP.test(p)) return;
  const st = statSync(abs);
  if (st.isFile()) { if (EXT.test(p)) out.push(p); return; }
  for (const n of readdirSync(abs)) walk(p === '' ? n : `${p}/${n}`, out);
}

function resolveSpec(from, spec) {
  if (spec.startsWith('@/')) return spec.slice(2);
  if (spec.startsWith('.')) return relative(root, resolve(root, dirname(from), spec));
  return null; // 第三方包
}

const files = [];
for (const s of SCAN) walk(s, files);

const violations = [];
const importRe = /(?:import|export)\s[^'"]*?from\s*['"]([^'"]+)['"]|import\(\s*['"]([^'"]+)['"]\s*\)|require\(\s*['"]([^'"]+)['"]\s*\)/g;
for (const f of files) {
  const src = readFileSync(join(root, f), 'utf8');
  const n = src.split('\n').length;
  if (n > MAX_LINES) violations.push(`size ${f}`);
  const rule = RULES.find(([pre]) => f.startsWith(pre));
  if (!rule) continue;
  for (const m of src.matchAll(importRe)) {
    const target = resolveSpec(f, m[1] || m[2] || m[3]);
    if (target && rule[1].some((t) => target.startsWith(t))) violations.push(`import ${f} -> ${target}`);
  }
}

// AI 每次开工必读的文档有体积上限（棘轮：只准往下调，见 docs/README.md「体积上限」）
const DOC_LIMITS = { 'CLAUDE.md': 3, 'AGENTS.md': 26, 'docs/HANDOFF.md': 24, 'docs/OWNERSHIP.md': 8, 'docs/README.md': 8, 'docs/DECISIONS.md': 90, 'docs/OPEN-ITEMS.md': 80, 'docs/CODE_MAP.md': 30 };
const docOver = Object.entries(DOC_LIMITS).flatMap(([f, kb]) => {
  const p = join(root, f);
  const size = existsSync(p) ? readFileSync(p).length / 1024 : 0;
  return size > kb ? [`${f} ${size.toFixed(1)}KB > ${kb}KB：把旧内容挪进 docs/archive/ 再提交`] : [];
});
if (docOver.length) {
  console.error('check-boundaries: 文档超体积上限\n  ' + docOver.join('\n  '));
  process.exit(1);
}

const uniq = [...new Set(violations)].sort();
if (process.argv.includes('--update')) {
  writeFileSync(baselinePath, JSON.stringify(uniq, null, 2) + '\n');
  console.log(`[boundaries] 基线已更新：${uniq.length} 条`);
  process.exit(0);
}
const base = new Set(existsSync(baselinePath) ? JSON.parse(readFileSync(baselinePath, 'utf8')) : []);
const added = uniq.filter((v) => !base.has(v));
const fixed = [...base].filter((v) => !uniq.includes(v));
if (fixed.length) console.log(`[boundaries] 已修好 ${fixed.length} 条，可跑 --update 从基线移除`);
if (added.length) {
  console.error(`[boundaries] 新增 ${added.length} 条违规（规则见 docs/OWNERSHIP.md）：`);
  for (const v of added) {
    const rule = v.startsWith('size') ? `单文件超过 ${MAX_LINES} 行，请拆分` : RULES.find(([p]) => v.split(' ')[1].startsWith(p))?.[2];
    console.error(`  ${v}  —— ${rule}`);
  }
  process.exit(1);
}
console.log(`[boundaries] 通过（${files.length} 个文件，基线遗留 ${base.size - fixed.length} 条）`);
