const XD_ORIGIN = "https://xd.askbible.me";
const HUB_ORIGIN = "https://askbible.me";

const PUBLIC_CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
  "Access-Control-Allow-Headers": "Accept, Content-Type",
};

const MACHINE_EXACT_PATHS = new Set([
  "/pack-manifest.json",
  "/app-build.json",
  "/sw.js",
  "/opfs-sqlite-worker.js",
  "/manifest.webmanifest",
  "/llms-full.txt",
  "/mcp",
  "/api/mcp",
]);

const MACHINE_PREFIXES = [
  "/v3/app-pack/",
  "/v4/app-pack/",
  "/v2/",
  "/api/",
  "/.well-known/",
  "/scripture/",
  "/xrefs/",
  "/data/",
  "/api-static/",
  "/read/companion/",
  "/read/info-edition/",
  "/read/open-usfm-chapter-segments.",
  "/verse-timings/",
  "/music/uploads/",
  "/nature/uploads/",
  "/nature/audio-uploads/",
  "/assets/",
  "/icons/",
  "/fonts/",
  "/vendor/",
  "/_snap/",
  "/site/",
  "/branding/",
];

const HUMAN_WEB_APP_PATHS = [
  "/read",
  "/explore",
  "/plan",
  "/plans",
  "/music",
  "/panorama",
  "/journey",
  "/scenes",
  "/relax",
  "/figures",
  "/ex-libris",
  "/prayer",
  "/about",
  "/feedback",
  "/install",
  "/settings",
  "/offline",
  "/welcome",
];

function isMarkdownPassageRequest(pathname, request) {
  if (/^(?:\/web)?\/read\/[A-Za-z0-9]+\/\d+\.md$/.test(pathname)) return true;
  if (/^(?:\/web)?\/read\/[A-Za-z0-9]+\/\d+$/.test(pathname)) {
    const accept = (request.headers.get("accept") || "").toLowerCase();
    const reqHeaders = (request.headers.get("access-control-request-headers") || "").toLowerCase();
    return (accept.includes("text/markdown") && !accept.includes("text/html")) || reqHeaders.includes("accept");
  }
  return false;
}

function isMachineOrLegacyAppPath(pathname, request) {
  if (MACHINE_EXACT_PATHS.has(pathname)) return true;
  if (MACHINE_PREFIXES.some((p) => pathname.startsWith(p))) return true;
  if (isMarkdownPassageRequest(pathname, request)) return true;
  const lastSeg = pathname.slice(pathname.lastIndexOf("/") + 1);
  if (/\.(?:json|js|mjs|css|webp|png|jpg|jpeg|svg|woff2?|ttf|mp3|m4a|mp4|webm|sqlite|wasm)$/i.test(lastSeg)) {
    return true;
  }
  return false;
}

function resolveHumanXdRedirect(pathname, search) {
  const clean = pathname.length > 1 ? pathname.replace(/\/+$/, "") : "/";
  if (clean === "/web" || clean.startsWith("/web/")) {
    return `${XD_ORIGIN}${clean}${search}`;
  }
  if (clean === "/app" || clean === "/download") {
    return `${XD_ORIGIN}/download${search}`;
  }
  if (clean === "/tv" || clean === "/login" || clean === "/register" || clean === "/terms" || clean === "/support") {
    return `${XD_ORIGIN}${clean}${search}`;
  }
  if (HUMAN_WEB_APP_PATHS.some((p) => clean === p || clean.startsWith(`${p}/`))) {
    return `${XD_ORIGIN}/web${clean}${search}`;
  }
  return null;
}

