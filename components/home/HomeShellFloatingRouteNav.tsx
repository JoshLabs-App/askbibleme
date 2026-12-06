"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ReadChapterActionChrome } from "@/components/bible/ReadChapterActionChrome";
import { ReadChapterCatalogQuickPicker } from "@/components/bible/ReadChapterCatalogQuickPicker";
import { ReadScriptureAudioDockStrip } from "@/components/bible/ReadScriptureAudioDockStrip";
import { useScriptureDockOverride } from "@/lib/read/scripture-dock-override";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { useMusicShellPlayback } from "@/components/music/MusicShellPlaybackContext";
import { ShellMaterialIcon } from "@/components/shell/ShellMaterialIcon";
import { isCuvChapterAudioEffectiveSrc } from "@/lib/bible/parse-cuv-chapter-audio-src";
import { isReadPlanPlayPath, readPlanPlayHref } from "@/lib/read/read-plan-play-route";
import { isExploreHomeRoute } from "@/lib/explore/explore-route-chrome";
import { isReadBibleHomeRoute } from "@/lib/read/read-route-chrome";
import { parseReadChapterPathname } from "@/lib/read/resolve-chapter-page-scripture-play-target";
import { shouldShowReadScriptureAudioDock } from "@/lib/read/read-scripture-dock-visibility";
import { useReadChapterPageAudioAvailable } from "@/hooks/useReadChapterPageAudioAvailable";
import {
  shellTabMaterialIcon,
  type ShellTabMaterialIconName,
} from "@/lib/shell/shell-chrome-icons";
import {
  computeShellBottomDockClearancePx,
  SHELL_BOTTOM_DOCK_CLEARANCE_VAR,
} from "@/lib/shell/shell-bottom-dock-clearance";
import { WEB_APP_HOME_PATH, isWebAppHomePath } from "@/lib/web-app-home-path";

type NavItemDef = {
  key: "home" | "panorama" | "today" | "read" | "study";
  href: string;
  zhLabel: string;
  enLabel: string;
  match: (p: string) => boolean;
  materialIcon: ShellTabMaterialIconName;
};

const homeItem: NavItemDef = {
  key: "home",
  href: WEB_APP_HOME_PATH,
  zhLabel: "首页",
  enLabel: "Home",
  match: (p) =>
    isWebAppHomePath(p) ||
    p === "" ||
    p === "/nature" ||
    p.startsWith("/nature/") ||
    p === "/music" ||
    p.startsWith("/music/"),
  materialIcon: shellTabMaterialIcon("home"),
};

const panoramaItem: NavItemDef = {
  key: "panorama",
  href: "/panorama",
  zhLabel: "地图",
  enLabel: "Atlas",
  match: (p) =>
    p === "/panorama" ||
    p.startsWith("/panorama/") ||
    p === "/journey" ||
    p.startsWith("/journey/"),
  materialIcon: shellTabMaterialIcon("panorama"),
};

const todayItem: NavItemDef = {
  key: "today",
  href: "/read/plan-play",
  zhLabel: "今日",
  enLabel: "Today",
  match: (p) => isReadPlanPlayPath(p) || p === "/read/plans" || p.startsWith("/read/plans/"),
  materialIcon: shellTabMaterialIcon("today"),
};

const readItem: NavItemDef = {
  key: "read",
  href: "/read",
  zhLabel: "圣经",
  enLabel: "Bible",
  match: (p) =>
    (p === "/read" || p.startsWith("/read/")) &&
    !isReadPlanPlayPath(p) &&
    p !== "/read/plans" &&
    !p.startsWith("/read/plans/"),
  materialIcon: shellTabMaterialIcon("read"),
};

const studyItem: NavItemDef = {
  key: "study",
  href: "/explore",
  zhLabel: "探索",
  enLabel: "Explore",
  match: (p) => p === "/explore" || p.startsWith("/explore/"),
  materialIcon: shellTabMaterialIcon("explore"),
};

function shellHref(path: string, shellRoot: string): string {
  if (!shellRoot) return path === "/" ? WEB_APP_HOME_PATH : path;
  if (path === "/") return shellRoot;
  return `${shellRoot}${path}`;
}

function buildAllNavItems(shellRoot: string): NavItemDef[] {
  if (!shellRoot) return [homeItem, panoramaItem, todayItem, readItem, studyItem];
  return [
    {
      ...homeItem,
      href: shellHref("/", shellRoot),
      match: (p) => p === shellRoot || p === `${shellRoot}/` || p.startsWith(`${shellRoot}/music`),
    },
    {
      ...panoramaItem,
      href: shellHref("/panorama", shellRoot),
      match: (p) =>
        p.startsWith(`${shellRoot}/panorama`) || p.startsWith(`${shellRoot}/journey`),
    },
    {
      ...todayItem,
      href: shellHref("/read/plan-play", shellRoot),
      match: (p) => p.startsWith(`${shellRoot}/read/plan-play`) || p.startsWith(`${shellRoot}/read/plans`),
    },
    {
      ...readItem,
      href: shellHref("/read", shellRoot),
      match: (p) =>
        p.startsWith(`${shellRoot}/read`) &&
        !p.startsWith(`${shellRoot}/read/plan-play`) &&
        !p.startsWith(`${shellRoot}/read/plans`),
    },
    {
      ...studyItem,
      href: shellHref("/explore", shellRoot),
      match: (p) => p.startsWith(`${shellRoot}/explore`),
    },
  ];
}

