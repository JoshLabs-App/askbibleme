"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useMusicShellPlayback } from "@/components/music/MusicShellPlaybackContext";
import type { CuvChapterAudioVoiceId } from "@/lib/bible/cuv-chapter-audio-voices";
import {
  fetchChapterVerseTimings,
  verseNumberAtChapterAudioTime,
  type CuvChapterVerseTiming,
} from "@/lib/bible/cuv-chapter-verse-timings";
import { tryParseCuvChapterAudioEffectiveSrc } from "@/lib/bible/parse-cuv-chapter-audio-src";
import type { MusicShellPlaybackProgressValue } from "@/lib/music/shell-playback-types";
import { loadStaticChapterVersesClient } from "@/lib/read/read-chapter-client";

export type ShellScriptureNowPlaying = {
  bookId: string;
  chapter: number;
  /** 当前读到第几节；没有时间轴时为 null（不猜） */
  verse: number | null;
  /** 当前节经文；needText=false 或没取到时为 null */
  verseText: string | null;
};

type NativeBridgeLike = {
  platform?: string;
  call?: (method: string, params?: Record<string, unknown>) => Promise<unknown>;
  on?: (event: string, fn: (payload: unknown) => void) => () => void;
};

export type NativeScriptureState = {
  available: boolean;
  isPlaying: boolean;
  isLoading: boolean;
  bookId: string;
  chapter: number;
  translationId: string;
  activeVerse: number | null;
};

const EMPTY_NATIVE_STATE: NativeScriptureState = {
  available: false,
  isPlaying: false,
  isLoading: false,
  bookId: "",
  chapter: 0,
  translationId: "",
  activeVerse: null,
};

let nativeState: NativeScriptureState = EMPTY_NATIVE_STATE;
let nativeProgress: MusicShellPlaybackProgressValue = { currentSec: 0, durationSec: 0 };
const nativeStateListeners = new Set<(s: NativeScriptureState) => void>();
const nativeProgressListeners = new Set<(p: MusicShellPlaybackProgressValue) => void>();
let nativeBridgeOff: (() => void) | null = null;

function getNativeBridge(): NativeBridgeLike | null {
  if (typeof window === "undefined") return null;
  const b = (window as unknown as { AskBibleBridge?: NativeBridgeLike }).AskBibleBridge;
  return b && (b.platform === "ios" || b.platform === "android") ? b : null;
}

function parseNativeAudioSnapshot(raw: unknown): void {
  if (!raw || typeof raw !== "object") return;
  const sc = (raw as { scripture?: Record<string, unknown> }).scripture;
  if (!sc || typeof sc !== "object") return;

  const isPlaying = Boolean(sc.isPlaying);
  const isLoading = Boolean(sc.isLoading);
  const loadedKey = typeof sc.loadedKey === "string" ? sc.loadedKey.trim() : "";
  const keyParts = loadedKey ? loadedKey.split(".") : [];
  const rawBook =
    typeof sc.bookId === "string" && sc.bookId.trim()
      ? sc.bookId.trim().toUpperCase()
      : keyParts.length >= 3
        ? keyParts[1]!.trim().toUpperCase()
        : "";
  const rawCh =
    typeof sc.chapter === "number" && Number.isFinite(sc.chapter) && sc.chapter >= 1
      ? Math.floor(sc.chapter)
      : keyParts.length >= 3 && Number(keyParts[2]) >= 1
        ? Math.floor(Number(keyParts[2]))
        : 0;
  const rawTid =
    typeof sc.translationId === "string" && sc.translationId.trim()
      ? sc.translationId.trim()
      : keyParts.length >= 1
        ? keyParts[0]!.trim()
        : "";
  const activeVerse =
    typeof sc.activeVerse === "number" && Number.isFinite(sc.activeVerse) && sc.activeVerse >= 1
      ? Math.floor(sc.activeVerse)
      : null;

  const curSec =
    typeof sc.currentTime === "number" && Number.isFinite(sc.currentTime) ? Math.max(0, sc.currentTime) : 0;
  const durSec =
    typeof sc.duration === "number" && Number.isFinite(sc.duration) ? Math.max(0, sc.duration) : 0;

  if (curSec !== nativeProgress.currentSec || durSec !== nativeProgress.durationSec) {
    nativeProgress = { currentSec: curSec, durationSec: durSec };
    for (const fn of nativeProgressListeners) {
      try {
        fn(nativeProgress);
      } catch {
        // ignore listener failure
      }
    }
  }

  const next: NativeScriptureState = {
    available: true,
    isPlaying,
    isLoading,
    bookId: rawBook,
    chapter: rawCh,
    translationId: rawTid,
    activeVerse,
  };
  if (
    next.available !== nativeState.available ||
    next.isPlaying !== nativeState.isPlaying ||
    next.isLoading !== nativeState.isLoading ||
    next.bookId !== nativeState.bookId ||
    next.chapter !== nativeState.chapter ||
    next.translationId !== nativeState.translationId ||
    next.activeVerse !== nativeState.activeVerse
  ) {
    nativeState = next;
    for (const fn of nativeStateListeners) {
      try {
        fn(nativeState);
      } catch {
        // ignore listener failure
      }
    }
  }
}

