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
import { isKandaoMessageOrigin } from "@/lib/read/kandao-index";
import { isReadPlanPlayPath, readPlanPlayHref } from "@/lib/read/read-plan-play-route";
import { isExploreHomeRoute } from "@/lib/explore/explore-route-chrome";
import { isReadBibleHomeRoute } from "@/lib/read/read-route-chrome";
import { parseReadChapterPathname } from "@/lib/read/resolve-chapter-page-scripture-play-target";
import { shouldShowReadScriptureAudioDock } from "@/lib/read/read-scripture-dock-visibility";
import { useReadChapterPageAudioAvailable } from "@/hooks/useReadChapterPageAudioAvailable";
import { useReadChapterSpreadLayout } from "@/hooks/useReadChapterSpreadLayout";
import {
  shellTabMaterialIcon,
  type ShellTabMaterialIconName,
} from "@/lib/shell/shell-chrome-icons";
import {
  computeShellBottomDockClearancePx,
  SHELL_BOTTOM_DOCK_CLEARANCE_VAR,
  SHELL_BOTTOM_TABBAR_CLEARANCE_VAR,
} from "@/lib/shell/shell-bottom-dock-clearance";
import { WEB_APP_HOME_PATH, isWebAppHomePath } from "@/lib/web-app-home-path";
import shellTabsData from "@/data/shell-tabs.json";

type ConfiguredShellSlot = {
  slot: number;
  id: string;
  mode?: string;
  route?: string;
  dock?: string;
  reselect?: string;
  iconSvgPath?: string;
  iconSvgFill?: boolean;
  label?: Record<string, string>;
};

type NavItemDef = {
  key: string;
  href: string;
  zhLabel: string;
  zhTwLabel?: string;
  enLabel: string;
  match: (p: string) => boolean;
  materialIcon: ShellTabMaterialIconName;
  iconSvgPath?: string;
  iconSvgFill?: boolean;
  external?: boolean;
};

const MAX_CONFIGURED_SLOTS = 7;

function slotPrefixPath(rawRoute: string): string {
  return rawRoute.split("?")[0]?.replace(/\/\{[^}]+\}/g, "").replace(/\/+$/, "") || "/";
}

function buildConfiguredNavItems(): NavItemDef[] {
  const rawSlots = Array.isArray((shellTabsData as { slots?: ConfiguredShellSlot[] }).slots)
    ? (shellTabsData as { slots: ConfiguredShellSlot[] }).slots
    : [];
  const cap = Math.max(1, Math.min(MAX_CONFIGURED_SLOTS, Number((shellTabsData as { maxSlots?: number }).maxSlots) || MAX_CONFIGURED_SLOTS));
  const sorted = [...rawSlots]
    .filter((s) => Boolean(s?.id))
    .sort((a, b) => (a.slot || 99) - (b.slot || 99))
    .slice(0, cap);

  if (sorted.length === 0) return [homeItem, panoramaItem, todayItem, readItem, studyItem];

  return sorted.map((s) => {
    const rawRoute = (s.route || "").trim();
    const isExt = s.mode === "external" || rawRoute.startsWith("https://") || rawRoute.startsWith("http://");
    const labels = s.label || {};
    const zhLabel = labels["zh-CN"] || s.id;
    const zhTwLabel = labels["zh-TW"] || zhLabel;
    const enLabel = labels.en || zhLabel;

    if (s.id === "home" || s.mode === "native-home") {
      return { ...homeItem, key: s.id, zhLabel, zhTwLabel, enLabel, iconSvgPath: s.iconSvgPath, iconSvgFill: s.iconSvgFill };
    }
    if (s.id === "panorama" || s.mode === "native-map") {
      const prefix = rawRoute.startsWith("/") ? slotPrefixPath(rawRoute) : "/panorama";
      return {
        ...panoramaItem,
        key: s.id,
        href: prefix,
        zhLabel,
        zhTwLabel,
        enLabel,
        iconSvgPath: s.iconSvgPath,
        iconSvgFill: s.iconSvgFill,
      };
    }
    if (s.id === "plan" || s.dock === "plan") {
      return {
        ...todayItem,
        key: s.id,
        zhLabel,
        zhTwLabel,
        enLabel,
        match: (p) => todayItem.match(p) || p === "/plan",
        iconSvgPath: s.iconSvgPath,
        iconSvgFill: s.iconSvgFill,
      };
    }
    if (s.id === "read" || s.reselect === "catalog") {
      return {
        ...readItem,
        key: s.id,
        zhLabel,
        zhTwLabel,
        enLabel,
        iconSvgPath: s.iconSvgPath,
        iconSvgFill: s.iconSvgFill,
      };
    }
    if (isExt) {
      return {
        key: s.id,
        href: rawRoute,
        zhLabel,
        zhTwLabel,
        enLabel,
        match: () => false,
        materialIcon: shellTabMaterialIcon("explore"),
        iconSvgPath: s.iconSvgPath,
        iconSvgFill: s.iconSvgFill,
        external: true,
      };
    }
    const prefix = rawRoute.startsWith("/") ? slotPrefixPath(rawRoute) : "/explore";
    return {
      key: s.id,
      href: prefix,
      zhLabel,
      zhTwLabel,
      enLabel,
      match: (p) => p === prefix || p.startsWith(`${prefix}/`),
      materialIcon: shellTabMaterialIcon("explore"),
      iconSvgPath: s.iconSvgPath,
      iconSvgFill: s.iconSvgFill,
    };
  });
}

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
  if (!shellRoot) return buildConfiguredNavItems();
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

