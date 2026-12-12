import assert from "node:assert/strict";
import { describe, it } from "node:test";
import worker from "../src/index.js";
import { BIBLE_BOOKS } from "../src/route-meta.js";

const SAMPLE_INDEX_HTML = `<!doctype html>
<html lang="zh-CN">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>AskBible.me</title>
    <link rel="manifest" href="/manifest.webmanifest" />
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/assets/app-9a8b7c.js"></script>
  </body>
</html>`;

const SAMPLE_MANIFEST = {
  schemaVersion: 1,
  shellProtocolVersion: 1,
  bundleId: "20261127-abc1234",
  builtAt: "2026-11-27T21:30:00Z",
  entry: "index.html",
  files: {
    "index.html": { size: SAMPLE_INDEX_HTML.length, sha256: "deadbeef" },
    "assets/app-9a8b7c.js": { size: 128, sha256: "cafebabe" },
  },
};

function createMockEnv(syncCalls = []) {
  const assetMap = new Map([
    ["/index.html", { body: SAMPLE_INDEX_HTML, type: "text/html; charset=utf-8" }],
    ["/pack-manifest.json", { body: JSON.stringify(SAMPLE_MANIFEST), type: "application/json; charset=utf-8" }],
    ["/v4/app-pack/pack-manifest.json", { body: JSON.stringify(SAMPLE_MANIFEST), type: "application/json; charset=utf-8" }],
    ["/v4/app-pack/pack-manifest-preview.json", { body: JSON.stringify(SAMPLE_MANIFEST), type: "application/json; charset=utf-8" }],
    ["/sw.js", { body: "self.addEventListener('fetch', () => {});", type: "application/javascript; charset=utf-8" }],
    ["/favicon.ico", { body: "ico", type: "image/x-icon" }],
    ["/manifest.webmanifest", { body: JSON.stringify({ name: "AskBible.me" }), type: "application/manifest+json; charset=utf-8" }],
    ["/assets/app-9a8b7c.js", { body: "console.log('askbible');", type: "application/javascript; charset=utf-8" }],
    ["/assets/app-3d4e5f.css", { body: "body{margin:0}", type: "text/css; charset=utf-8" }],
    ["/read/companion/JHN.json", { body: "{}", type: "application/json" }],
    ["/read/info-edition/JHN.json", { body: "{}", type: "application/json" }],
    ["/scripture/_search/cuv-simp.json", { body: "{\"v\":1,\"b\":{}}", type: "application/json" }],
    ["/scripture/cuv-simp/PSA.json", { body: JSON.stringify({ c: { "23": [[1, "耶和华是我的牧者，我必不至缺乏。"]] } }), type: "application/json" }],
    ["/api-static/explore-home.json", { body: "{}", type: "application/json" }],
    ["/api-static/bible-translations-catalog.json", { body: JSON.stringify({ version: 1, translations: [] }), type: "application/json" }],
    [
      "/.well-known/apple-app-site-association",
      {
        body: JSON.stringify({ applinks: { apps: [], details: [{ appIDs: ["AJ2998VZH6.me.askbible"], components: [{ "/": "/*" }] }] } }),
        type: "application/octet-stream",
      },
    ],
    [
      "/.well-known/assetlinks.json",
      {
        body: JSON.stringify([{ relation: ["delegate_permission/common.handle_all_urls"], target: { namespace: "android_app", package_name: "me.askbible", sha256_cert_fingerprints: ["9A:4D:40"] } }]),
        type: "application/json",
      },
    ],
  ]);

  return {
    ASSETS: {
      async fetch(req) {
        const pathname = new URL(req.url).pathname;
        const entry = assetMap.get(pathname);
        if (!entry) return new Response("Not Found", { status: 404 });
        if (req.headers.get("if-none-match") === '"etag-1"') {
          return new Response(null, { status: 304, headers: { ETag: '"etag-1"' } });
        }
        return new Response(entry.body, {
          status: 200,
          headers: { "Content-Type": entry.type },
        });
      },
    },
    ASKBIBLE_SYNC: {
      async fetch(req) {
        const url = new URL(req.url);
        const bodyText = req.method === "GET" || req.method === "HEAD" ? "" : await req.text();
        syncCalls.push({
          method: req.method,
          pathname: url.pathname,
          search: url.search,
          auth: req.headers.get("authorization"),
          bodyText,
        });
        return new Response(JSON.stringify({ ok: true, proxiedPath: url.pathname }), {
          status: 200,
          headers: { "Content-Type": "application/json; charset=utf-8" },
        });
      },
    },
  };
}

