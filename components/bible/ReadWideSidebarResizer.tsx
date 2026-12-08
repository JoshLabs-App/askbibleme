"use client";

import { useRef, type KeyboardEvent, type PointerEvent } from "react";
import { rightSidebarWidthPx, useReadWideShell } from "@/components/bible/ReadWideQuickPanels";

const KEY_STEP_PX = 24;

/**
 * 伴读栏左边的拖动条：按住左右拖改宽度（鼠标、触控笔、手指都行），松手记住；双击恢复默认宽度。
 * 拖动中直接改 CSS 变量，不走 React 重绘，iPad 上拖起来跟手。
 */
export function ReadWideSidebarResizer({ label }: { label: string }) {
  const { rightWidth, setRightWidth } = useReadWideShell();
  const drag = useRef<{ startX: number; startW: number; last: number } | null>(null);

  const apply = (width: number) => {
    const root = document.documentElement;
    root.style.setProperty("--read-wide-right-width", `${width}px`);
    root.style.setProperty("--read-wide-right-inset", `${width}px`);
  };

  const onPointerDown = (ev: PointerEvent<HTMLDivElement>) => {
    const aside = ev.currentTarget.parentElement;
    if (!aside) return;
    ev.preventDefault();
    try {
      ev.currentTarget.setPointerCapture(ev.pointerId);
    } catch {
      /* 个别浏览器 / 合成事件不支持捕获，照样能拖 */
    }
    const startW = aside.getBoundingClientRect().width;
    drag.current = { startX: ev.clientX, startW, last: startW };
    document.documentElement.setAttribute("data-read-wide-resizing", "1");
  };

  const onPointerMove = (ev: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d) return;
    // 往左拖 = 伴读栏变宽
    const next = rightSidebarWidthPx(window.innerWidth, d.startW + (d.startX - ev.clientX));
    if (next === d.last) return;
    d.last = next;
    apply(next);
  };

  const onPointerEnd = () => {
    const d = drag.current;
    if (!d) return;
    drag.current = null;
    document.documentElement.removeAttribute("data-read-wide-resizing");
    setRightWidth(d.last);
  };

  const onKeyDown = (ev: KeyboardEvent<HTMLDivElement>) => {
    if (ev.key !== "ArrowLeft" && ev.key !== "ArrowRight") return;
    ev.preventDefault();
    const current = rightSidebarWidthPx(window.innerWidth, rightWidth);
    const delta = ev.key === "ArrowLeft" ? KEY_STEP_PX : -KEY_STEP_PX;
    setRightWidth(rightSidebarWidthPx(window.innerWidth, current + delta));
  };

  return (
    <div
      className="read-wide-sidebar-resizer"
      data-shell-swipe-nav-exclude
      role="separator"
      aria-orientation="vertical"
      aria-label={label}
      tabIndex={0}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerEnd}
      onDoubleClick={() => setRightWidth(null)}
      onKeyDown={onKeyDown}
    >
      <span className="read-wide-sidebar-resizer-grip" aria-hidden />
    </div>
  );
}
