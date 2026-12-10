#!/usr/bin/env node
// 发布前硬门禁（D-见 docs/perf/README.md「发布前门禁」）：标准唯一真源 docs/perf/budgets.json。
// 四关，任一不过 exit 1，deploy-direct.sh 不上传：
//   1. 标准不许偷偷放宽（对比 origin/main，放宽必须有 relaxLog 里 JOSHUA 的原话）
//   2. 首屏体积（HTML + 首屏 JS/CSS，gzip 后）
//   3. 版面溢出（390 / 1280 宽，不许横向滚动、不许元素伸出屏幕）
//   4. 体感速度（调 scripts/speed-check.mjs，中档安卓 4G 档，取中位数）
// 用法：
//   node scripts/release-gate.mjs --base http://127.0.0.1:8799 [--repo <仓库根>] [--runs 3] [--only weight,overflow,speed]
//   node scripts/release-gate.mjs --relax <项> <新值> --quote "JOSHUA 原话"   （只在 JOSHUA 本人同意后用）
import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync, spawnSync } from 'node:child_process';
import { gzipSync } from 'node:zlib';
import { homedir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readdirSync, existsSync } from 'node:fs';

const HERE = dirname(fileURLToPath(import.meta.url));
const BUDGET_PATH = join(HERE, '../docs/perf/budgets.json');
const argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : d; };
const B = JSON.parse(readFileSync(BUDGET_PATH, 'utf8'));

// ---------- 放宽：唯一合法入口 ----------
if (argv[0] === '--relax') {
  const [, item, value] = argv;
  const quote = arg('--quote', '').trim();
  if (!item || !value || !quote) { console.error('用法：--relax <项，如 speed.mid-android-4g.open.read / debt.map.open.cap> <新值> --quote "JOSHUA 原话"'); process.exit(2); }
  const keys = item.split('.');
  // 速度项名本身带点（open.read），按已知前缀拆
  const path = item.startsWith('speed.') ? ['speed', keys[1], keys.slice(2).join('.')]
    : item.startsWith('debt.') ? ['debt', keys.slice(1, -1).join('.'), keys.at(-1)] : keys;
  let o = B; for (const k of path.slice(0, -1)) o = o?.[k];
  const last = path.at(-1);
  if (!o || typeof o[last] !== 'number') { console.error(`没有这个数值项：${item}`); process.exit(2); }
  const from = o[last]; o[last] = Number(value);
  B.relaxLog.push({ item, from, to: Number(value), date: new Date().toLocaleDateString('sv-SE'), quote });
  writeFileSync(BUDGET_PATH, JSON.stringify(B, null, 2) + '\n');
  console.log(`已放宽 ${item}：${from} → ${value}（记入 relaxLog）。另在 docs/DECISIONS.md 记一条。`);
  process.exit(0);
}

const BASE = (arg('--base', '') || '').replace(/\/$/, '');
const REPO = arg('--repo', join(HERE, '..'));
const RUNS = arg('--runs', '3');
const ONLY = new Set((arg('--only', 'ratchet,parity,dupes,viewport,motion,weight,overflow,reading,speed')).split(','));
if (!BASE && [...ONLY].some((x) => !['ratchet', 'parity', 'dupes', 'viewport', 'motion'].includes(x))) { console.error('缺 --base'); process.exit(2); }

const fails = [];   // { kind, item, got, limit, hint }
const lines = [];
const log = (s) => { lines.push(s); console.log(s); };

