import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { ShellTabId } from "../bridge/contracts";
import { isNativeShell, platformBridge } from "../bridge/platform-adapter";
import { withPaperTransition } from "../utils/view-transition";

export class ReadonlyURLSearchParams extends URLSearchParams {}

export class RedirectError extends Error {
  readonly destination: string;
  constructor(destination: string) {
    super(`NEXT_REDIRECT:${destination}`);
    this.destination = destination;
  }
}

export class NotFoundError extends Error {
  constructor() {
    super("NEXT_NOT_FOUND");
  }
}

type LocationSnapshot = {
  pathname: string;
  search: string;
};

function readBrowserLocation(): LocationSnapshot {
  if (typeof window === "undefined") {
    return { pathname: "/", search: "" };
  }
  const winAny = window as unknown as {
    __ASKBIBLE_INIT__?: { route?: string };
    __ASKBIBLE_INIT_STATE__?: { route?: string };
  };
  const initNative = winAny.__ASKBIBLE_INIT__?.route ?? winAny.__ASKBIBLE_INIT_STATE__?.route;
  let rawPath = window.location.pathname || "/";
  let rawSearch = window.location.search || "";

  if (
    isNativeShell() &&
    (rawPath === "/" || rawPath === "/index.html" || rawPath === "/app/index.html") &&
    initNative &&
    initNative !== "/"
  ) {
    const qIdx = initNative.indexOf("?");
    if (qIdx >= 0) {
      rawPath = initNative.slice(0, qIdx) || "/";
      rawSearch = initNative.slice(qIdx);
    } else {
      rawPath = initNative;
    }
  }
  const normalizedPath =
    rawPath === "/index.html" || rawPath === "/app/index.html"
      ? "/"
      : rawPath.length > 1
        ? rawPath.replace(/\/+$/, "")
        : "/";
  return { pathname: normalizedPath || "/", search: rawSearch };
}

type RouterContextValue = {
  pathname: string;
  search: string;
  params: Record<string, string>;
  navigate: (href: string, opts?: { replace?: boolean; scroll?: boolean }) => void;
};

const RouterContext = createContext<RouterContextValue | null>(null);

const externalListeners = new Set<(snap: LocationSnapshot) => void>();
let currentSnapshot: LocationSnapshot = readBrowserLocation();

function emitSnapshot(next: LocationSnapshot) {
  currentSnapshot = next;
  for (const fn of externalListeners) {
    fn(next);
  }
}

function resolveTabForPath(pathname: string): ShellTabId | null {
  if (pathname === "/panorama" || pathname === "/journey") return "panorama";
  if (pathname.startsWith("/read/plan") || pathname === "/plan") return "plan";
  if (pathname.startsWith("/read")) return "read";
  if (pathname.startsWith("/explore") || pathname === "/ex-libris" || pathname === "/figures" || pathname === "/prayer") {
    return "explore";
  }
  if (
    pathname === "/" ||
    pathname === "/web" ||
    pathname === "/nature" ||
    pathname === "/index" ||
    pathname === "/music" ||
    pathname === "/scenes" ||
    pathname === "/relax"
  ) {
    return "home";
  }
  // 独立内页（如 /login, /register, /settings, /about, /feedback, /privacy, /install）保持当前宿主 Tab，不强制跳回原生首页销毁 WebView
  return null;
}

function syncNativeRouteSideEffects(pathname: string) {
  if (!isNativeShell()) return;
  const tab = resolveTabForPath(pathname);
  if (!tab) return;
  void platformBridge.call("shell.setTab", { tab, route: pathname });
}

/**
 * 原生壳（iOS / 安卓）的播放坞由壳自己画，壳只在知道「当前开着哪章」时才出坞。
 * 章页由内核渲染，所以内核每到一个章路由都要报给壳（含首屏、站内跳章、返回键），
 * 否则 App 里看经文底下没有播放栏。同一章只报一次；离开章页后清掉，回来再报。
 */
let lastReportedChapterKey: string | null = null;
const NATIVE_CHAPTER_ROUTE = /^\/read\/([A-Za-z0-9_]+)\/(\d+)\/?$/;

export function reportNativeChapterRoute(pathname: string) {
  if (!isNativeShell()) return;
  const m = pathname.match(NATIVE_CHAPTER_ROUTE);
  if (!m) {
    lastReportedChapterKey = null;
    return;
  }
  const bookId = String(m[1]).toUpperCase();
  const chapter = Number(m[2]);
  if (!Number.isInteger(chapter) || chapter < 1) return;
  const key = `${bookId}.${chapter}`;
  if (key === lastReportedChapterKey) return;
  lastReportedChapterKey = key;
  void platformBridge.call("reader.openChapter", { bookId, chapter }).catch(() => {
    lastReportedChapterKey = null;
  });
}

export function navigateSpa(href: string, opts?: { replace?: boolean; scroll?: boolean }) {
  if (typeof window === "undefined") return;
  if (/^(https?:|mailto:|tel:|tingdao:|chadao:|askbible:)/i.test(href)) {
    window.location.href = href;
    return;
  }
  const u = new URL(href, window.location.origin);
  const nextPath = u.pathname.length > 1 ? u.pathname.replace(/\/+$/, "") : "/";
  const nextSearch = u.search || "";
  const fullUrl = `${nextPath}${nextSearch}${u.hash || ""}`;

  withPaperTransition(() => {
    try {
      if (opts?.replace) {
        window.history.replaceState(null, "", fullUrl);
      } else {
        window.history.pushState(null, "", fullUrl);
      }
    } catch {
      // Custom URL scheme fallback when history pushState restricts path
    }
    emitSnapshot({ pathname: nextPath, search: nextSearch });
    syncNativeRouteSideEffects(nextPath);
    if (opts?.scroll !== false) {
      const scroller = document.querySelector(".app-shell-scroll-area");
      if (scroller) scroller.scrollTop = 0;
      window.scrollTo(0, 0);
    }
  });
}

