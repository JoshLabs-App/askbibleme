#!/usr/bin/env node
// 查重门禁：防「另造轮子」（JOSHUA 准则 A / A+，D-325）。用现成开源工具 jscpd 扫网页、内核、Worker、iOS、安卓代码。
// 已有重复记在 scripts/dupes-baseline.json，只拦「新增」或「变多」的重复；修掉的自动提示收紧基线。
// 用法：
//   node scripts/check-dupes.mjs              检查（不过 exit 1）
//   node scripts/check-dupes.mjs --tighten    把基线里已消失 / 变少的项收紧（只减不增，随时可用）
//   node scripts/check-dupes.mjs --allow "<文件A ⇄ 文件B>" --reason "为什么不该合并"   确属不该合并时登记（汇报里必须列出）
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const BASE_PATH = join(ROOT, 'scripts/dupes-baseline.json');
const DIRS = ['components', 'lib', 'kernel/src', 'app', 'workers', 'apps/askbible-ios', 'apps/askbible-android/app/src/main/java', 'apps/askbible-android/core/src'];
const FORMATS = 'typescript,tsx,javascript,css,swift,kotlin';
const MIN_TOKENS = 80;     // 约 10 行以上的整段相同才算
const SLACK_LINES = 5;     // 同一对文件重复行数允许的小幅波动
const argv = process.argv.slice(2);
const arg = (k) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : undefined; };

const base = existsSync(BASE_PATH) ? JSON.parse(readFileSync(BASE_PATH, 'utf8')) : { pairs: {}, allow: {} };

function scan() {
  const out = mkdtempSync(join(tmpdir(), 'askbible-dupes-'));
  try {
    const bin = join(ROOT, 'node_modules/.bin/jscpd');
    execFileSync(bin, [...DIRS.filter((d) => existsSync(join(ROOT, d))), '--format', FORMATS, '--min-tokens', String(MIN_TOKENS),
      '--ignore', '**/node_modules/**,**/dist*/**,**/build/**,**/app-pack/**,**/app-pack.bundle/**,**/*.d.ts,**/generated/**,**/*.generated.*',
      '--reporters', 'json', '--output', out, '--silent', '--exitCode', '0'], { cwd: ROOT, stdio: ['ignore', 'ignore', 'pipe'] });
    const r = JSON.parse(readFileSync(join(out, 'jscpd-report.json'), 'utf8'));
    const pairs = {};
    const where = {};
    for (const d of r.duplicates) {
      const [a, b] = [d.firstFile, d.secondFile].sort((x, y) => x.name.localeCompare(y.name));
      const key = `${a.name} ⇄ ${b.name}`;
      pairs[key] = (pairs[key] ?? 0) + d.lines;
      (where[key] ??= []).push(`${a.name}:${a.start}-${a.end} = ${b.name}:${b.start}-${b.end}`);
    }
    return { pairs, where, total: r.statistics.total };
  } finally { rmSync(out, { recursive: true, force: true }); }
}

const { pairs, where, total } = scan();

if (argv.includes('--allow')) {
  const key = arg('--allow'); const reason = (arg('--reason') || '').trim();
  if (!key || !reason) { console.error('用法：--allow "<文件A ⇄ 文件B>" --reason "为什么不该合并"'); process.exit(2); }
  base.allow[key] = { reason, date: new Date().toLocaleDateString('sv-SE'), lines: pairs[key] ?? 0 };
  writeFileSync(BASE_PATH, JSON.stringify(base, null, 2) + '\n');
  console.log(`已登记允许重复：${key}（${reason}）`);
  process.exit(0);
}

if (argv.includes('--tighten') || argv.includes('--init')) {
  const next = {};
  for (const [k, v] of Object.entries(argv.includes('--init') ? pairs : base.pairs)) {
    const now = pairs[k] ?? 0;
    if (now > 0) next[k] = argv.includes('--init') ? v : Math.min(v, now);
  }
  base.pairs = Object.fromEntries(Object.entries(next).sort());
  base.updated = new Date().toLocaleDateString('sv-SE');
  writeFileSync(BASE_PATH, JSON.stringify(base, null, 2) + '\n');
  console.log(`基线已${argv.includes('--init') ? '建立' : '收紧'}：${Object.keys(base.pairs).length} 对文件`);
  process.exit(0);
}

const bad = [];
let shrunk = 0;
for (const [k, lines] of Object.entries(pairs)) {
  if (base.allow?.[k]) continue;
  const was = base.pairs[k];
  if (was === undefined) bad.push({ k, msg: `新增重复 ${lines} 行` });
  else if (lines > was + SLACK_LINES) bad.push({ k, msg: `重复从 ${was} 行增加到 ${lines} 行` });
}
for (const [k, was] of Object.entries(base.pairs)) if ((pairs[k] ?? 0) < was) shrunk++;

const summary = `${total.clones} 处 / ${total.duplicatedLines} 行（占 ${total.percentage}%）`;
if (!bad.length) {
  console.log(`[查重] 通过：全库重复 ${summary}，没有新增${shrunk ? `；${shrunk} 对已变少，可跑 --tighten 收紧基线` : ''}`);
  process.exit(0);
}
console.log(`[查重] 拦下：发现新的重复代码（全库 ${summary}）`);
for (const { k, msg } of bad) {
  console.log(`  × ${k}：${msg}`);
  for (const w of (where[k] ?? []).slice(0, 3)) console.log(`      ${w}`);
}
console.log(`
处理（docs/perf/README.md「发布前门禁」第 5 关）：
  默认：把重复的那段抽成一个共用组件 / 函数，两处都调用它（准则 A+，先搜现成组件再写）。
  确属不该合并（如中英两份数据、生成文件）：node scripts/check-dupes.mjs --allow "<上面那对文件>" --reason "理由"，并在汇报里列给 JOSHUA。`);
process.exit(1);
