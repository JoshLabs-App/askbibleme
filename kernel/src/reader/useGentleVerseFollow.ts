import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { AudioStateSnapshot, BibleVerse, VerseTimingCue } from "../bridge/contracts";

export interface GentleVerseFollowOptions {
  bookId: string;
  chapter: number;
  verses: BibleVerse[];
  cues: VerseTimingCue[];
  audioState: AudioStateSnapshot | null;
}

export interface GentleVerseFollowResult {
  activeReadingVerse: number | null;
  autoFollowPaused: boolean;
  resumeAutoFollow: () => void;
  registerVerseRef: (verse: number, el: HTMLElement | null) => void;
}

/**
 * 听经时的「纸上温和跟读」控制器：
 * 1. 当圣经朗读流正在播放本章时，优先用精确 `verse-timings` 时间戳匹配当前朗读节；
 *    若某译本无逐节时间戳文件，则按节字数占比温和估算进度；
 * 2. 当前朗读节仅铺极淡羊皮暖衬底，不跳字、不做卡拉 OK 变色；
 * 3. 用户一旦手指触摸、滚轮滚动或拖动页面，立即暂停自动滚屏（绝不抢手），可点胶囊一键归位。
 */
export function useGentleVerseFollow({
  bookId,
  chapter,
  verses,
  cues,
  audioState,
}: GentleVerseFollowOptions): GentleVerseFollowResult {
  const [autoFollowPaused, setAutoFollowPaused] = useState(false);
  const verseNodesRef = useRef<Map<number, HTMLElement>>(new Map());
  const lastScrolledVerseRef = useRef<number | null>(null);
  const programmaticScrollUntilRef = useRef<number>(0);

  const scripture = audioState?.scripture;
  const isPlayingThisChapter = Boolean(
    scripture?.isPlaying &&
      scripture.bookId?.toUpperCase() === bookId.toUpperCase() &&
      scripture.chapter === chapter,
  );

  // 切章或重新起播时复位自动跟随
  useEffect(() => {
    setAutoFollowPaused(false);
    lastScrolledVerseRef.current = null;
  }, [bookId, chapter, isPlayingThisChapter]);

  // 监听用户主动手滑或滚轮：一旦用户手动浏览上下文，立即停自动滚屏不抢手
  useEffect(() => {
    if (!isPlayingThisChapter || typeof window === "undefined") return;

    const pauseOnUserGesture = () => {
      if (Date.now() < programmaticScrollUntilRef.current) return;
      setAutoFollowPaused(true);
    };

    window.addEventListener("touchmove", pauseOnUserGesture, { passive: true });
    window.addEventListener("wheel", pauseOnUserGesture, { passive: true });
    return () => {
      window.removeEventListener("touchmove", pauseOnUserGesture);
      window.removeEventListener("wheel", pauseOnUserGesture);
    };
  }, [isPlayingThisChapter]);

  const fallbackProportionalCues = useMemo<VerseTimingCue[]>(() => {
    if (cues.length > 0 || verses.length === 0) return cues;
    const duration = scripture?.durationSec && scripture.durationSec > 5 ? scripture.durationSec : verses.length * 6;
    const leadIn = Math.min(3.5, duration * 0.04);
    const bodySpan = Math.max(1, duration - leadIn);
    const weights = verses.map((v) => Math.max(6, v.text.length));
    const totalWeight = weights.reduce((a, b) => a + b, 0) || 1;
    let cursor = leadIn;
    return verses.map((v, idx) => {
      const span = (weights[idx] / totalWeight) * bodySpan;
      const item = { verse: v.verse, start: cursor, end: cursor + span };
      cursor += span;
      return item;
    });
  }, [cues, verses, scripture?.durationSec]);

  const activeReadingVerse = useMemo<number | null>(() => {
    if (!isPlayingThisChapter || !scripture) return null;
    if (typeof scripture.verse === "number" && scripture.verse >= 1) {
      return scripture.verse;
    }
    const pos = scripture.positionSec;
    if (!Number.isFinite(pos) || pos < 0) return verses[0]?.verse ?? null;
    const list = fallbackProportionalCues;
    if (list.length === 0) return null;
    for (let i = 0; i < list.length; i++) {
      const c = list[i];
      if (pos >= c.start && pos < c.end) return c.verse;
    }
    if (pos < list[0].start) return list[0].verse;
    return list[list.length - 1].verse;
  }, [isPlayingThisChapter, scripture, fallbackProportionalCues, verses]);

  const scrollToVerse = useCallback((verseNum: number) => {
    const el = verseNodesRef.current.get(verseNum);
    if (!el || typeof window === "undefined") return;
    const rect = el.getBoundingClientRect();
    const vh = window.innerHeight || 720;
    // 仅当经文偏离舒适阅读区（上 18% ~ 下 68%）时才轻柔滚动，减少无谓视觉晃动
    if (rect.top >= vh * 0.18 && rect.bottom <= vh * 0.68) return;
    programmaticScrollUntilRef.current = Date.now() + 700;
    const prefersReduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    el.scrollIntoView({
      behavior: prefersReduced ? "auto" : "smooth",
      block: "center",
    });
  }, []);

  useEffect(() => {
    if (!activeReadingVerse || autoFollowPaused) return;
    if (lastScrolledVerseRef.current === activeReadingVerse) return;
    lastScrolledVerseRef.current = activeReadingVerse;
    scrollToVerse(activeReadingVerse);
  }, [activeReadingVerse, autoFollowPaused, scrollToVerse]);

  const registerVerseRef = useCallback((verse: number, el: HTMLElement | null) => {
    if (el) {
      verseNodesRef.current.set(verse, el);
    } else {
      verseNodesRef.current.delete(verse);
    }
  }, []);

  const resumeAutoFollow = useCallback(() => {
    setAutoFollowPaused(false);
    lastScrolledVerseRef.current = null;
    if (activeReadingVerse) {
      scrollToVerse(activeReadingVerse);
    }
  }, [activeReadingVerse, scrollToVerse]);

  return {
    activeReadingVerse,
    autoFollowPaused,
    resumeAutoFollow,
    registerVerseRef,
  };
}
