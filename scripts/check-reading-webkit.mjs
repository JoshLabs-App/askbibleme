#!/usr/bin/env node
/**
 * 第 1 层硬门禁：Playwright WebKit 原生壳黄金阅读链路 + 零白屏 + 几何防遮挡校验
 * 模拟 iOS WKWebView 原生壳（data-native-shell="1" + safe-area insets + AskBibleBridge），
 * 在 iPhone 竖屏 / iPad 竖屏 / iPad 横屏 3 视口下验证阅读主链路与排版几何。
 *
 * 用法：
 *   node scripts/check-reading-webkit.mjs --base http://127.0.0.1:8799 [--viewports iphone-portrait,ipad-portrait,ipad-landscape] [--json]
 */
import { existsSync, readdirSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const argv = process.argv.slice(2);
const arg = (k, d) => {
  const i = argv.indexOf(k);
  return i >= 0 ? argv[i + 1] : d;
};
const BASE = (arg("--base", "") || "").replace(/\/$/, "");
const JSON_OUT = argv.includes("--json");
const CHECK_LIVE_MAP = argv.includes("--check-live-map");
const VIEWPORT_FILTER = arg("--viewports", "")
  ? new Set(arg("--viewports", "").split(",").map((s) => s.trim()).filter(Boolean))
  : null;

if (!BASE) {
  console.error("用法：node scripts/check-reading-webkit.mjs --base http://127.0.0.1:8799");
  process.exit(2);
}

const VIEWPORTS = [
  { name: "iphone-portrait", width: 390, height: 844, topInset: 59, bottomInset: 92, chromeBottom: 92 },
  { name: "ipad-portrait", width: 820, height: 1180, topInset: 24, bottomInset: 92, chromeBottom: 92 },
  { name: "ipad-landscape", width: 1180, height: 820, topInset: 24, bottomInset: 92, chromeBottom: 92 },
].filter((v) => !VIEWPORT_FILTER || VIEWPORT_FILTER.has(v.name));

if (VIEWPORTS.length === 0) {
  console.error("没有匹配的视口，可选：iphone-portrait, ipad-portrait, ipad-landscape");
  process.exit(2);
}

function findPlaywright() {
  const root = join(homedir(), ".npm/_npx");
  if (!existsSync(root)) {
    throw new Error("找不到 npx 缓存目录 ~/.npm/_npx，请先运行 npx playwright-core --version");
  }
  for (const d of readdirSync(root)) {
    const p = join(root, d, "node_modules/playwright-core/index.mjs");
    if (existsSync(p)) return p;
  }
  throw new Error("找不到 npx 缓存的 playwright-core：请先跑 npx playwright-core --version");
}

function buildNativeShellInitScript(vp) {
  return (cfg) => {
    const applyRoot = () => {
      const root = document.documentElement;
      if (!root) return;
      root.dataset.nativeShell = "1";
      root.dataset.theme = "light";
      root.lang = "zh-CN";
      root.style.setProperty("--askbible-top-inset", `${cfg.topInset}px`);
      root.style.setProperty("--askbible-bottom-inset", `${cfg.bottomInset}px`);
      root.style.setProperty("--askbible-chrome-bottom", `${cfg.chromeBottom}px`);
    };
    applyRoot();
    document.addEventListener("DOMContentLoaded", applyRoot, { once: true });

    window.__ASKBIBLE_INIT__ = {
      route: window.location.pathname || "/",
      locale: "zh-CN",
      theme: "light",
      dark: false,
      topInset: cfg.topInset,
      bottomInset: cfg.bottomInset,
      chromeBottom: cfg.chromeBottom,
    };

    const listeners = (window.__askbibleListeners = window.__askbibleListeners || Object.create(null));
    const pending = (window.__askbiblePending = window.__askbiblePending || Object.create(null));
    window.__askbibleBootHealthyCalls = [];

    window.__askbibleResolve = (id, ok, payload) => {
      const entry = pending[id];
      if (!entry) return;
      delete pending[id];
      if (ok) entry.resolve(payload);
      else entry.reject(new Error((payload && payload.message) || "bridge_error"));
    };

    window.__askbibleEmit = (event, payload) => {
      const set = listeners[event];
      if (set) {
        set.forEach((fn) => {
          try { fn(payload); } catch {}
        });
      }
      window.dispatchEvent(new CustomEvent(`askbible:${event}`, { detail: payload }));
    };

    const mockRespond = (method, params) => {
      if (method === "pack.bootHealthy" || method === "shell.bootHealthy") {
        window.__askbibleBootHealthyCalls.push(params || {});
        return { ok: true, verified: true, bundleId: "webkit-gate" };
      }
      if (method === "pack.status") {
        return {
          ok: true,
          platform: "ios",
          bundleId: "webkit-gate",
          builtAt: new Date().toISOString(),
          readyToSwap: false,
          downloadedTranslations: ["cuv-simp"],
          channel: "stable",
          verified: true,
        };
      }
      if (method === "pack.checkNow") {
        return { ok: true, hasUpdate: false, bundleId: "webkit-gate", reachable: true };
      }
      if (method === "auth.getSession") {
        return { signedIn: false };
      }
      if (method === "audio.state" || method === "audio.intent") {
        const empty = { wantPlaying: false, isPlaying: false, title: "", positionSec: 0, durationSec: 0 };
        return { audibleStreams: [], music: empty, scripture: empty, verse: empty, updatedAt: Date.now() };
      }
      return { ok: true };
    };

    const postMessage = (msg) => {
      const id = msg?.id;
      const method = msg?.method || "";
      const params = msg?.params ?? msg?.args ?? {};
      queueMicrotask(() => {
        if (id) window.__askbibleResolve(id, true, mockRespond(method, params));
      });
    };

    window.webkit = window.webkit || {};
    window.webkit.messageHandlers = window.webkit.messageHandlers || {};
    window.webkit.messageHandlers.askbibleBridge = { postMessage };
    window.webkit.messageHandlers.askbible = { postMessage };

    let seq = 1;
    window.AskBibleBridge = {
      platform: "ios",
      origin: "askbible-pack://app",
      call(method, params) {
        return new Promise((resolve, reject) => {
          const id = `wk_${seq++}`;
          pending[id] = { resolve, reject };
          postMessage({ id, method, params: params || {} });
        });
      },
      on(event, fn) {
        if (!listeners[event]) listeners[event] = new Set();
        listeners[event].add(fn);
        return () => listeners[event]?.delete(fn);
      },
    };
  };
}

async function assertNotBlankAndHealthy(page, label, errors, failedAssets, opts = {}) {
  await page.waitForTimeout(300);
  const res = await page.evaluate((allowIframeStage) => {
    const text = (document.body?.innerText || "").trim();
    const hasErrorBoundary = /页面加载遇到问题|Page could not load/i.test(text);
    const rootChildren = document.getElementById("root")?.children.length ?? 0;
    let hasVisibleIframe = false;
    let hasKandaoIframe = false;
    if (allowIframeStage) {
      for (const f of document.querySelectorAll("iframe")) {
        const rc = f.getBoundingClientRect();
        if (rc.width > 200 && rc.height > 200) {
          hasVisibleIframe = true;
          if ((f.getAttribute("src") || "").includes("kd.askbible.me")) {
            hasKandaoIframe = true;
          }
          break;
        }
      }
    }
    return { len: text.length, sample: text.slice(0, 120), hasErrorBoundary, rootChildren, hasVisibleIframe, hasKandaoIframe };
  }, Boolean(opts.allowIframeStage));
  if (errors.length > 0) {
    throw new Error(`[${label}] 捕获到未处理 JS 异常: ${errors[0]}`);
  }
  if (failedAssets.length > 0) {
    throw new Error(`[${label}] 核心静态资源请求失败: ${failedAssets[0]}`);
  }
  if (res.hasErrorBoundary) {
    throw new Error(`[${label}] 命中 ErrorBoundary 兜底页: ${res.sample}`);
  }
  if (opts.requireKandaoIframe && !res.hasKandaoIframe) {
    throw new Error(`[${label}] 地图 iframe (kd.askbible.me) 未正常挂载或尺寸异常 (iframe=${res.hasVisibleIframe})`);
  }
  const hasStage = opts.allowIframeStage ? res.hasVisibleIframe || res.len >= 20 : res.len >= 20;
  if (res.rootChildren === 0 || !hasStage) {
    throw new Error(`[${label}] 页面疑为空白 (rootChildren=${res.rootChildren}, textLen=${res.len}, iframe=${res.hasVisibleIframe})`);
  }
}

async function checkReadGeometry(page, label, isWide) {
  const report = await page.evaluate((wideMode) => {
    const issues = [];
    const W = window.innerWidth;
    const scrollDiff = document.documentElement.scrollWidth - W;
    if (scrollDiff > 1) {
      issues.push(`横向溢出 ${scrollDiff}px (scrollWidth=${document.documentElement.scrollWidth}, innerWidth=${W})`);
    }

    const isVis = (el) => {
      if (!el) return false;
      const cs = getComputedStyle(el);
      if (cs.display === "none" || cs.visibility === "hidden" || Number(cs.opacity) === 0) return false;
      const rc = el.getBoundingClientRect();
      return rc.width > 1 && rc.height > 1;
    };

    const intersectArea = (a, b) => {
      const x = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left));
      const y = Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
      return x * y;
    };

    // 1. 顶栏与首节经文不遮挡
    const topBarSelectors = wideMode
      ? ".read-wide-header"
      : ".read-chapter-top-actions";
    const topContainers = Array.from(document.querySelectorAll(topBarSelectors)).filter(isVis);
    const firstVerse = Array.from(
      document.querySelectorAll(".read-chapter-verse-inline-num, .read-chapter-verse-num, [data-verse]"),
    ).find(isVis);

    if (!firstVerse) {
      issues.push("未找到可见经文节点");
    } else if (topContainers.length > 0) {
      const topBottom = Math.max(...topContainers.map((el) => el.getBoundingClientRect().bottom));
      const vRect = firstVerse.getBoundingClientRect();
      if (vRect.top < topBottom - 2) {
        issues.push(`首节经文顶部 (${Math.round(vRect.top)}px) 被顶栏底部 (${Math.round(topBottom)}px) 遮挡`);
      }
    }

    // 2. 顶栏按钮两两不严重重叠 + elementFromPoint 命中测试
    const topBtns = topContainers
      .flatMap((c) => Array.from(c.querySelectorAll("button, a, [role='button']")))
      .filter(isVis);

    for (let i = 0; i < topBtns.length; i++) {
      const a = topBtns[i].getBoundingClientRect();
      const areaA = a.width * a.height;
      for (let j = i + 1; j < topBtns.length; j++) {
        const b = topBtns[j].getBoundingClientRect();
        const inter = intersectArea(a, b);
        const minArea = Math.min(areaA, b.width * b.height);
        if (minArea > 0 && inter / minArea > 0.35) {
          issues.push(`顶栏控件重叠: "${topBtns[i].getAttribute("aria-label") || topBtns[i].textContent?.trim()}" 与 "${topBtns[j].getAttribute("aria-label") || topBtns[j].textContent?.trim()}"`);
        }
      }
    }

    for (const btn of topBtns.slice(0, 6)) {
      const rc = btn.getBoundingClientRect();
      const cx = Math.min(W - 2, Math.max(2, rc.left + rc.width / 2));
      const cy = Math.min(window.innerHeight - 2, Math.max(2, rc.top + rc.height / 2));
      const hit = document.elementFromPoint(cx, cy);
      if (hit && !btn.contains(hit) && !hit.contains(btn)) {
        issues.push(`顶栏控件被遮挡不可点: ${btn.getAttribute("aria-label") || btn.className} (命中 ${hit.tagName}.${hit.className})`);
      }
    }

    // 3. 宽屏模式下，顶栏不得压进右侧伴读标签栏
    if (wideMode) {
      const wideHeader = document.querySelector(".read-wide-header");
      const sidebarTabs = Array.from(
        document.querySelectorAll(".read-wide-sidebar .read-companion-tab-pill, .read-wide-sidebar .read-companion-toggle-pill"),
      ).filter(isVis);
      if (wideHeader && sidebarTabs.length > 0) {
        const hBottom = wideHeader.getBoundingClientRect().bottom;
        const tabTop = Math.min(...sidebarTabs.map((t) => t.getBoundingClientRect().top));
        if (tabTop < hBottom - 2) {
          issues.push(`宽屏伴读标签顶部 (${Math.round(tabTop)}px) 压入顶栏 (${Math.round(hBottom)}px)`);
        }
      }
    }

    return issues;
  }, isWide);

  if (report.length > 0) {
    throw new Error(`[${label}] 几何/排版检测未通过:\n  - ${report.join("\n  - ")}`);
  }
}

