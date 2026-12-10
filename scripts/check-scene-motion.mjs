#!/usr/bin/env node
// 首页场景动效「真的在动」门禁（规范 T-9，D-见 docs/DECISIONS.md「场景动效逐帧核对」）。
// 做法：esbuild 打包 lib/scene-fx 引擎 → 本机起临时静态服务 → 无头 Chrome 按原图比例渲染 9 个场景，
// 每个场景隔一段时间抓若干帧，逐像素比亮度差，按预设里声明的每个动效区域（流云 / 水面 / 热气 / 雨丝 / 雾）
// 算「运动覆盖率」= 区域内 2.5 秒里亮度变化超过阈值的像素占比。任一声明了的动效区域低于下限 → exit 1。
// 用法：node scripts/check-scene-motion.mjs [--repo <仓库根>] [--json] [--only snow-lake,rain-night]
// 下限在 THRESHOLDS；调低须 JOSHUA 同意并记 DECISIONS（和 budgets.json 一样只准收紧）。
import { createServer } from 'node:http';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { join, resolve, extname, dirname } from 'node:path';
import { homedir } from 'node:os';
import { fileURLToPath } from 'node:url';

const argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : d; };
const REPO = resolve(arg('--repo', join(dirname(fileURLToPath(import.meta.url)), '..')));
const JSON_OUT = argv.includes('--json');
const ONLY = arg('--only', '') ? new Set(arg('--only').split(',')) : null;

// 每类区域的最低运动覆盖率（%）：亮度差 ≥ DIFF_LEVEL（0–255）的像素占区域面积的比例。
// 2026-12-10 首次实测（最小：流云 11.8、水 29.7、热气 37、雨 10.9、雾 47）后取一半左右，留余量防误拦，又能拦住「整块没动」。
const DIFF_LEVEL = 3;
const THRESHOLDS = { sky: 5, water: 12, steam: 15, rain: 5, mist: 20 };
const FRAMES = 6;          // 抓几帧（各帧都和第一帧比）
const FRAME_GAP_MS = 500;  // 帧间隔：6 帧跨 2.5 秒
const W = 640;             // 画布按原图 16:9，归一化坐标与像素一一对应

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png' };

function findPlaywright() {
  const local = join(REPO, 'node_modules/playwright-core/index.mjs');
  if (existsSync(local)) return local;
  const root = join(homedir(), '.npm/_npx');
  for (const d of readdirSync(root)) { const p = join(root, d, 'node_modules/playwright-core/index.mjs'); if (existsSync(p)) return p; }
  throw new Error('找不到 playwright-core：先跑 npx playwright-core --version');
}

// 从预设推出每个动效的检查区域（图像归一化坐标，y 向下）
function regionsOf(p) {
  const out = [];
  if (p.sky) {
    const s = p.sky;
    out.push({ kind: 'sky', label: '流云', box: [s.xMin ?? 0, 0, s.xMax ?? 1, s.maxY], ridge: s.ridgeLine });
  }
  if (p.water) {
    const w = p.water;
    if (w.kind === 'river') { const [a, b] = w.yBand ?? [0.52, 0.86]; out.push({ kind: 'water', label: '水波', box: [0, a, 1, b] }); }
    else out.push({ kind: 'water', label: '水波', box: [0, 0, 1, 1], below: w.shoreLine ?? [[0, 0.52], [1, 0.52]] });
  }
  for (const [i, s] of (p.steam ?? []).entries()) {
    const hw = s.halfWidth * 2.05;
    out.push({ kind: 'steam', label: `热气${i + 1}`, box: [s.x - hw, s.y - s.riseHeight, s.x + hw, s.y] });
  }
  if (p.rainStreaks) out.push({ kind: 'rain', label: '雨丝', box: [0, 0, 1, 1] });
  for (const [i, m] of (p.mist ?? []).entries()) out.push({ kind: 'mist', label: `雾${i + 1}`, box: [m.xMin, m.yMin, m.xMax, m.yMax] });
  return out;
}

