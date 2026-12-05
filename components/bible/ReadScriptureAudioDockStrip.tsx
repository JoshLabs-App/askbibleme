"use client";

import { useCallback, useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useCuvChapterAudioVoice } from "@/components/bible/CuvChapterAudioVoiceContext";
import { ReadScripturePlaybackDock } from "@/components/bible/ReadScripturePlaybackDock";
import { ScriptureDockNowPlaying } from "@/components/bible/ScriptureDockNowPlaying";
import { ReadChapterCatalogQuickPicker } from "@/components/bible/ReadChapterCatalogQuickPicker";
import { ShellMaterialIcon } from "@/components/shell/ShellMaterialIcon";
import { ScriptureDockSettingsPopover, useDockSettingsDirty } from "@/components/bible/ScriptureDockSettingsPanel";
import { useDockCaptionPref } from "@/hooks/useDockCaptionPref";
import { useShellScriptureNowPlaying } from "@/hooks/useShellScriptureNowPlaying";
import { useReadBibleTranslationSettings } from "@/components/bible/ReadBibleTypographyProvider";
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

  const onPrev = useCallback(() => {
    void skipScripturePrev();
  }, [skipScripturePrev]);

  const [catalogOpen, setCatalogOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const closeSettings = useCallback(() => setSettingsOpen(false), []);
  const [captionOn] = useDockCaptionPref();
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

  if (placement !== "fixedShell" || !show) return null;

  return (
    <ReadScripturePlaybackDock
      visible
      busy={preparing}
      playing={playing && scriptureActive}
      preparing={preparing}
      currentSec={currentSec}
      durationSec={durationSec}
      seekRatio={seekRatio}
      onTogglePlay={onTogglePlay}
      onNext={onNext}
      onPrev={onPrev}
      onOpenCatalog={() => setCatalogOpen(true)}
      header={
        <>
          {scriptureActive ? <ScriptureDockNowPlaying caption={onMapRoute && captionOn} dirty={dirty} /> : null}
          <ReadChapterCatalogQuickPicker
            bookId={catalogBookId}
            chapter={catalogChapter}
            open={catalogOpen}
            onOpenChange={setCatalogOpen}
            onSelectChapter={onChapterPage ? undefined : onPickOnMap}
          />
        </>
      }
      trailing={
        <>
          <button
            type="button"
            data-dock-settings-toggle
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-0 bg-transparent p-0 text-[var(--ab-ink)] outline-none transition active:scale-95 focus-visible:ring-2 focus-visible:ring-amber-700/50"
            aria-label="播放设置"
            aria-expanded={settingsOpen}
            onClick={() => setSettingsOpen((v) => !v)}
          >
            <ShellMaterialIcon name="tune" size={24} color="currentColor" />
          </button>
          {settingsOpen ? <ScriptureDockSettingsPopover onClose={closeSettings} /> : null}
        </>
      }
    />
  );
}
