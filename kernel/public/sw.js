/* AskBible.me Pure Kernel Service Worker (Web/PWA only; never registered in native shell) */
/* eslint-disable no-restricted-globals */

const CACHE_PREFIX = "askbible-pack-";
const DEFAULT_BUCKET = `${CACHE_PREFIX}shell-v3`;
const SCRIPTURE_BUCKET = "askbible-scripture-v1";
const DATA_BUCKET = "askbible-data-v1";
const CORE_PRECACHE = ["/web", "/manifest.webmanifest"];
const DATA_PREFIXES = ["/xrefs/", "/read/info-edition/", "/read/companion/"];

function isBypassPath(pathname) {
  return (
    pathname.startsWith("/local-db/") ||
    pathname.startsWith("/api/") ||
    pathname.startsWith("/v3/app-pack/") ||
    pathname.startsWith("/v4/app-pack/") ||
    pathname === "/pack-manifest.json" ||
    pathname === "/app-build.json" ||
    pathname === "/sw.js" ||
    pathname === "/opfs-sqlite-worker.js"
  );
}

function isStaticSiteNav(pathname) {
  return (
    pathname === "/" ||
    pathname === "/download" ||
    pathname === "/download/" ||
    pathname === "/app" ||
    pathname === "/app/" ||
    pathname === "/privacy" ||
    pathname === "/privacy/"
  );
}

async function cacheFirst(req, bucket) {
  const cache = await caches.open(bucket);
  const cached = await cache.match(req);
  if (cached && cached.status === 200) return cached;
  try {
    const res = await fetch(req);
    if (res.ok && res.status === 200) {
      void cache.put(req, res.clone());
    }
    return res;
  } catch {
    return cached || Response.error();
  }
}

// 热更配置与小数据（首页模块、自然场景设置、endpoints 等）：网络优先，离线才用缓存。
// 缓存优先 / 先旧后新会让老用户在新页面上拿到上一版配置（听到 D-317 同类问题，寻到 D-377）。
async function networkFirst(req, bucket) {
  const cache = await caches.open(bucket);
  try {
    const res = await fetch(req, { cache: "no-cache" });
    if (res.ok && res.status === 200) {
      void cache.put(req, res.clone());
    }
    return res;
  } catch {
    const cached = await cache.match(req, { ignoreSearch: true });
    return (cached && cached.status === 200 ? cached : null) || Response.error();
  }
}

function isMutableConfigPath(pathname) {
  return (
    pathname.startsWith("/api-static/") ||
    pathname.startsWith("/data/") ||
    /\.(json|webmanifest|html|js)$/.test(pathname)
  );
}

async function staleWhileRevalidate(req, bucket) {
  const cache = await caches.open(bucket);
  const cached = await cache.match(req);
  const networkPromise = fetch(req)
    .then((res) => {
      if (res.ok && res.status === 200) {
        void cache.put(req, res.clone());
      }
      return res;
    })
    .catch(() => null);
  return (cached && cached.status === 200 ? cached : null) || (await networkPromise) || Response.error();
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(DEFAULT_BUCKET);
      await Promise.all(
        CORE_PRECACHE.map(async (path) => {
          try {
            const res = await fetch(path, { cache: "no-cache" });
            if (res.ok && res.status === 200) await cache.put(path, res);
          } catch {
            // Skip failed shell item when offline
          }
        }),
      );
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keep = new Set([DEFAULT_BUCKET, SCRIPTURE_BUCKET, DATA_BUCKET]);
      const keys = await caches.keys();
      await Promise.all(
        keys.map((key) => {
          if ((key.startsWith(CACHE_PREFIX) || key.startsWith("selah-")) && !keep.has(key)) {
            return caches.delete(key);
          }
          return Promise.resolve();
        }),
      );
      if (self.registration?.navigationPreload) {
        await self.registration.navigationPreload.enable().catch(() => {});
      }
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("message", (event) => {
  const type = event.data && event.data.type;
  if (type === "SKIP_WAITING" || type === "SELAH_SKIP_WAITING") {
    self.skipWaiting();
  }
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET" || req.headers.has("Range")) return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin || isBypassPath(url.pathname)) return;

  if (req.mode === "navigate") {
    event.respondWith(
      (async () => {
        const cache = await caches.open(DEFAULT_BUCKET);
        const siteNav = isStaticSiteNav(url.pathname);
        try {
          const preloaded = event.preloadResponse ? await event.preloadResponse.catch(() => null) : null;
          const network = preloaded || (await fetch(req));
          if (network && network.ok && network.status === 200) {
            if (siteNav) {
              void cache.put(req, network.clone());
            } else if (url.pathname === "/web" || url.pathname === "/web/") {
              void cache.put("/web", network.clone());
            }
            return network;
          }
        } catch {
          // Offline fallback
        }
        if (siteNav) {
          return (await cache.match(req)) || Response.error();
        }
        return (await cache.match("/web")) || Response.error();
      })(),
    );
    return;
  }

  if (url.pathname.startsWith("/assets/")) {
    event.respondWith(cacheFirst(req, DEFAULT_BUCKET));
    return;
  }

  if (url.pathname.startsWith("/scripture/")) {
    event.respondWith(staleWhileRevalidate(req, SCRIPTURE_BUCKET));
    return;
  }

  if (DATA_PREFIXES.some((prefix) => url.pathname.startsWith(prefix))) {
    event.respondWith(staleWhileRevalidate(req, DATA_BUCKET));
    return;
  }

  if (isMutableConfigPath(url.pathname)) {
    event.respondWith(networkFirst(req, DATA_BUCKET));
    return;
  }

  event.respondWith(cacheFirst(req, DEFAULT_BUCKET));
});
