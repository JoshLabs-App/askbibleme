#!/usr/bin/env node
// 老用户升级门禁（兄弟 App 通用版，来源：听到 D-317）。
// 问题：老用户浏览器里装着 Service Worker 和旧缓存，发版后再打开，页面是新的、配置却被 SW 从缓存返回旧的（听到底栏少一格）。
// 做法：只用本项目的 SW 源文件，在 Chromium 里装好 SW 并让它缓存一遍「旧版」探针文件，然后服务器换成「新版」内容，
// 模拟老用户重新打开一次：第 1 次（或允许晚 N 次）访问每个探针，必须拿到新版内容。不需要构建产物。
//   node scripts/check-sw-upgrade.mjs --sw <SW源文件> [--sw-path /sw.js] [--scope /] --probe <路径> ... [--nav <路径> ...] [--max-stale 0]
//   --probe：页面里 fetch 的配置 / 数据文件；--nav：页面导航（HTML）。--max-stale N：允许前 N 次仍是旧的（「先出缓存、后台取新」的设计）。
// 找不到 playwright-core 或 Chromium 时跳过并提示（不挡发布）。
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const args = process.argv.slice(2);
const opt = (k, d) => {
  const i = args.indexOf(k);
  return i >= 0 ? args[i + 1] : d;
};
const many = (k) => args.flatMap((a, i) => (a === k ? [args[i + 1]] : []));
const swFile = opt('--sw');
const swPath = opt('--sw-path', '/sw.js');
const scope = opt('--scope', '/');
const probes = many('--probe');
const navs = many('--nav');
const maxStale = Number(opt('--max-stale', '0'));
if (!swFile || !fs.existsSync(swFile) || (!probes.length && !navs.length)) {
  console.error('用法：node scripts/check-sw-upgrade.mjs --sw <SW源文件> --probe <路径> ... [--nav <路径>]');
  process.exit(2);
}

const home = os.homedir();
function findPlaywright() {
  const c = [path.resolve('node_modules/playwright-core')];
  const npx = path.join(home, '.npm/_npx');
  if (fs.existsSync(npx)) for (const d of fs.readdirSync(npx)) c.push(path.join(npx, d, 'node_modules/playwright-core'));
  return c.find((d) => fs.existsSync(path.join(d, 'index.mjs')));
}
function findChromium() {
  const c = path.join(home, 'Library/Caches/ms-playwright');
  if (!fs.existsSync(c)) return undefined;
  for (const d of fs.readdirSync(c).filter((x) => x.startsWith('chromium-')).sort().reverse()) {
    const exe = path.join(c, d, 'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing');
    if (fs.existsSync(exe)) return exe;
  }
  return undefined;
}
const pw = findPlaywright();
const chrome = findChromium();
if (!pw || !chrome) {
  console.warn('[check:upgrade] 跳过：本机没有 playwright-core 或 Chromium（npx playwright-core install chromium）');
  process.exit(0);
}

const MIME = { html: 'text/html; charset=utf-8', js: 'text/javascript', json: 'application/json', css: 'text/css', webmanifest: 'application/manifest+json' };
const PROBE_PAGE = `${scope.replace(/\/$/, '')}/__sw-upgrade-probe__.html`;
let version = 1;
const body = (p, v) => {
  const ext = p.split('?')[0].split('.').pop();
  if (ext === 'json' || ext === 'webmanifest') return JSON.stringify({ probe: p, version: v });
  if (ext === 'js') return `/* probe ${p} v${v} */`;
  return `<!doctype html><meta charset="utf-8"><title>probe</title><p data-probe="${p}">v${v}</p>`;
};
const swSrc = fs.readFileSync(swFile);
const server = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  if (u.pathname === swPath) {
    res.writeHead(200, { 'Content-Type': 'text/javascript', 'Cache-Control': 'no-cache', 'Service-Worker-Allowed': '/' });
    return res.end(swSrc);
  }
  if (u.pathname === PROBE_PAGE) {
    res.writeHead(200, { 'Content-Type': MIME.html, 'Cache-Control': 'no-cache' });
    return res.end('<!doctype html><meta charset="utf-8"><title>sw probe</title>');
  }
  const last = u.pathname.split('/').pop();
  const ext = last.includes('.') ? last.split('.').pop() : '';
  const isNav = (req.headers.accept || '').includes('text/html') || !ext || ext === 'html';
  res.writeHead(200, { 'Content-Type': MIME[ext] || (isNav ? MIME.html : 'application/octet-stream'), 'Cache-Control': 'public, max-age=0, must-revalidate' });
  res.end(body(u.pathname + u.search, version));
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const BASE = `http://localhost:${server.address().port}`;

const { chromium } = await import(pathToFileURL(path.join(pw, 'index.mjs')).href);
const prof = fs.mkdtempSync(path.join(os.tmpdir(), 'sw-upgrade-'));
const ctx = await chromium.launchPersistentContext(prof, { executablePath: chrome, headless: true });
const fails = [];
try {
  const pg = await ctx.newPage();
  await pg.goto(BASE + PROBE_PAGE);
  await pg.evaluate(async ([sw, sc]) => {
    await navigator.serviceWorker.register(sw, { scope: sc });
    await navigator.serviceWorker.ready;
  }, [swPath, scope]);
  await pg.reload();
  await pg.waitForFunction(() => Boolean(navigator.serviceWorker.controller), null, { timeout: 10000 });
  const fetchText = (p) => pg.evaluate(async (u) => (await fetch(u)).text(), p);
  const navText = async (p) => {
    const r = await pg.goto(BASE + p);
    const t = r ? await r.text() : '';
    await pg.goto(BASE + PROBE_PAGE);
    return t;
  };
  // 第一步：旧版内容进 SW 缓存（老用户之前用过）
  for (const p of probes) await fetchText(p);
  for (const p of navs) await navText(p);
  await pg.waitForTimeout(800);
  // 第二步：发新版，老用户重新打开
  version = 2;
  await pg.goto(BASE + PROBE_PAGE);
  for (const [p, get] of [...probes.map((p) => [p, fetchText]), ...navs.map((p) => [p, navText])]) {
    const want = body(p, 2);
    let got = '';
    let tries = 0;
    for (; tries <= maxStale; tries++) {
      got = await get(p);
      if (got === want) break;
      await pg.waitForTimeout(800);
    }
    if (got !== want) fails.push(`${p}：重新打开后访问 ${maxStale + 1} 次仍是旧内容`);
    else console.log(`[check:upgrade] ${p} 第 ${tries + 1} 次访问拿到新版`);
  }
} catch (e) {
  fails.push(`测试出错：${e.message}`);
} finally {
  await ctx.close();
  server.close();
  fs.rmSync(prof, { recursive: true, force: true });
}
if (fails.length) {
  console.error(`[check:upgrade] 未通过：老用户会被 Service Worker 卡在旧内容（${swFile}）\n - ${fails.join('\n - ')}`);
  process.exit(1);
}
console.log(`[check:upgrade] 通过：老用户重新打开即拿到新内容（${swFile}）`);