function isBenignWebkitPageError(msg) {
  return (
    /healthz\.txt|endpoints\.json|media\.fhl\.net|audiotreasure\.com|hymncommons\.org/i.test(msg) ||
    /Fetch API cannot load https:\/\/askbible\.me\/(data|verse-timings|scripture|xrefs|read)\/.*due to access control checks/i.test(msg)
  );
}

async function runViewport(browser, vp, runChunkResilienceTest) {
  const isWide = vp.width >= 1024;
  const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
  await ctx.addInitScript(buildNativeShellInitScript(vp), vp);

  // 将原生壳垫片转发到 askbible.me / sync.askbible.me / 外部音频 CDN 的请求在本地隔离接管
  const baseOrigin = new URL(BASE).origin;
  const corsHeaders = {
    "access-control-allow-origin": baseOrigin,
    "access-control-allow-credentials": "true",
    "access-control-allow-methods": "GET, HEAD, POST, OPTIONS",
    "access-control-allow-headers": "*",
  };
  await ctx.route(/^https:\/\/askbible\.me\//, async (route) => {
    if (route.request().method() === "OPTIONS") {
      await route.fulfill({ status: 204, headers: corsHeaders, body: "" });
      return;
    }
    const u = new URL(route.request().url());
    if (u.pathname === "/healthz.txt") {
      await route.fulfill({ status: 200, headers: corsHeaders, body: "ok" });
      return;
    }
    try {
      const localRes = await ctx.request.fetch(`${BASE}${u.pathname}${u.search}`);
      const body = await localRes.body();
      const ct = localRes.headers()["content-type"] || "application/octet-stream";
      await route.fulfill({
        status: localRes.status(),
        headers: { ...corsHeaders, "content-type": ct },
        body,
      });
    } catch {
      await route.fulfill({ status: 404, headers: corsHeaders, body: "" }).catch(() => {});
    }
  });
  await ctx.route(/^https:\/\/sync\.askbible\.me\//, async (route) => {
    const method = route.request().method();
    if (method === "OPTIONS") {
      await route.fulfill({ status: 204, headers: corsHeaders, body: "" });
      return;
    }
    const u = new URL(route.request().url());
    if (u.pathname === "/healthz.txt") {
      await route.fulfill({ status: 200, headers: corsHeaders, body: method === "HEAD" ? "" : "ok" });
      return;
    }
    await route.fulfill({
      status: 200,
      headers: { ...corsHeaders, "content-type": "application/json" },
      body: method === "HEAD" ? "" : JSON.stringify({ ok: true, signedIn: false }),
    });
  });
  await ctx.route(/^https:\/\/(media\.askbible\.me|pub-f30fb48025d841f09c37bb9b52df5354\.r2\.dev)\/healthz\.txt/, async (route) => {
    const method = route.request().method();
    await route.fulfill({ status: 200, headers: corsHeaders, body: method === "HEAD" ? "" : "ok" });
  });
  await ctx.route(/^https:\/\/(media\.fhl\.net|www\.audiotreasure\.com|hymncommons\.org)\//, async (route) => {
    await route.fulfill({ status: 204, headers: corsHeaders, body: "" });
  });
  await ctx.route(/^https:\/\/kd\.askbible\.me\//, async (route) => {
    await route.fulfill({
      status: 200,
      headers: { ...corsHeaders, "content-type": "text/html; charset=utf-8" },
      body: "<!doctype html><html><body><main>SeeBible Atlas Stub</main></body></html>",
    });
  });

  const page = await ctx.newPage();

  const errors = [];
  const failedAssets = [];

  page.on("pageerror", (err) => {
    const msg = err?.stack || err?.message || String(err);
    // WebKit 在页面快速跳转中止后台非致命探测或静态包刷新，或屏蔽外部音频 CDN 时会抛出原生网络警告
    if (isBenignWebkitPageError(msg)) return;
    errors.push(msg);
  });
  page.on("response", (res) => {
    try {
      const u = new URL(res.url());
      if (u.origin !== baseOrigin) return;
      if (res.status() >= 400) {
        const p = u.pathname;
        // 忽略可选音频与遥测探测，只拦真正页面/JS/CSS/经文数据失败
        if (/\.(mp3|m4a|mp4|webm|wav)$/i.test(p) || p.includes("tv-report")) return;
        failedAssets.push(`${res.status()} ${p}`);
      }
    } catch {}
  });

  try {
    // 1) 首页金句（原生壳根路由）
    await page.goto(`${BASE}/`, { waitUntil: "domcontentloaded", timeout: 25000 });
    await page.locator("main, article, h1, h2, a[href*='/read/']").first().waitFor({ state: "visible", timeout: 15000 });
    await assertNotBlankAndHealthy(page, `${vp.name} /`, errors, failedAssets);

    // 校验内核主动上报 pack.bootHealthy 心跳
    await page.waitForTimeout(500);
    const healthyCount = await page.evaluate(() => (window.__askbibleBootHealthyCalls || []).length);
    if (healthyCount < 1) {
      throw new Error(`[${vp.name} /] 内核未发送 pack.bootHealthy 启动就绪心跳`);
    }

    // 2) 打开读经页 /read/gen/1，检查正文至少 10 节 & 几何不遮挡
    await page.goto(`${BASE}/read/gen/1`, { waitUntil: "domcontentloaded", timeout: 25000 });
    await page.locator(".read-chapter-verse-inline-num, .read-chapter-verse-num, [data-verse]").first().waitFor({ state: "visible", timeout: 15000 });
    await page.waitForFunction(
      () => document.querySelectorAll(".read-chapter-verse-inline-num, .read-chapter-verse-num, [data-verse]").length >= 10,
      null,
      { timeout: 15000 },
    );
    await assertNotBlankAndHealthy(page, `${vp.name} /read/gen/1`, errors, failedAssets);
    await checkReadGeometry(page, `${vp.name} /read/gen/1`, isWide);

    // 3) 调大字号后复检几何与零溢出
    const settingsBtn = page
      .locator('button[aria-label*="排版"], button[aria-label*="字号"], button[aria-label*="设置"], button[aria-label*="Typography"], button[aria-label*="Text"]')
      .first();
    if (await settingsBtn.isVisible().catch(() => false)) {
      await settingsBtn.click();
      const largerBtn = page.locator('button[aria-label*="增大"], button[aria-label*="Larger"], button:has-text("A+")').first();
      if (await largerBtn.isVisible().catch(() => false)) {
        await largerBtn.click();
        if (await largerBtn.isEnabled().catch(() => false)) await largerBtn.click();
        await page.waitForTimeout(200);
        await checkReadGeometry(page, `${vp.name} /read/gen/1 (放大字号后)`, isWide);
        const resetBtn = page.locator('button[aria-label*="默认"], button[aria-label*="Default"], button:has-text("默认")').first();
        if (await resetBtn.isVisible().catch(() => false)) await resetBtn.click();
      }
      await page.keyboard.press("Escape").catch(() => {});
    }

    // 4) 切卷切章 -> /read/jhn/1
    await page.goto(`${BASE}/read/jhn/1`, { waitUntil: "domcontentloaded", timeout: 25000 });
    await page.waitForFunction(
      () => document.querySelectorAll(".read-chapter-verse-inline-num, .read-chapter-verse-num, [data-verse]").length >= 10,
      null,
      { timeout: 15000 },
    );
    await assertNotBlankAndHealthy(page, `${vp.name} /read/jhn/1`, errors, failedAssets);

    // 5) 回到 /read/gen/1 点按伴读模块标签（发现/资料/查到/听到/看到），确认不白屏无异常
    await page.goto(`${BASE}/read/gen/1`, { waitUntil: "domcontentloaded", timeout: 25000 });
    await page.locator(".read-chapter-verse-inline-num, .read-chapter-verse-num, [data-verse]").first().waitFor({ state: "visible", timeout: 15000 });
    const tabPills = page.locator(".read-companion-tab-pill, .read-companion-toggle-pill");
    const pillCount = Math.min(5, await tabPills.count());
    for (let i = 0; i < pillCount; i++) {
      // 若上一项弹出了浮层/抽屉，先按关闭钮或 Esc 收起，避免遮挡后续标签
      const closeBtn = page.locator('[role="dialog"] button[aria-label*="关闭"], [role="dialog"] button[aria-label*="Close"], .read-companion-sheet-close').first();
      if (await closeBtn.isVisible().catch(() => false)) {
        await closeBtn.click({ timeout: 2000 }).catch(() => {});
        await page.waitForTimeout(150);
      } else {
        await page.keyboard.press("Escape").catch(() => {});
      }
      const pill = tabPills.nth(i);
      if (await pill.isVisible().catch(() => false)) {
        await pill.scrollIntoViewIfNeeded().catch(() => {});
        await pill.click({ timeout: 4000 }).catch(() => {});
        await page.waitForTimeout(200);
        await assertNotBlankAndHealthy(page, `${vp.name} 伴读标签#${i + 1}`, errors, failedAssets);
      }
    }

    // 6) 巡检 /panorama（含地图 iframe 深检）、/plan、/explore 及核心子页
    const shellRoutes = isWide || vp.name !== "iphone-portrait"
      ? ["/panorama", "/plan", "/explore", "/read/plans", "/explore/figures"]
      : [
          "/panorama",
          "/plan",
          "/explore",
          "/read/plans",
          "/read/catalog",
          "/read/search",
          "/read/translations",
          "/explore/figures",
          "/explore/historical-creeds",
          "/explore/reading-planner",
          "/explore/prayer",
          "/explore/narrow-gate",
          "/explore/praise-worship",
          "/explore/year-day-count",
          "/explore/achievements",
        ];

    for (const route of shellRoutes) {
      await page.goto(`${BASE}${route}`, { waitUntil: "domcontentloaded", timeout: 25000 });
      if (route === "/panorama") {
        await page.locator('iframe[src*="kd.askbible.me"]').first().waitFor({ state: "visible", timeout: 15000 });
        await page.waitForTimeout(300);
      } else {
        await page.waitForTimeout(450);
      }
      await assertNotBlankAndHealthy(page, `${vp.name} ${route}`, errors, failedAssets, {
        allowIframeStage: route === "/panorama",
        requireKandaoIframe: route === "/panorama",
      });
    }

    // 7) 回到读经页确认状态恢复与可读性
    await page.goto(`${BASE}/read/gen/1`, { waitUntil: "domcontentloaded", timeout: 25000 });
    await page.locator(".read-chapter-verse-inline-num, .read-chapter-verse-num, [data-verse]").first().waitFor({ state: "visible", timeout: 15000 });
    await assertNotBlankAndHealthy(page, `${vp.name} return /read/gen/1`, errors, failedAssets);

    // 8) 热更跨版本懒分包 404 防御检验（仅首视口跑一次，使用独立页面隔离故意注入的 404 报错）
    if (runChunkResilienceTest) {
      const chunkPage = await ctx.newPage();
      let intercepted = 0;
      const handler = async (route) => {
        const u = route.request().url();
        if (u.includes("/assets/") && u.endsWith(".js") && !/\/assets\/(?:index|vendor-react|shell-i18n)-/.test(u)) {
          intercepted += 1;
          await route.fulfill({ status: 404, contentType: "text/plain", body: "simulated old chunk missing" });
          return;
        }
        await route.continue();
      };
      await chunkPage.route("**/assets/*.js", handler);
      try {
        await chunkPage.goto(`${BASE}/about`, { waitUntil: "domcontentloaded", timeout: 20000 }).catch(() => {});
        // 遇懒分包 404 时：内核先自动重载（最多 2 次，每次 reload 会重建执行上下文），之后由 KernelRouteErrorBoundary 渲染「重新加载 / Reload」按钮
        let state = { len: 0, hasReloadBtn: false };
        const deadline = Date.now() + 8000;
        while (Date.now() < deadline) {
          await chunkPage.waitForTimeout(250);
          const cur = await chunkPage
            .evaluate(() => {
              const txt = (document.body?.innerText || "").trim();
              const hasReloadBtn = Array.from(document.querySelectorAll("button")).some((b) =>
                /重新加载|Reload/i.test(b.textContent || ""),
              );
              return { len: txt.length, hasReloadBtn };
            })
            .catch(() => null);
          if (cur) {
            state = cur;
            if (cur.hasReloadBtn || cur.len >= 20) break;
          }
        }
        if (intercepted > 0 && state.len < 10 && !state.hasReloadBtn) {
          throw new Error(`[${vp.name} chunk-404] 懒分包缺失后页面陷入空白且无恢复兜底`);
        }
      } finally {
        await chunkPage.unroute("**/assets/*.js", handler).catch(() => {});
        await chunkPage.close().catch(() => {});
      }
      // 解除拦截后在主页面验证恢复正常
      errors.length = 0;
      failedAssets.length = 0;
      await page.goto(`${BASE}/about`, { waitUntil: "domcontentloaded", timeout: 20000 });
      await page.waitForTimeout(400);
      await assertNotBlankAndHealthy(page, `${vp.name} chunk-recover`, errors, failedAssets);

      // 8) A1 终极纯轻壳回归断言：data-pure-web-shell="1" 下由网页内核渲染 1-7 槽位底栏、首页与探索页，零溢出且不隐藏底栏
      const purePage = await ctx.newPage();
      const pureErrors = [];
      const pureFailedAssets = [];
      purePage.on("pageerror", (err) => {
        const msg = err?.stack || err?.message || String(err);
        if (isBenignWebkitPageError(msg)) return;
        pureErrors.push(msg);
      });
      purePage.on("response", (res) => {
        try {
          const u = new URL(res.url());
          if (
            u.origin === baseOrigin &&
            res.status() >= 400 &&
            !/\.(mp3|m4a|mp4|webm|wav)$/i.test(u.pathname) &&
            !u.pathname.startsWith("/music/analysis/") &&
            !u.pathname.includes("tv-report")
          ) {
            pureFailedAssets.push(`${res.status()} ${u.pathname}`);
          }
        } catch {}
      });
      const pureBottomInset = vp.name === "iphone-portrait" ? 34 : 20;
      await purePage.addInitScript((cfg) => {
        const applyPure = () => {
          const root = document.documentElement;
          if (!root) return;
          root.dataset.pureWebShell = "1";
          root.style.setProperty("--askbible-safe-top", `${cfg.topInset}px`);
          root.style.setProperty("--askbible-safe-bottom", `${cfg.bottomInset}px`);
        };
        applyPure();
        document.addEventListener("DOMContentLoaded", applyPure, { once: true });
        window.__ASKBIBLE_INIT__ = {
          ...(window.__ASKBIBLE_INIT__ || {}),
          pureWebShell: true,
          topInset: cfg.topInset,
          bottomInset: cfg.bottomInset,
        };
      }, { topInset: vp.topInset, bottomInset: pureBottomInset });
      try {
        for (const pureRoute of ["/web", "/music", "/explore"]) {
          await purePage.goto(`${BASE}${pureRoute}`, { waitUntil: "domcontentloaded", timeout: 20000 });
          await purePage.locator(".home-bottom-nav__bar").first().waitFor({ state: "visible", timeout: 15000 });
          await assertNotBlankAndHealthy(purePage, `${vp.name} pureWebShell:${pureRoute}`, pureErrors, pureFailedAssets);
          const navRect = await purePage.evaluate(() => {
            const bar = document.querySelector(".home-bottom-nav__bar");
            if (!bar) return null;
            const rc = bar.getBoundingClientRect();
            const cs = getComputedStyle(bar);
            return {
              width: rc.width,
              height: rc.height,
              bottom: rc.bottom,
              innerHeight: window.innerHeight,
              display: cs.display,
              tabCount: bar.querySelectorAll(".home-bottom-nav__tab").length,
            };
          });
          if (!navRect || navRect.display === "none" || navRect.height < 36 || navRect.bottom > navRect.innerHeight + 1) {
            throw new Error(`[${vp.name} pureWebShell:${pureRoute}] 纯轻壳底栏异常: ${JSON.stringify(navRect)}`);
          }
          if (navRect.tabCount < 1 || navRect.tabCount > 7) {
            throw new Error(`[${vp.name} pureWebShell:${pureRoute}] 底栏槽位数量越界: ${navRect.tabCount}`);
          }
          if (pureRoute === "/web") {
            const bgState = await purePage.waitForFunction(() => {
              const img = document.querySelector("img[src*='/nature/stills/']");
              const canvas = document.querySelector("canvas");
              if (!img || !(img instanceof HTMLImageElement)) return null;
              const imgOk = img.complete && img.naturalWidth > 0;
              const canvasRc = canvas ? canvas.getBoundingClientRect() : null;
              const canvasOk = Boolean(canvasRc && canvasRc.width > 100 && canvasRc.height > 100);
              if (!imgOk) return null;
              return { imgSrc: img.getAttribute("src") || "", naturalWidth: img.naturalWidth, canvasOk };
            }, { timeout: 8000 }).then((h) => h.jsonValue()).catch(() => null);
            if (!bgState) {
              throw new Error(`[${vp.name} pureWebShell:/web] 首页自然场景底图未加载完成 (naturalWidth === 0)`);
            }
            if (!bgState.canvasOk) {
              throw new Error(`[${vp.name} pureWebShell:/web] 首页微动效 <canvas> 未挂载或尺寸异常 (${JSON.stringify(bgState)})`);
            }
          }
          if (pureRoute === "/music") {
            const musicCheck = await purePage.waitForFunction(() => {
              const controls = document.querySelector(".music-home-controls");
              const bar = document.querySelector(".home-bottom-nav__bar");
              const imgs = Array.from(document.querySelectorAll(".music-home-fish-image"));
              if (!controls || !bar) return null;
              const ctrlRc = controls.getBoundingClientRect();
              const barRc = bar.getBoundingClientRect();
              const allImgsReady = imgs.length > 0 && imgs.every((im) => im instanceof HTMLImageElement && im.complete && im.naturalWidth > 0);
              return {
                fishCount: imgs.length,
                brokenFish: imgs.filter((im) => !(im instanceof HTMLImageElement) || !im.complete || im.naturalWidth === 0).length,
                allImgsReady,
                controlsBottom: Math.round(ctrlRc.bottom),
                navTop: Math.round(barRc.top),
                overlapPx: Math.round(ctrlRc.bottom - barRc.top),
              };
            }, { timeout: 8000 }).then((h) => h.jsonValue()).catch(() => null);
            if (!musicCheck) {
              throw new Error(`[${vp.name} pureWebShell:/music] 音乐页控制栏或底栏未正常渲染`);
            }
            if (musicCheck.fishCount === 0 || musicCheck.brokenFish > 0) {
              throw new Error(`[${vp.name} pureWebShell:/music] 音乐页鱼群贴图破图: ${JSON.stringify(musicCheck)}`);
            }
            if (musicCheck.overlapPx > 1) {
              throw new Error(`[${vp.name} pureWebShell:/music] 音乐控制栏与底部主导航重叠 ${musicCheck.overlapPx}px: ${JSON.stringify(musicCheck)}`);
            }
          }
        }
      } finally {
        await purePage.close().catch(() => {});
      }
    }
  } finally {
    await ctx.close();
  }
}

