"use client";

import { useSyncExternalStore } from "react";
import { isMobileModelActive, subscribeMobileModelChange } from "@/lib/shell/app-shell-portal-root";

/** 读经章宽屏阅读器壳：>= 1024px 且非 1:1 手机模型、非外部嵌入宿主、非原生移动壳 */
const READ_CHAPTER_SPREAD_MEDIA = "(min-width: 1024px)";

function subscribe(onStoreChange: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const mq = window.matchMedia(READ_CHAPTER_SPREAD_MEDIA);
  const onChange = () => onStoreChange();
  if (mq.addEventListener) mq.addEventListener("change", onChange);
  else mq.addListener(onChange);
  const offModel = subscribeMobileModelChange(onChange);
  let obs: MutationObserver | null = null;
  if (typeof MutationObserver !== "undefined") {
    obs = new MutationObserver(onChange);
    obs.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-embed-host", "data-native-shell"],
    });
  }
  return () => {
    offModel();
    obs?.disconnect();
    if (mq.removeEventListener) mq.removeEventListener("change", onChange);
    else mq.removeListener(onChange);
  };
}

function getSnapshot(): boolean {
  if (typeof window === "undefined") return false;
  if (isMobileModelActive()) return false;
  const root = document.documentElement;
  if (root.getAttribute("data-embed-host") === "1") return false;
  if (root.getAttribute("data-native-shell") === "1") return false;
  return window.matchMedia(READ_CHAPTER_SPREAD_MEDIA).matches;
}

export function useReadChapterSpreadLayout(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, () => false);
}

export const useReadChapterWideLayout = useReadChapterSpreadLayout;
