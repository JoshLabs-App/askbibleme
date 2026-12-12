#!/usr/bin/env node
// 热更包线上逐文件校验（兄弟 App 通用版，来源：听到 D-315 / D-318）。
// 照安卓原生壳的真实做法：取 pack-manifest，逐个下载包文件核对大小与 sha256。任何一个不符，原生壳就整包拒收、停在旧包。
// 关键：用安卓系统网络库（HttpURLConnection）的真实请求头——Accept 含 text/html 时 Cloudflare 网页分析会往 HTML 末尾插统计脚本、
// 邮箱混淆会改写 mailto，用 curl / Node 默认的 Accept: */* 测不出来（听到 2026-12-12 三星真机 logcat 查实）。
//   node scripts/check-pack-live.mjs <清单地址>[|<文件根地址>] ...
//   不给文件根地址时取清单所在目录；清单带 objectPrefix 时自动拼上；签名信封（payload 字符串）自动拆开。
//   EXPECT_BUNDLE_ID=xxx 时还要求每个清单的 bundleId 等于它。
import crypto from 'node:crypto';

const HEADERS = {
  'Cache-Control': 'no-cache',
  Accept: 'text/html, image/gif, image/jpeg, *; q=.2, */*; q=.2',
  'User-Agent': 'Dalvik/2.1.0 (Linux; U; Android 16; SM-S918W)',
};
const targets = process.argv.slice(2);
if (!targets.length) {
  console.error('用法：node scripts/check-pack-live.mjs <清单地址>[|<文件根地址>] ...');
  process.exit(2);
}
const expect = process.env.EXPECT_BUNDLE_ID || '';

async function get(url) {
  let last;
  for (let i = 0; i < 3; i++) {
    try {
      const r = await fetch(url, { headers: HEADERS, redirect: 'follow' });
      return { status: r.status, buf: Buffer.from(await r.arrayBuffer()) };
    } catch (e) {
      last = e;
    }
  }
  throw last;
}

let failed = false;
for (const t of targets) {
  const [mu, fbArg] = t.split('|');
  const fb = fbArg || mu.slice(0, mu.lastIndexOf('/') + 1);
  let m;
  try {
    const r = await get(`${mu}${mu.includes('?') ? '&' : '?'}t=${Date.now()}`);
    if (r.status !== 200) throw new Error(`HTTP ${r.status}`);
    m = JSON.parse(r.buf.toString('utf8'));
    if (typeof m.payload === 'string') m = JSON.parse(m.payload);
  } catch (e) {
    console.error(`[check:pack] ${mu} 取清单失败：${e.message}`);
    failed = true;
    continue;
  }
  if (expect && m.bundleId !== expect) {
    console.error(`[check:pack] ${mu} 线上 bundleId=${m.bundleId}，期望 ${expect}`);
    failed = true;
    continue;
  }
  const files = Array.isArray(m.files) ? m.files : Object.entries(m.files || {}).map(([p, v]) => ({ path: p, ...v }));
  const pre = String(m.objectPrefix || '').replace(/^\/+|\/+$/g, '');
  const bad = [];
  const queue = [...files];
  await Promise.all(
    Array.from({ length: 16 }, async () => {
      while (queue.length) {
        const f = queue.shift();
        const rel = f.path.split('/').map(encodeURIComponent).join('/');
        const u = `${fb}${pre ? `${pre}/` : ''}${rel}`;
        try {
          const { status, buf } = await get(u);
          const h = crypto.createHash('sha256').update(buf).digest('hex');
          if (status !== 200 || buf.length !== f.size || h !== String(f.sha256).toLowerCase()) {
            const why = [];
            if (buf.includes('cloudflareinsights')) why.push('被插入 Cloudflare 网页分析脚本');
            if (buf.includes('email-protection') || buf.includes('__cf_email__')) why.push('被邮箱混淆改写');
            bad.push(`${f.path}（HTTP ${status}，${buf.length}/${f.size} 字节${why.length ? `，${why.join('、')}` : ''}）`);
          }
        } catch (e) {
          bad.push(`${f.path}（${e.message}）`);
        }
      }
    }),
  );
  if (bad.length) {
    console.error(`[check:pack] ${mu} ${m.bundleId} 有 ${bad.length}/${files.length} 个文件与清单不符，安卓壳会整包拒收：\n - ${bad.slice(0, 20).join('\n - ')}`);
    failed = true;
  } else console.log(`[check:pack] ${mu} ${m.bundleId} 全部 ${files.length} 个文件与清单一致（安卓真实请求头）`);
}
if (failed) process.exit(1);
