#!/usr/bin/env node
// 电脑手机框预览与真机同一套排版（规范 U-9，D-见 docs/DECISIONS.md「U-9 视口门禁」，做法照圣经世界 D-373）。
// 在 CSS 里拦三样会「按电脑窗口算、不按手机框算」的写法：
//   media：宽高断点 @media (max-width / min-width / max-height / min-height / orientation) → 改写 @container
//   vunit：视口单位 vh / vw / vmin / vmax（含 dvh / svh / lvh）→ 改用 cqh / cqw
//   env  ：裸 env(safe-area-inset-*) → 改用安全区令牌 var(--askbible-safe-top|bottom)
// 存量太多（2026-12-10 约 250 处），按文件登记基线，只拦「新增」：某文件某类数量比基线多就 exit 1。
// 改掉存量后跑 --update 把基线往下收（只准降，不准升；新文件基线为 0）。
// 用法：node scripts/check-viewport-css.mjs [--update] [--list]
import { readFileSync, writeFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, relative, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const BASELINE = join(ROOT, 'scripts/viewport-css-baseline.json');
const DIRS = ['app', 'components', 'kernel/src', 'lib'];
// 令牌文件本身要用 env() 定义安全区令牌
const TOKEN_FILES = new Set(['app/globals.css', 'kernel/src/tokens/native-shell-overrides.css', 'kernel/src/tokens/tokens.css']);
const RULES = {
  media: { re: /@media[^{]*\(\s*(max-width|min-width|max-height|min-height|orientation|width|height)\b/g, fix: '宽高断点请写 @container（按手机框算，不按电脑窗口算）' },
  vunit: { re: /(^|[^\w-])-?\d*\.?\d+[dsl]?v(h|w|min|max)\b/g, fix: '视口单位请用 cqh / cqw（跟手机框走）' },
  env: { re: /env\(\s*safe-area-inset/g, fix: '安全区请用令牌 var(--askbible-safe-top|bottom)' },
};

function walk(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name.startsWith('.') || name === 'dist' || name === 'dist-pack') continue;
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) walk(p, out);
    else if (name.endsWith('.css')) out.push(p);
  }
  return out;
}

const stripComments = (s) => s.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '));

function scan() {
  const counts = {};
  const hits = [];
  for (const d of DIRS) for (const f of walk(join(ROOT, d))) {
    const rel = relative(ROOT, f);
    const lines = stripComments(readFileSync(f, 'utf8')).split('\n');
    const c = { media: 0, vunit: 0, env: 0 };
    lines.forEach((line, i) => {
      for (const [k, { re }] of Object.entries(RULES)) {
        if (k === 'env' && TOKEN_FILES.has(rel)) continue;
        re.lastIndex = 0;
        const n = [...line.matchAll(re)].length;
        if (n) { c[k] += n; hits.push({ rel, line: i + 1, k, text: line.trim().slice(0, 110) }); }
      }
    });
    if (c.media || c.vunit || c.env) counts[rel] = c;
  }
  return { counts, hits };
}

const { counts, hits } = scan();
const base = existsSync(BASELINE) ? JSON.parse(readFileSync(BASELINE, 'utf8')).files : {};
const total = (o) => Object.values(o).reduce((a, c) => a + c.media + c.vunit + c.env, 0);

if (process.argv.includes('--list')) {
  for (const h of hits) console.log(`${h.rel}:${h.line} [${h.k}] ${h.text}`);
  process.exit(0);
}

if (process.argv.includes('--update')) {
  const next = {};
  for (const [rel, c] of Object.entries(counts)) {
    const b = base[rel] ?? (existsSync(BASELINE) ? { media: 0, vunit: 0, env: 0 } : c);
    const m = { media: Math.min(c.media, b.media), vunit: Math.min(c.vunit, b.vunit), env: Math.min(c.env, b.env) };
    if (m.media || m.vunit || m.env) next[rel] = m;
  }
  const sorted = Object.fromEntries(Object.entries(next).sort(([a], [b]) => a.localeCompare(b)));
  writeFileSync(BASELINE, JSON.stringify({
    _note: 'U-9 存量基线（scripts/check-viewport-css.mjs）：只准往下收。新文件一律 0。改掉存量后跑 --update。',
    total: total(sorted),
    files: sorted,
  }, null, 1) + '\n');
  console.log(`[视口] 基线已更新：${total(base)} → ${total(sorted)} 处`);
  process.exit(0);
}

const errors = [];
let improved = 0;
for (const [rel, c] of Object.entries(counts)) {
  const b = base[rel] ?? { media: 0, vunit: 0, env: 0 };
  for (const k of Object.keys(RULES)) {
    if (c[k] > b[k]) {
      const where = hits.filter((h) => h.rel === rel && h.k === k).map((h) => `    ${h.rel}:${h.line}  ${h.text}`).join('\n');
      errors.push(`${rel} 新增 ${c[k] - b[k]} 处 ${k}（基线 ${b[k]}，现在 ${c[k]}）——${RULES[k].fix}\n${where}`);
    } else if (c[k] < b[k]) improved += b[k] - c[k];
  }
}
for (const [rel, b] of Object.entries(base)) if (!counts[rel]) improved += b.media + b.vunit + b.env;

if (errors.length) {
  console.error('❌ [U-9 视口] CSS 里新写了按电脑窗口算的排版，手机框预览会和真机对不上：');
  for (const e of errors) console.error('  ' + e);
  console.error('  见 _shared-standards/ui-and-i18n.md U-9；确实只给电脑宽屏用的，先找 JOSHUA 定再改基线。');
  process.exit(1);
}
console.log(`[视口] U-9 通过：存量 ${total(counts)} 处（基线 ${total(base)}）${improved ? `，比基线少 ${improved} 处，可跑 --update 收紧基线` : ''}`);