function findWebkitExecutable(webkit) {
  try {
    const defaultExe = webkit.executablePath();
    if (defaultExe && existsSync(defaultExe)) return defaultExe;
  } catch {}
  const cacheDirs = [
    join(homedir(), "Library", "Caches", "ms-playwright"),
    join(homedir(), ".cache", "ms-playwright"),
  ];
  for (const dir of cacheDirs) {
    if (!existsSync(dir)) continue;
    const candidates = readdirSync(dir)
      .filter((name) => name.startsWith("webkit-"))
      .sort()
      .reverse();
    for (const name of candidates) {
      const exe = join(dir, name, "pw_run.sh");
      if (existsSync(exe)) return exe;
    }
  }
  return undefined;
}

async function verifyNativePackAndDataContracts() {
  // 1) v4 新壳清单就绪 & v3 旧壳冻结（Edge 不得再提供或覆写 /v3/app-pack/pack-manifest.json）
  const v4Res = await fetch(`${BASE}/v4/app-pack/pack-manifest.json`, { cache: "no-store" });
  if (v4Res.status !== 200) {
    throw new Error(`[v4/v3 隔离] ${BASE}/v4/app-pack/pack-manifest.json 返回 HTTP ${v4Res.status}`);
  }
  const v4Cache = v4Res.headers.get("cache-control") || "";
  if (!/no-cache/i.test(v4Cache)) {
    throw new Error(`[v4/v3 隔离] v4 pack-manifest Cache-Control 缺少 no-cache (${v4Cache})`);
  }
  const v4Json = await v4Res.json();
  if (!Number.isInteger(v4Json?.shellProtocolVersion) || v4Json.shellProtocolVersion < 1) {
    throw new Error(`[v4/v3 隔离] v4 pack-manifest 缺少有效 shellProtocolVersion (${v4Json?.shellProtocolVersion})`);
  }

  const v3Res = await fetch(`${BASE}/v3/app-pack/pack-manifest.json`, { cache: "no-store" });
  if (v3Res.status !== 404) {
    throw new Error(`[v4/v3 隔离] 冻结的 /v3/app-pack/pack-manifest.json 意外存在 (HTTP ${v3Res.status})，可能误伤旧版 iPhone`);
  }

  // 2) 原生壳运行时依赖的全部只读数据与 CORS 契约
  const dataChecks = [
    { path: "/api-static/shell-tabs.json", requireCors: false },
    { path: "/api-static/music-companion.json", requireCors: false },
    { path: "/api-static/bible-translations-catalog.json", requireCors: false },
    { path: "/api-static/nature-settings.json", requireCors: false },
    { path: "/api-static/explore-modules.json", requireCors: false },
    { path: "/data/static-bundles/explore-featured-articles.json", requireCors: true },
    { path: "/data/static-bundles/legacy-figures-mobile.json", requireCors: true },
    { path: "/data/bible-reading-plans/mcheyne.json", requireCors: true },
    { path: "/read/info-edition/GEN.json", requireCors: true },
    { path: "/scripture/cuv-simp/GEN.json", requireCors: true },
  ];
  for (const item of dataChecks) {
    const res = await fetch(`${BASE}${item.path}`);
    if (res.status !== 200) {
      throw new Error(`[原生数据契约] ${item.path} 返回 HTTP ${res.status}`);
    }
    if (item.requireCors && !res.headers.get("access-control-allow-origin")) {
      throw new Error(`[原生数据契约] ${item.path} 缺少 Access-Control-Allow-Origin（原生 WebView 会拦截）`);
    }
    let parsedJson;
    try {
      parsedJson = await res.json();
    } catch {
      throw new Error(`[原生数据契约] ${item.path} 不是合法 JSON`);
    }
    if (item.path === "/api-static/shell-tabs.json") {
      if (!Array.isArray(parsedJson?.slots) || parsedJson.slots.length < 1 || parsedJson.slots.length > 7) {
        throw new Error(`[原生数据契约] ${item.path} 缺少有效 slots[] (1..7 栏)`);
      }
    }
    if (item.path === "/api-static/nature-settings.json") {
      const videos = Array.isArray(parsedJson?.videos) ? parsedJson.videos : [];
      const activeId = String(parsedJson?.activeVideoId || "").trim();
      const hit = activeId ? videos.find((v) => String(v?.id || "").trim() === activeId) : undefined;
      const defaultStill = String((hit ?? videos[0])?.stillSrc || "").trim().replace(/^\/+/, "");
      if (!defaultStill || !v4Json?.files?.[defaultStill]) {
        throw new Error(`[v4/app-pack 首页底图契约] 默认场景底图 "${defaultStill}" 未打包进 v4/app-pack`);
      }
      if (!v4Json?.files?.["music/fish-shape.png"]) {
        throw new Error(`[v4/app-pack 音乐贴图契约] music/fish-shape.png 未打包进 v4/app-pack`);
      }
    }
  }

  // 3) 可选：检查线上地图域名 kd.askbible.me 是否允许被 iframe 嵌入
  if (CHECK_LIVE_MAP) {
    try {
      const mapRes = await fetch("https://kd.askbible.me/", { method: "HEAD" });
      const xfo = (mapRes.headers.get("x-frame-options") || "").toUpperCase();
      const csp = (mapRes.headers.get("content-security-policy") || "").toLowerCase();
      if (xfo.includes("DENY") || xfo.includes("SAMEORIGIN")) {
        throw new Error(`kd.askbible.me 返回阻断头 X-Frame-Options: ${xfo}`);
      }
      if (/frame-ancestors\s+'none'/.test(csp)) {
        throw new Error(`kd.askbible.me 返回阻断头 CSP frame-ancestors 'none'`);
      }
    } catch (err) {
      if (err instanceof Error && err.message.startsWith("kd.askbible.me 返回阻断头")) throw err;
      if (!JSON_OUT) console.warn(`[全壳门禁] 线上地图头探测跳过（网络不可达）: ${err instanceof Error ? err.message : String(err)}`);
    }
  }
}

