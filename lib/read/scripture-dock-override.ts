import { useSyncExternalStore } from "react";

/**
 * 全站唯一播放坞的「页面接管」：计划播放页等有自己队列的页面，把播放 / 上一 / 下一 / 目录交给统一坞，
 * 而不是自己再画一个坞（准则 A+，JOSHUA 2026-12-06「需要全站统一的一个」）。
 */
export type ScriptureDockOverride = {
  busy: boolean;
  playing: boolean;
  preparing: boolean;
  onTogglePlay: () => void;
  onNext: () => void;
  onPrev: () => void;
  /** 目录选中位置与选章动作 */
  catalog: { bookId: string; chapter: number; onSelectChapter: (bookId: string, chapter: number) => void } | null;
};

let current: ScriptureDockOverride | null = null;
const listeners = new Set<() => void>();

export function setScriptureDockOverride(next: ScriptureDockOverride | null): void {
  current = next;
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function useScriptureDockOverride(): ScriptureDockOverride | null {
  return useSyncExternalStore(subscribe, () => current, () => null);
}