describe("askbible-edge worker", () => {
  it("injects consistent home metadata and noscript summary for all user agents", async () => {
    const env = createMockEnv();
    const humanRes = await worker.fetch(
      new Request("https://askbible.me/", { headers: { "User-Agent": "Mozilla/5.0" } }),
      env,
    );
    const botRes = await worker.fetch(
      new Request("https://askbible.me/", { headers: { "User-Agent": "Googlebot/2.1" } }),
      env,
    );

    assert.equal(humanRes.status, 200);
    assert.equal(botRes.status, 200);
    const humanHtml = await humanRes.text();
    const botHtml = await botRes.text();
    assert.equal(humanHtml, botHtml);

    assert.match(humanHtml, /<title>寻到 · AskBible · 安静地，回到经文<\/title>/);
    assert.match(humanHtml, /<meta name="description" content="一个让人重新进入圣经的安静入口/);
    assert.match(humanHtml, /<meta property="og:title" content="寻到 · AskBible · 安静地，回到经文">/);
    assert.match(humanHtml, /<meta property="og:url" content="https:\/\/xd\.askbible\.me\/">/);
    assert.match(humanHtml, /<meta property="og:image" content="https:\/\/xd\.askbible\.me\/icons\/icon-512\.png">/);
    assert.match(humanHtml, /<meta name="twitter:card" content="summary">/);
    assert.match(humanHtml, /<noscript data-edge-seo="1"><main><h1>/);
    assert.ok(!humanHtml.includes("${PRODUCT_NAME}"));
  });

  it("resolves /web/read/JHN/10 and 301-redirects bare /read/JHN/10 to /web/read/JHN/10", async () => {
    assert.equal(Object.keys(BIBLE_BOOKS).length, 66);

    const env = createMockEnv();
    const redirectRes = await worker.fetch(new Request("https://xd.askbible.me/read/JHN/10"), env);
    assert.equal(redirectRes.status, 301);
    assert.equal(redirectRes.headers.get("Location"), "https://xd.askbible.me/web/read/JHN/10");

    const res = await worker.fetch(new Request("https://xd.askbible.me/web/read/JHN/10"), env);
    assert.equal(res.status, 200);
    const html = await res.text();

    assert.match(html, /<title>约翰福音 10 \| 寻到 · AskBible<\/title>/);
    assert.match(html, /<meta property="og:title" content="约翰福音 10 \| 寻到 · AskBible">/);
    assert.match(html, /<meta property="og:url" content="https:\/\/xd\.askbible\.me\/web\/read\/JHN\/10">/);
    assert.match(html, /约翰福音第 10 章/);

    // Out-of-range chapter falls back gracefully
    const fallbackRes = await worker.fetch(new Request("https://xd.askbible.me/web/read/JHN/99"), env);
    const fallbackHtml = await fallbackRes.text();
    assert.match(fallbackHtml, /<title>经文 \| 寻到 · AskBible<\/title>/);
  });

  it("injects metadata for /web/explore, /web/panorama, /web/plans, /web/figures, /download, /privacy", async () => {
    const env = createMockEnv();

    const exploreHtml = await (await worker.fetch(new Request("https://xd.askbible.me/web/explore"), env)).text();
    assert.match(exploreHtml, /<title>探索 \| 寻到 · AskBible<\/title>/);
    assert.match(exploreHtml, /<meta property="og:url" content="https:\/\/xd\.askbible\.me\/web\/explore">/);

    const panoramaHtml = await (await worker.fetch(new Request("https://xd.askbible.me/web/panorama"), env)).text();
    assert.match(panoramaHtml, /<title>救赎全景 \| 寻到 · AskBible<\/title>/);

    const plansHtml = await (await worker.fetch(new Request("https://xd.askbible.me/web/plans"), env)).text();
    assert.match(plansHtml, /<title>读经计划 \| 寻到 · AskBible<\/title>/);

    const figuresHtml = await (await worker.fetch(new Request("https://xd.askbible.me/web/figures"), env)).text();
    assert.match(figuresHtml, /<title>圣经人物库 \| 寻到 · AskBible<\/title>/);

    const dlHtml = await (await worker.fetch(new Request("https://xd.askbible.me/download"), env)).text();
    assert.match(dlHtml, /<title>下载 \| 寻到 · AskBible<\/title>/);

    const privHtml = await (await worker.fetch(new Request("https://xd.askbible.me/privacy"), env)).text();
    assert.match(privHtml, /<title>隐私政策 \| 寻到 · AskBible<\/title>/);
  });

  it("returns bundleId and builtAt on /api/app-build and /app-build.json", async () => {
    const env = createMockEnv();
    for (const path of ["/api/app-build", "/app-build.json"]) {
      const res = await worker.fetch(new Request(`https://askbible.me${path}`), env);
      assert.equal(res.status, 200);
      assert.equal(res.headers.get("Cache-Control"), "no-store, max-age=0, must-revalidate");
      const data = await res.json();
      assert.equal(data.id, "20261127-abc1234");
      assert.equal(data.bundleId, "20261127-abc1234");
      assert.equal(data.builtAt, "2026-11-27T21:30:00Z");
    }
  });

  it("applies exact Cache-Control headers to static assets", async () => {
    const env = createMockEnv();

    const manifestRes = await worker.fetch(new Request("https://askbible.me/pack-manifest.json"), env);
    assert.equal(manifestRes.status, 200);
    assert.equal(manifestRes.headers.get("Cache-Control"), "no-cache");

    const v4ManifestRes = await worker.fetch(new Request("https://askbible.me/v4/app-pack/pack-manifest.json"), env);
    assert.equal(v4ManifestRes.status, 200);
    assert.equal(v4ManifestRes.headers.get("Cache-Control"), "no-cache");

    const v4PreviewRes = await worker.fetch(new Request("https://askbible.me/v4/app-pack/pack-manifest-preview.json"), env);
    assert.equal(v4PreviewRes.status, 200);
    assert.equal(v4PreviewRes.headers.get("Cache-Control"), "no-cache");

    const v3FrozenRes = await worker.fetch(new Request("https://askbible.me/v3/app-pack/pack-manifest.json"), env);
    assert.equal(v3FrozenRes.status, 404);

    const swRes = await worker.fetch(new Request("https://askbible.me/sw.js"), env);
    assert.equal(swRes.status, 200);
    assert.equal(swRes.headers.get("Cache-Control"), "no-cache");

    const jsRes = await worker.fetch(new Request("https://askbible.me/assets/app-9a8b7c.js"), env);
    assert.equal(jsRes.status, 200);
    assert.equal(jsRes.headers.get("Cache-Control"), "public, max-age=31536000, immutable");

    const webmanifestRes = await worker.fetch(new Request("https://askbible.me/manifest.webmanifest"), env);
    assert.equal(webmanifestRes.status, 200);

    const icoRes = await worker.fetch(new Request("https://xd.askbible.me/favicon.ico"), env);
    assert.equal(icoRes.status, 200);

    const missingAssetRes = await worker.fetch(new Request("https://askbible.me/assets/missing.js"), env);
    assert.equal(missingAssetRes.status, 404);
  });

  it("allows CORS on every read-only path the native shell forwards to askbible.me", async () => {
    const env = createMockEnv();
    for (const path of [
      "/read/companion/JHN.json",
      "/read/info-edition/JHN.json",
      "/scripture/_search/cuv-simp.json",
      "/api-static/explore-home.json?v=rev123",
    ]) {
      const res = await worker.fetch(new Request(`https://askbible.me${path}`), env);
      assert.equal(res.status, 200, path);
      assert.equal(res.headers.get("Access-Control-Allow-Origin"), "*", path);
      assert.match(res.headers.get("Cache-Control") || "", /max-age=3600/, path);
    }
    const unversionedApiStaticRes = await worker.fetch(
      new Request("https://askbible.me/api-static/explore-home.json"),
      env,
    );
    assert.equal(unversionedApiStaticRes.status, 200);
    assert.equal(unversionedApiStaticRes.headers.get("Access-Control-Allow-Origin"), "*");
    assert.match(unversionedApiStaticRes.headers.get("Cache-Control") || "", /max-age=3600/);
    // 与 kernel/src/shims/native-api-shim.ts 的原生转发清单对拍：转发出去却没 CORS 头，WebView 会拦下（章末陪你探索 / 查到 / 听到空白）
    const { readFileSync } = await import("node:fs");
    const shim = readFileSync(new URL("../../../kernel/src/shims/native-api-shim.ts", import.meta.url), "utf8");
    const src = readFileSync(new URL("../src/index.js", import.meta.url), "utf8");
    const forwarded = [...shim.matchAll(/pathname\.startsWith\("([^"]+)"\)/g)].map((m) => m[1]).filter((p) => !p.startsWith("/api/"));
    assert.ok(forwarded.length >= 5);
    for (const prefix of forwarded) {
      const covered = [...src.matchAll(/^\s+"(\/[^"]+)",$/gm)].some((m) => prefix.startsWith(m[1]));
      assert.ok(covered, `CORS_PUBLIC_READ_PREFIXES 缺 ${prefix}`);
    }
  });

  it("keeps CORS on 304 revalidation and 404 for native-forwarded read paths (D-380)", async () => {
    const env = createMockEnv();
    // 原生壳 WebView 带旧 ETag 回源：304 若不带跨域头，浏览器合并进旧缓存后仍判跨域失败，整卷伴读空白
    const notModified = await worker.fetch(
      new Request("https://askbible.me/read/companion/JHN.json", {
        headers: { "If-None-Match": '"etag-1"', Origin: "https://pack.askbible.local" },
      }),
      env,
    );
    assert.equal(notModified.status, 304);
    assert.equal(notModified.headers.get("Access-Control-Allow-Origin"), "*");
    assert.equal(await notModified.text(), "");
    // 缺卷时要让前端看到真实的 404，而不是被浏览器报成网络错误
    const missing = await worker.fetch(
      new Request("https://askbible.me/read/companion/XYZ.json", { headers: { Origin: "https://pack.askbible.local" } }),
      env,
    );
    assert.equal(missing.status, 404);
    assert.equal(missing.headers.get("Access-Control-Allow-Origin"), "*");
  });

  it("proxies /api/sync/* and /api/auth/* to ASKBIBLE_SYNC binding", async () => {
    const syncCalls = [];
    const env = createMockEnv(syncCalls);

    const syncRes = await worker.fetch(
      new Request("https://askbible.me/api/sync/v1/sync/reading?cursor=1", {
        method: "POST",
        headers: { Authorization: "Bearer tok_123", "Content-Type": "application/json" },
        body: JSON.stringify({ blobs: {} }),
      }),
      env,
    );
    assert.equal(syncRes.status, 200);
    assert.equal((await syncRes.json()).proxiedPath, "/api/sync/v1/sync/reading");

    const authRes = await worker.fetch(
      new Request("https://askbible.me/api/auth/session", { method: "GET" }),
      env,
    );
    assert.equal(authRes.status, 200);
    assert.equal((await authRes.json()).proxiedPath, "/api/auth/session");

    assert.equal(syncCalls.length, 2);
    assert.equal(syncCalls[0].method, "POST");
    assert.equal(syncCalls[0].search, "?cursor=1");
    assert.equal(syncCalls[0].auth, "Bearer tok_123");
    assert.equal(syncCalls[1].method, "GET");

    const unknownApiRes = await worker.fetch(new Request("https://askbible.me/api/unknown"), env);
    assert.equal(unknownApiRes.status, 404);
  });

  it("serves AI discovery endpoints (/llms.txt, /robots.txt, /sitemap.xml, /.well-known/mcp.json) and Remote MCP", async () => {
    const env = createMockEnv();

    const llmsRes = await worker.fetch(new Request("https://askbible.me/llms.txt"), env);
    assert.equal(llmsRes.status, 200);
    assert.match(await llmsRes.text(), /AskBible\.me/);

    const robotsRes = await worker.fetch(new Request("https://askbible.me/robots.txt"), env);
    assert.equal(robotsRes.status, 200);
    assert.match(await robotsRes.text(), /Sitemap: https:\/\/xd\.askbible\.me\/sitemap\.xml/);

    const sitemapRes = await worker.fetch(new Request("https://xd.askbible.me/sitemap.xml"), env);
    assert.equal(sitemapRes.status, 200);
    const sitemapText = await sitemapRes.text();
    assert.match(sitemapText, /<urlset/);
    assert.match(sitemapText, /<loc>https:\/\/xd\.askbible\.me\/web\/read\/PSA\/23<\/loc>/);
    assert.match(sitemapText, /<loc>https:\/\/xd\.askbible\.me\/download<\/loc>/);
    assert.ok(!sitemapText.includes("<loc>https://xd.askbible.me/read/PSA/23</loc>"));

    const wellKnownRes = await worker.fetch(new Request("https://xd.askbible.me/.well-known/mcp.json"), env);
    assert.equal(wellKnownRes.status, 200);
    const meta = await wellKnownRes.json();
    assert.equal(meta.endpoint, "https://xd.askbible.me/mcp");

    const aasaRes = await worker.fetch(new Request("https://askbible.me/.well-known/apple-app-site-association"), env);
    assert.equal(aasaRes.status, 200);
    assert.match(aasaRes.headers.get("content-type") || "", /^application\/json/);
    const aasa = await aasaRes.json();
    assert.equal(aasa.applinks.details[0].appIDs[0], "AJ2998VZH6.me.askbible");

    const assetlinksRes = await worker.fetch(new Request("https://askbible.me/.well-known/assetlinks.json"), env);
    assert.equal(assetlinksRes.status, 200);
    assert.match(assetlinksRes.headers.get("content-type") || "", /^application\/json/);
    const assetlinks = await assetlinksRes.json();
    assert.equal(assetlinks[0].target.package_name, "me.askbible");

    const mcpRes = await worker.fetch(
      new Request("https://askbible.me/mcp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize" }),
      }),
      env,
    );
    assert.equal(mcpRes.status, 200);
    const rpc = await mcpRes.json();
    assert.equal(rpc.result.serverInfo.name, "AskBible.me");

    const quietRes = await worker.fetch(
      new Request("https://askbible.me/mcp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 2,
          method: "tools/call",
          params: { name: "find_quiet_entry", arguments: { mood: "焦虑失眠" } },
        }),
      }),
      env,
    );
    assert.equal(quietRes.status, 200);
    const quietRpc = await quietRes.json();
    assert.equal(quietRpc.result.structuredContent.audioMood, "quiet");
  });

  it("exposes canonical, oEmbed discovery, frame-friendly headers, and CORS * on all public read endpoints", async () => {
    const env = createMockEnv();

    for (const reqUrl of [
      "https://xd.askbible.me/",
      "https://xd.askbible.me/web/read/JHN/10",
      "https://xd.askbible.me/web/read/PSA/23?embed=1&bottomOffset=0",
    ]) {
      const res = await worker.fetch(new Request(reqUrl), env);
      assert.equal(res.status, 200, reqUrl);
      assert.equal(res.headers.get("X-Frame-Options"), null, reqUrl);
      assert.equal(res.headers.get("Content-Security-Policy"), null, reqUrl);
      assert.equal(res.headers.get("X-Robots-Tag"), null, reqUrl);
      const html = await res.text();
      assert.match(html, /<link rel="canonical" href="https:\/\/xd\.askbible\.me\//, reqUrl);
      assert.match(html, /<link rel="alternate" type="application\/json\+oembed" href="https:\/\/xd\.askbible\.me\/api\/oembed\?url=/, reqUrl);
    }

    const embedHtml = await (await worker.fetch(new Request("https://xd.askbible.me/web/read/PSA/23?embed=1"), env)).text();
    assert.match(embedHtml, /<link rel="canonical" href="https:\/\/xd\.askbible\.me\/web\/read\/PSA\/23">/);

    for (const path of [
      "/robots.txt",
      "/llms.txt",
      "/llms-full.txt",
      "/sitemap.xml",
      "/api/app-build",
      "/api/home/bible-translations-catalog",
      "/web/read/PSA/23.md",
      "/read/PSA/23.md",
    ]) {
      const res = await worker.fetch(new Request(`https://xd.askbible.me${path}`), env);
      assert.equal(res.status, 200, path);
      assert.equal(res.headers.get("Access-Control-Allow-Origin"), "*", path);

      const preflight = await worker.fetch(new Request(`https://xd.askbible.me${path}`, { method: "OPTIONS" }), env);
      assert.equal(preflight.status, 204, `OPTIONS ${path}`);
      assert.equal(preflight.headers.get("Access-Control-Allow-Origin"), "*", `OPTIONS ${path}`);
    }

    const acceptMdRes = await worker.fetch(
      new Request("https://xd.askbible.me/web/read/PSA/23", { headers: { Accept: "text/markdown" } }),
      env,
    );
    assert.equal(acceptMdRes.status, 200);
    assert.equal(acceptMdRes.headers.get("Access-Control-Allow-Origin"), "*");
    assert.match(await acceptMdRes.text(), /耶和华是我的牧者/);

    const acceptMdPreflight = await worker.fetch(
      new Request("https://xd.askbible.me/web/read/PSA/23", {
        method: "OPTIONS",
        headers: { "Access-Control-Request-Headers": "Accept" },
      }),
      env,
    );
    assert.equal(acceptMdPreflight.status, 204);
    assert.equal(acceptMdPreflight.headers.get("Access-Control-Allow-Origin"), "*");

    const oembedRes = await worker.fetch(
      new Request(
        "https://xd.askbible.me/api/oembed?url=https%3A%2F%2Fxd.askbible.me%2Fweb%2Fread%2FPSA%2F23%3Ft%3Dcuv-simp%26v%3D1-6&maxwidth=480&maxheight=400",
      ),
      env,
    );
    assert.equal(oembedRes.status, 200);
    assert.equal(oembedRes.headers.get("Access-Control-Allow-Origin"), "*");
    const oembed = await oembedRes.json();
    assert.equal(oembed.type, "rich");
    assert.equal(oembed.width, 480);
    assert.equal(oembed.height, 400);
    assert.match(oembed.title, /诗篇 23/);
    assert.match(oembed.html, /<iframe src="https:\/\/xd\.askbible\.me\/web\/read\/PSA\/23\?t=cuv-simp&amp;v=1-6&amp;embed=1&amp;bottomOffset=0"/);

    const legacyOembedRes = await worker.fetch(
      new Request("https://askbible.me/api/oembed?url=https%3A%2F%2Faskbible.me%2Fread%2FGEN%2F1&format=json"),
      env,
    );
    assert.equal(legacyOembedRes.status, 200);
    const legacyOembed = await legacyOembedRes.json();
    assert.match(legacyOembed.html, /<iframe src="https:\/\/xd\.askbible\.me\/web\/read\/GEN\/1\?embed=1&amp;bottomOffset=0"/);

    const badUrlRes = await worker.fetch(new Request("https://askbible.me/api/oembed?url=not-a-url"), env);
    assert.equal(badUrlRes.status, 400);
    assert.equal(badUrlRes.headers.get("Access-Control-Allow-Origin"), "*");

    const foreignUrlRes = await worker.fetch(
      new Request("https://askbible.me/api/oembed?url=https%3A%2F%2Fexample.com%2Fread%2FPSA%2F23"),
      env,
    );
    assert.equal(foreignUrlRes.status, 404);

    const adminUrlRes = await worker.fetch(
      new Request("https://askbible.me/api/oembed?url=https%3A%2F%2Faskbible.me%2Fadmin"),
      env,
    );
    assert.equal(adminUrlRes.status, 404);

    const xmlFmtRes = await worker.fetch(
      new Request("https://askbible.me/api/oembed?url=https%3A%2F%2Faskbible.me%2Fread%2FPSA%2F23&format=xml"),
      env,
    );
    assert.equal(xmlFmtRes.status, 501);
  });
});