async function serveHubAsset(env, origin, assetPath, contentType, cacheControl = "public, max-age=300") {
  if (!env.ASSETS || typeof env.ASSETS.fetch !== "function") {
    return new Response("ASSETS binding unavailable", { status: 503 });
  }
  const res = await env.ASSETS.fetch(new Request(`${origin}${assetPath}`, { method: "GET" }));
  if (!res.ok) return new Response("Not Found", { status: 404 });
  const headers = new Headers(res.headers);
  if (contentType) headers.set("Content-Type", contentType);
  headers.set("Cache-Control", cacheControl);
  headers.set("Access-Control-Allow-Origin", "*");
  return new Response(res.body, { status: 200, headers });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const { pathname, search } = url;

    // 1. www.askbible.me → 301 到根域 askbible.me
    if (url.hostname.toLowerCase() === "www.askbible.me") {
      return Response.redirect(`${HUB_ORIGIN}${pathname}${search}`, 301);
    }

    // 2. MCP POST / 请求透传给 askbible-web
    if (pathname === "/" && request.method === "POST") {
      if (env.ASKBIBLE_WEB && typeof env.ASKBIBLE_WEB.fetch === "function") {
        return env.ASKBIBLE_WEB.fetch(request);
      }
      return new Response("ASKBIBLE_WEB binding unavailable", { status: 503 });
    }

    // 3. 认证与同步透传 askbible-sync Service Binding（保活老端与共享通行证）
    if (
      pathname === "/api/sync" ||
      pathname.startsWith("/api/sync/") ||
      pathname === "/api/auth" ||
      pathname.startsWith("/api/auth/")
    ) {
      if (env.ASKBIBLE_SYNC && typeof env.ASKBIBLE_SYNC.fetch === "function") {
        return env.ASKBIBLE_SYNC.fetch(request);
      }
      if (env.ASKBIBLE_WEB && typeof env.ASKBIBLE_WEB.fetch === "function") {
        return env.ASKBIBLE_WEB.fetch(request);
      }
      return new Response("ASKBIBLE_SYNC binding unavailable", { status: 503 });
    }

    // 4. 老版 App 机器接口、热更包与静态只读数据原地透传 askbible-web（绝不 301）
    if (isMachineOrLegacyAppPath(pathname, request)) {
      if (env.ASKBIBLE_WEB && typeof env.ASKBIBLE_WEB.fetch === "function") {
        return env.ASKBIBLE_WEB.fetch(request);
      }
      return new Response("ASKBIBLE_WEB binding unavailable", { status: 503 });
    }

    // 5. Hub 平台站自有文档与资源
    if (request.method === "OPTIONS" && (pathname === "/" || pathname === "/privacy" || pathname === "/llms.txt" || pathname === "/robots.txt" || pathname === "/sitemap.xml")) {
      return new Response(null, { status: 204, headers: { ...PUBLIC_CORS, "Access-Control-Max-Age": "86400" } });
    }

    if (request.method === "GET" || request.method === "HEAD") {
      if (pathname === "/" || pathname === "/index.html") {
        const res = await serveHubAsset(env, url.origin, "/index.html", "text/html; charset=utf-8", "public, max-age=60, must-revalidate");
        return request.method === "HEAD" ? new Response(null, { status: res.status, headers: res.headers }) : res;
      }
      if (pathname === "/privacy" || pathname === "/privacy.html") {
        const res = await serveHubAsset(env, url.origin, "/privacy.html", "text/html; charset=utf-8");
        return request.method === "HEAD" ? new Response(null, { status: res.status, headers: res.headers }) : res;
      }
      if (pathname === "/favicon.ico") {
        const res = await serveHubAsset(env, url.origin, "/favicon.ico", "image/x-icon", "public, max-age=86400");
        return request.method === "HEAD" ? new Response(null, { status: res.status, headers: res.headers }) : res;
      }
      if (pathname === "/llms.txt") {
        const res = await serveHubAsset(env, url.origin, "/llms.txt", "text/plain; charset=utf-8", "public, max-age=3600");
        return request.method === "HEAD" ? new Response(null, { status: res.status, headers: res.headers }) : res;
      }
      if (pathname === "/robots.txt") {
        const res = await serveHubAsset(env, url.origin, "/robots.txt", "text/plain; charset=utf-8", "public, max-age=3600");
        return request.method === "HEAD" ? new Response(null, { status: res.status, headers: res.headers }) : res;
      }
      if (pathname === "/sitemap.xml") {
        const res = await serveHubAsset(env, url.origin, "/sitemap.xml", "application/xml; charset=utf-8", "public, max-age=3600");
        return request.method === "HEAD" ? new Response(null, { status: res.status, headers: res.headers }) : res;
      }
      if (pathname.startsWith("/hub-assets/")) {
        const res = await env.ASSETS.fetch(request);
        if (res.ok) return res;
      }

      // 6. 人类旧网页链接 301 到 xd.askbible.me
      const xdTarget = resolveHumanXdRedirect(pathname, search);
      if (xdTarget) {
        return Response.redirect(xdTarget, 301);
      }
    }

    return new Response("Not Found", { status: 404 });
  },
};
