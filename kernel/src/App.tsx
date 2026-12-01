import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import type { AudioStateSnapshot, ShellTabId } from "./bridge/contracts";
import { registerKernelAgentBridge } from "./bridge/agent-bridge";
import { scheduleWebOpfsWarmup } from "./bridge/opfs-sqlite-client";
import { isNativeShell, platformBridge } from "./bridge/platform-adapter";
import { ShellLayout } from "./components/ShellLayout";
import {
  consumeRestoredViewState,
  setCurrentViewSnapshotProvider,
} from "./updater/silent-updater";
import { withPaperTransition } from "./utils/view-transition";

const HomePage = lazy(() => import("./pages/HomePage"));
const PanoramaPage = lazy(() => import("./pages/PanoramaPage"));
const ReaderPage = lazy(() => import("./pages/ReaderPage"));
const PlanPage = lazy(() => import("./pages/PlanPage"));
const ExplorePage = lazy(() => import("./pages/ExplorePage"));
const FiguresPage = lazy(() => import("./pages/FiguresPage"));
const ExLibrisPage = lazy(() => import("./pages/ExLibrisPage"));
const SettingsPage = lazy(() => import("./pages/SettingsPage"));
const TvPage = lazy(() => import("./pages/TvPage"));
const StaticInfoPage = lazy(() => import("./pages/StaticInfoPage"));

type RouteState =
  | { page: "home" }
  | { page: "tv" }
  | { page: "info"; kind: "app" | "privacy" | "about" | "feedback" }
  | { page: "panorama" }
  | { page: "plan" }
  | { page: "read"; bookId: string; chapter: number }
  | { page: "explore"; slug?: string }
  | { page: "figures" }
  | { page: "ex-libris" }
  | { page: "settings" };

const TAB_TO_PATH: Record<ShellTabId, string> = {
  home: "/",
  panorama: "/panorama",
  plan: "/plan",
  read: "/read/JHN/1",
  explore: "/explore",
};

function normalizeRoutePath(raw: string): string {
  let clean = raw.trim();
  if (!clean) return "/";
  if (clean.startsWith("#")) clean = clean.slice(1);
  const qIdx = clean.indexOf("?");
  if (qIdx >= 0) {
    const queryPart = clean.slice(qIdx + 1);
    const params = new URLSearchParams(queryPart);
    const nested = params.get("route");
    if (nested) return normalizeRoutePath(nested);
    clean = clean.slice(0, qIdx);
  }
  if (!clean.startsWith("/")) clean = `/${clean}`;
  clean = clean.replace(/\/+$/, "") || "/";
  return clean;
}

function resolveRouteFromLocation(): string {
  if (typeof window === "undefined") return "/";
  const params = new URLSearchParams(window.location.search);
  const queryRoute = params.get("route");
  if (queryRoute) return normalizeRoutePath(queryRoute);

  if (window.location.hash && window.location.hash.length > 1) {
    return normalizeRoutePath(window.location.hash);
  }

  return normalizeRoutePath(window.location.pathname || "/");
}

function parseRoute(pathname: string): RouteState {
  const clean = normalizeRoutePath(pathname);
  if (clean === "/tv") return { page: "tv" };
  if (clean === "/app" || clean === "/install" || clean === "/welcome") {
    return { page: "info", kind: "app" };
  }
  if (clean === "/privacy") return { page: "info", kind: "privacy" };
  if (clean === "/about") return { page: "info", kind: "about" };
  if (clean === "/feedback") return { page: "info", kind: "feedback" };
  if (clean === "/panorama" || clean === "/index") return { page: "panorama" };
  if (
    clean === "/plan" ||
    clean === "/read/plans" ||
    clean === "/read/plan-play" ||
    clean === "/journey"
  ) {
    return { page: "plan" };
  }
  if (clean === "/figures" || clean === "/explore/figures") return { page: "figures" };
  if (clean === "/ex-libris" || clean === "/explore/achievements") {
    return { page: "ex-libris" };
  }
  if (clean === "/settings" || clean === "/login") return { page: "settings" };
  if (clean === "/explore" || clean.startsWith("/explore/")) {
    const rest = clean.slice("/explore".length).replace(/^\/+/, "");
    return rest ? { page: "explore", slug: decodeURIComponent(rest) } : { page: "explore" };
  }
  if (clean === "/read" || clean === "/read/catalog" || clean === "/read/search" || clean === "/read/favorites") {
    return { page: "read", bookId: "JHN", chapter: 1 };
  }
  if (clean.startsWith("/read/")) {
    const segs = clean.slice("/read/".length).split("/").filter(Boolean);
    const bookId = (segs[0] || "JHN").toUpperCase();
    const chapter = Math.max(1, Number(segs[1]) || 1);
    return { page: "read", bookId, chapter };
  }
  return { page: "home" };
}

