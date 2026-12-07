"use client";

import { useEffect, useMemo, useState } from "react";
import { useMusicShellPlayback } from "@/components/music/MusicShellPlaybackContext";
import {
  fetchChapterVerseTimings,
  verseNumberAtChapterAudioTime,
  type CuvChapterVerseTiming,
} from "@/lib/bible/cuv-chapter-verse-timings";
import { tryParseCuvChapterAudioEffectiveSrc } from "@/lib/bible/parse-cuv-chapter-audio-src";
import { loadStaticChapterVersesClient } from "@/lib/read/read-chapter-client";

export type ShellScriptureNowPlaying = {
  bookId: string;
  chapter: number;
  /** 当前读到第几节；没有时间轴时为 null（不猜） */
  verse: number | null;
  /** 当前节经文；needText=false 或没取到时为 null */
  verseText: string | null;
};

/**
 * 统一播放坞用：外壳当前在播哪一卷哪一章第几节（以及该节经文，给地图字幕）。
 * 只读壳层唯一播放器的状态，不另起播放器（D-320）。
 */
export function useShellScriptureNowPlaying(opts: {
  translationId: string;
  needText: boolean;
}): ShellScriptureNowPlaying | null {
  const { effectiveSrc, getPlaybackProgress, subscribePlaybackProgress } = useMusicShellPlayback();
  const parsed = useMemo(() => tryParseCuvChapterAudioEffectiveSrc(effectiveSrc), [effectiveSrc]);
  const tid = (parsed?.audioTranslationId || opts.translationId || "").trim();
  const key = parsed ? `${tid}|${parsed.voiceId}|${parsed.bookId}|${parsed.chapter}` : "";

  const [timings, setTimings] = useState<{ key: string; list: CuvChapterVerseTiming[] | null }>({
    key: "",
    list: null,
  });
  const [texts, setTexts] = useState<{ key: string; map: Map<number, string> | null }>({ key: "", map: null });
  const [verse, setVerse] = useState<number | null>(null);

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
    if (!parsed || !key || !opts.needText || !tid) return;
    let alive = true;
    void loadStaticChapterVersesClient(tid, parsed.bookId, parsed.chapter).then((verses) => {
      if (!alive) return;
      setTexts({ key, map: verses ? new Map(verses.map((v) => [v.verse, v.text])) : null });
    });
    return () => {
      alive = false;
    };
  }, [key, opts.needText, parsed, tid]);

  useEffect(() => {
    const list = timings.key === key ? timings.list : null;
    if (!parsed || !list?.length) {
      setVerse((prev) => (prev === null ? prev : null));
      return;
    }
    const sync = (sec: number) => {
      const next = verseNumberAtChapterAudioTime(sec, list);
      setVerse((prev) => (prev === next ? prev : next));
    };
    sync(getPlaybackProgress().currentSec);
    return subscribePlaybackProgress((progress) => sync(progress.currentSec));
  }, [getPlaybackProgress, key, parsed, subscribePlaybackProgress, timings]);

  if (!parsed) return null;
  const map = texts.key === key ? texts.map : null;
  return {
    bookId: parsed.bookId,
    chapter: parsed.chapter,
    verse,
    verseText: verse != null && map ? (map.get(verse) ?? null) : null,
  };
}