async function main() {
  const { build } = await import(join(REPO, 'node_modules/esbuild/lib/main.js'));
  const bundle = await build({
    stdin: { contents: `export { createSceneFxController } from './lib/scene-fx/engine.ts'; export { SCENE_FX_PRESETS } from './lib/scene-fx/presets.ts';`, resolveDir: REPO, loader: 'ts' },
    bundle: true, format: 'iife', globalName: 'SceneFx', write: false, target: 'es2020',
  });
  const js = bundle.outputFiles[0].text;
  const settings = JSON.parse(readFileSync(join(REPO, 'data/nature-settings.json'), 'utf8'));
  const scenes = settings.videos.filter((v) => v.stillSrc && v.fxPresetId && (!ONLY || ONLY.has(v.fxPresetId)));

  const html = `<!doctype html><meta charset=utf-8><body style="margin:0"><canvas id=c></canvas><script>
// 只在检查页里保留绘制缓冲，随时读得到上一帧（线上引擎不变）
const g0 = HTMLCanvasElement.prototype.getContext;
HTMLCanvasElement.prototype.getContext = function (t, o) { return g0.call(this, t, t === 'webgl' ? { ...(o || {}), preserveDrawingBuffer: true } : o); };
</script><script src="/fx.js"></script>`;
  const server = createServer((req, res) => {
    const url = decodeURIComponent(req.url.split('?')[0]);
    if (url === '/') { res.writeHead(200, { 'content-type': MIME['.html'] }); return res.end(html); }
    if (url === '/fx.js') { res.writeHead(200, { 'content-type': MIME['.js'] }); return res.end(js); }
    const f = join(REPO, 'public', url);
    if (!f.startsWith(join(REPO, 'public')) || !existsSync(f)) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'content-type': MIME[extname(f)] || 'application/octet-stream' });
    res.end(readFileSync(f));
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;

  const { chromium } = await import(findPlaywright());
  const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const results = [];
  try {
    const page = await browser.newPage({ viewport: { width: W, height: Math.round(W * 9 / 16) } });
    await page.goto(base + '/');
    for (const v of scenes) {
      const preset = await page.evaluate((id) => window.SceneFx.SCENE_FX_PRESETS[id], v.fxPresetId);
      const regions = regionsOf(preset);
      const r = await page.evaluate(async ({ src, id, regions, W, FRAMES, GAP, LEVEL }) => {
        const old = document.getElementById('c');
        const c = document.createElement('canvas');
        old.replaceWith(c); c.id = 'c';
        const H = Math.round(W * 9 / 16);
        c.width = W; c.height = H; c.style.width = W + 'px'; c.style.height = H + 'px';
        const ready = await new Promise((done) => {
          const t = setTimeout(() => done('timeout'), 15000);
          window.__ctrl?.destroy();
          window.__ctrl = window.SceneFx.createSceneFxController(c, {
            stillSrc: src, presetId: id,
            onReady: () => { clearTimeout(t); done('ok'); },
            onFallback: (why) => { clearTimeout(t); done('fallback:' + why); },
          });
        });
        if (ready !== 'ok') return { error: ready };
                const grab = () => new Promise((ok) => requestAnimationFrame(() => {
          const o = document.createElement('canvas'); o.width = W; o.height = H;
          const g = o.getContext('2d'); g.drawImage(c, 0, 0);
          const d = g.getImageData(0, 0, W, H).data;
          const l = new Float32Array(W * H);
          for (let i = 0; i < l.length; i++) l[i] = 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2];
          ok(l);
        }));
        await new Promise((ok) => setTimeout(ok, 800));
        const frames = [];
        for (let k = 0; k < FRAMES; k++) { frames.push(await grab()); await new Promise((ok) => setTimeout(ok, GAP)); }
        const mean0 = frames[0].reduce((a, b) => a + b, 0) / frames[0].length;
        // 每个像素：各帧相对第一帧的亮度差最大值（慢飘的云也能累积出来）
        const maxD = new Float32Array(W * H);
        for (let k = 1; k < FRAMES; k++) for (let i = 0; i < maxD.length; i++) { const dd = Math.abs(frames[k][i] - frames[0][i]); if (dd > maxD[i]) maxD[i] = dd; }
        const interp = (pts, x) => {
          if (x <= pts[0][0]) return pts[0][1];
          for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i]; return y0 + (y1 - y0) * (x - x0) / (x1 - x0 || 1); }
          return pts[pts.length - 1][1];
        };
        const inAny = new Uint8Array(W * H);
        const out = regions.map((rg) => {
          const [x0, y0, x1, y1] = rg.box;
          let n = 0, moving = 0;
          for (let py = Math.max(0, Math.floor(y0 * H)); py < Math.min(H, Math.ceil(y1 * H)); py++) {
            for (let px = Math.max(0, Math.floor(x0 * W)); px < Math.min(W, Math.ceil(x1 * W)); px++) {
              const x = (px + 0.5) / W, y = (py + 0.5) / H;
              if (rg.ridge && y > interp(rg.ridge, x)) continue;      // 流云只算山脊线以上
              if (rg.below && y < interp(rg.below, x)) continue;      // 湖面只算岸线以下
              const i = py * W + px; n++; inAny[i] = 1;
              if (maxD[i] >= LEVEL) moving++;
            }
          }
          return { kind: rg.kind, label: rg.label, pixels: n, coverage: n ? +(100 * moving / n).toFixed(2) : 0 };
        });
        let on = 0, onN = 0;
        for (let i = 0; i < maxD.length; i++) if (!inAny[i]) { onN++; if (maxD[i] >= LEVEL) on++; }
        return { regions: out, outside: onN ? +(100 * on / onN).toFixed(2) : 0, meanLuma: +mean0.toFixed(1) };
      }, { src: base + v.stillSrc, id: v.fxPresetId, regions, W, FRAMES, GAP: FRAME_GAP_MS, LEVEL: DIFF_LEVEL });
      results.push({ id: v.fxPresetId, ...r });
    }
  } finally {
    await browser.close();
    server.close();
  }

  const fails = [];
  for (const s of results) {
    if (s.error) { fails.push(`${s.id}：动效没起来（${s.error}）`); continue; }
    if (s.meanLuma < 2) fails.push(`${s.id}：画面全黑，底图没画出来`);
    for (const r of s.regions) {
      const min = THRESHOLDS[r.kind];
      if (r.pixels < 50) continue; // 区域太小（画面外），不判
      if (r.coverage < min) fails.push(`${s.id} ${r.label}：运动覆盖 ${r.coverage}% < ${min}%（看不出在动）`);
    }
  }
  if (JSON_OUT) console.log(JSON.stringify({ results, fails }, null, 1));
  else {
    for (const s of results) {
      if (s.error) { console.log(`[动效] ${s.id}  出错 ${s.error}`); continue; }
      console.log(`[动效] ${s.id}  ${s.regions.map((r) => `${r.label} ${r.coverage}%`).join(' · ')} · 区域外 ${s.outside}%`);
    }
  }
  if (fails.length) {
    console.error(`场景动效检查未通过（${fails.length} 处）：\n  ` + fails.join('\n  '));
    process.exit(1);
  }
  console.log(`[动效] ${results.length} 个场景全部在动（覆盖率下限 ${JSON.stringify(THRESHOLDS)}）`);
}

main().catch((e) => { console.error(e?.stack || e); process.exit(1); });
