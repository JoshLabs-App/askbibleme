"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { ShellUserAvatarButton } from "@/components/shell/ShellUserSheetContent";
import "@/components/shell/shell-compact-title-bar.css";

/**
 * 一级页上滑后的顶部小标题栏（D-292，O-56 方案 A）：页面大标题 `h1.ab-page-title` 滑到状态栏下面时，
 * 顶上淡入一条羊皮卷底的小栏，中间是小号标题；滑回顶部再淡出。
 * 标题取 h1 的 `data-compact-title`（有就用，比如探索页问候语换成「探索」），没有就取 h1 文字。
 * 只挂在一级页（ShellTemplateChromeLayout 的 showTopMenu 分支）；不用逐页接。
 */
export function ShellCompactTitleBar() {
  const pathname = usePathname() ?? "";
  const barRef = useRef<HTMLDivElement>(null);
  const [title, setTitle] = useState("");
  const [shown, setShown] = useState(false);

  useEffect(() => {
    setShown(false);
    setTitle("");
    let cleanupScroll: (() => void) | null = null;
    let mo: MutationObserver | null = null;
    let textMo: MutationObserver | null = null;

    const find = () => document.querySelector<HTMLElement>("main h1.ab-page-title");
    const attach = (h1: HTMLElement) => {
      const readTitle = () => setTitle(h1.dataset.compactTitle || h1.textContent?.trim() || "");
      readTitle();
      textMo = new MutationObserver(readTitle);
      textMo.observe(h1, { characterData: true, childList: true, subtree: true, attributes: true });
      // 用滚动事件（捕获，任何滚动容器都收得到）+ rAF 量位置；比 IntersectionObserver 的 rootMargin 在缩放外壳里更可靠
      let raf = 0;
      let target = h1;
      const check = () => {
        raf = 0;
        const barBottom = barRef.current?.getBoundingClientRect().bottom ?? 100;
        // 大标题整块滑到小栏底边以上才显示
        if (!target.isConnected) target = find() ?? target; // 页面重渲染换了 h1 节点时重新取
        setShown(target.isConnected && target.getBoundingClientRect().bottom <= barBottom);
      };
      const onScroll = () => {
        if (!raf) raf = requestAnimationFrame(check);
      };
      document.addEventListener("scroll", onScroll, { capture: true, passive: true });
      window.addEventListener("resize", onScroll);
      // 刚挂上时版面可能还没排好（壳层留白、字体），排好后再量两次
      onScroll();
      const settle = [setTimeout(onScroll, 250), setTimeout(onScroll, 800)];
      cleanupScroll = () => {
        document.removeEventListener("scroll", onScroll, { capture: true });
        window.removeEventListener("resize", onScroll);
        settle.forEach(clearTimeout);
        if (raf) cancelAnimationFrame(raf);
      };
    };

    const first = find();
    if (first) {
      attach(first);
    } else {
      // 页面内容异步渲染：等 h1 出现再挂
      mo = new MutationObserver(() => {
        const h1 = find();
        if (!h1) return;
        mo?.disconnect();
        mo = null;
        attach(h1);
      });
      mo.observe(document.body, { childList: true, subtree: true });
    }

    return () => {
      cleanupScroll?.();
      mo?.disconnect();
      textMo?.disconnect();
    };
  }, [pathname]);

  return (
    <div
      ref={barRef}
      className={["shell-compact-title-bar", shown && title ? "is-shown" : ""].filter(Boolean).join(" ")}
      aria-hidden={shown ? undefined : true}
    >
      <span className="shell-compact-title-bar__title">{title}</span>
      {/* 探索页：大标题行的头像滑走后，在小栏右侧出现（D-294） */}
      {(pathname.replace(/\/$/, "") || "/") === "/explore" ? (
        <span className="shell-compact-title-bar__trailing">
          <ShellUserAvatarButton className="shell-user-avatar-btn--compact" />
        </span>
      ) : null}
    </div>
  );
}
