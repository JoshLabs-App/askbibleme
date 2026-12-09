import { Component, lazy, Suspense, useEffect, useMemo, useState, type ReactNode } from "react";
import { AppImmersiveProvider } from "@/components/app-shell/AppImmersiveProvider";
import { AskbibleUserProvider } from "@/components/auth/AskbibleUserProvider";
import { LocaleProvider } from "@/components/i18n/LocaleProvider";
import { PARCHMENT_SHELL_BOOT_SCRIPT } from "@/lib/read/parchment-shell-boot";
import { SYNC_HTML_DARK_CLASS_BOOT_SCRIPT } from "@/lib/read/sync-html-dark-class";
import { brandColorsToCssVars, logoBackgroundToCssVars } from "@/lib/site-branding-colors";
import { registerKernelAgentBridge } from "./bridge/agent-bridge";
import { isNativeShell, platformBridge } from "./bridge/platform-adapter";
import bootstrapBrand from "./generated/bootstrap-brand.json";
import {
  KernelNavigationProvider,
  navigateSpa,
  useKernelLocationSnapshot,
} from "./shims/next-navigation";
import { setCurrentViewSnapshotProvider, startSilentUpdater, tryAutoChunkReload } from "./updater/silent-updater";
import { runWhenIdle } from "./utils/view-transition";

const AppShellFrame = lazy(() => import("./routes/AppShellFrame"));
const EndpointsBoot = lazy(() =>
  import("@/components/shell/EndpointsBoot").then((m) => ({ default: m.EndpointsBoot })),
);
const TvAutoMode = lazy(() =>
  import("@/components/app-shell/TvAutoMode").then((m) => ({ default: m.TvAutoMode })),
);

const SiteHomeRoute = lazy(() =>
  import("./routes/SiteRoutes").then((m) => ({ default: m.SiteHomeRoute })),
);
const AppDownloadRoute = lazy(() =>
  import("./routes/SiteRoutes").then((m) => ({ default: m.AppDownloadRoute })),
);
const TvRoute = lazy(() =>
  import("./routes/SiteRoutes").then((m) => ({ default: m.TvRoute })),
);
const LoginRoute = lazy(() =>
  import("./routes/SiteRoutes").then((m) => ({ default: m.LoginRoute })),
);

const ReadHomeRoute = lazy(() =>
  import("./routes/ShellReadRoutes").then((m) => ({ default: m.ReadHomeRoute })),
);
const ReadStandaloneCatalogRoute = lazy(() =>
  import("./routes/ShellReadRoutes").then((m) => ({ default: m.ReadStandaloneCatalogRoute })),
);
const ReadSearchRoute = lazy(() =>
  import("./routes/ShellReadRoutes").then((m) => ({ default: m.ReadSearchRoute })),
);
const ReadFavoritesRoute = lazy(() =>
  import("./routes/ShellReadRoutes").then((m) => ({ default: m.ReadFavoritesRoute })),
);
const ReadTranslationsRoute = lazy(() =>
  import("./routes/ShellReadRoutes").then((m) => ({ default: m.ReadTranslationsRoute })),
);
const ReadPlanPlayRoute = lazy(() =>
  import("./routes/ShellReadRoutes").then((m) => ({ default: m.ReadPlanPlayRoute })),
);
const ReadPlansListRoute = lazy(() =>
  import("./routes/ShellReadRoutes").then((m) => ({ default: m.ReadPlansListRoute })),
);
const ReadPlanDetailRoute = lazy(() =>
  import("./routes/ShellReadRoutes").then((m) => ({ default: m.ReadPlanDetailRoute })),
);
const ReadChapterRoute = lazy(() =>
  import("./routes/ShellReadRoutes").then((m) => ({ default: m.ReadChapterRoute })),
);

