import { PRODUCT_NAME, PRODUCT_ORIGIN, resolveRouteMeta } from "./route-meta.js";
import { deferShellForEarlyMap, injectFirstPaintSnapshot } from "./first-paint-snapshot.js";
import {
  DEFAULT_TRANSLATION_ID,
  parseVerseRange,
  resolveBook,
  resolveTranslation,
} from "../../../lib/ai/askbible-ai-catalog.mjs";
import {
  buildLlmsFullTxt,
  buildLlmsTxt,
  buildMcpDiscoveryJson,
  buildOembedResponse,
  buildRobotsTxt,
  buildRouteJsonLd,
  buildSitemapXml,
  formatChapterMarkdown,
} from "../../../lib/ai/askbible-ai-docs.mjs";
import { handleMcpJsonRpc } from "../../../lib/ai/askbible-mcp-core.mjs";
import {
  handleChapterAudioRequest,
  handleYouVersionBooksRequest,
  handleYouVersionCatalogRequest,
  handleYouVersionChapterRequest,
} from "./legacy-mobile-api.js";

const R2_MEDIA_ORIGIN = "https://media.askbible.me";
const isolateHtmlCache = new WeakMap();

async function getCachedShellHtmlAndBuild(env, origin) {
  let state = isolateHtmlCache.get(env);
  if (state) return state;
  const [indexRes, buildRes] = await Promise.all([
    env.ASSETS.fetch(new Request(`${origin}/index.html`, { method: "GET" })),
    env.ASSETS.fetch(new Request(`${origin}/app-build.json`, { method: "GET" })).catch(() => null),
  ]);
  if (!indexRes.ok) return null;
  const rawHtml = await indexRes.text();
  const buildMeta = buildRes && buildRes.ok ? await buildRes.json().catch(() => null) : null;
  const bundleId = String(buildMeta?.bundleId || buildMeta?.id || "");
  state = { rawHtml, bundleId };
  isolateHtmlCache.set(env, state);
  return state;
}

const NO_STORE_HEADERS = {
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "no-store, max-age=0, must-revalidate",
};

/** 原生壳 WebView 跨域回落取数的公开只读静态路径（与 native-api-shim 转发清单同步）。 */
const CORS_PUBLIC_READ_PREFIXES = [
  "/scripture/",
  "/xrefs/",
  "/data/",
  "/api-static/",
  "/read/companion/",
  "/read/info-edition/",
  "/read/open-usfm-chapter-segments.",
  "/verse-timings/",
];

const MCP_CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
  "Access-Control-Allow-Headers":
    "Content-Type, Authorization, Mcp-Session-Id, MCP-Protocol-Version, Last-Event-ID, Accept",
  "Access-Control-Expose-Headers": "Mcp-Session-Id, MCP-Protocol-Version",
};

const PUBLIC_READ_CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
  "Access-Control-Allow-Headers": "Accept, Content-Type",
};

const STATIC_API_ASSET_MAP = {
  "/api/music/companion": "/api-static/music-companion.json",
  "/api/home/bible-translations-catalog": "/api-static/bible-translations-catalog.json",
  "/api/nature/settings": "/api-static/nature-settings.json",
  "/api/nature/prefetch-srcs": "/api-static/nature-prefetch-srcs.json",
  "/api/golden-verses/backgrounds": "/api-static/golden-verse-backgrounds.json",
  "/api/mobile/explore/modules": "/api-static/explore-modules.json",
  "/api/mobile/explore/featured-articles": "/data/static-bundles/explore-featured-articles.json",
  "/api/mobile/explore/legacy-figures": "/data/static-bundles/legacy-figures-mobile.json",
};