function routeToTab(route: RouteState): ShellTabId {
  switch (route.page) {
    case "home":
    case "tv":
    case "info":
      return "home";
    case "panorama":
      return "panorama";
    case "plan":
      return "plan";
    case "read":
      return "read";
    case "explore":
    case "figures":
    case "ex-libris":
    case "settings":
      return "explore";
  }
}

export function App() {
  const isNative = isNativeShell();
  const [routePath, setRoutePath] = useState<string>(() => resolveRouteFromLocation());
  const [translationId, setTranslationId] = useState<string>(() => {
    try {
      return localStorage.getItem("askbible-primary-translation") || "cuv-simp";
    } catch {
      return "cuv-simp";
    }
  });
  const [lastRead, setLastRead] = useState<{ bookId: string; chapter: number }>(() => {
    try {
      const raw = localStorage.getItem("askbible-last-read");
      if (raw) return JSON.parse(raw) as { bookId: string; chapter: number };
    } catch {
      // Ignore
    }
    return { bookId: "JHN", chapter: 1 };
  });
  const [audioState, setAudioState] = useState<AudioStateSnapshot | null>(null);
  const routeStackRef = useRef<string[]>([routePath]);

  const route = parseRoute(routePath);
  const activeTab = routeToTab(route);

  const navigate = useCallback(
    (nextPath: string, pushHistory = true) => {
      const normalized = normalizeRoutePath(nextPath);
      withPaperTransition(() => {
        setRoutePath(normalized);
      });
      if (pushHistory && typeof window !== "undefined") {
        routeStackRef.current.push(normalized);
        if (isNative || window.location.protocol === "file:") {
          window.location.hash = `#${normalized}`;
        } else if (window.location.pathname !== normalized) {
          window.history.pushState(null, "", normalized);
        }
      }
      if (typeof window !== "undefined") {
        window.scrollTo({ top: 0, behavior: "auto" });
      }
    },
    [isNative],
  );

  // Web 环境空闲后台预热 OPFS + SQLite WASM 离线引擎
  useEffect(() => {
    if (!isNative) {
      scheduleWebOpfsWarmup(translationId);
    }
  }, [isNative, translationId]);

  useEffect(() => {
    return registerKernelAgentBridge({
      navigate: (path) => navigate(path),
      getRoutePath: () => routePath,
      getTranslationId: () => translationId,
      setTranslationId: (id) => {
        setTranslationId(id);
        try {
          localStorage.setItem("askbible-primary-translation", id);
        } catch {
          // Ignore
        }
      },
    });
  }, [navigate, routePath, translationId]);

  // 静默无感热更前后的精确章节、译本与像素滚动位置原地恢复
  useEffect(() => {
    const restored = consumeRestoredViewState();
    if (restored) {
      if (restored.translationId) setTranslationId(restored.translationId);
      if (restored.bookId && restored.chapter) {
        setLastRead({ bookId: restored.bookId, chapter: restored.chapter });
      }
      if (restored.route) {
        navigate(restored.route, false);
      }
      if (typeof restored.scrollY === "number" && restored.scrollY > 0) {
        requestAnimationFrame(() => {
          window.scrollTo(0, restored.scrollY);
        });
      }
    }
  }, [navigate]);

  useEffect(() => {
    setCurrentViewSnapshotProvider(() => ({
      tab: activeTab,
      route: routePath,
      bookId: route.page === "read" ? route.bookId : lastRead.bookId,
      chapter: route.page === "read" ? route.chapter : lastRead.chapter,
      translationId,
      scrollY: typeof window !== "undefined" ? window.scrollY : 0,
      savedAt: Date.now(),
    }));
  }, [activeTab, routePath, route, lastRead, translationId]);

  useEffect(() => {
    const onPop = () => setRoutePath(resolveRouteFromLocation());
    window.addEventListener("popstate", onPop);
    window.addEventListener("hashchange", onPop);

    const unsubAudio = platformBridge.on("audio.state", (snap) => {
      setAudioState(snap);
    });

    const unsubTab = platformBridge.on("shell.tabSelected", ({ tab, route: explicitRoute }) => {
      if (explicitRoute) {
        navigate(explicitRoute);
        return;
      }
      if (tab === "read") {
        navigate(`/read/${lastRead.bookId}/${lastRead.chapter}`);
      } else {
        navigate(TAB_TO_PATH[tab] || "/");
      }
    });

    const unsubBack = platformBridge.on("shell.backPressed", () => {
      if (routeStackRef.current.length > 1) {
        routeStackRef.current.pop();
        const prev = routeStackRef.current[routeStackRef.current.length - 1] || "/";
        navigate(prev, false);
      }
    });

    return () => {
      window.removeEventListener("popstate", onPop);
      window.removeEventListener("hashchange", onPop);
      unsubAudio();
      unsubTab();
      unsubBack();
    };
  }, [lastRead.bookId, lastRead.chapter, navigate]);

  function handleSelectTab(tab: ShellTabId) {
    void platformBridge.call("shell.haptic", { style: "light" });
    const nextPath =
      tab === "read"
        ? `/read/${lastRead.bookId}/${lastRead.chapter}`
        : TAB_TO_PATH[tab];
    if (isNative) {
      void platformBridge.call("shell.setTab", { tab, route: nextPath });
    }
    navigate(nextPath);
  }

  function handleOpenReader(bookId: string, chapter: number, nextTranslation?: string) {
    if (nextTranslation && nextTranslation !== translationId) {
      setTranslationId(nextTranslation);
      try {
        localStorage.setItem("askbible-primary-translation", nextTranslation);
      } catch {
        // Ignore
      }
    }
    const nextLast = { bookId: bookId.toUpperCase(), chapter };
    setLastRead(nextLast);
    try {
      localStorage.setItem("askbible-last-read", JSON.stringify(nextLast));
    } catch {
      // Ignore
    }
    const targetPath = `/read/${nextLast.bookId}/${chapter}`;
    if (isNative) {
      void platformBridge.call("shell.setTab", { tab: "read", route: targetPath });
    }
    navigate(targetPath);
  }

  function handleToggleAudioPause(stream: "music" | "scripture" | "verse") {
    void platformBridge.call("audio.intent", {
      stream,
      action: "pause",
      origin: "shell-dock",
    });
  }

  if (route.page === "tv") {
    return (
      <Suspense fallback={<div className="ab-loading">正在进入安静大屏…</div>}>
        <TvPage audioState={audioState} onExit={() => navigate("/")} />
      </Suspense>
    );
  }

  return (
    <ShellLayout
      activeTab={activeTab}
      isNative={isNative}
      audioState={audioState}
      onSelectTab={handleSelectTab}
      onNavigate={navigate}
      onToggleAudioPause={handleToggleAudioPause}
    >
      <Suspense fallback={<div className="ab-loading">正在安静展开…</div>}>
        {route.page === "home" && (
          <HomePage
            audioState={audioState}
            onOpenReader={handleOpenReader}
            onNavigate={navigate}
          />
        )}
        {route.page === "info" && (
          <StaticInfoPage kind={route.kind} onNavigate={navigate} />
        )}
        {route.page === "panorama" && (
          <PanoramaPage onOpenReader={handleOpenReader} />
        )}
        {route.page === "plan" && (
          <PlanPage audioState={audioState} onOpenReader={handleOpenReader} />
        )}
        {route.page === "read" && (
          <ReaderPage
            bookId={route.bookId}
            chapter={route.chapter}
            translationId={translationId}
            audioState={audioState}
            onChangeChapter={handleOpenReader}
          />
        )}
        {route.page === "explore" && (
          <ExplorePage
            selectedSlug={route.slug}
            onNavigate={navigate}
            onOpenReader={handleOpenReader}
          />
        )}
        {route.page === "figures" && (
          <FiguresPage onOpenReader={handleOpenReader} />
        )}
        {route.page === "ex-libris" && <ExLibrisPage />}
        {route.page === "settings" && (
          <SettingsPage onBack={() => navigate("/explore")} />
        )}
      </Suspense>
    </ShellLayout>
  );
}