const NatureHomeRoute = lazy(() =>
  import("./routes/ShellExploreRoutes").then((m) => ({ default: m.NatureHomeRoute })),
);
const ScenesRoute = lazy(() =>
  import("./routes/ShellExploreRoutes").then((m) => ({ default: m.ScenesRoute })),
);
const MusicRoute = lazy(() =>
  import("./routes/ShellExploreRoutes").then((m) => ({ default: m.MusicRoute })),
);
const RelaxRoute = lazy(() =>
  import("./routes/ShellExploreRoutes").then((m) => ({ default: m.RelaxRoute })),
);
const WelcomeRoute = lazy(() =>
  import("./routes/ShellExploreRoutes").then((m) => ({ default: m.WelcomeRoute })),
);
const OfflineRoute = lazy(() =>
  import("./routes/ShellExploreRoutes").then((m) => ({ default: m.OfflineRoute })),
);
const PanoramaRoute = lazy(() =>
  import("./routes/ShellExploreRoutes").then((m) => ({ default: m.PanoramaRoute })),
);
const ExploreHomeRoute = lazy(() =>
  import("./routes/ShellExploreRoutes").then((m) => ({ default: m.ExploreHomeRoute })),
);
const AchievementsRoute = lazy(() =>
  import("./routes/ShellExploreRoutes").then((m) => ({ default: m.AchievementsRoute })),
);
const ExploreFiguresRoute = lazy(() =>
  import("./routes/ShellExploreRoutes").then((m) => ({ default: m.ExploreFiguresRoute })),
);
const ExploreFigureDetailRoute = lazy(() =>
  import("./routes/ShellExploreRoutes").then((m) => ({ default: m.ExploreFigureDetailRoute })),
);
const ExploreArticleRoute = lazy(() =>
  import("./routes/ShellExploreRoutes").then((m) => ({ default: m.ExploreArticleRoute })),
);
const ExploreHistoricalCreedsRoute = lazy(() =>
  import("./routes/ShellExploreRoutes").then((m) => ({ default: m.ExploreHistoricalCreedsRoute })),
);
const ExploreReadingPlannerRoute = lazy(() =>
  import("./routes/ShellExploreRoutes").then((m) => ({ default: m.ExploreReadingPlannerRoute })),
);
const ExplorePoolSubpageRoute = lazy(() =>
  import("./routes/ShellExploreRoutes").then((m) => ({ default: m.ExplorePoolSubpageRoute })),
);
const ExploreYearDayCountRoute = lazy(() =>
  import("./routes/ShellExploreRoutes").then((m) => ({ default: m.ExploreYearDayCountRoute })),
);
const NarrowStaticRoute = lazy(() =>
  import("./routes/ShellExploreRoutes").then((m) => ({ default: m.NarrowStaticRoute })),
);

type ResolvedRoute =
  | { shell: false; node: React.ReactNode; params: Record<string, string> }
  | { shell: true; node: React.ReactNode; params: Record<string, string> };

