"use client";

import { useCallback, useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useCuvChapterAudioVoice } from "@/components/bible/CuvChapterAudioVoiceContext";
import { ReadScripturePlaybackDock } from "@/components/bible/ReadScripturePlaybackDock";
import { ScriptureDockNowPlaying } from "@/components/bible/ScriptureDockNowPlaying";
import { useReadBibleTranslationSettings } from "@/components/bible/ReadBibleTypographyProvider";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { useMusicShellPlayback } from "@/components/music/MusicShellPlaybackContext";
import { fetchDefaultTranslationIdCached } from "@/lib/music/shell-playback-types";
import { useReadChapterPageAudioAvailable } from "@/hooks/useReadChapterPageAudioAvailable";
import { isCuvChapterAudioEffectiveSrc } from "@/lib/bible/parse-cuv-chapter-audio-src";
import { resolveChapterAudioPlayableSrcSync } from "@/lib/bible/read-chapter-audio";
import { warmAudioMetadata } from "@/lib/media/web-audio-fast-start";
import {
  parseReadChapterPathname,
  resolveChapterPageScripturePlayTarget,
} from "@/lib/read/resolve-chapter-page-scripture-play-target";
import { shouldShowReadScriptureAudioDock } from "@/lib/read/read-scripture-dock-visibility";
import { nextScripturePlaybackRate } from "@/lib/read/scripture-playback-rate-web";

type Placement = "fixedShell" | "videoStage";

type Props = { placement: Placement };

/** 读经章页播放坞 — 对齐 App `ReadScriptureAudioDockStrip`。 */
export function ReadScriptureAudioDockStrip({ placement }: Props) {
  const pathname = usePathname() ?? "";
  const { t } = useLocale();
  const { chapterAudioTranslationId } = useReadBibleTranslationSettings();
  const { effectiveVoiceId } = useCuvChapterAudioVoice();
  const readChapterAudioAvailable = useReadChapterPageAudioAvailable();
  const chapterRoute = parseReadChapterPathname(pathname);
  const onChapterPage = chapterRoute !== null;
  /** 地图页（/panorama、/journey）：播放坞多一行经文字幕（D-320） */
  const onMapRoute = /^\/(panorama|journey)(\/|$)/.test(pathname.replace(/^\/(zh-TW|en)(?=\/)/, ""));
  const routeBookId = chapterRoute?.bookId ?? "";
  const routeChapter = chapterRoute?.chapter ?? 0;

  useEffect(() => {
    if (!onChapterPage || !readChapterAudioAvailable || !routeBookId || routeChapter < 1) return;
    void fetchDefaultTranslationIdCached();
    const tid = chapterAudioTranslationId?.trim();
    if (!tid) return;
    const syncSrc = resolveChapterAudioPlayableSrcSync({
      translationId: tid,
      bookId: routeBookId,
      chapter: routeChapter,
      voiceId: effectiveVoiceId(routeBookId),
    });
    if (syncSrc?.ok) {
      warmAudioMetadata(syncSrc.src);
    }
  }, [
    chapterAudioTranslationId,
    effectiveVoiceId,
    onChapterPage,
    readChapterAudioAvailable,
    routeBookId,
    routeChapter,
  ]);


  const {
    playing,
    loading,
    effectiveSrc,
    currentSec,
    durationSec,
    seekRatio,
    scripturePlaybackRate,
    setScripturePlaybackRate,
    scriptureAudioRepeatMode,
    setScriptureAudioRepeatMode,
    playScriptureChapter,
    skipScriptureNext,
    skipScripturePrev,
    pauseScripturePlayback,
    togglePlayScripture,
  } = useMusicShellPlayback();

  const scriptureActive = isCuvChapterAudioEffectiveSrc(effectiveSrc);
  const preparing = loading && (scriptureActive || onChapterPage);
  const show = shouldShowReadScriptureAudioDock({
    readChapterAudioAvailable,
    onChapterPage,
    playing: playing && scriptureActive,
    scripturePreparing: preparing,
  });

  const onTogglePlay = useCallback(() => {
    if (playing && scriptureActive) {
      pauseScripturePlayback();
      return;
    }
    if (onChapterPage) {
      const route = parseReadChapterPathname(pathname);
      if (!route) return;
      const target = resolveChapterPageScripturePlayTarget(pathname, {
        bookId: route.bookId,
        chapter: route.chapter,
        translationId: chapterAudioTranslationId,
      });
      if (target) {
        void playScriptureChapter(target);
        return;
      }
    }
    void togglePlayScripture();
  }, [
    chapterAudioTranslationId,
    onChapterPage,
    pathname,
    pauseScripturePlayback,
    playScriptureChapter,
    playing,
    scriptureActive,
    togglePlayScripture,
  ]);

  const onNext = useCallback(() => {
    void skipScriptureNext();
  }, [skipScriptureNext]);

  const onCycleRate = useCallback(() => {
    setScripturePlaybackRate(nextScripturePlaybackRate(scripturePlaybackRate));
  }, [scripturePlaybackRate, setScripturePlaybackRate]);

  const onCycleLoop = useCallback(() => {
    const next =
      scriptureAudioRepeatMode === "off"
        ? "chapter"
        : scriptureAudioRepeatMode === "chapter"
          ? "book"
          : "off";
    setScriptureAudioRepeatMode(next);
  }, [scriptureAudioRepeatMode, setScriptureAudioRepeatMode]);

  const onPrev = useCallback(() => {
    void skipScripturePrev();
  }, [skipScripturePrev]);

  if (placement !== "fixedShell" || !show) return null;

  const loopMode =
    scriptureAudioRepeatMode === "chapter"
      ? "chapter"
      : scriptureAudioRepeatMode === "book"
        ? "book"
        : "off";

  return (
    <ReadScripturePlaybackDock
      visible
      busy={preparing}
      playing={playing && scriptureActive}
      preparing={preparing}
      currentSec={currentSec}
      durationSec={durationSec}
      seekRatio={seekRatio}
      scripturePlaybackRate={scripturePlaybackRate}
      loopMode={loopMode}
      onTogglePlay={onTogglePlay}
      onNext={onNext}
      onRead={onPrev}
      readIconName="skip-previous"
      readAccessibilityLabel={t("pages.read.planPlayPrevChapter")}
      onCycleRate={onCycleRate}
      onCycleLoop={onCycleLoop}
      header={scriptureActive ? <ScriptureDockNowPlaying caption={onMapRoute} /> : null}
    />
  );
}
