"use client";

import { useCallback, useEffect, useLayoutEffect, useState, type TransitionEvent } from "react";

/**
 * 底部 / 侧边滑出面板的开合状态（读经目录快选、章节跳转同一份，准则 A+）：
 * 打开时下一帧再加 `entered` 触发滑入；Esc 或 `finishClose` 先滑出，面板 transform 动画结束后才卸载并回调 `onClosed`；
 * 打开期间锁住 body 滚动。
 */
export function useSlideSheet(open: boolean, onClosed: () => void) {
  const [visible, setVisible] = useState(false);
  const [entered, setEntered] = useState(false);

  useLayoutEffect(() => {
    if (!open) {
      setEntered(false);
      return;
    }
    setVisible(true);
    const id = requestAnimationFrame(() => {
      requestAnimationFrame(() => setEntered(true));
    });
    return () => cancelAnimationFrame(id);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setEntered(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  const finishClose = useCallback(() => {
    setEntered(false);
  }, []);

  const onPanelTransitionEnd = useCallback(
    (e: TransitionEvent<HTMLDivElement>) => {
      if (e.propertyName !== "transform") return;
      if (!entered) {
        setVisible(false);
        onClosed();
      }
    },
    [entered, onClosed],
  );

  return { visible, entered, finishClose, onPanelTransitionEnd };
}