async function main() {
  await verifyNativePackAndDataContracts();
  const { webkit } = await import(findPlaywright());
  const executablePath = findWebkitExecutable(webkit);
  const results = [];
  let failed = false;

  for (let i = 0; i < VIEWPORTS.length; i++) {
    const vp = VIEWPORTS[i];
    const t0 = performance.now();
    const browser = await webkit.launch({ headless: true, ...(executablePath ? { executablePath } : {}) });
    try {
      await runViewport(browser, vp, i === 0);
      const ms = Math.round(performance.now() - t0);
      results.push({ viewport: vp.name, ok: true, ms });
      if (!JSON_OUT) console.log(`[WebKit 阅读门禁] ${vp.name} (${vp.width}×${vp.height}) 通过 (${ms}ms)`);
    } catch (err) {
      failed = true;
      const ms = Math.round(performance.now() - t0);
      const message = err instanceof Error ? err.message : String(err);
      results.push({ viewport: vp.name, ok: false, ms, error: message });
      if (!JSON_OUT) console.error(`[WebKit 阅读门禁] ${vp.name} 失败 (${ms}ms):\n  ${message}`);
    } finally {
      await browser.close().catch(() => {});
    }
  }

  if (JSON_OUT) {
    console.log(JSON.stringify({ ok: !failed, results }));
  }
  process.exit(failed ? 1 : 0);
}

main().catch((err) => {
  console.error("[WebKit 阅读门禁] 执行异常:", err);
  process.exit(1);
});
