import assert from "node:assert/strict";
import { describe, it } from "node:test";
import worker from "../src/index.js";

function createMockEnv() {
  const webCalls = [];
  const syncCalls = [];
  const assets = new Map([
    ["/index.html", { body: "<html><body>AskBible 信仰平台</body></html>", type: "text/html; charset=utf-8" }],
    ["/privacy.html", { body: "<html><body>隐私政策</body></html>", type: "text/html; charset=utf-8" }],
    ["/llms.txt", { body: "# AskBible 信仰平台", type: "text/plain; charset=utf-8" }],
    ["/robots.txt", { body: "User-agent: *\nAllow: /", type: "text/plain; charset=utf-8" }],
    ["/sitemap.xml", { body: "<urlset></urlset>", type: "application/xml; charset=utf-8" }],
    ["/favicon.ico", { body: "ico", type: "image/x-icon" }],
  ]);

  return {
    webCalls,
    syncCalls,
    ASSETS: {
      async fetch(req) {
        const p = new URL(req.url).pathname;
        const item = assets.get(p);
        if (!item) return new Response("Not Found", { status: 404 });
        return new Response(item.body, { status: 200, headers: { "Content-Type": item.type } });
      },
    },
    ASKBIBLE_WEB: {
      async fetch(req) {
        const u = new URL(req.url);
        webCalls.push({ method: req.method, pathname: u.pathname, search: u.search });
        return new Response(JSON.stringify({ proxiedTo: "askbible-web", pathname: u.pathname }), {
          status: 200,
          headers: { "Content-Type": "application/json; charset=utf-8" },
        });
      },
    },
    ASKBIBLE_SYNC: {
      async fetch(req) {
        const u = new URL(req.url);
        syncCalls.push({ method: req.method, pathname: u.pathname });
        return new Response(JSON.stringify({ proxiedTo: "askbible-sync", pathname: u.pathname }), {
          status: 200,
          headers: { "Content-Type": "application/json; charset=utf-8" },
        });
      },
    },
  };
}

describe("askbible-hub worker", () => {
  it("serves platform home on askbible.me/ and redirects www.askbible.me", async () => {
    const env = createMockEnv();
    const res = await worker.fetch(new Request("https://askbible.me/"), env);
    assert.equal(res.status, 200);
    assert.match(await res.text(), /AskBible 信仰平台/);

    const wwwRes = await worker.fetch(new Request("https://www.askbible.me/?lang=en"), env);
    assert.equal(wwwRes.status, 301);
    assert.equal(wwwRes.headers.get("Location"), "https://askbible.me/?lang=en");

    const icoRes = await worker.fetch(new Request("https://askbible.me/favicon.ico"), env);
    assert.equal(icoRes.status, 200);
    assert.equal(icoRes.headers.get("Content-Type"), "image/x-icon");
  });

  it("preserves legacy app & machine routes in-place (200, never 301)", async () => {
    const env = createMockEnv();
    for (const p of [
      "/v3/app-pack/pack-manifest.json",
      "/v4/app-pack/pack-manifest.json",
      "/pack-manifest.json",
      "/app-build.json",
      "/api/health",
      "/api/home/bible-translations-catalog",
      "/scripture/cuv-simp/GEN.json",
      "/read/companion/JHN.json",
      "/read/info-edition/JHN.json",
      "/verse-timings/cuv/GEN.json",
      "/data/bible-reading-plans/year-365.json",
      "/assets/index-abc.js",
      "/read/PSA/23.md",
      "/mcp",
      "/.well-known/mcp.json",
    ]) {
      const res = await worker.fetch(new Request(`https://askbible.me${p}`), env);
      assert.equal(res.status, 200, p);
    }

    const syncRes = await worker.fetch(new Request("https://askbible.me/api/sync/v1/reading", { method: "POST" }), env);
    assert.equal(syncRes.status, 200);
    assert.equal(env.syncCalls.length, 1);

    const mdRes = await worker.fetch(
      new Request("https://askbible.me/read/PSA/23", { headers: { Accept: "text/markdown" } }),
      env,
    );
    assert.equal(mdRes.status, 200);
  });

  it("301-redirects human legacy pages to xd.askbible.me", async () => {
    const env = createMockEnv();
    const cases = [
      ["/web", "https://xd.askbible.me/web"],
      ["/web/read/GEN/1", "https://xd.askbible.me/web/read/GEN/1"],
      ["/app", "https://xd.askbible.me/download"],
      ["/download", "https://xd.askbible.me/download"],
      ["/read/GEN/1?t=cuv-simp", "https://xd.askbible.me/web/read/GEN/1?t=cuv-simp"],
      ["/explore/figures", "https://xd.askbible.me/web/explore/figures"],
      ["/panorama", "https://xd.askbible.me/web/panorama"],
      ["/login", "https://xd.askbible.me/login"],
    ];
    for (const [from, to] of cases) {
      const res = await worker.fetch(new Request(`https://askbible.me${from}`), env);
      assert.equal(res.status, 301, from);
      assert.equal(res.headers.get("Location"), to, from);
    }
  });
});