const EMBED_HOST_SESSION_KEY = "askbible_embed_host";
const EMBED_BOTTOM_SESSION_KEY = "askbible_embed_bottom";

function isAllowedEmbedParentOrigin(origin: string): boolean {
  if (isKandaoMessageOrigin(origin)) return true;
  try {
    const parsed = new URL(origin);
    return (
      (parsed.protocol === "http:" || parsed.protocol === "https:") &&
      (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1")
    );
  } catch {
    return false;
  }
}

function clampEmbedBottom(raw: number): number {
  if (!Number.isFinite(raw)) return 84;
  return Math.max(0, Math.min(160, Math.round(raw)));
}

function resolveEmbedHostState(): { isEmbedHost: boolean; bottomOffset: number } {
  if (typeof window === "undefined") return { isEmbedHost: false, bottomOffset: 84 };
  try {
    const sp = new URLSearchParams(window.location.search);
    const embedParam = sp.get("embed")?.trim().toLowerCase() ?? "";
    const themeParam = sp.get("theme")?.trim().toLowerCase() ?? "";
    if (themeParam === "dark" || themeParam === "light") {
      document.documentElement.classList.toggle("dark", themeParam === "dark");
    }
    if (embedParam === "1" || embedParam === "true") {
      const bottomParam = sp.get("bottomOffset");
      const bottomOffset = bottomParam !== null ? clampEmbedBottom(Number(bottomParam)) : 84;
      try {
        window.sessionStorage.setItem(EMBED_HOST_SESSION_KEY, "1");
        window.sessionStorage.setItem(EMBED_BOTTOM_SESSION_KEY, String(bottomOffset));
      } catch {
        // 第三方跨站 iframe 禁用 sessionStorage 时仍须保留当前 ?embed=1 纯净模式
      }
      return { isEmbedHost: true, bottomOffset };
    }
    try {
      if (window.sessionStorage.getItem(EMBED_HOST_SESSION_KEY) === "1") {
        const storedBottom = Number(window.sessionStorage.getItem(EMBED_BOTTOM_SESSION_KEY) ?? "84");
        return { isEmbedHost: true, bottomOffset: clampEmbedBottom(storedBottom) };
      }
    } catch {
      // 忽略第三方 iframe 禁用 sessionStorage 时的读取异常
    }
  } catch {
    // 忽略 URL 解析异常
  }
  return { isEmbedHost: false, bottomOffset: 84 };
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
  const { playing, effectiveSrc, loading, pausePlayback } = useMusicShellPlayback();
  const [{ isEmbedHost, bottomOffset: embedBottomOffset }, setEmbedHost] = useState<{
    isEmbedHost: boolean;
    bottomOffset: number;
  }>(() => resolveEmbedHostState());
  const pausePlaybackRef = useRef(pausePlayback);
  pausePlaybackRef.current = pausePlayback;
  const readChapterRoute = useMemo(() => parseReadChapterRoute(pathname), [pathname]);
  const isPlanPlay = isReadPlanPlayPath(pathname);
  const readChapterAudioAvailable = useReadChapterPageAudioAvailable();
  const isWideChapterLayout = useReadChapterSpreadLayout();
  const onChapterPage = parseReadChapterPathname(pathname) !== null;
  const hideBottomBarForWideChapter =
    placement === "fixedShell" && isWideChapterLayout && onChapterPage && !isEmbedHost;
  const [readCatalogOpen, setReadCatalogOpen] = useState(false);
  const navItems = buildAllNavItems(shellRoot);
  const onReadTab = navItems.find((item) => item.key === "read")?.match(pathname) ?? false;
  const onMapPage = navItems.find((item) => item.key === "panorama")?.match(pathname) ?? false;
  const scriptureActive = playing && isCuvChapterAudioEffectiveSrc(effectiveSrc);

  /** 全 App 一个播放坞（D-309/D-320）：读经页与地图页常驻不拆，其它页在播经时共用同一个坞 */
  const planDockOverride = useScriptureDockOverride();
  const showFullScriptureDock =
    (isPlanPlay && planDockOverride !== null) ||
    (!isPlanPlay &&
    (onReadTab || onMapPage || scriptureActive || (loading && isCuvChapterAudioEffectiveSrc(effectiveSrc))) &&
    shouldShowReadScriptureAudioDock({
      readChapterAudioAvailable,
      onChapterPage,
      // 圣经目录首页与地图页一样常驻播放坞（JOSHUA 2026-12-10）
      onMapPage: onMapPage || /^\/(?:(?:zh-TW|en)\/)?read\/?$/.test(pathname),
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

  useLayoutEffect(() => {
    setEmbedHost(resolveEmbedHostState());
  }, [pathname]);

  useLayoutEffect(() => {
    if (placement !== "fixedShell" || !isEmbedHost) return;
    const root = document.documentElement;
    root.setAttribute("data-embed-host", "1");
    root.style.setProperty("--askbible-embed-bottom", `${embedBottomOffset}px`);
    return () => {
      root.removeAttribute("data-embed-host");
      root.style.removeProperty("--askbible-embed-bottom");
    };
  }, [placement, isEmbedHost, embedBottomOffset]);

  useEffect(() => {
    if (placement !== "fixedShell" || !isEmbedHost || typeof window === "undefined") return;
    const onMessage = (ev: MessageEvent) => {
      if (!isAllowedEmbedParentOrigin(ev.origin)) return;
      const data = ev.data as {
        type?: string;
        bookId?: string;
        chapter?: number;
        playing?: boolean;
        theme?: string;
        bottomOffset?: number;
      } | null;
      if (!data || typeof data !== "object") return;
      if (
        data.type === "kandao:embed-bottom-offset" &&
        typeof data.bottomOffset === "number" &&
        Number.isFinite(data.bottomOffset)
      ) {
        const nextOffset = clampEmbedBottom(data.bottomOffset);
        try {
          window.sessionStorage.setItem(EMBED_BOTTOM_SESSION_KEY, String(nextOffset));
        } catch {
          // ignore storage error
        }
        setEmbedHost((prev) =>
          prev.isEmbedHost && prev.bottomOffset === nextOffset
            ? prev
            : { isEmbedHost: true, bottomOffset: nextOffset },
        );
        return;
      }
      if (data.type === "kandao:embed-navigate" && typeof data.bookId === "string") {
        const book = data.bookId.trim().toUpperCase();
        const ch =
          typeof data.chapter === "number" && Number.isFinite(data.chapter) && data.chapter >= 1
            ? Math.floor(data.chapter)
            : 1;
        if (book) {
          router.replace(`/read/${encodeURIComponent(book)}/${ch}`);
        }
        return;
      }
      if (data.type === "kandao:narration" && data.playing) {
        pausePlaybackRef.current();
        return;
      }
      if (data.type === "kandao:theme-sync" && (data.theme === "dark" || data.theme === "light")) {
        document.documentElement.classList.toggle("dark", data.theme === "dark");
      }
    };
    window.addEventListener("message", onMessage);
    try {
      if (window.parent !== window) {
        window.parent.postMessage({ type: "askbible:embed-ready" }, "*");
      }
    } catch {
      // ignore cross-origin postMessage errors
    }
    return () => window.removeEventListener("message", onMessage);
  }, [placement, isEmbedHost, router]);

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

    let lastClearedPx = -1;
    const queryRoot: ParentNode = navEl.closest("#root") ?? document;
    const syncClearance = () => {
      const navRect = navEl.getBoundingClientRect();
      const scrollEl =
        queryRoot.querySelector<HTMLElement>(".read-bible-parchment-scroll") ??
        queryRoot.querySelector<HTMLElement>("[data-app-shell-scroll]");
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

      let tabbarCoveredPx = 0;
      if (isEmbedHost) {
        tabbarCoveredPx = Math.max(0, embedBottomOffset - 6);
      } else if (!hideBottomBarForWideChapter) {
        const barEl = navEl.querySelector<HTMLElement>(".home-bottom-nav__bar");
        if (barEl) {
          const barRect = barEl.getBoundingClientRect();
          if (barRect.height > 0) {
            tabbarCoveredPx = computeShellBottomDockClearancePx({
              viewportHeight: window.innerHeight || 0,
              scrollBottom: scrollEl ? scrollEl.getBoundingClientRect().bottom : 0,
              navTop: barRect.top,
              navBottom: barRect.bottom,
              navHeight: barRect.height,
            });
          }
        }
      }
      if (tabbarCoveredPx > 0) {
        root.style.setProperty(SHELL_BOTTOM_TABBAR_CLEARANCE_VAR, `${tabbarCoveredPx}px`);
      } else {
        root.style.setProperty(SHELL_BOTTOM_TABBAR_CLEARANCE_VAR, "0px");
      }

      if (coveredPx !== lastClearedPx) {
        lastClearedPx = coveredPx;
        window.dispatchEvent(new Event("askbible:shell.stateChanged"));
      }
    };

    syncClearance();
    const raf = requestAnimationFrame(syncClearance);
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(syncClearance) : null;
    ro?.observe(navEl);
    const scrollEl =
      queryRoot.querySelector<HTMLElement>(".read-bible-parchment-scroll") ??
      queryRoot.querySelector<HTMLElement>("[data-app-shell-scroll]");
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
      root.style.removeProperty(SHELL_BOTTOM_TABBAR_CLEARANCE_VAR);
    };
  }, [placement, pathname, anyFullDock, scriptureActive, isEmbedHost, embedBottomOffset, hideBottomBarForWideChapter]);

  const outer =
    placement === "fixedShell"
      ? [
          "home-bottom-nav pointer-events-none fixed inset-x-0 bottom-0 z-30 flex flex-col items-center justify-end gap-1.5 px-4 pb-[max(0.5rem,var(--askbible-safe-bottom,0px),env(safe-area-inset-bottom,0px))] pt-0",
          hideBottomBarForWideChapter ? "home-bottom-nav--wide-reader" : "",
          showFullScriptureDock && readChapterRoute !== null ? "home-bottom-nav--read-fade" : "",
        ]
          .filter(Boolean)
          .join(" ")
      : "pointer-events-none absolute inset-x-0 bottom-0 z-[18] flex flex-col items-center justify-end gap-1.5 px-4 pb-[max(0.5rem,var(--askbible-safe-bottom,0px),env(safe-area-inset-bottom,0px))] pt-0";

  const itemLabel = (item: NavItemDef) =>
    locale === "en" ? item.enLabel : locale === "zh-TW" ? (item.zhTwLabel ?? item.zhLabel) : item.zhLabel;

  const iconSize = navItems.length >= 7 ? 21 : navItems.length === 6 ? 23 : 27;

  const renderPillContent = (item: NavItemDef, _active: boolean) => {
    const color = "currentColor";
    return (
      <>
        {item.iconSvgPath ? (
          <svg
            viewBox="0 0 24 24"
            width={iconSize}
            height={iconSize}
            fill={item.iconSvgFill ? color : "none"}
            stroke={item.iconSvgFill ? "none" : color}
            strokeWidth={1.85}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden
            className="home-bottom-nav__tab-icon"
          >
            <path d={item.iconSvgPath} />
          </svg>
        ) : (
          <ShellMaterialIcon
            name={item.materialIcon}
            size={iconSize}
            color={color}
            className="home-bottom-nav__tab-icon"
          />
        )}
        <span className="sr-only">{itemLabel(item)}</span>
      </>
    );
  };

  const renderIconLink = (item: NavItemDef) => {
    const active = item.match(pathname);
    const label = itemLabel(item);
    if (item.external) {
      return (
        <a
          key={item.key}
          href={item.href}
          target="_blank"
          rel="noopener noreferrer"
          title={label}
          aria-label={label}
          className={iconLinkClass(false)}
        >
          {renderPillContent(item, false)}
        </a>
      );
    }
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
    if (item.key === "explore" || item.key === "study") {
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
    if (item.key === "plan" || item.key === "today") {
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
    <div
      ref={outerRef}
      className={outer}
      style={
        isEmbedHost && placement === "fixedShell"
          ? { paddingBottom: `max(${embedBottomOffset}px, env(safe-area-inset-bottom, 0px))` }
          : undefined
      }
    >
      {placement === "fixedShell" ? (
        <div id="askbible-shell-dock-slot" className="flex w-full justify-center empty:hidden" />
      ) : null}
      {showFullScriptureDock ? (
        <ReadScriptureAudioDockStrip placement={placement} />
      ) : null}
      <ReadChapterActionChrome />
      {!isEmbedHost && !hideBottomBarForWideChapter ? (
        <nav
          className="home-bottom-nav__bar home-bottom-nav__bar--parchment pointer-events-auto"
          aria-label={t("nav.mainLabel")}
        >
          {navItems.map(renderIconLink)}
        </nav>
      ) : null}
      {readCatalogSheet}
    </div>
  );
}