// ---------- 1. 标准不许偷偷放宽 ----------
function leaves(o, pre = '') {
  const out = {};
  for (const [k, v] of Object.entries(o)) {
    if (k.startsWith('_') || k === 'relaxLog') continue;
    const p = pre ? `${pre}.${k}` : k;
    if (typeof v === 'number') out[p] = v;
    else if (Array.isArray(v)) out[p] = v;
    else if (v && typeof v === 'object') Object.assign(out, leaves(v, p));
  }
  return out;
}
if (ONLY.has('ratchet')) {
  let prev = null;
  try { prev = JSON.parse(execFileSync('git', ['-C', REPO, 'show', 'origin/main:docs/perf/budgets.json'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })); } catch { /* 首次引入 */ }
  if (prev) {
    const a = leaves(prev), b = leaves(B);
    // 新增的欠账项 = 放宽
    for (const k of Object.keys(b)) if (!(k in a) && k.startsWith('debt.') && !B.relaxLog.some((r) => r.item === k && r.quote)) {
      fails.push({ kind: '标准', item: k, got: JSON.stringify(b[k]), limit: '无', hint: '新增欠账须 JOSHUA 同意，用 --relax 记录' });
    }
    for (const [k, old] of Object.entries(a)) {
      const now = b[k];
      // 数值变大 = 放宽；列表少了路由 / 宽度 = 放宽
      const relaxed = Array.isArray(old) ? !Array.isArray(now) || old.some((x) => !now.includes(x)) : now === undefined || now > old;
      if (!relaxed) continue;
      const ok = B.relaxLog.some((r) => r.item === k && r.quote && (Array.isArray(old) || r.to === now));
      if (!ok) fails.push({ kind: '标准', item: k, got: JSON.stringify(now), limit: JSON.stringify(old), hint: '标准被放宽但没有 JOSHUA 的同意记录：改回原值，或请 JOSHUA 同意后用 --relax 记录' });
    }
  }
  log(`[标准] ${fails.length ? '有未经同意的放宽' : '未放宽（或只收紧）'}`);
}

// ---------- 多端一致：网页 / iOS / 安卓同一份真源 ----------
if (ONLY.has('parity')) {
  const CHECKS = [
    ['check:contracts', '三端桥接接口与热更协议'],
    ['check:book-catalog', '66 卷目录与分组'],
    ['check:endpoints', '接口地址清单'],
    ['check:web-pack', '离线胶囊三端同版'],
  ];
  for (const [script, label] of CHECKS) {
    const r = spawnSync('npm', ['run', '-s', script], { cwd: REPO, encoding: 'utf8' });
    const ok = r.status === 0;
    if (!ok) fails.push({ kind: '多端', item: label, got: '不一致', limit: '一致', hint: `跑 npm run ${script} 看详情：${((r.stdout || '') + (r.stderr || '')).trim().split('\n').slice(-2).join(' ')}` });
    log(`[多端] ${label}  ${ok ? '一致' : '不一致'}`);
  }
}

// ---------- 查重：不许另造轮子 ----------
if (ONLY.has('dupes')) {
  const r = spawnSync(process.execPath, [join(HERE, 'check-dupes.mjs')], { cwd: REPO, encoding: 'utf8' });
  const out = (r.stdout || '').trim();
  if (r.status !== 0) fails.push({ kind: '查重', item: '新增重复代码', got: '见下', limit: '不新增', hint: '\n' + out.split('\n').filter((l) => l.startsWith('  ')).join('\n') });
  log(out.split('\n')[0] || '[查重] 没有输出');
}

// ---------- U-9：电脑手机框与真机同一套排版（只拦新增，存量见 viewport-css-baseline.json） ----------
if (ONLY.has('viewport')) {
  const r = spawnSync(process.execPath, [join(HERE, 'check-viewport-css.mjs')], { cwd: REPO, encoding: 'utf8' });
  if (r.status !== 0) fails.push({ kind: '排版', item: 'U-9 新增 @media / vh / 裸 env()', got: '见下', limit: '不新增', hint: '\n' + (r.stderr || '').trim() });
  log((r.stdout || '').trim().split('\n')[0] || '[视口] 未通过');
}

// ---------- T-9：首页场景动效逐帧核对「真的在动」 ----------
if (ONLY.has('motion')) {
  const r = spawnSync(process.execPath, [join(HERE, 'check-scene-motion.mjs'), '--repo', REPO], { cwd: REPO, encoding: 'utf8', timeout: 5 * 60 * 1000 });
  if (r.status !== 0) fails.push({ kind: '动效', item: '首页场景动效', got: '有区域没在动', limit: '各区域运动覆盖达标', hint: ((r.stderr || '') + '\n' + (r.stdout || '')).trim().split('\n').slice(-6).join(' ') });
  log((r.stdout || '').trim().split('\n').at(-1) || '[动效] 未通过');
}

