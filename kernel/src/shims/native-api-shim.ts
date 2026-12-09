/**
 * 纯静态内核 API 拦截与原生轻壳适配层：
 * 1. 将原 Next.js 只读 `/api/*` 请求无缝映射至本地 `/api-static/*` 或静态 `/data/*`，确保 Web 与飞行模式下的 iOS/Android WebView 0ms 可用；
 * 2. 在原生壳内设置 `html[data-native-shell="1"]`，隐藏与原生底栏/播放坞重复的 Web 底栏与音频条，并将远程数据请求回落至公网域名。
 */
import { isNativeShell } from "../bridge/platform-adapter";

const STATIC_API_MAP: Record<string, string> = {
  "/api/music/companion": "/api-static/music-companion.json",
  "/api/home/bible-translations-catalog": "/api-static/bible-translations-catalog.json",
  "/api/nature/settings": "/api-static/nature-settings.json",
  "/api/nature/prefetch-srcs": "/api-static/nature-prefetch-srcs.json",
  "/api/golden-verses/backgrounds": "/api-static/golden-verse-backgrounds.json",
  "/api/mobile/explore/modules": "/api-static/explore-modules.json",
  "/api/mobile/explore/featured-articles": "/data/static-bundles/explore-featured-articles.json",
  "/api/mobile/explore/legacy-figures": "/data/static-bundles/legacy-figures-mobile.json",
};

const DEFAULT_REMOTE_ORIGIN = "https://askbible.me";
declare const __ASKBIBLE_BUNDLE_ID__: string | undefined;
const API_STATIC_REV =
  typeof __ASKBIBLE_BUNDLE_ID__ === "string" ? __ASKBIBLE_BUNDLE_ID__ : "";
let installed = false;

function getRemoteOrigin(): string {
  if (typeof window === "undefined") return DEFAULT_REMOTE_ORIGIN;
  const raw = (window as unknown as { __ASKBIBLE_INIT__?: { siteBase?: string } }).__ASKBIBLE_INIT__?.siteBase;
  if (typeof raw === "string" && /^https:\/\/[^/]+/i.test(raw.trim())) {
    return raw.trim().replace(/\/+$/, "");
  }
  return DEFAULT_REMOTE_ORIGIN;
}

export function installKernelRuntimePatches(): void {
  if (installed || typeof window === "undefined") return;
  installed = true;

  const native = isNativeShell();
  if (native) {
    document.documentElement.dataset.nativeShell = "1";
  }
  const initCfg = (
    window as unknown as {
      __ASKBIBLE_INIT__?: { pureWebShell?: boolean; topInset?: number; bottomInset?: number };
    }
  ).__ASKBIBLE_INIT__;
  if (initCfg?.pureWebShell) {
    document.documentElement.dataset.pureWebShell = "1";
    if (typeof initCfg.topInset === "number") {
      document.documentElement.style.setProperty("--askbible-safe-top", `${initCfg.topInset}px`);
    }
    if (typeof initCfg.bottomInset === "number") {
      document.documentElement.style.setProperty("--askbible-safe-bottom", `${initCfg.bottomInset}px`);
    }
  }

  const rawFetch = window.fetch.bind(window);

  window.fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const reqUrl =
      typeof input === "string"
        ? input
        : input instanceof URL
          ? input.toString()
          : input.url;

    let parsed: URL | null = null;
    try {
      parsed = new URL(reqUrl, window.location.origin);
    } catch {
      return rawFetch(input, init);
    }

    const sameOrigin = parsed.origin === window.location.origin;
    if (!sameOrigin) {
      return rawFetch(input, init);
    }

    const pathname = parsed.pathname;

    // 1. Telemetry / TV debug beacon no-op
    if (pathname === "/api/tv-report") {
      return new Response(null, { status: 204 });
    }

    // 2. Static JSON API map
    const mappedStatic = STATIC_API_MAP[pathname];
    if (mappedStatic && (!init?.method || init.method.toUpperCase() === "GET")) {
      const revQuery = API_STATIC_REV ? `?v=${encodeURIComponent(API_STATIC_REV)}` : "";
      if (native && mappedStatic.startsWith("/data/")) {
        return rawFetch(`${getRemoteOrigin()}${mappedStatic}${revQuery}`, init);
      }
      return rawFetch(native ? mappedStatic : `${mappedStatic}${revQuery}`, init);
    }

    // 3. Reading plan day endpoint: /api/read/reading-plan/:planId?dayIndex=N
    const planMatch = /^\/api\/read\/reading-plan\/([^/]+)$/.exec(pathname);
    if (planMatch) {
      const planId = decodeURIComponent(planMatch[1]);
      const dayIndex = Math.max(0, Number(parsed.searchParams.get("dayIndex") || "0") || 0);
      const planJsonUrl = native
        ? `${getRemoteOrigin()}/data/bible-reading-plans/${encodeURIComponent(planId)}.json`
        : `/data/bible-reading-plans/${encodeURIComponent(planId)}.json`;
      const planRes = await rawFetch(planJsonUrl);
      if (!planRes.ok) {
        return new Response(JSON.stringify({ error: "not_found" }), { status: 404 });
      }
      const bundle = (await planRes.json()) as {
        planId?: string;
        name?: string;
        totalDays?: number;
        days?: Array<{ day?: number; readings?: unknown[] }>;
      };
      const days = Array.isArray(bundle.days) ? bundle.days : [];
      const clamped = days.length > 0 ? dayIndex % days.length : 0;
      const dayEntry = days[clamped] ?? { day: clamped + 1, readings: [] };
      return new Response(
        JSON.stringify({
          ok: true,
          planId: bundle.planId ?? planId,
          dayIndex: clamped,
          totalDays: bundle.totalDays ?? days.length,
          day: dayEntry,
        }),
        {
          status: 200,
          headers: { "Content-Type": "application/json; charset=utf-8" },
        },
      );
    }

    // 4. In Native AppPackWebView, forward /api/sync/* and non-bundled /data/* or /scripture/* to remote edge
    if (
      native &&
      (pathname.startsWith("/api/sync/") ||
        pathname.startsWith("/data/chapter-segments/") ||
        pathname.startsWith("/data/home-prayer-pools/") ||
        pathname.startsWith("/data/bible-reading-plans/") ||
        pathname.startsWith("/data/static-bundles/") ||
        pathname.startsWith("/data/historical-creeds/") ||
        pathname.startsWith("/read/companion/") ||
        pathname.startsWith("/read/info-edition/") ||
        pathname.startsWith("/read/open-usfm-chapter-segments.") ||
        pathname.startsWith("/scripture/") ||
        pathname.startsWith("/xrefs/") ||
        pathname.startsWith("/verse-timings/"))
    ) {
      return rawFetch(`${getRemoteOrigin()}${pathname}${parsed.search}`, init);
    }

    return rawFetch(input, init);
  };
}
