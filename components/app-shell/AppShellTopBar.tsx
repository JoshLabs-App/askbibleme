"use client";

import { usePathname } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { useAppImmersive } from "@/components/app-shell/AppImmersiveProvider";
import { ShellUserSheetContent, ShellUserAvatarGlyph } from "@/components/shell/ShellUserSheetContent";
import { isNatureHomeShellPath } from "@/components/home/HomeDockChromeContext";
import { useShellInsetClockEnvironment } from "@/hooks/useShellInsetClockEnvironment";
import { isReadBibleHomePath } from "@/lib/read/read-bible-home-route";
import { exitFullscreenCompat, requestFullscreenCompat } from "@/lib/dom/fullscreen";
import { getAppShellPortalRoot } from "@/lib/shell/app-shell-portal-root";
import "@/components/shell/shell-nav-drawer.css";
import "@/components/shell/shell-user-sheet.css";

/** 常规手机最小触控约 44×44（iOS HIG / Material）；壳层角标按钮统一此尺寸 */
const HIT = "flex h-11 w-11 min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-full transition active:scale-[0.97]";

function formatShellInsetTime(d: Date) {
  return d.toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

function isRelaxShellPath(pathname: string) {
  const p = pathname || "";
  return p === "/relax" || p.startsWith("/relax/");
}

function TopShellInsetTime({
  visible,
  tone,
  pathname,
}: {
  visible: boolean;
  tone: AppShellTopBarTone;
  pathname: string;
}) {
  const timeRef = useRef<HTMLTimeElement>(null);
  const relaxRoute = isRelaxShellPath(pathname);
  /** 自然首页：横屏时底区有 `videoStage` 底栏与经文，壳层时钟改顶对齐 safe-area，避免被叠住 */
  const natureHomeShell = isNatureHomeShellPath(pathname);

  useLayoutEffect(() => {
    if (!visible) return;
    const el = timeRef.current;
    if (!el) return;
    const apply = () => {
      const d = new Date();
      el.dateTime = d.toISOString();
      el.textContent = formatShellInsetTime(d);
    };
    apply();

    let intervalId: number | undefined;
    const msToNextMinute = 60000 - (Date.now() % 60000) + 50;
    const kick = window.setTimeout(() => {
      apply();
      intervalId = window.setInterval(apply, 60000);
    }, msToNextMinute);

    return () => {
      window.clearTimeout(kick);
      if (intervalId) window.clearInterval(intervalId);
    };
  }, [visible]);

  if (!visible) return null;

  const onLight = tone === "onLight";

  const landscapeNatureTime =
    "landscape:bottom-[max(1rem,calc(env(safe-area-inset-bottom,0px)+0.5rem))] landscape:top-auto landscape:text-[clamp(0.9375rem,3.4vmin,1.125rem)] landscape:tracking-[0.05em] landscape:sm:text-[clamp(1rem,3.2vmin,1.1875rem)]";

  const landscapeTimeAboveBottomNav =
    "landscape:bottom-[max(4.75rem,calc(env(safe-area-inset-bottom,0px)+4.25rem))] landscape:top-auto";

  return (
    <time
      ref={timeRef}
      className={[
        "pointer-events-none fixed left-1/2 z-[52] -translate-x-1/2 select-none font-medium tabular-nums portrait:opacity-100",
        relaxRoute ? "landscape:opacity-95" : natureHomeShell ? "landscape:opacity-100" : "landscape:opacity-50",
        "text-[14px] tracking-[0.04em] sm:text-[15px] sm:tracking-[0.05em]",
        "portrait:top-[calc(var(--askbible-safe-top,env(safe-area-inset-top,0px))+0.25rem)] portrait:bottom-auto portrait:translate-y-0",
        "landscape:translate-y-0",
        relaxRoute
          ? `${landscapeTimeAboveBottomNav} landscape:text-[clamp(1.125rem,3.8vmin,1.375rem)] landscape:tracking-[0.05em] landscape:sm:text-[clamp(1.1875rem,3.6vmin,1.4375rem)]`
          : natureHomeShell
            ? landscapeNatureTime
            : `${landscapeTimeAboveBottomNav} landscape:text-[28px] landscape:tracking-[0.06em] landscape:sm:text-[30px] landscape:sm:tracking-[0.07em]`,
        onLight ? "text-ink" : "text-white",
      ].join(" ")}
    />
  );
}

function IconEnterFullscreen(props: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={props.className} aria-hidden>
      <path
        d="M8 3H3v5M16 3h5v5M3 16v5h5M16 21h5v-5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function IconExitFullscreen(props: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={props.className} aria-hidden>
      <path
        d="M8 3v5H3M16 3v5h5M3 16h5v5M16 21v-5h5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

const DRAWER_TRANSITION_MS = 300;


export type AppShellTopBarTone = "onDark" | "onLight";

type Props = {
  tone?: AppShellTopBarTone;
  rightAccessory?: ReactNode;
  landscapeImmersive?: boolean;
  showTopInsetTime?: boolean;
  hideTopShellInsetTime?: boolean;
  hideMenuButton?: boolean;
};

const NAV_DRAWER_PORTAL_Z = 80;

export function AppShellTopBar({
  tone = "onDark",
  rightAccessory = null,
  landscapeImmersive = false,
  showTopInsetTime = false,
  hideTopShellInsetTime = false,
  hideMenuButton = false,
}: Props) {
  const pathname = usePathname() ?? "";
  const natureHomeShell = isNatureHomeShellPath(pathname);
  // 左上用户菜单只放在「探索」一级页，其他页不显示、也不能左边缘划出（D-290，JOSHUA「用户左菜单放探索里就好，其它地方不要」）
  const userMenuAllowed = (pathname.replace(/\/$/, "") || "/") === "/explore";
  const readHomeShell = isReadBibleHomePath(pathname);
  const goldenVerseShell = pathname === "/verse" || pathname.startsWith("/verse/");
  const insetClockEnv = useShellInsetClockEnvironment();
  const { immersive, setImmersive } = useAppImmersive();
  const showImmersiveToggle = (natureHomeShell && immersive) || readHomeShell || goldenVerseShell;
  const showTopShellTime =
    !immersive && !hideTopShellInsetTime && (insetClockEnv || landscapeImmersive || showTopInsetTime);
  const { t } = useLocale();
  const onLight = tone === "onLight";
  const iconBtn =
    HIT +
    (onLight ? " text-ink/85 hover:bg-ink/[0.06]" : " text-white/[0.9] hover:bg-white/[0.1]");
  const [navOpen, setNavOpen] = useState(false);
  const [drawerVisible, setDrawerVisible] = useState(false);
  const [drawerEntered, setDrawerEntered] = useState(false);
  const drawerCloseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [bodyPortalReady, setBodyPortalReady] = useState(false);

  useEffect(() => {
    setBodyPortalReady(true);
  }, []);

  const toggleNavMenu = useCallback(() => {
    setNavOpen((o) => !o);
  }, []);

  const closeNavMenu = useCallback(() => {
    setNavOpen(false);
  }, []);

  useEffect(() => {
    if (navOpen) {
      if (drawerCloseTimerRef.current != null) {
        clearTimeout(drawerCloseTimerRef.current);
        drawerCloseTimerRef.current = null;
      }
      setDrawerVisible(true);
      const id = requestAnimationFrame(() => {
        requestAnimationFrame(() => setDrawerEntered(true));
      });
      return () => cancelAnimationFrame(id);
    }
    setDrawerEntered(false);
    drawerCloseTimerRef.current = setTimeout(() => {
      setDrawerVisible(false);
      drawerCloseTimerRef.current = null;
    }, DRAWER_TRANSITION_MS);
    return () => {
      if (drawerCloseTimerRef.current != null) {
        clearTimeout(drawerCloseTimerRef.current);
        drawerCloseTimerRef.current = null;
      }
    };
  }, [navOpen]);

  useEffect(() => {
    if (!drawerVisible) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [drawerVisible]);

  useEffect(() => {
    if (!drawerVisible) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeNavMenu();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [drawerVisible, closeNavMenu]);


  const openNav = () => {
    toggleNavMenu();
  };

  const topChromePadClass = natureHomeShell
    ? "pt-[calc(var(--askbible-safe-top,env(safe-area-inset-top,0px))+6px)] pl-[max(0.5rem,env(safe-area-inset-left,0px))] pr-[max(0.625rem,env(safe-area-inset-right,0px))]"
    : "pt-[calc(var(--askbible-safe-top,env(safe-area-inset-top,0px))+0.375rem)] pl-[max(0.35rem,env(safe-area-inset-left,0px))] pr-[max(0.35rem,env(safe-area-inset-right,0px))]";


  const drawerMotion = "transition-[transform,opacity] duration-300 ease-[cubic-bezier(0.25,0.1,0.25,1)] motion-reduce:transition-none motion-reduce:duration-0";
  const showUserAvatar = userMenuAllowed && !hideMenuButton;

  const toggleImmersiveMode = useCallback(() => {
    const next = !immersive;
    setImmersive(next);
    if (navOpen) closeNavMenu();
    if (typeof document === "undefined") return;
    if (next) {
      void requestFullscreenCompat(document.documentElement).catch(() => {});
    } else {
      void exitFullscreenCompat();
    }
  }, [immersive, navOpen, closeNavMenu, setImmersive]);

  return (
    <>
      <TopShellInsetTime visible={showTopShellTime} tone={tone} pathname={pathname} />
      <div
        className={[
          "pointer-events-none fixed inset-x-0 top-0 z-[50] flex items-start gap-2 transition-opacity duration-300 motion-reduce:transition-none",
          "justify-end",
          topChromePadClass,
          landscapeImmersive
            ? "opacity-0 [&_.chrome-float-hit]:pointer-events-none"
            : "opacity-100",
        ].join(" ")}
        aria-hidden={landscapeImmersive ? true : undefined}
        inert={landscapeImmersive ? true : undefined}
      >
        <div className="chrome-float-hit pointer-events-auto flex flex-col items-end gap-2">
          {showUserAvatar ? (
            <button
              type="button"
              onClick={openNav}
              aria-label={t("nav.drawerUserMenuTitle")}
              aria-expanded={navOpen}
              aria-haspopup="dialog"
              aria-controls="app-shell-user-sheet"
              className="shell-user-avatar-btn"
            >
              <ShellUserAvatarGlyph />
            </button>
          ) : null}
          {rightAccessory}
          {showImmersiveToggle ? (
            <button
              type="button"
              onClick={toggleImmersiveMode}
              aria-label={immersive ? t("chrome.exitImmersive") : t("chrome.enterImmersive")}
              aria-pressed={immersive}
              className={[
                HIT,
                onLight ? " text-ink/85 hover:bg-ink/[0.06]" : " text-white/[0.9] hover:bg-white/[0.1]",
                immersive ? "bg-black/[0.08]" : "",
              ]
                .filter(Boolean)
                .join(" ")}
              title={immersive ? t("chrome.exitImmersive") : t("chrome.enterImmersive")}
            >
              {immersive ? (
                <IconExitFullscreen className="h-[1.05rem] w-[1.05rem] opacity-90" />
              ) : (
                <IconEnterFullscreen className="h-[1.05rem] w-[1.05rem] opacity-90" />
              )}
            </button>
          ) : null}
        </div>
      </div>

      {bodyPortalReady && drawerVisible
        ? createPortal(
            <div
              className="fixed inset-0"
              style={{ zIndex: NAV_DRAWER_PORTAL_Z }}
              role="presentation"
              aria-hidden={!navOpen && !drawerEntered ? true : undefined}
            >
              <button
                type="button"
                aria-label={t("chrome.closeNavMenu")}
                className={[
                  "absolute inset-0 border-0 bg-black/42 transition-opacity",
                  drawerMotion,
                  drawerEntered ? "opacity-100" : "opacity-0",
                ].join(" ")}
                onClick={closeNavMenu}
              />
              <div
                id="app-shell-user-sheet"
                role="dialog"
                aria-modal="true"
                aria-label={t("nav.drawerUserMenuTitle")}
                className={["shell-user-sheet", drawerMotion, drawerEntered ? "translate-y-0" : "translate-y-[104%]"].join(" ")}
              >
                <div className="shell-user-sheet__grab" aria-hidden />
                <ShellUserSheetContent onClose={closeNavMenu} />
              </div>
            </div>,
            getAppShellPortalRoot(),
          )
        : null}
    </>
  );
}