// ---------- 2. 首屏体积 ----------
if (ONLY.has('weight')) {
  const W = B.weightKB;
  for (const route of W.routes) {
    const res = await fetch(BASE + route);
    const html = await res.text();
    const refs = new Set();
    for (const m of html.matchAll(/<(script|link)\b[^>]*>/g)) {
      const tag = m[0];
      const src = tag.match(/\b(?:src|href)="([^"]+)"/)?.[1];
      if (!src || /^(https?:)?\/\//.test(src) && !src.startsWith(BASE)) continue;
      if (tag.startsWith('<script') && /\bsrc=/.test(tag)) refs.add(src);
      else if (/rel="(stylesheet|modulepreload)"/.test(tag)) refs.add(src);
    }
    const kb = { html: gzipSync(html).length / 1024, js: 0, css: 0 };
    for (const r of refs) {
      const buf = Buffer.from(await (await fetch(new URL(r, BASE + '/'))).arrayBuffer());
      kb[/\.css(\?|$)/.test(r) ? 'css' : 'js'] += gzipSync(buf).length / 1024;
    }
    const bad = ['html', 'js', 'css'].filter((t) => kb[t] > W[t]);
    for (const t of bad) fails.push({ kind: '体积', item: `${route} ${t}`, got: `${kb[t].toFixed(1)}KB`, limit: `${W[t]}KB`, hint: '首屏多带了东西：改成按需 import()、拆分大依赖、图片转 WebP' });
    log(`[体积] ${route}  html ${kb.html.toFixed(1)} / js ${kb.js.toFixed(1)} / css ${kb.css.toFixed(1)} KB  ${bad.length ? '超标' : '达标'}`);
  }
}

// ---------- 3. 版面溢出 ----------
function findPlaywright() {
  const root = join(homedir(), '.npm/_npx');
  for (const d of readdirSync(root)) { const p = join(root, d, 'node_modules/playwright-core/index.mjs'); if (existsSync(p)) return p; }
  throw new Error('找不到 npx 缓存的 playwright-core：先跑 npx playwright-core --version');
}
if (ONLY.has('overflow')) {
  const { chromium } = await import(findPlaywright());
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const O = B.overflow;
  try {
    for (const width of O.widths) {
      const ctx = await browser.newContext({ viewport: { width, height: width < 768 ? 844 : 800 } });
      const page = await ctx.newPage();
      for (const route of O.routes) {
        await page.goto(BASE + route, { waitUntil: 'load', timeout: 30000 });
        await page.waitForTimeout(1500);
        const r = await page.evaluate((tol) => {
          const W = window.innerWidth;
          const scroll = document.documentElement.scrollWidth - W;
          const bad = [];
          const desc = (el) => el.tagName.toLowerCase() + (el.id ? `#${el.id}` : '') + (typeof el.className === 'string' && el.className.trim() ? '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.') : '');
          for (const el of document.body.querySelectorAll('*')) {
            const rc = el.getBoundingClientRect();
            if (!rc.width || !rc.height) continue;
            if (rc.right <= W + tol && rc.left >= -tol) continue;
            if (rc.left >= W || rc.right <= 0) continue;            // 整个在屏外 = 收起的抽屉
            const cs = getComputedStyle(el);
            if (cs.visibility === 'hidden' || +cs.opacity === 0) continue;
            let a = el.parentElement, clipped = false;
            while (a && a !== document.body) { if (getComputedStyle(a).overflowX !== 'visible') { clipped = true; break; } a = a.parentElement; }
            if (clipped) continue;                                   // 在横滑 / 裁切容器里，属有意设计
            if (bad.some((b) => b.el.contains(el))) continue;        // 只报最外层
            bad.push({ el, s: `${desc(el)} 左${Math.round(rc.left)} 右${Math.round(rc.right)}` });
            if (bad.length >= 5) break;
          }
          return { scroll, bad: bad.map((b) => b.s) };
        }, O.tolerancePx);
        const ok = r.scroll <= O.tolerancePx && r.bad.length === 0;
        if (!ok) fails.push({ kind: '溢出', item: `${width}px ${route}`, got: r.scroll > O.tolerancePx ? `横向多出 ${r.scroll}px` : '元素伸出屏幕', limit: '0', hint: r.bad.join('；') || '找最宽的固定宽度元素，改 max-width:100% / min-width:0 / 换行' });
        log(`[溢出] ${width}px ${route}  ${ok ? '达标' : `不过：${r.bad.join('；') || `横向多出 ${r.scroll}px`}`}`);
      }
      await ctx.close();
    }
  } finally { await browser.close(); }
}