function ensureNativeAudioSubscription(): void {
  if (nativeBridgeOff) return;
  const bridge = getNativeBridge();
  if (!bridge?.on) return;
  nativeBridgeOff = bridge.on("audio.state", (payload) => {
    parseNativeAudioSnapshot(payload);
  });
  void bridge.call?.("audio.state")?.then((snap) => {
    parseNativeAudioSnapshot(snap);
  })?.catch?.(() => {});
}

export function getNativePlaybackProgress(): MusicShellPlaybackProgressValue {
  return nativeProgress;
}

export function subscribeNativePlaybackProgress(
  listener: (progress: MusicShellPlaybackProgressValue) => void,
): () => void {
  ensureNativeAudioSubscription();
  nativeProgressListeners.add(listener);
  return () => {
    nativeProgressListeners.delete(listener);
  };
}

/** 在切到网页灵修/讲道或地图自带朗读前，暂停原生正在播放的经文/音乐流，避免双声叠加。 */
export function pauseNativeShellAudioStreams(): void {
  const bridge = getNativeBridge();
  if (!bridge?.call) return;
  void bridge.call("audio.intent", { stream: "scripture", action: "pause" }).catch(() => {});
  void bridge.call("audio.intent", { stream: "music", action: "pause" }).catch(() => {});
}

export function controlNativeScripturePlayback(
  action: "play" | "pause",
  payload?: { bookId: string; chapter: number },
): boolean {
  const bridge = getNativeBridge();
  if (!bridge?.call) return false;
  void bridge.call("audio.intent", { stream: "scripture", action, payload: payload ?? {} }).catch(() => {});
  return true;
}

/**
 * 订阅 iOS/Android 原生三路音频里的「整章朗读」状态（仅在书卷/章/播放态/节号变更时重渲染，不随秒数跳动）。
 * 若原生暂未下发 `activeVerse`（例如首次安装时间轴库尚未就绪），用前端静态时间轴自动计算当前节号。
 */
export function useNativeScripturePlayback() {
  const [snap, setSnap] = useState<NativeScriptureState>(() => {
    if (getNativeBridge()) return { ...nativeState, available: true };
    return EMPTY_NATIVE_STATE;
  });
  const [derivedVerse, setDerivedVerse] = useState<number | null>(null);

  useEffect(() => {
    const bridge = getNativeBridge();
    if (!bridge) return;
    ensureNativeAudioSubscription();
    setSnap({ ...nativeState, available: true });
    const onState = (next: NativeScriptureState) => setSnap(next);
    nativeStateListeners.add(onState);
    return () => {
      nativeStateListeners.delete(onState);
    };
  }, []);

  const needFallbackTiming =
    snap.available && Boolean(snap.bookId) && snap.chapter >= 1 && snap.activeVerse == null;

  useEffect(() => {
    if (!needFallbackTiming || !snap.isPlaying) {
      setDerivedVerse(null);
      return;
    }
    let alive = true;
    let timings: CuvChapterVerseTiming[] | null = null;
    const tid = snap.translationId || "cuv-simp";
    const voiceId: CuvChapterAudioVoiceId = "mandarin";
    void fetchChapterVerseTimings(tid, voiceId, snap.bookId, snap.chapter).then((rows) => {
      if (!alive || !rows?.length) return;
      timings = rows;
      const v = verseNumberAtChapterAudioTime(nativeProgress.currentSec, rows);
      setDerivedVerse(v);
    });
    const offProg = subscribeNativePlaybackProgress((p) => {
      if (!timings?.length) return;
      const v = verseNumberAtChapterAudioTime(p.currentSec, timings);
      setDerivedVerse((prev) => (prev === v ? prev : v));
    });
    return () => {
      alive = false;
      offProg();
    };
  }, [needFallbackTiming, snap.bookId, snap.chapter, snap.isPlaying, snap.translationId]);

  const verse = snap.activeVerse ?? derivedVerse;
  const getProgress = useCallback(() => getNativePlaybackProgress(), []);
  const subscribeProgress = useCallback(
    (fn: (p: MusicShellPlaybackProgressValue) => void) => subscribeNativePlaybackProgress(fn),
    [],
  );

  return useMemo(
    () => ({
      ...snap,
      verse,
      getProgress,
      subscribeProgress,
    }),
    [snap, verse, getProgress, subscribeProgress],
  );
}

