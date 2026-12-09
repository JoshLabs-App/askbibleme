import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./tokens/tokens.css";
import "@/app/tokens.css";
import "@/app/globals.css";
import "@/app/(app-shell)/read/read-parchment-background.css";
import "@/app/(app-shell)/read/read-parchment-shell-chrome.css";
import "./tokens/page-titles.css";
import "./tokens/native-shell-overrides.css";
import { installKernelRuntimePatches } from "./shims/native-api-shim";
import { toInternalAppPath } from "./shims/next-navigation";
import { isNativeShell } from "./bridge/platform-adapter";
import { App } from "./App";
import { ensureEnMessages } from "@/lib/i18n/messages";
import { LOCALE_STORAGE_KEY } from "@/lib/i18n/config";
import { scheduleKdMapWarm } from "./kd-map-warm";
import { tryAutoChunkReload } from "./updater/silent-updater";

if (typeof window !== "undefined") {
  window.addEventListener("vite:preloadError", (ev) => {
    if (tryAutoChunkReload()) ev.preventDefault();
  });
}

installKernelRuntimePatches();

function isStandalonePath(pathname: string): boolean {
  if (isNativeShell()) return false;
  const clean = pathname.length > 1 ? pathname.replace(/\/+$/, "") : "/";
  return (
    clean === "/" ||
    clean === "/download" ||
    clean === "/app" ||
    clean === "/tv" ||
    clean === "/login" ||
    clean === "/register"
  );
}

// 地图页首次冷开：index.html 已先起「看到」地图 iframe（#ab-kd-early）。它与外壳同一个主线程，
// 先让地图跑起来、外壳晚一点再执行（代码已由 modulepreload 并行下载），最多等 3 秒（D-304）
function bootKernel() {
  // 冷开时按地址提前并行下载本页路由代码，不等外壳渲染完再串行拉（D-304）；本页数据在 index.html 里更早发出
  {
    const path = toInternalAppPath(window.location.pathname);
    try {
      // 英文用户：首屏前就开始拉英文文案，减少先闪中文
      if (window.localStorage.getItem(LOCALE_STORAGE_KEY) === "en" || (!window.localStorage.getItem(LOCALE_STORAGE_KEY) && !/^zh/i.test(navigator.language)))
        void ensureEnMessages().catch(() => {});
    } catch {
      /* ignore */
    }
    if (isStandalonePath(path)) {
      void import("./routes/SiteRoutes").catch(() => {});
    } else {
      void import("./routes/AppShellFrame").catch(() => {});
      if (path.startsWith("/read")) {
        void import("./routes/ShellReadRoutes").catch(() => {});
      } else if (path.startsWith("/explore") || path === "/panorama" || path === "/journey" || path === "/figures") {
        void import("./routes/ShellExploreRoutes").catch(() => {});
      }
    }
  }

  const rootEl = document.getElementById("root");
  if (rootEl) {
    document.body.classList.add("min-h-screen", "font-sans", "text-[15px]", "leading-relaxed");
    createRoot(rootEl).render(
      <StrictMode>
        <App />
      </StrictMode>,
    );
    // 通知原生壳热更包首帧已健康挂载，解除 NativeMediaBridge 看门狗（避免 3s 超时误判回滚并拉黑 bundleId）
    const reportBootHealthy = () => {
      const w = window as unknown as {
        AskBibleBridge?: { call?: (method: string, params?: Record<string, unknown>) => Promise<unknown> };
      };
      void w.AskBibleBridge?.call?.("pack.bootHealthy", { mounted: true })?.catch?.(() => {});
    };
    requestAnimationFrame(() => {
      reportBootHealthy();
      window.setTimeout(reportBootHealthy, 350);
    });
  }
}

const earlyMap = document.getElementById("ab-kd-early");
if (earlyMap && !earlyMap.hasAttribute("data-loaded")) {
  let booted = false;
  const go = () => {
    if (booted) return;
    booted = true;
    bootKernel();
  };
  earlyMap.addEventListener("ab-ready", go, { once: true });
  window.setTimeout(go, 3500);
} else {
  bootKernel();
}
scheduleKdMapWarm();