function resolveTabDefaultRoute(tab: ShellTabId): string {
  switch (tab) {
    case "panorama":
      return "/panorama";
    case "plan":
      return "/read/plan-play";
    case "read":
      return "/read";
    case "explore":
      return "/explore";
    case "home":
    default:
      return "/web";
  }
}

export function KernelNavigationProvider({
  params,
  children,
}: {
  params: Record<string, string>;
  children: ReactNode;
}) {
  const [snap, setSnap] = useState<LocationSnapshot>(() => currentSnapshot);

  useEffect(() => {
    reportNativeChapterRoute(snap.pathname);
  }, [snap.pathname]);

  useEffect(() => {
    const listener = (next: LocationSnapshot) => setSnap(next);
    externalListeners.add(listener);

    const onPop = () => emitSnapshot(readBrowserLocation());
    window.addEventListener("popstate", onPop);

    const offTab = platformBridge.on("shell.tabSelected", ({ tab, route }) => {
      const target = route || resolveTabDefaultRoute(tab);
      const u = new URL(target, "https://askbible.me");
      const nextPath = u.pathname.length > 1 ? u.pathname.replace(/\/+$/, "") : "/";
      const nextSearch = u.search || "";
      try {
        window.history.replaceState(null, "", `${nextPath}${nextSearch}`);
      } catch {
        // Ignore custom scheme history restriction
      }
      emitSnapshot({ pathname: nextPath, search: nextSearch });
    });

    if (isNativeShell()) {
      const latest = readBrowserLocation();
      if (latest.pathname !== currentSnapshot.pathname || latest.search !== currentSnapshot.search) {
        emitSnapshot(latest);
      }
    }

    const offBack = platformBridge.on("shell.backPressed", () => {
      if (window.history.length > 1) {
        window.history.back();
      }
    });

    return () => {
      externalListeners.delete(listener);
      window.removeEventListener("popstate", onPop);
      offTab();
      offBack();
    };
  }, []);

  const navigate = useCallback((href: string, opts?: { replace?: boolean; scroll?: boolean }) => {
    navigateSpa(href, opts);
  }, []);

  const value = useMemo<RouterContextValue>(
    () => ({
      pathname: snap.pathname,
      search: snap.search,
      params,
      navigate,
    }),
    [snap.pathname, snap.search, params, navigate],
  );

  return <RouterContext.Provider value={value}>{children}</RouterContext.Provider>;
}

export function useKernelLocationSnapshot(): LocationSnapshot {
  const [snap, setSnap] = useState<LocationSnapshot>(() => currentSnapshot);
  useEffect(() => {
    const listener = (next: LocationSnapshot) => setSnap(next);
    externalListeners.add(listener);
    const onPop = () => emitSnapshot(readBrowserLocation());
    window.addEventListener("popstate", onPop);
    const offTab = platformBridge.on("shell.tabSelected", ({ tab, route }) => {
      const target = route || resolveTabDefaultRoute(tab);
      const u = new URL(target, "https://askbible.me");
      const nextPath = u.pathname.length > 1 ? u.pathname.replace(/\/+$/, "") : "/";
      const nextSearch = u.search || "";
      emitSnapshot({ pathname: nextPath, search: nextSearch });
    });
    if (isNativeShell()) {
      const latest = readBrowserLocation();
      if (latest.pathname !== currentSnapshot.pathname || latest.search !== currentSnapshot.search) {
        emitSnapshot(latest);
      }
    }
    return () => {
      externalListeners.delete(listener);
      window.removeEventListener("popstate", onPop);
      offTab();
    };
  }, []);
  return snap;
}

export function usePathname(): string {
  const ctx = useContext(RouterContext);
  return ctx ? ctx.pathname : currentSnapshot.pathname;
}

export function useSearchParams(): ReadonlyURLSearchParams {
  const ctx = useContext(RouterContext);
  const search = ctx ? ctx.search : currentSnapshot.search;
  return useMemo(() => new ReadonlyURLSearchParams(search), [search]);
}

export function useParams<T extends Record<string, string | string[]> = Record<string, string>>(): T {
  const ctx = useContext(RouterContext);
  return (ctx?.params ?? {}) as unknown as T;
}

export function useRouter() {
  return useMemo(
    () => ({
      push: (href: string, opts?: { scroll?: boolean }) => navigateSpa(href, { replace: false, scroll: opts?.scroll }),
      replace: (href: string, opts?: { scroll?: boolean }) => navigateSpa(href, { replace: true, scroll: opts?.scroll }),
      back: () => {
        if (typeof window !== "undefined" && window.history.length > 1) {
          window.history.back();
        } else {
          navigateSpa(isNativeShell() ? "/read" : "/web", { replace: true });
        }
      },
      forward: () => {
        if (typeof window !== "undefined") window.history.forward();
      },
      refresh: () => {
        emitSnapshot({ ...currentSnapshot });
      },
      prefetch: () => {},
    }),
    [],
  );
}

export function redirect(url: string): never {
  navigateSpa(url, { replace: true });
  throw new RedirectError(url);
}

export function permanentRedirect(url: string): never {
  return redirect(url);
}

export function notFound(): never {
  throw new NotFoundError();
}