/**
 * 统一播放坞用：外壳当前在播哪一卷哪一章第几节（以及该节经文，给地图字幕）。
 * 网页端读壳层 <audio>，原生轻壳自动兼容原生 AskBibleBridge 经文播放器（D-320）。
 */
export function useShellScriptureNowPlaying(opts: {
  translationId: string;
  needText: boolean;
}): ShellScriptureNowPlaying | null {
  const { effectiveSrc, getPlaybackProgress, subscribePlaybackProgress } = useMusicShellPlayback();
  const native = useNativeScripturePlayback();
  const parsed = useMemo(() => tryParseCuvChapterAudioEffectiveSrc(effectiveSrc), [effectiveSrc]);

  const activeBookId = parsed?.bookId ?? (native.bookId || null);
  const activeChapter = parsed?.chapter ?? (native.chapter >= 1 ? native.chapter : null);
  const usingNative = !parsed && Boolean(activeBookId && activeChapter);

  const tid = (
    parsed?.audioTranslationId ||
    (usingNative ? native.translationId : "") ||
    opts.translationId ||
    ""
  ).trim();
  const voiceId: CuvChapterAudioVoiceId = parsed?.voiceId ?? "mandarin";
  const key =
    activeBookId && activeChapter ? `${tid}|${voiceId}|${activeBookId}|${activeChapter}` : "";

  const [timings, setTimings] = useState<{ key: string; list: CuvChapterVerseTiming[] | null }>({
    key: "",
    list: null,
  });
  const [texts, setTexts] = useState<{ key: string; map: Map<number, string> | null }>({ key: "", map: null });
  const [webVerse, setWebVerse] = useState<number | null>(null);

  useEffect(() => {
    if (!parsed || !key) return;
    let alive = true;
    void fetchChapterVerseTimings(tid, parsed.voiceId, parsed.bookId, parsed.chapter).then((list) => {
      if (alive) setTimings({ key, list });
    });
    return () => {
      alive = false;
    };
  }, [key, parsed, tid]);

  useEffect(() => {
    if (!activeBookId || !activeChapter || !key || !opts.needText || !tid) return;
    let alive = true;
    void loadStaticChapterVersesClient(tid, activeBookId, activeChapter).then((verses) => {
      if (!alive) return;
      setTexts({ key, map: verses ? new Map(verses.map((v) => [v.verse, v.text])) : null });
    });
    return () => {
      alive = false;
    };
  }, [activeBookId, activeChapter, key, opts.needText, tid]);

  useEffect(() => {
    const list = timings.key === key ? timings.list : null;
    if (!parsed || !list?.length) {
      setWebVerse((prev) => (prev === null ? prev : null));
      return;
    }
    const sync = (sec: number) => {
      const next = verseNumberAtChapterAudioTime(sec, list);
      setWebVerse((prev) => (prev === next ? prev : next));
    };
    sync(getPlaybackProgress().currentSec);
    return subscribePlaybackProgress((progress) => sync(progress.currentSec));
  }, [getPlaybackProgress, key, parsed, subscribePlaybackProgress, timings]);

  if (!activeBookId || !activeChapter) return null;
  const verse = parsed ? webVerse : native.verse;
  const map = texts.key === key ? texts.map : null;
  return {
    bookId: activeBookId,
    chapter: activeChapter,
    verse,
    verseText: verse != null && map ? (map.get(verse) ?? null) : null,
  };
}
