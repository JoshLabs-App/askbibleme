"use client";

import { useCallback, useRef, useEffect, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { isNatureHomeShellPath } from "@/components/home/HomeDockChromeContext";
import { WEB_APP_HOME_PATH } from "@/lib/web-app-home-path";

/** 与 `HomeShellFloatingRouteNav` 左→右（不含中央播放；不含放松入口）一致 */
const ROUTE_SWIPE_ORDER = [WEB_APP_HOME_PATH, "/panorama", "/read", "/explore"] as const;

const SWIPE_MIN_DX = 56;
/** 宽屏（iPad 横竖屏、电脑）不做左右滑切页：读经页拖伴读栏、选字、横向拉动常被误判成切到地图（JOSHUA 2026-12-08） */
const SWIPE_NAV_MAX_VIEWPORT_PX = 1023;

export function routeSwipeIndex(pathname: string): number | null {
  const p = pathname || "";
  if (p.startsWith("/admin")) return null;
  if (p === "/read/search" || p.startsWith("/read/search/")) return null;
  if (isNatureHomeShellPath(p)) return 0;
  if (p === "/panorama" || p.startsWith("/panorama/")) return 1;
  if (p === "/read" || p.startsWith("/read/")) return 2;
  if (p === "/explore" || p.startsWith("/explore/")) return 3;
  return null;
}

type Props = { children: ReactNode };

export function isSwipeNavExcluded(target: EventTarget | null, boundary: Element | null): boolean {
  let node: Element | null = target instanceof Element ? target : null;
  while (node && node !== boundary) {
    if (node.hasAttribute("data-shell-swipe-nav-exclude")) return true;
    const tag = node.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
    if (node.getAttribute("contenteditable") === "true") return true;
    if (node.scrollWidth > node.clientWidth + 1 && typeof window !== "undefined") {
      const ox = window.getComputedStyle(node).overflowX;
      if (ox === "auto" || ox === "scroll" || ox === "overlay") return true;
    }
    node = node.parentElement;
  }
  return false;
}

/**
 * 主壳纵向滚动区：在底栏「主路径」上支持左右滑切换路由（与图标条顺序一致）。
 * 命中 `data-shell-swipe-nav-exclude`、输入控件或可横向滚动容器内的触控不触发，以免与横向关键词条/场景条冲突。
 */
export function AppShellScrollArea({ children }: Props) {
  const pathname = usePathname() ?? "";
  const router = useRouter();
  const scrollRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = scrollRef.current; if (!element) return;
    const key = `askbible-scroll:${pathname}`;
    let frame = requestAnimationFrame(() => { try { element.scrollTop = Number(sessionStorage.getItem(key) || 0); } catch {} });
    const save = () => { try { sessionStorage.setItem(key, String(element.scrollTop)); } catch {} };
    element.addEventListener("scroll", save, {passive:true});
    return () => { cancelAnimationFrame(frame); element.removeEventListener("scroll", save); };
  }, [pathname]);
  const startRef = useRef<{ x: number; y: number } | null>(null);
  const startedInExcludedRef = useRef(false);

  const onTouchStart = useCallback((e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length !== 1) return;
    startedInExcludedRef.current = isSwipeNavExcluded(e.target, scrollRef.current);
    const t = e.touches[0];
    startRef.current = { x: t.clientX, y: t.clientY };
  }, []);

  const onTouchCancel = useCallback(() => {
    startRef.current = null;
    startedInExcludedRef.current = false;
  }, []);

  const onTouchEnd = useCallback(
    (e: React.TouchEvent<HTMLDivElement>) => {
      const s = startRef.current;
      startRef.current = null;
      const startedInExcluded = startedInExcludedRef.current;
      startedInExcludedRef.current = false;
      if (!s || e.changedTouches.length !== 1) return;
      if (window.innerWidth > SWIPE_NAV_MAX_VIEWPORT_PX) return;

      if (startedInExcluded || isSwipeNavExcluded(e.target, scrollRef.current)) return;

      const t = e.changedTouches[0];
      const dx = t.clientX - s.x;
      const dy = t.clientY - s.y;
      if (Math.abs(dx) < SWIPE_MIN_DX || Math.abs(dx) < Math.abs(dy) * 1.2) return;

      const idx = routeSwipeIndex(pathname);
      if (idx === null) return;

      const next = dx < 0 ? idx - 1 : idx + 1;
      if (next < 0 || next >= ROUTE_SWIPE_ORDER.length) return;

      router.push(ROUTE_SWIPE_ORDER[next]);
    },
    [pathname, router],
  );

  return (
    <div
      ref={scrollRef}
      data-app-shell-scroll
      className="relative z-0 flex min-h-0 w-full min-w-0 flex-1 flex-col overflow-x-hidden overflow-y-auto overscroll-y-contain border-0 border-b-0 shadow-none [-webkit-overflow-scrolling:touch]"
      onTouchStart={onTouchStart}
      onTouchCancel={onTouchCancel}
      onTouchEnd={onTouchEnd}
    >
      {children}
    </div>
  );
}
