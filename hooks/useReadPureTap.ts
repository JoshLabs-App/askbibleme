import { useEffect, useRef } from "react";

/**
 * 纯读模式（2026-12-05 美化）：轻点经文空白处给 <html> 切 `data-read-pure`，
 * CSS 据此淡出顶栏、播放坞、底栏与节号。双击（收藏）与长按 / 划选不触发；离开章页自动复原。
 */
export function useReadPureTap(disabled: boolean) {
  const timerRef = useRef<number | null>(null);
  useEffect(
    () => () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
      delete document.documentElement.dataset.readPure;
    },
    [],
  );
  return (e: { detail: number; target: EventTarget }) => {
    if (timerRef.current) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (e.detail > 1 || disabled) return;
    if ((e.target as HTMLElement).closest("button,a,input,[role='button'],mark")) return;
    if (window.getSelection()?.toString()) return;
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      const root = document.documentElement;
      if (root.dataset.readPure) delete root.dataset.readPure;
      else root.dataset.readPure = "1";
    }, 300);
  };
}
