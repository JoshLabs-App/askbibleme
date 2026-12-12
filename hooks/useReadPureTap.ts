import { useEffect, useRef } from "react";

type NativeWindow = Window & {
  webkit?: { messageHandlers?: { askbible?: { postMessage(p: unknown): void } } };
  AskBibleNative?: { call(method: string, json: string): unknown };
};

/** 告诉原生壳（iOS / 安卓）底栏跟着淡出或回来；网页版无原生壳时什么也不做（O-61） */
function notifyNativeChromeHidden(hidden: boolean) {
  const w = window as NativeWindow;
  try {
    const args = { hidden };
    if (w.webkit?.messageHandlers?.askbible) {
      w.webkit.messageHandlers.askbible.postMessage({ id: `pure_${Date.now()}`, method: "shell.setChromeHidden", args });
    } else if (w.AskBibleNative) {
      void Promise.resolve(w.AskBibleNative.call("shell.setChromeHidden", JSON.stringify(args))).catch(() => {});
    }
  } catch {
    /* 旧版原生壳没有这个方法：忽略 */
  }
}

/**
 * 纯读模式（2026-12-05 美化）：轻点经文空白处给 <html> 切 `data-read-pure`，
 * CSS 据此淡出顶栏、底栏与节号（播放坞常驻，D-378）。双击（收藏）与长按 / 划选不触发；离开章页自动复原。
 */
export function useReadPureTap(disabled: boolean) {
  const timerRef = useRef<number | null>(null);
  useEffect(
    () => () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
      if (document.documentElement.dataset.readPure) notifyNativeChromeHidden(false);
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
      const nextHidden = !root.dataset.readPure;
      if (nextHidden) root.dataset.readPure = "1";
      else delete root.dataset.readPure;
      notifyNativeChromeHidden(nextHidden);
    }, 300);
  };
}