function iconLinkClass(active: boolean) {
  return [
    "home-bottom-nav__tab",
    active ? "home-bottom-nav__tab--active" : "",
  ]
    .filter(Boolean)
    .join(" ");
}

function parseReadChapterRoute(pathname: string): { bookId: string; chapter: number } | null {
  const match = pathname.match(/^\/read\/([A-Za-z0-9_]+)\/(\d+)(?:\/)?$/);
  if (!match) return null;
  const chapter = Number(match[2]);
  if (!Number.isInteger(chapter) || chapter < 1) return null;
  return { bookId: match[1].toUpperCase(), chapter };
}

type Placement = "fixedShell" | "videoStage";

type Props = { placement: Placement; /** 电视壳：`/tv` */ shellRoot?: string };

/**
 * 原底栏路由 + 壳层播放：Material Icons 与 App `ShellTabBar` 同名同尺寸。
 */
export function HomeShellFloatingRouteNav({ placement, shellRoot = "" }: Props) {
  const pathname = usePathname() ?? "";
  const router = useRouter();
  const { t, locale } = useLocale();
  const { playing, effectiveSrc, loading } = useMusicShellPlayback();
  const readChapterRoute = useMemo(() => parseReadChapterRoute(pathname), [pathname]);
  const isPlanPlay = isReadPlanPlayPath(pathname);
  const readChapterAudioAvailable = useReadChapterPageAudioAvailable();
  const onChapterPage = parseReadChapterPathname(pathname) !== null;
  const [readCatalogOpen, setReadCatalogOpen] = useState(false);
  const navItems = buildAllNavItems(shellRoot);
  const onReadTab = navItems.find((item) => item.key === "read")?.match(pathname) ?? false;
  const scriptureActive = playing && isCuvChapterAudioEffectiveSrc(effectiveSrc);

  /** 全 App 一个播放坞（D-309/D-320）：读经页常驻，其它页（含地图）在播经时同一个坞 */
  const planDockOverride = useScriptureDockOverride();
  const showFullScriptureDock =
    (isPlanPlay && planDockOverride !== null) ||
    (!isPlanPlay &&
    (onReadTab || scriptureActive || (loading && isCuvChapterAudioEffectiveSrc(effectiveSrc))) &&
    shouldShowReadScriptureAudioDock({
      readChapterAudioAvailable,
      onChapterPage,
      playing: scriptureActive,
      scripturePreparing: loading && (scriptureActive || onChapterPage),
    }));

  const [planDockPresent, setPlanDockPresent] = useState(false);

  useEffect(() => {
    if (!isPlanPlay) setPlanDockPresent(false);
  }, [isPlanPlay]);

  useEffect(() => {
    const syncPlanDock = () => {
      setPlanDockPresent(
        document.documentElement.getAttribute("data-plan-play-dock") === "1",
      );
    };
    syncPlanDock();
    window.addEventListener("askbible:plan-dock-change", syncPlanDock);
    return () => window.removeEventListener("askbible:plan-dock-change", syncPlanDock);
  }, []);

  const anyFullDock = showFullScriptureDock || (isPlanPlay && planDockPresent);
  const outerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (readChapterRoute === null) setReadCatalogOpen(false);
  }, [readChapterRoute]);

  useEffect(() => {
    if (placement !== "fixedShell") return;
    const root = document.documentElement;
    if (anyFullDock) {
      root.setAttribute("data-shell-scripture-dock", "1");
    } else {
      root.removeAttribute("data-shell-scripture-dock");
    }
    return () => {
      root.removeAttribute("data-shell-scripture-dock");
    };
  }, [placement, anyFullDock]);

  useLayoutEffect(() => {
    if (placement !== "fixedShell") return;
    const root = document.documentElement;
    const navEl = outerRef.current;
    if (!navEl) return;

    const syncClearance = () => {
      const navRect = navEl.getBoundingClientRect();
      const scrollEl =
        document.querySelector<HTMLElement>(".read-bible-parchment-scroll") ??
        document.querySelector<HTMLElement>("[data-app-shell-scroll]");
      const coveredPx = computeShellBottomDockClearancePx({
        viewportHeight: window.innerHeight || 0,
        scrollBottom: scrollEl ? scrollEl.getBoundingClientRect().bottom : 0,
        navTop: navRect.top,
        navBottom: navRect.bottom,
        navHeight: navRect.height,
      });
      if (coveredPx > 0) {
        root.style.setProperty(SHELL_BOTTOM_DOCK_CLEARANCE_VAR, `${coveredPx}px`);
      } else {
        root.style.removeProperty(SHELL_BOTTOM_DOCK_CLEARANCE_VAR);
      }
    };

    syncClearance();
    const raf = requestAnimationFrame(syncClearance);
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(syncClearance) : null;
    ro?.observe(navEl);
    const scrollEl =
      document.querySelector<HTMLElement>(".read-bible-parchment-scroll") ??
      document.querySelector<HTMLElement>("[data-app-shell-scroll]");
    if (scrollEl) ro?.observe(scrollEl);
    window.addEventListener("resize", syncClearance);
    window.visualViewport?.addEventListener("resize", syncClearance);
    window.visualViewport?.addEventListener("scroll", syncClearance);

    return () => {
      cancelAnimationFrame(raf);
      ro?.disconnect();
      window.removeEventListener("resize", syncClearance);
      window.visualViewport?.removeEventListener("resize", syncClearance);
      window.visualViewport?.removeEventListener("scroll", syncClearance);
      root.style.removeProperty(SHELL_BOTTOM_DOCK_CLEARANCE_VAR);
    };
  }, [placement, pathname, anyFullDock, scriptureActive]);

  const outer =
    placement === "fixedShell"
      ? "home-bottom-nav pointer-events-none fixed inset-x-0 bottom-0 z-30 flex flex-col items-center justify-end gap-2 px-4 pb-[max(0.5rem,env(safe-area-inset-bottom,0px))] pt-0"
      : "pointer-events-none absolute inset-x-0 bottom-0 z-[18] flex flex-col items-center justify-end gap-2 px-4 pb-[max(0.5rem,env(safe-area-inset-bottom,0px))] pt-0";

  const itemLabel = (item: NavItemDef) =>
    locale === "en" ? item.enLabel : item.zhLabel;

  const renderPillContent = (item: NavItemDef, active: boolean) => {
    const color = active ? "currentColor" : "currentColor";
    return (
      <>
        <ShellMaterialIcon
          name={item.materialIcon}
          size={27}
          color={color}
          className="home-bottom-nav__tab-icon"
        />
        <span className="sr-only">{itemLabel(item)}</span>
      </>
    );
  };

  const renderIconLink = (item: NavItemDef) => {
    const active = item.match(pathname);
    const label = itemLabel(item);
    if (item.key === "read" && readChapterRoute !== null) {
      return (
        <button
          key={item.key}
          type="button"
          title={label}
          aria-current={active ? "page" : undefined}
          aria-label={label}
          className={`appearance-none border-0 bg-transparent p-0 ${iconLinkClass(active)}`}
          onClick={() => setReadCatalogOpen((value) => !value)}
        >
          {renderPillContent(item, active)}
        </button>
      );
    }
    if (item.key === "read") {
      return (
        <Link
          key={item.key}
          href={item.href}
          title={label}
          aria-current={active ? "page" : undefined}
          aria-label={label}
          className={iconLinkClass(active)}
          onClick={(event) => {
            if (!active) return;
            event.preventDefault();
            if (isReadBibleHomeRoute(pathname)) return;
            router.replace(shellHref("/read", shellRoot));
          }}
        >
          {renderPillContent(item, active)}
        </Link>
      );
    }
    if (item.key === "study") {
      return (
        <Link
          key={item.key}
          href={item.href}
          title={label}
          aria-current={active ? "page" : undefined}
          aria-label={label}
          className={iconLinkClass(active)}
          onClick={(event) => {
            if (!active) return;
            event.preventDefault();
            if (isExploreHomeRoute(pathname)) return;
            router.replace(shellHref("/explore", shellRoot));
          }}
        >
          {renderPillContent(item, active)}
        </Link>
      );
    }
    if (item.key === "today") {
      return (
        <Link
          key={item.key}
          href={shellRoot ? item.href : readPlanPlayHref()}
          title={label}
          aria-current={active ? "page" : undefined}
          aria-label={label}
          className={iconLinkClass(active)}
        >
          {renderPillContent(item, active)}
        </Link>
      );
    }
    return (
      <Link
        key={item.key}
        href={item.href}
        title={label}
        aria-current={active ? "page" : undefined}
        aria-label={label}
        className={iconLinkClass(active)}
      >
        {renderPillContent(item, active)}
      </Link>
    );
  };

  const readCatalogSheet =
    readChapterRoute !== null ? (
      <ReadChapterCatalogQuickPicker
        bookId={readChapterRoute.bookId}
        chapter={readChapterRoute.chapter}
        open={readCatalogOpen}
        onOpenChange={setReadCatalogOpen}
      />
    ) : null;

  return (
    <div ref={outerRef} className={outer}>
      {placement === "fixedShell" ? (
        <div id="askbible-shell-dock-slot" className="flex w-full justify-center empty:hidden" />
      ) : null}
      {showFullScriptureDock ? (
        <ReadScriptureAudioDockStrip placement={placement} />
      ) : null}
      <ReadChapterActionChrome />
      <nav
        className="home-bottom-nav__bar home-bottom-nav__bar--parchment pointer-events-auto"
        aria-label={t("nav.mainLabel")}
      >
        {navItems.map(renderIconLink)}
      </nav>
      {readCatalogSheet}
    </div>
  );
}
