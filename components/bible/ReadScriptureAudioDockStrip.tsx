"use client";

import { useCallback, useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useCuvChapterAudioVoice } from "@/components/bible/CuvChapterAudioVoiceContext";
import { ReadScripturePlaybackDock } from "@/components/bible/ReadScripturePlaybackDock";
import { ScriptureDockNowPlaying } from "@/components/bible/ScriptureDockNowPlaying";
import { ReadChapterCatalogQuickPicker } from "@/components/bible/ReadChapterCatalogQuickPicker";
import { ScriptureDockSettingsButton, useDockSettingsDirty } from "@/components/bible/ScriptureDockSettingsPanel";
import { useShellScriptureNowPlaying } from "@/hooks/useShellScriptureNowPlaying";
import { useReadBibleTranslationSettings } from "@/components/bible/ReadBibleTypographyProvider";
import {
  useMusicShellPlayback,
  useMusicShellPlaybackProgress,
} from "@/components/music/MusicShellPlaybackContext";
import { fetchDefaultTranslationIdCached } from "@/lib/music/shell-playback-types";
import { useReadChapterPageAudioAvailable } from "@/hooks/useReadChapterPageAudioAvailable";
import { isCuvChapterAudioEffectiveSrc } from "@/lib/bible/parse-cuv-chapter-audio-src";
import { resolveChapterAudioPlayableSrcSync } from "@/lib/bible/read-chapter-audio";
import { warmAudioMetadata } from "@/lib/media/web-audio-fast-start";
import {
  parseReadChapterPathname,
  resolveChapterPageScripturePlayTarget,
} from "@/lib/read/resolve-chapter-page-scripture-play-target";
import { useScriptureDockOverride } from "@/lib/read/scripture-dock-override";
import { shouldShowReadScriptureAudioDock } from "@/lib/read/read-scripture-dock-visibility";

type Placement = "fixedShell" | "videoStage";

type Props = { placement: Placement };

/** 读经章页播放坞 — 对齐 App `ReadScriptureAudioDockStrip`。 */
export function ReadScriptureAudioDockStrip({ placement }: Props) {
  const pathname = usePathname() ?? "";
  const { chapterAudioTranslationId } = useReadBibleTranslationSettings();
  const { effectiveVoiceId } = useCuvChapterAudioVoice();
  const readChapterAudioAvailable = useReadChapterPageAudioAvailable();
  const chapterRoute = parseReadChapterPathname(pathname);
  const onChapterPage = chapterRoute !== null;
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
    seekRatio,
    playScriptureChapter,
    skipScriptureNext,
    skipScripturePrev,
    pauseScripturePlayback,
    togglePlayScripture,
  } = useMusicShellPlayback();
  const { currentSec, durationSec } = useMusicShellPlaybackProgress();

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

  const onPrev = useCallback(() => {
    void skipScripturePrev();
  }, [skipScripturePrev]);

  const [catalogOpen, setCatalogOpen] = useState(false);
  const dirty = useDockSettingsDirty();
  const now = useShellScriptureNowPlaying({ translationId: chapterAudioTranslationId, needText: false });
  const catalogBookId = (scriptureActive && now?.bookId) || routeBookId || "GEN";
  const catalogChapter = (scriptureActive && now?.chapter) || routeChapter || 1;

  /** 地图等非章页：选章就地播，不离开当前页 */
  const onPickOnMap = useCallback(
    (bookId: string, chapter: number) => {
      const target = resolveChapterPageScripturePlayTarget("", {
        bookId,
        chapter,
        translationId: chapterAudioTranslationId,
      });
      if (target) void playScriptureChapter(target);
    },
    [chapterAudioTranslationId, playScriptureChapter],
  );

  /** 计划播放页等接管：用页面的队列逻辑，坞还是这一个 */
  const override = useScriptureDockOverride();
  if (placement !== "fixedShell" || (!show && !override)) return null;
  const pickBookId = override?.catalog && !scriptureActive ? override.catalog.bookId : catalogBookId;
  const pickChapter = override?.catalog && !scriptureActive ? override.catalog.chapter : catalogChapter;
  const pickSelect = override?.catalog ? override.catalog.onSelectChapter : onChapterPage ? undefined : onPickOnMap;

  return (
    <ReadScripturePlaybackDock
      visible
      busy={override ? override.busy : preparing}
      playing={override ? override.playing : playing && scriptureActive}
      preparing={override ? override.preparing : preparing}
      currentSec={currentSec}
      durationSec={durationSec}
      seekRatio={seekRatio}
      onTogglePlay={override ? override.onTogglePlay : onTogglePlay}
      onNext={override ? override.onNext : onNext}
      onPrev={override ? override.onPrev : onPrev}
      onOpenCatalog={() => setCatalogOpen(true)}
      header={
        <>
          {scriptureActive ? <ScriptureDockNowPlaying dirty={dirty} /> : null}
          <ReadChapterCatalogQuickPicker
            bookId={pickBookId}
            chapter={pickChapter}
            open={catalogOpen}
            onOpenChange={setCatalogOpen}
            onSelectChapter={pickSelect}
          />
        </>
      }
      trailing={<ScriptureDockSettingsButton />}
    />
  );
}