// ---------- 4. WebKit 原生壳阅读主链路与几何防遮挡 ----------
if (ONLY.has('reading')) {
  const rk = spawnSync(process.execPath, [join(HERE, 'check-reading-webkit.mjs'), '--base', BASE], { encoding: 'utf8', timeout: 5 * 60 * 1000 });
  const ok = rk.status === 0;
  if (!ok) {
    const msg = ((rk.stderr || '') + '\n' + (rk.stdout || '')).trim().split('\n').slice(-8).join(' ');
    fails.push({ kind: '阅读', item: 'WebKit 原生壳阅读主链路', got: '未通过', limit: '3 视口全过', hint: msg || `跑 node scripts/check-reading-webkit.mjs --base ${BASE} 看详情` });
  }
  log(`[阅读] WebKit 原生壳 3 视口  ${ok ? '达标' : '不达标'}`);
}

// ---------- 5. 体感速度 ----------
if (ONLY.has('speed')) {
  const sc = spawnSync(process.execPath, [join(HERE, 'speed-check.mjs'), '--base', BASE, '--runs', RUNS], { encoding: 'utf8', timeout: 15 * 60 * 1000 });
  const last = (sc.stdout || '').trim().split('\n').at(-1) || '';
  let items = null; try { items = JSON.parse(last).items; } catch { /* 下面报错 */ }
  if (sc.status !== 0 || !items) {
    fails.push({ kind: '速度', item: '测速脚本', got: '没跑完', limit: '-', hint: (sc.stderr || '').trim().split('\n').slice(-8).join(' ') || '测速中途出错，多半是页面元素没出现' });
    log('[速度] 测速没跑完');
  } else {
    for (const it of items) {
      const key = it.key ?? it.name;
      const debt = B.debt?.[key];
      const limit = debt ? Math.max(debt.cap, it.limit) : it.limit;
      const ok = it.ms <= limit;
      if (!ok) fails.push({ kind: '速度', item: `${it.name}（${key}）`, got: `${it.ms}ms`, limit: `${limit}ms${debt ? '（欠账上限）' : ''}`, hint: '先查这一步多做了什么（首包、数据请求、同步计算），优化后重跑' });
      const tag = !ok ? '超时' : it.ms <= it.limit ? '达标' : `仍欠账（标准 ${it.limit}ms，暂按 ${limit}ms 放行）`;
      if (debt && it.ms <= it.limit) log(`  提示：${key} 已回到标准内，可删掉 budgets.json 里这条欠账`);
      log(`[速度] ${it.name}  中位 ${it.ms}ms / 上限 ${it.limit}ms  ${tag}`);
    }
  }
}

// ---------- 结论 ----------
if (!fails.length) { console.log('\n发布前门禁：全部通过，可以上传。'); process.exit(0); }
console.log('\n发布前门禁：拦下，不上传。');
for (const f of fails) console.log(`  × [${f.kind}] ${f.item}：实测 ${f.got}，标准 ${f.limit}。${f.hint}`);
console.log(`
下一步只有两条路（docs/perf/README.md「发布前门禁」）：
  A. 修：按上面提示优化，重跑 npm run gate -- --base <地址> 直到通过（默认走这条）。
  B. 放宽：修不动或不值得修时，把「哪项、实测多少、想放宽到多少、为什么」报给 JOSHUA，
     他同意后才跑：node scripts/release-gate.mjs --relax <项> <新值> --quote "JOSHUA 原话"
     （项名如 speed.mid-android-4g.open.read、weightKB.js；AI 不得自行放宽）`);
process.exit(1);