function isPublicCorsPreflightPath(pathname, request) {
  if (
    pathname === "/robots.txt" ||
    pathname === "/llms.txt" ||
    pathname === "/llms-full.txt" ||
    pathname === "/sitemap.xml" ||
    pathname === "/api/oembed" ||
    pathname === "/api/health" ||
    pathname === "/api/app-build" ||
    pathname === "/app-build.json" ||
    pathname === "/api/read/chapter-audio" ||
    pathname.startsWith("/api/mobile/bible/youversion/") ||
    Boolean(STATIC_API_ASSET_MAP[pathname]) ||
    CORS_PUBLIC_READ_PREFIXES.some((p) => pathname.startsWith(p)) ||
    /^(?:\/web)?\/read\/[A-Za-z0-9]+\/\d+\.md$/.test(pathname)
  ) {
    return true;
  }
  if (/^(?:\/web)?\/read\/[A-Za-z0-9]+\/\d+$/.test(pathname)) {
    const accept = (request.headers.get("accept") || "").toLowerCase();
    const reqHeaders = (request.headers.get("access-control-request-headers") || "").toLowerCase();
    return accept.includes("text/markdown") || reqHeaders.includes("accept");
  }
  return false;
}

function jsonResponse(payload, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { ...NO_STORE_HEADERS, ...extraHeaders },
  });
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function injectPageMeta(html, meta, pathname, origin) {
  const title = escapeHtml(meta.title);
  const desc = escapeHtml(meta.description);
  const url = escapeHtml(meta.url);
  const summary = escapeHtml(meta.summary);
  const ogImage = escapeHtml(`${origin}/icons/icon-512.png`);
  const oembedHref = escapeHtml(`${origin}/api/oembed?url=${encodeURIComponent(meta.url)}&format=json`);
  const jsonLd = JSON.stringify(buildRouteJsonLd(pathname, origin)).replace(/<\//g, "<\\/");

  const headTags = [
    `<title>${title}</title>`,
    `<link rel="canonical" href="${url}">`,
    `<link rel="alternate" type="application/json+oembed" href="${oembedHref}" title="${title}">`,
    `<meta name="description" content="${desc}">`,
    `<meta property="og:type" content="website">`,
    `<meta property="og:site_name" content="${PRODUCT_NAME}">`,
    `<meta property="og:title" content="${title}">`,
    `<meta property="og:description" content="${desc}">`,
    `<meta property="og:url" content="${url}">`,
    `<meta property="og:image" content="${ogImage}">`,
    `<meta property="og:image:width" content="512">`,
    `<meta property="og:image:height" content="512">`,
    `<meta name="twitter:card" content="summary">`,
    `<meta name="twitter:title" content="${title}">`,
    `<meta name="twitter:description" content="${desc}">`,
    `<meta name="twitter:image" content="${ogImage}">`,
    `<link rel="alternate" type="text/plain" href="/llms.txt" title="LLMs Context">`,
    `<link rel="mcp-server" href="/mcp" title="${PRODUCT_NAME} Remote MCP">`,
    `<script type="application/ld+json" data-edge-jsonld="1">${jsonLd}</script>`,
  ].join("\n    ");

  const noscriptBlock = `<noscript data-edge-seo="1"><main><h1>${title}</h1><p>${summary}</p></main></noscript>`;

  let out = html
    .replace(/<title>[\s\S]*?<\/title>/gi, "")
    .replace(/<link\s+[^>]*rel=["']canonical["'][^>]*>/gi, "")
    .replace(/<link\s+[^>]*type=["']application\/json\+oembed["'][^>]*>/gi, "")
    .replace(/<meta\s+[^>]*name=["']description["'][^>]*>/gi, "")
    .replace(/<meta\s+[^>]*property=["']og:(?:title|description|url|type|site_name|image(?::width|:height)?)["'][^>]*>/gi, "")
    .replace(/<meta\s+[^>]*name=["']twitter:(?:card|title|description|image)["'][^>]*>/gi, "")
    .replace(/<script\s+type=["']application\/ld\+json["']\s+data-edge-jsonld=["']1["']>[\s\S]*?<\/script>/gi, "")
    .replace(/<noscript\s+data-edge-seo=["']1["']>[\s\S]*?<\/noscript>/gi, "");

  out = /<\/head>/i.test(out)
    ? out.replace(/<\/head>/i, `    ${headTags}\n  </head>`)
    : `${headTags}\n${out}`;

  out = /<\/body>/i.test(out)
    ? out.replace(/<\/body>/i, `  ${noscriptBlock}\n  </body>`)
    : `${out}\n${noscriptBlock}`;

  return out;
}

function withPublicCors(res, cacheControl) {
  const headers = new Headers(res.headers);
  headers.set("Access-Control-Allow-Origin", "*");
  if (cacheControl) headers.set("Cache-Control", cacheControl);
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
}

function withCacheControl(res, cacheControl) {
  const headers = new Headers(res.headers);
  headers.set("Cache-Control", cacheControl);
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
}

async function handleAppBuild(env, origin) {
  if (env.ASSETS) {
    const buildRes = await env.ASSETS.fetch(new Request(`${origin}/app-build.json`));
    const manifestRes = await env.ASSETS.fetch(new Request(`${origin}/pack-manifest.json`));
    const buildMeta = buildRes.ok ? await buildRes.json().catch(() => null) : null;
    const manifest = manifestRes.ok ? await manifestRes.json().catch(() => null) : null;

    if (manifest && typeof manifest === "object") {
      const bundleId = String(manifest.bundleId || manifest.id || "unknown");
      const id = String(buildMeta?.id || bundleId);
      return jsonResponse(
        {
          id,
          bundleId,
          builtAt: String(buildMeta?.builtAt || manifest.builtAt || ""),
        },
        200,
        PUBLIC_READ_CORS_HEADERS,
      );
    }
    if (buildMeta && typeof buildMeta === "object") {
      const id = String(buildMeta.id || buildMeta.bundleId || "unknown");
      return jsonResponse(
        {
          id,
          bundleId: String(buildMeta.bundleId || id),
          builtAt: String(buildMeta.builtAt || ""),
        },
        200,
        PUBLIC_READ_CORS_HEADERS,
      );
    }
  }
  return jsonResponse({ id: "unknown", bundleId: "unknown", builtAt: "" }, 200, PUBLIC_READ_CORS_HEADERS);
}

function isStaticAssetFile(pathname) {
  if (
    pathname === "/pack-manifest.json" ||
    pathname === "/sw.js" ||
    pathname === "/opfs-sqlite-worker.js" ||
    pathname === "/manifest.webmanifest" ||
    pathname.startsWith("/assets/") ||
    pathname.startsWith("/v4/app-pack/") ||
    pathname.startsWith("/v3/app-pack/") ||
    pathname.startsWith("/v2/") ||
    pathname.startsWith("/vendor/")
  ) {
    return true;
  }
  const lastSegment = pathname.slice(pathname.lastIndexOf("/") + 1);
  return /\.[a-z0-9]{1,12}$/i.test(lastSegment) && !/\.html?$/i.test(lastSegment);
}

function extractBearerToken(request) {
  const raw = request.headers.get("authorization") || "";
  const m = raw.match(/^Bearer\s+(.+)$/i);
  return m && m[1].trim() ? m[1].trim() : null;
}

function createEdgeMcpProvider(env, origin) {
  return {
    async loadChapter(translationId, bookId, chapter) {
      if (!env.ASSETS || typeof env.ASSETS.fetch !== "function") return null;
      const res = await env.ASSETS.fetch(new Request(`${origin}/scripture/${translationId}/${bookId}.json`));
      if (!res.ok) return null;
      const doc = await res.json().catch(() => null);
      const raw = doc?.c?.[String(chapter)];
      if (!Array.isArray(raw)) return null;
      return raw
        .map((entry, idx) => {
          if (Array.isArray(entry)) return { verse: Number(entry[0]) || idx + 1, text: String(entry[1] || "") };
          if (entry && typeof entry === "object") return { verse: Number(entry.v || entry.verse) || idx + 1, text: String(entry.t || entry.text || "") };
          return { verse: idx + 1, text: String(entry || "") };
        })
        .filter((r) => r.text);
    },
    async loadReadingPlan(planId) {
      if (!env.ASSETS || typeof env.ASSETS.fetch !== "function") return null;
      const safe = String(planId || "").replace(/[^a-z0-9_-]/gi, "");
      const res = await env.ASSETS.fetch(new Request(`${origin}/data/bible-reading-plans/${safe}.json`));
      if (!res.ok) return null;
      return res.json().catch(() => null);
    },
    async loadFigures() {
      if (!env.ASSETS || typeof env.ASSETS.fetch !== "function") return [];
      for (const p of ["/data/figures.json", "/data/static-bundles/legacy-figure-preview.json"]) {
        const res = await env.ASSETS.fetch(new Request(`${origin}${p}`));
        if (res.ok) {
          const parsed = await res.json().catch(() => null);
          if (Array.isArray(parsed)) return parsed;
          if (Array.isArray(parsed?.profiles)) return parsed.profiles;
          if (Array.isArray(parsed?.figures)) return parsed.figures;
        }
      }
      return [];
    },
    async callSyncApi(path, init = {}) {
      if (!env.ASKBIBLE_SYNC || typeof env.ASKBIBLE_SYNC.fetch !== "function") {
        return { ok: false, status: 503, data: { error: "ASKBIBLE_SYNC binding unavailable" } };
      }
      const headers = new Headers({ "Content-Type": "application/json" });
      if (init.token) headers.set("Authorization", `Bearer ${init.token}`);
      const method = init.method || "GET";
      const body = init.body !== undefined && method !== "GET" ? JSON.stringify(init.body) : undefined;
      const res = await env.ASKBIBLE_SYNC.fetch(
        new Request(`https://sync.askbible.me${path.startsWith("/") ? path : `/${path}`}`, { method, headers, body }),
      );
      const data = await res.json().catch(() => null);
      return { ok: res.ok, status: res.status, data };
    },
  };
}

async function handleMcpEndpoint(request, env, url, publicOrigin) {
  if (request.method === "OPTIONS" || request.method === "DELETE") {
    return new Response(null, { status: 204, headers: MCP_CORS_HEADERS });
  }
  if (request.method === "GET") {
    const accept = (request.headers.get("accept") || "").toLowerCase();
    if (accept.includes("text/event-stream") && !accept.includes("text/html") && !accept.includes("application/json")) {
      return jsonResponse(
        {
          ok: true,
          transport: "Streamable HTTP POST (JSON-RPC 2.0)",
          hint: "Send JSON-RPC 2.0 POST requests to /mcp",
        },
        405,
        { ...MCP_CORS_HEADERS, Allow: "POST, OPTIONS, DELETE" },
      );
    }
    return jsonResponse(buildMcpDiscoveryJson(publicOrigin), 200, MCP_CORS_HEADERS);
  }
  if (request.method === "POST") {
    const body = await request.json().catch(() => null);
    if (!body) {
      return jsonResponse(
        { jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } },
        400,
        MCP_CORS_HEADERS,
      );
    }
    const provider = createEdgeMcpProvider(env, url.origin);
    const authToken = extractBearerToken(request);
    if (Array.isArray(body)) {
      const results = (
        await Promise.all(body.map((item) => handleMcpJsonRpc(item, { provider, origin: publicOrigin, authToken })))
      ).filter((r) => r !== null);
      if (results.length === 0) return new Response(null, { status: 202, headers: MCP_CORS_HEADERS });
      return jsonResponse(results, 200, MCP_CORS_HEADERS);
    }
    const result = await handleMcpJsonRpc(body, { provider, origin: publicOrigin, authToken });
    if (result === null) return new Response(null, { status: 202, headers: MCP_CORS_HEADERS });
    return jsonResponse(result, 200, MCP_CORS_HEADERS);
  }
  return new Response("Method Not Allowed", { status: 405, headers: MCP_CORS_HEADERS });
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const { pathname } = url;
    const publicOrigin = url.hostname === "localhost" || url.hostname === "127.0.0.1" ? url.origin : PRODUCT_ORIGIN;

    if (request.method === "OPTIONS" && isPublicCorsPreflightPath(pathname, request)) {
      return new Response(null, {
        status: 204,
        headers: { ...PUBLIC_READ_CORS_HEADERS, "Access-Control-Max-Age": "86400" },
      });
    }

    // 0. 探活、域名校验、AI 发现与 Remote MCP
    if ((request.method === "GET" || request.method === "HEAD") && pathname === "/api/health") {
      return new Response(request.method === "HEAD" ? null : "ok", {
        status: 200,
        headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store", ...PUBLIC_READ_CORS_HEADERS },
      });
    }
    if ((request.method === "GET" || request.method === "HEAD") && pathname === "/.well-known/openai-apps-challenge") {
      return new Response(request.method === "HEAD" ? null : "ggQ1kWUc7c8xUI6AMZ1zt0u0lWm4trN0KdVO51D--og\n", {
        status: 200,
        headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
      });
    }
    if ((request.method === "GET" || request.method === "HEAD") && pathname === "/robots.txt") {
      return new Response(request.method === "HEAD" ? null : buildRobotsTxt(publicOrigin), {
        status: 200,
        headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600", ...PUBLIC_READ_CORS_HEADERS },
      });
    }
    if ((request.method === "GET" || request.method === "HEAD") && pathname === "/llms.txt") {
      return new Response(request.method === "HEAD" ? null : buildLlmsTxt(publicOrigin), {
        status: 200,
        headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600", ...PUBLIC_READ_CORS_HEADERS },
      });
    }
    if ((request.method === "GET" || request.method === "HEAD") && pathname === "/llms-full.txt") {
      return new Response(request.method === "HEAD" ? null : buildLlmsFullTxt(publicOrigin), {
        status: 200,
        headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600", ...PUBLIC_READ_CORS_HEADERS },
      });
    }
    if ((request.method === "GET" || request.method === "HEAD") && pathname === "/sitemap.xml") {
      return new Response(request.method === "HEAD" ? null : buildSitemapXml(publicOrigin), {
        status: 200,
        headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=3600", ...PUBLIC_READ_CORS_HEADERS },
      });
    }
    if ((request.method === "GET" || request.method === "HEAD") && pathname === "/.well-known/mcp.json") {
      return jsonResponse(buildMcpDiscoveryJson(publicOrigin), 200, MCP_CORS_HEADERS);
    }
    if (
      (request.method === "GET" || request.method === "HEAD") &&
      (pathname === "/.well-known/apple-app-site-association" || pathname === "/.well-known/assetlinks.json")
    ) {
      if (!env.ASSETS || typeof env.ASSETS.fetch !== "function") {
        return new Response("ASSETS binding unavailable", { status: 503 });
      }
      const assetRes = await env.ASSETS.fetch(new Request(`${url.origin}${pathname}`, { method: "GET" }));
      if (!assetRes.ok) return new Response("Not Found", { status: 404 });
      return new Response(request.method === "HEAD" ? null : assetRes.body, {
        status: 200,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Cache-Control": "public, max-age=3600",
          ...PUBLIC_READ_CORS_HEADERS,
        },
      });
    }
    if (pathname === "/mcp" || pathname === "/api/mcp" || (pathname === "/" && request.method === "POST")) {
      return handleMcpEndpoint(request, env, url, publicOrigin);
    }

    // 1. 构建与发布探活元信息
    if ((request.method === "GET" || request.method === "HEAD") && (pathname === "/api/app-build" || pathname === "/app-build.json")) {
      return handleAppBuild(env, url.origin);
    }

    // 2. 大体积音视频访问重定向至 R2 边缘（严禁用主站流量下发大媒体）
    if (
      pathname.startsWith("/music/uploads/") ||
      pathname.startsWith("/nature/uploads/") ||
      pathname.startsWith("/nature/audio-uploads/")
    ) {
      return Response.redirect(`${R2_MEDIA_ORIGIN}${pathname}`, 302);
    }

    // 3. 透传会员认证与多端同步至 askbible-sync Service Binding
    if (
      pathname === "/api/sync" ||
      pathname.startsWith("/api/sync/") ||
      pathname === "/api/auth" ||
      pathname.startsWith("/api/auth/")
    ) {
      if (!env.ASKBIBLE_SYNC || typeof env.ASKBIBLE_SYNC.fetch !== "function") {
        return jsonResponse({ ok: false, error: "ASKBIBLE_SYNC binding unavailable" }, 503);
      }
      return env.ASKBIBLE_SYNC.fetch(request);
    }

    // 3.5 前台与已上架旧客户端只读静态 JSON 路由
    if (pathname === "/api/tv-report") {
      return new Response(null, { status: 204 });
    }
    if (request.method === "GET" && pathname === "/api/read/chapter-audio") {
      return handleChapterAudioRequest(url, env);
    }
    if (request.method === "GET" && pathname === "/api/mobile/bible/youversion/catalog") {
      return handleYouVersionCatalogRequest(url, env);
    }
    if (request.method === "GET" && pathname === "/api/mobile/bible/youversion/books") {
      return handleYouVersionBooksRequest(url, env);
    }
    if (request.method === "GET" && pathname === "/api/mobile/bible/youversion/chapter") {
      const provider = createEdgeMcpProvider(env, url.origin);
      return handleYouVersionChapterRequest(url, env, provider.loadChapter);
    }

    if (STATIC_API_ASSET_MAP[pathname] && (request.method === "GET" || request.method === "HEAD")) {
      if (env.ASSETS && typeof env.ASSETS.fetch === "function") {
        const assetRes = await env.ASSETS.fetch(new Request(`${url.origin}${STATIC_API_ASSET_MAP[pathname]}`));
        if (assetRes.ok) {
          return withPublicCors(assetRes, "public, max-age=60, stale-while-revalidate=3600");
        }
      }
      if (pathname === "/api/home/bible-translations-catalog") {
        return jsonResponse(
          {
            version: 1,
            defaultTranslationId: "cuv-simp",
            translations: [
              { id: "cuv-simp", labelZh: "和合本 (简体)", labelEn: "CUV Simplified", language: "zh-Hans", delivery: "bundled", enabled: true },
              { id: "cuv-trad", labelZh: "和合本 (繁體)", labelEn: "CUV Traditional", language: "zh-Hant", delivery: "bundled", enabled: true },
              { id: "web-en", labelZh: "World English Bible", labelEn: "World English Bible", language: "en", delivery: "bundled", enabled: true },
              { id: "ust-en", labelZh: "UST Simplified English", labelEn: "UST Simplified English", language: "en", delivery: "download", enabled: true },
              { id: "kjv", labelZh: "King James Version", labelEn: "King James Version", language: "en", delivery: "download", enabled: true },
            ],
          },
          200,
          { "Cache-Control": "public, max-age=300", ...PUBLIC_READ_CORS_HEADERS },
        );
      }
    }

    if (pathname === "/api/oembed" && (request.method === "GET" || request.method === "HEAD")) {
      const format = (url.searchParams.get("format") || "json").trim().toLowerCase();
      if (format !== "json") {
        return jsonResponse({ ok: false, error: "unsupported_format" }, 501, PUBLIC_READ_CORS_HEADERS);
      }
      const oembed = buildOembedResponse(url.searchParams.get("url"), {
        origin: publicOrigin,
        maxwidth: url.searchParams.get("maxwidth"),
        maxheight: url.searchParams.get("maxheight"),
        resolveMeta: resolveRouteMeta,
      });
      if (!oembed.ok) {
        return jsonResponse({ ok: false, error: oembed.error }, oembed.status, PUBLIC_READ_CORS_HEADERS);
      }
      return new Response(request.method === "HEAD" ? null : JSON.stringify(oembed.payload), {
        status: 200,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Cache-Control": "public, max-age=3600",
          ...PUBLIC_READ_CORS_HEADERS,
        },
      });
    }

    if (pathname.startsWith("/api/")) {
      return jsonResponse({ ok: false, error: "Not Found" }, 404);
    }

    if (!env.ASSETS || typeof env.ASSETS.fetch !== "function") {
      return new Response("ASSETS binding unavailable", { status: 503 });
    }

    // 4. 纯 Markdown 经文协商（/web/read/PSA/23.md、/read/PSA/23.md 或 Accept: text/markdown）
    const mdSuffixMatch = pathname.match(/^(?:\/web)?\/read\/([A-Za-z0-9]+)\/(\d+)\.md$/);
    const acceptHeader = (request.headers.get("accept") || "").toLowerCase();
    const wantsMarkdown = acceptHeader.includes("text/markdown") && !acceptHeader.includes("text/html");
    const mdChapterMatch = !mdSuffixMatch && wantsMarkdown ? pathname.match(/^(?:\/web)?\/read\/([A-Za-z0-9]+)\/(\d+)$/) : null;
    const matchedMd = mdSuffixMatch || mdChapterMatch;
    if (matchedMd && (request.method === "GET" || request.method === "HEAD")) {
      const book = resolveBook(matchedMd[1]);
      const ch = Number(matchedMd[2]);
      const tr = resolveTranslation(url.searchParams.get("t") || DEFAULT_TRANSLATION_ID);
      if (!book || !Number.isInteger(ch) || ch < 1 || ch > book.chapters || !tr) {
        return new Response(request.method === "HEAD" ? null : "# Not Found\n", {
          status: 404,
          headers: { "Content-Type": "text/markdown; charset=utf-8", Vary: "Accept", ...PUBLIC_READ_CORS_HEADERS },
        });
      }
      const provider = createEdgeMcpProvider(env, url.origin);
      const rawVerses = await provider.loadChapter(tr.id, book.id, ch);
      if (!rawVerses || rawVerses.length === 0) {
        return new Response(request.method === "HEAD" ? null : "# Not Found\n", {
          status: 404,
          headers: { "Content-Type": "text/markdown; charset=utf-8", Vary: "Accept", ...PUBLIC_READ_CORS_HEADERS },
        });
      }
      const rawRange = url.searchParams.get("v");
      const range = rawRange ? parseVerseRange(rawRange) : null;
      const verses = range ? rawVerses.filter((v) => v.verse >= range.start && v.verse <= range.end) : rawVerses;
      const md = formatChapterMarkdown({ book, chapter: ch, translation: tr, verses, verseRange: range, origin: publicOrigin });
      return new Response(request.method === "HEAD" ? null : md, {
        status: 200,
        headers: {
          "Content-Type": "text/markdown; charset=utf-8",
          "Cache-Control": "public, max-age=3600",
          Vary: "Accept",
          ...PUBLIC_READ_CORS_HEADERS,
        },
      });
    }

    // 5. 静态资源直出与分级缓存
    if (isStaticAssetFile(pathname)) {
      if (
        pathname === "/pack-manifest.json" ||
        pathname === "/v4/app-pack/pack-manifest.json" ||
        pathname === "/v4/app-pack/pack-manifest-preview.json" ||
        pathname === "/v4/app-pack/pack-manifest.signed.json" ||
        pathname === "/v4/app-pack/pack-manifest-preview.signed.json" ||
        pathname === "/v3/app-pack/pack-manifest.json" ||
        pathname === "/v2/catalog.json" ||
        pathname === "/sw.js" ||
        pathname === "/opfs-sqlite-worker.js"
      ) {
        const assetRes = await env.ASSETS.fetch(request);
        if (!assetRes.ok) return assetRes;
        return withCacheControl(assetRes, "no-cache");
      }

      /**
       * 公开只读数据允许跨域 + 边缘 PoP 缓存：
       * env.ASSETS 默认返回 `max-age=0, must-revalidate` 且 run_worker_first 每次都会进 Worker 拉取重压缩；
       * 用 caches.default + 分级 Cache-Control 让经文分片、紧凑搜索索引、串珠与伴读数据在边缘命中仅需 ~20ms、浏览器二次访问 0ms。
       */
      if (CORS_PUBLIC_READ_PREFIXES.some((p) => pathname.startsWith(p))) {
        const edgeCache =
          request.method === "GET" && typeof caches !== "undefined" && caches?.default
            ? caches.default
            : null;
        const cacheKey = edgeCache ? new Request(url.toString(), { method: "GET" }) : null;
        if (edgeCache && cacheKey) {
          const cached = await edgeCache.match(cacheKey);
          if (cached) return cached;
        }

        const assetRes = await env.ASSETS.fetch(request);
        if (!assetRes.ok) {
          // 304 / 404 也必须带跨域头（D-380）：原生壳从 pack 源跨域取这些数据，
          // 缺头时浏览器把 304 合并进旧缓存后照样判跨域失败，或把 404 报成网络错误，章末伴读整卷空白。
          const errHeaders = new Headers(assetRes.headers);
          errHeaders.set("Access-Control-Allow-Origin", "*");
          return new Response(assetRes.status === 304 || request.method === "HEAD" ? null : assetRes.body, {
            status: assetRes.status,
            statusText: assetRes.statusText,
            headers: errHeaders,
          });
        }

        const headers = new Headers(assetRes.headers);
        headers.set("Access-Control-Allow-Origin", "*");
        headers.set(
          "Cache-Control",
          "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800",
        );
        const corsRes = new Response(assetRes.body, {
          status: assetRes.status,
          statusText: assetRes.statusText,
          headers,
        });
        if (edgeCache && cacheKey) {
          const putPromise = edgeCache.put(cacheKey, corsRes.clone());
          if (ctx && typeof ctx.waitUntil === "function") {
            ctx.waitUntil(putPromise);
          } else {
            await putPromise;
          }
        }
        return corsRes;
      }

      const assetRes = await env.ASSETS.fetch(request);
      if (!assetRes.ok) return assetRes;

      if ((pathname.startsWith("/v4/app-pack/") || pathname.startsWith("/v3/app-pack/")) && pathname.endsWith(".html")) {
        const headers = new Headers(assetRes.headers);
        headers.set("Content-Type", "application/octet-stream");
        headers.set("Cache-Control", "public, max-age=0, must-revalidate");
        return new Response(request.method === "HEAD" ? null : assetRes.body, {
          status: assetRes.status,
          headers,
        });
      }
      if (
        pathname.startsWith("/assets/") ||
        pathname.startsWith("/v4/app-pack/assets/") ||
        pathname.startsWith("/v3/app-pack/assets/")
      ) {
        return withCacheControl(assetRes, "public, max-age=31536000, immutable");
      }
      if (pathname === "/manifest.webmanifest") {
        return withCacheControl(assetRes, "public, max-age=3600");
      }
      return assetRes;
    }

    // 5.5 人类浏览器访问未带 /web 前缀的旧 App 页面，统一 301 收拢到 /web/*
    if (request.method === "GET" || request.method === "HEAD") {
      const cleanPath = pathname.length > 1 ? pathname.replace(/\/+$/, "") : "/";
      const shouldRedirectToWeb =
        cleanPath === "/read" ||
        cleanPath.startsWith("/read/") ||
        cleanPath === "/explore" ||
        cleanPath.startsWith("/explore/") ||
        cleanPath === "/plan" ||
        cleanPath === "/plans" ||
        cleanPath.startsWith("/plans/") ||
        cleanPath === "/music" ||
        cleanPath === "/panorama" ||
        cleanPath === "/journey" ||
        cleanPath === "/scenes" ||
        cleanPath === "/relax" ||
        cleanPath === "/figures" ||
        cleanPath.startsWith("/figures/") ||
        cleanPath === "/ex-libris" ||
        cleanPath === "/prayer" ||
        cleanPath === "/settings" ||
        cleanPath === "/offline" ||
        cleanPath === "/welcome" ||
        cleanPath === "/about" ||
        cleanPath === "/feedback" ||
        cleanPath === "/install";
      if (shouldRedirectToWeb) {
        return Response.redirect(`${url.origin}/web${cleanPath}${url.search}`, 301);
      }
    }

    // 6. 所有页面路由统一注入人机一致的 SEO 元数据与 JSON-LD（严禁区分 User-Agent）
    const edgeCache =
      request.method === "GET" && !url.search && typeof caches !== "undefined" && caches?.default
        ? caches.default
        : null;
    const shellMeta = await getCachedShellHtmlAndBuild(env, url.origin);
    if (!shellMeta) {
      return new Response("Not Found", { status: 404 });
    }
    const htmlCacheKey =
      edgeCache && shellMeta.bundleId
        ? new Request(`${url.origin}${pathname}?__b=${encodeURIComponent(shellMeta.bundleId)}`, { method: "GET" })
        : null;
    if (edgeCache && htmlCacheKey) {
      const hit = await edgeCache.match(htmlCacheKey);
      if (hit) return hit;
    }

    let html = injectPageMeta(shellMeta.rawHtml, resolveRouteMeta(pathname), pathname, publicOrigin);
    if (request.method === "GET") html = await injectFirstPaintSnapshot(html, pathname, env, url.origin);
    html = deferShellForEarlyMap(html, pathname);
    const htmlRes = new Response(request.method === "HEAD" ? null : html, {
      status: 200,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "public, max-age=0, must-revalidate",
      },
    });
    if (edgeCache && htmlCacheKey) {
      const toCache = htmlRes.clone();
      toCache.headers.set("Cache-Control", "public, max-age=3600");
      const putPromise = edgeCache.put(htmlCacheKey, toCache);
      if (ctx && typeof ctx.waitUntil === "function") ctx.waitUntil(putPromise);
      else await putPromise;
    }
    return htmlRes;
  },
};