function resolveKernelRoute(pathname: string): ResolvedRoute {
  const clean = pathname.length > 1 ? pathname.replace(/\/+$/, "") : "/";

  // 1. Standalone routes (no AppShell fixed chrome)
  if (clean === "/") {
    if (isNativeShell()) {
      const pureWeb = typeof document !== "undefined" && document.documentElement.dataset.pureWebShell === "1";
      return { shell: true, node: pureWeb ? <NatureHomeRoute /> : <ReadHomeRoute />, params: {} };
    }
    return { shell: false, node: <SiteHomeRoute />, params: {} };
  }
  if (clean === "/app" || clean === "/download") {
    return { shell: false, node: <AppDownloadRoute />, params: {} };
  }
  if (clean === "/tv") {
    return { shell: false, node: <TvRoute />, params: {} };
  }
  if (clean === "/login" || clean === "/register") {
    return { shell: false, node: <LoginRoute />, params: {} };
  }

  // 2. App-shell routes
  if (clean === "/web" || clean === "/nature" || clean === "/index") {
    return { shell: true, node: <NatureHomeRoute />, params: {} };
  }
  if (clean === "/scenes") {
    return { shell: true, node: <ScenesRoute />, params: {} };
  }
  if (clean === "/music") {
    return { shell: true, node: <MusicRoute />, params: {} };
  }
  if (clean === "/relax") {
    return { shell: true, node: <RelaxRoute />, params: {} };
  }
  if (clean === "/welcome") {
    return { shell: true, node: <WelcomeRoute />, params: {} };
  }
  if (clean === "/offline") {
    return { shell: true, node: <OfflineRoute />, params: {} };
  }
  if (clean === "/panorama") {
    return { shell: true, node: <PanoramaRoute />, params: {} };
  }
  if (clean === "/journey") {
    return { shell: true, node: <PanoramaRoute withExploreChrome />, params: {} };
  }

  // Read routes
  if (clean === "/read") {
    return { shell: true, node: <ReadHomeRoute />, params: {} };
  }
  if (clean === "/read/read" || clean === "/read/catalog") {
    return { shell: true, node: <ReadStandaloneCatalogRoute />, params: {} };
  }
  if (clean === "/read/search") {
    return { shell: true, node: <ReadSearchRoute />, params: {} };
  }
  if (clean === "/read/favorites") {
    return { shell: true, node: <ReadFavoritesRoute />, params: {} };
  }
  if (clean === "/read/translations" || clean === "/settings") {
    return { shell: true, node: <ReadTranslationsRoute />, params: {} };
  }
  if (clean === "/read/plan-play" || clean === "/plan") {
    return { shell: true, node: <ReadPlanPlayRoute />, params: {} };
  }
  if (clean === "/read/plans") {
    return { shell: true, node: <ReadPlansListRoute />, params: {} };
  }
  const planDetailMatch = /^\/read\/plans\/([^/]+)$/.exec(clean);
  if (planDetailMatch) {
    const planId = decodeURIComponent(planDetailMatch[1]);
    return {
      shell: true,
      node: <ReadPlanDetailRoute planId={planId} />,
      params: { planId },
    };
  }
  const chapterMatch = /^\/read\/([A-Za-z0-9]+)\/(\d+)$/.exec(clean);
  if (chapterMatch) {
    const bookId = chapterMatch[1].toUpperCase();
    const chapter = Math.max(1, Number(chapterMatch[2]) || 1);
    return {
      shell: true,
      node: <ReadChapterRoute bookId={bookId} chapter={chapter} />,
      params: { bookId, chapter: String(chapter) },
    };
  }

  // Explore routes
  if (clean === "/explore") {
    return { shell: true, node: <ExploreHomeRoute />, params: {} };
  }
  if (clean === "/explore/achievements" || clean === "/ex-libris") {
    return { shell: true, node: <AchievementsRoute />, params: {} };
  }
  if (clean === "/explore/figures" || clean === "/figures") {
    return { shell: true, node: <ExploreFiguresRoute />, params: {} };
  }
  const figureSlugMatch = /^\/explore\/figures\/([^/]+)$/.exec(clean);
  if (figureSlugMatch) {
    const slug = decodeURIComponent(figureSlugMatch[1]);
    return {
      shell: true,
      node: <ExploreFigureDetailRoute slug={slug} />,
      params: { slug },
    };
  }
  const articleSlugMatch = /^\/explore\/articles\/([^/]+)$/.exec(clean);
  if (articleSlugMatch) {
    const slug = decodeURIComponent(articleSlugMatch[1]);
    return {
      shell: true,
      node: <ExploreArticleRoute slug={slug} />,
      params: { slug },
    };
  }
  if (clean === "/explore/historical-creeds") {
    return { shell: true, node: <ExploreHistoricalCreedsRoute />, params: {} };
  }
  if (clean === "/explore/reading-planner") {
    return { shell: true, node: <ExploreReadingPlannerRoute />, params: {} };
  }
  if (clean === "/explore/narrow-gate") {
    return { shell: true, node: <ExplorePoolSubpageRoute kind="narrow-gate" />, params: {} };
  }
  if (clean === "/explore/praise-worship") {
    return { shell: true, node: <ExplorePoolSubpageRoute kind="praise-worship" />, params: {} };
  }
  if (clean === "/explore/prayer" || clean === "/prayer") {
    return { shell: true, node: <ExplorePoolSubpageRoute kind="prayer" />, params: {} };
  }
  if (clean === "/explore/year-day-count" || clean === "/explore/years-days-eternity") {
    return { shell: true, node: <ExploreYearDayCountRoute />, params: {} };
  }

  // Narrow parchment info routes
  if (clean === "/about") {
    return { shell: true, node: <NarrowStaticRoute kind="about" />, params: {} };
  }
  if (clean === "/feedback") {
    return { shell: true, node: <NarrowStaticRoute kind="feedback" />, params: {} };
  }
  if (clean === "/install") {
    return { shell: true, node: <NarrowStaticRoute kind="install" />, params: {} };
  }
  if (clean === "/privacy" || clean === "/terms" || clean === "/support") {
    return { shell: true, node: <NarrowStaticRoute kind={clean === "/support" ? "feedback" : "privacy"} />, params: {} };
  }

  // Default fallback
  return { shell: true, node: <NatureHomeRoute />, params: {} };
}

function applyRootBrandCssVars() {
  if (typeof document === "undefined") return;
  const html = document.documentElement;
  const colorVars = brandColorsToCssVars(bootstrapBrand.brandColors);
  const logoVars = logoBackgroundToCssVars(bootstrapBrand.logoBackground as Parameters<typeof logoBackgroundToCssVars>[0]);
  for (const [k, v] of Object.entries({ ...colorVars, ...logoVars })) {
    if (typeof v === "string") {
      html.style.setProperty(k, v);
    }
  }
  try {
    new Function(SYNC_HTML_DARK_CLASS_BOOT_SCRIPT)();
    new Function(PARCHMENT_SHELL_BOOT_SCRIPT)();
  } catch {
    // Ignore boot script errors
  }
}

applyRootBrandCssVars();

function isDynamicChunkError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err || "");
  return /ChunkLoadError|Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module/i.test(
    msg,
  );
}

let bootHealthySent = false;
let bootFatalDetected = false;

class KernelRouteErrorBoundary extends Component<
  { routeKey: string; children: ReactNode },
  { hasError: boolean; errorKey: string }
