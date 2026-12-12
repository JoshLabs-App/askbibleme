import { useEffect, useRef, type MutableRefObject } from "react";
import {
  readVerseManualScrollPauseRemainingMs,
  scrollReadChapterVerseIntoView,
} from "@/lib/read/scroll-read-chapter-verse-into-view";

/**
 * 跟读自动居中（D-378）：播经时正在读的那一句换了，就把它平滑滚到可读区中间。
 * 用户手滑后让位几秒（见 READ_VERSE_MANUAL_SCROLL_PAUSE_MS），时间一到自动回到正在读的那句。
 * `followKey` 变了才滚（节号 + 句起点）；null = 没在跟读。
 */
export function useReadFollowAutoCenter(args: {
  followKey: string | null;
  activeIndex: number | null;
  verseElRefs: MutableRefObject<(HTMLElement | null)[]>;
  audioDockVisible: boolean;
}) {
  const { followKey, activeIndex, verseElRefs, audioDockVisible } = args;
  const dockRef = useRef(audioDockVisible);
  dockRef.current = audioDockVisible;

  useEffect(() => {
    if (followKey == null || activeIndex == null) return;
    let timer: number | null = null;
    let raf = 0;
    const center = () => {
      timer = null;
      const verseEl = verseElRefs.current[activeIndex];
      if (!verseEl || !verseEl.isConnected) return;
      const remaining = readVerseManualScrollPauseRemainingMs();
      if (remaining > 0) {
        timer = window.setTimeout(center, remaining + 80);
        return;
      }
      const sentenceEls = Array.from(
        verseEl.querySelectorAll<HTMLElement>(".read-chapter-verse-audio-follow"),
      );
      const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      scrollReadChapterVerseIntoView(verseEl, {
        focusEls: sentenceEls,
        audioDockVisible: dockRef.current,
        behavior: reduceMotion ? "auto" : "smooth",
        minDeltaPx: 12,
      });
    };
    // 等这一句的高亮 span 画上去再量位置
    raf = window.requestAnimationFrame(center);
    return () => {
      window.cancelAnimationFrame(raf);
      if (timer) window.clearTimeout(timer);
    };
  }, [followKey, activeIndex, verseElRefs]);
}
