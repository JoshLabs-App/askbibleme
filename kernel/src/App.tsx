import { lazy, Suspense, useEffect, useMemo } from "react";
import { AchievementFeedbackLayer } from "@/components/achievements/AchievementFeedbackLayer";
import { AppImmersiveProvider } from "@/components/app-shell/AppImmersiveProvider";
import { AskBibleAgentBridge } from "@/components/app-shell/AskBibleAgentBridge";
import { TvAutoMode } from "@/components/app-shell/TvAutoMode";
import { AskbibleUserProvider } from "@/components/auth/AskbibleUserProvider";
import { CuvChapterAudioVoiceProvider } from "@/components/bible/CuvChapterAudioVoiceContext";
import { LocaleProvider } from "@/components/i18n/LocaleProvider";
import { MediaPlaybackCoordinatorProvider } from "@/components/media/MediaPlaybackCoordinatorProvider";
import { MemberReadingSyncBridge } from "@/components/member/MemberReadingSyncBridge";
import { MusicShellPlaybackProvider } from "@/components/music/MusicShellPlaybackContext";
import { EndpointsBoot } from "@/components/shell/EndpointsBoot";
import { ParchmentShellRouteEffect } from "@/components/shell/ParchmentShellRouteEffect";
import { PARCHMENT_SHELL_BOOT_SCRIPT } from "@/lib/read/parchment-shell-boot";
import { SYNC_HTML_DARK_CLASS_BOOT_SCRIPT } from "@/lib/read/sync-html-dark-class";
import { brandColorsToCssVars, logoBackgroundToCssVars } from "@/lib/site-branding-colors";
import { registerKernelAgentBridge } from "./bridge/agent-bridge";
import { isNativeShell } from "./bridge/platform-adapter";
import bootstrapShell from "./generated/bootstrap-shell.json";
import {
  KernelNavigationProvider,
  navigateSpa,
  useKernelLocationSnapshot,
} from "./shims/next-navigation";
import { setCurrentViewSnapshotProvider, startSilentUpdater } from "./updater/silent-updater";

const AppShellFrame = lazy(() => import("./routes/AppShellFrame"));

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
      return { shell: true, node: <ReadHomeRoute />, params: {} };
    }
    return { shell: false, node: <SiteHomeRoute />, params: {} };
  }
  if (clean === "/app") {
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
  if (clean === "/privacy") {
    return { shell: true, node: <NarrowStaticRoute kind="privacy" />, params: {} };
  }

  // Default fallback
  return { shell: true, node: <NatureHomeRoute />, params: {} };
}

function applyRootBrandCssVars() {
  if (typeof document === "undefined") return;
  const html = document.documentElement;
  const colorVars = brandColorsToCssVars(bootstrapShell.brandColors);
  const logoVars = logoBackgroundToCssVars(bootstrapShell.logoBackground as Parameters<typeof logoBackgroundToCssVars>[0]);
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

export function App() {
  const snap = useKernelLocationSnapshot();
  const resolved = useMemo(() => resolveKernelRoute(snap.pathname), [snap.pathname]);

  useEffect(() => {
    setCurrentViewSnapshotProvider(() => ({
      route: window.location.pathname + window.location.search,
    }));
    const stopUpdater = startSilentUpdater();
    const stopAgent = registerKernelAgentBridge({
      navigate: (path: string) => navigateSpa(path),
      getRoutePath: () => window.location.pathname || "/",
      getTranslationId: () => localStorage.getItem("selah-read-primary-translation") || "cuv-simp",
      setTranslationId: (id: string) => localStorage.setItem("selah-read-primary-translation", id),
    });
    return () => {
      stopUpdater();
      stopAgent();
    };
  }, []);

  return (
    <KernelNavigationProvider params={resolved.params}>
      <AppImmersiveProvider>
        <LocaleProvider>
          <AskbibleUserProvider>
            <MemberReadingSyncBridge />
            <AchievementFeedbackLayer />
            <CuvChapterAudioVoiceProvider>
              <MusicShellPlaybackProvider>
                <MediaPlaybackCoordinatorProvider>
                  <ParchmentShellRouteEffect />
                  <Suspense fallback={null}>
                    {resolved.shell ? (
                      <AppShellFrame>{resolved.node}</AppShellFrame>
                    ) : (
                      resolved.node
                    )}
                  </Suspense>
                  <EndpointsBoot />
                  <AskBibleAgentBridge />
                  {!isNativeShell() && <TvAutoMode />}
                </MediaPlaybackCoordinatorProvider>
              </MusicShellPlaybackProvider>
            </CuvChapterAudioVoiceProvider>
          </AskbibleUserProvider>
        </LocaleProvider>
      </AppImmersiveProvider>
    </KernelNavigationProvider>
  );
}