> {
  state = { hasError: false, errorKey: "" };

  static getDerivedStateFromError(_err: unknown) {
    return { hasError: true };
  }

  componentDidCatch(err: unknown) {
    if (isDynamicChunkError(err)) {
      if (tryAutoChunkReload()) return;
    }
    if (!bootHealthySent && isNativeShell()) {
      bootFatalDetected = true;
      const reason = err instanceof Error ? err.message : String(err || "react_render_error");
      void platformBridge
        .call("pack.bootFailed", {
          reason: reason.slice(0, 120),
          route: window.location.pathname || "/",
        })
        .catch(() => {});
    }
  }

  componentDidUpdate(prevProps: { routeKey: string }) {
    if (this.state.hasError && prevProps.routeKey !== this.props.routeKey) {
      this.setState({ hasError: false, errorKey: "" });
    }
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    const isEn =
      typeof document !== "undefined" && /^en/i.test(document.documentElement.lang || "");
    return (
      <div
        role="alert"
        data-kernel-error-boundary="1"
        className="flex min-h-[70dvh] flex-col items-center justify-center gap-3 px-6 text-center text-[var(--ab-c-bark-800)]"
      >
        <p className="m-0 text-[16px] font-semibold">
          {isEn ? "Page could not load" : "页面加载遇到问题"}
        </p>
        <p className="m-0 max-w-xs text-[13.5px] leading-relaxed text-[var(--ab-c-umber-500)]">
          {isEn
            ? "Please reload to restore the page."
            : "请轻点下方按钮重新载入当前页面。"}
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="mt-1 rounded-xl bg-[var(--ab-c-amber-800)] px-5 py-2.5 text-[14px] font-semibold text-[var(--ab-c-paper-50)]"
        >
          {isEn ? "Reload" : "重新加载"}
        </button>
      </div>
    );
  }
}

export function App() {
  const snap = useKernelLocationSnapshot();
  const resolved = useMemo(() => resolveKernelRoute(snap.pathname), [snap.pathname]);
  const [idleBootReady, setIdleBootReady] = useState(false);

  useEffect(() => runWhenIdle(() => setIdleBootReady(true), 600), []);

  useEffect(() => {
    setCurrentViewSnapshotProvider(() => ({
      route: window.location.pathname + window.location.search,
    }));
    const stopUpdater = startSilentUpdater();
    let healthTimer: number | null = null;
    if (isNativeShell() && !bootHealthySent) {
      let attempts = 0;
      const verifyDomAndReport = () => {
        if (bootHealthySent || bootFatalDetected) return;
        if (document.querySelector('[data-kernel-error-boundary="1"]')) {
          bootFatalDetected = true;
          return;
        }
        const rootEl = document.getElementById("root");
        const hasVisibleText = (rootEl?.innerText?.trim().length ?? 0) > 0;
        const hasVisibleContent = Boolean(rootEl?.querySelector("main, article, section, canvas, iframe, svg, img, video, button"));
        if (hasVisibleText || hasVisibleContent) {
          bootHealthySent = true;
          void platformBridge
            .call("pack.bootHealthy", { mounted: true, route: window.location.pathname || "/" })
            .catch(() => {});
          return;
        }
        attempts += 1;
        if (attempts < 45) {
          healthTimer = window.setTimeout(verifyDomAndReport, 120);
        }
      };
      requestAnimationFrame(() => {
        healthTimer = window.setTimeout(verifyDomAndReport, 80);
      });
    }
    const stopAgent = registerKernelAgentBridge({
      navigate: (path: string) => navigateSpa(path),
      getRoutePath: () => window.location.pathname || "/",
      getTranslationId: () => localStorage.getItem("selah-read-primary-translation") || "cuv-simp",
      setTranslationId: (id: string) => localStorage.setItem("selah-read-primary-translation", id),
    });
    return () => {
      if (healthTimer !== null) window.clearTimeout(healthTimer);
      stopUpdater();
      stopAgent();
    };
  }, []);

  return (
    <KernelNavigationProvider params={resolved.params}>
      <AppImmersiveProvider>
        <LocaleProvider>
          <AskbibleUserProvider>
            <KernelRouteErrorBoundary routeKey={snap.pathname}>
              <Suspense fallback={null}>
                {resolved.shell ? (
                  <AppShellFrame>{resolved.node}</AppShellFrame>
                ) : (
                  resolved.node
                )}
              </Suspense>
            </KernelRouteErrorBoundary>
            {idleBootReady ? (
              <Suspense fallback={null}>
                <EndpointsBoot />
                {!isNativeShell() && <TvAutoMode />}
              </Suspense>
            ) : null}
          </AskbibleUserProvider>
        </LocaleProvider>
      </AppImmersiveProvider>
    </KernelNavigationProvider>
  );
}
