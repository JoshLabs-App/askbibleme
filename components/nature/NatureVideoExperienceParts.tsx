"use client";

import { useEffect, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type Ref, type RefObject } from "react";
import type { useRouter } from "next/navigation";
import type { useLocale } from "@/components/i18n/LocaleProvider";
import { HomeVerseRotator } from "@/components/home/HomeVerseRotator";
import { AmbientSceneCanvas } from "@/components/nature/AmbientSceneCanvas";
import { NATURE_BG_COVER_MEDIA } from "@/components/nature/nature-video-experience-constants";
import { NatureVideoLoadProgress } from "@/components/nature/NatureVideoLoadProgress";
import type { DEFAULT_NATURE_HOME_VERSE_APPEARANCE } from "@/lib/home/nature-home-verse-appearance-prefs";

export function usePrefersReducedMotion(): boolean {
  const [prefers, setPrefers] = useState(false);
  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setPrefers(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);
  return prefers;
}

/** 首页背景视觉层：有独立微动效预设时走黑盒 <AmbientSceneCanvas />，否则走原视频 + 静图 */
export function NatureStageVisualLayer({
  useSceneFx,
  fxPresetId,
  posterUrl,
  posterOnlyLowPower,
  liveVideoEnabled,
  prefersReducedMotion,
  showNatureVideoDecoder,
  videoRef,
  activeSceneId,
  videoSrc,
  playbackVideoSrc,
  hasStillIntro,
  introSessionRevealed,
  posterSrc,
  introRevealed,
  shellAudioBlocksVideo,
  maybeRevealIntroFromBuffer,
  onVideoPlaying,
  clearPlaybackWaitHint,
  onTimeUpdatePollIntroReveal,
  schedulePlaybackWaitHint,
  setVideoBroken,
}: {
  useSceneFx: boolean;
  fxPresetId: string | undefined;
  posterUrl: string;
  posterOnlyLowPower: boolean;
  liveVideoEnabled: boolean;
  prefersReducedMotion: boolean;
  showNatureVideoDecoder: boolean;
  videoRef: RefObject<HTMLVideoElement | null>;
  activeSceneId: string | undefined;
  videoSrc: string;
  playbackVideoSrc: string;
  hasStillIntro: boolean;
  introSessionRevealed: boolean;
  posterSrc: string | undefined;
  introRevealed: boolean;
  shellAudioBlocksVideo: boolean;
  maybeRevealIntroFromBuffer: () => void;
  onVideoPlaying: () => void;
  clearPlaybackWaitHint: () => void;
  onTimeUpdatePollIntroReveal: () => void;
  schedulePlaybackWaitHint: () => void;
  setVideoBroken: (broken: boolean) => void;
}) {
  return (
    <div className="pointer-events-none absolute inset-0 z-[1] overflow-hidden bg-canvas">
      {useSceneFx ? (
        <AmbientSceneCanvas
          stillSrc={posterUrl}
          presetId={fxPresetId ?? ""}
          active={!posterOnlyLowPower && liveVideoEnabled}
          reducedMotion={posterOnlyLowPower || prefersReducedMotion}
          className={NATURE_BG_COVER_MEDIA}
        />
      ) : (
        <>
          {showNatureVideoDecoder ? (
            <video
              ref={videoRef}
              key={`${activeSceneId ?? videoSrc}`}
              className={[
                NATURE_BG_COVER_MEDIA,
                "z-[1] border-0 outline-none",
                "transition-opacity duration-700 ease-out motion-reduce:transition-none",
                introRevealed ? "opacity-100" : "opacity-0",
              ].join(" ")}
              style={{ maxWidth: "none" }}
              src={playbackVideoSrc}
              poster={hasStillIntro && !introSessionRevealed ? undefined : posterSrc?.trim() || undefined}
              muted
              playsInline
              loop
              autoPlay
              preload="metadata"
              aria-hidden
              onCanPlay={maybeRevealIntroFromBuffer}
              onCanPlayThrough={maybeRevealIntroFromBuffer}
              onLoadedData={maybeRevealIntroFromBuffer}
              onProgress={maybeRevealIntroFromBuffer}
              onPlaying={() => {
                onVideoPlaying();
                clearPlaybackWaitHint();
                maybeRevealIntroFromBuffer();
              }}
              onTimeUpdate={onTimeUpdatePollIntroReveal}
              onWaiting={() => {
                if (introRevealed) schedulePlaybackWaitHint();
              }}
              onStalled={() => {
                if (introRevealed) schedulePlaybackWaitHint();
              }}
              onError={() => {
                setVideoBroken(true);
              }}
            />
          ) : null}
          {hasStillIntro ? (
            // eslint-disable-next-line @next/next/no-img-element -- 与视频同构图的静图叠层，需原生解码与缓存
            <img
              src={posterUrl}
              alt=""
              decoding="async"
              fetchPriority="high"
              className={[
                NATURE_BG_COVER_MEDIA,
                "z-[2] pointer-events-none transition-opacity duration-700 ease-out motion-reduce:transition-none",
                posterOnlyLowPower ||
                shellAudioBlocksVideo ||
                !introRevealed ||
                !showNatureVideoDecoder
                  ? "opacity-100"
                  : "opacity-0",
              ].join(" ")}
              style={{ maxWidth: "none" }}
              aria-hidden
            />
          ) : null}
        </>
      )}
    </div>
  );
}

/** 视频区底部状态提示（解码失败 / 下载进度 / 加载慢 / 省电静图）；从 NatureVideoExperience 原样搬出 */
export function NatureVideoStatusHint({
  t,
  videoBroken,
  hasConfiguredVideoSrc,
  showFullFetchProgress,
  fullFetchProgress,
  showSlowIntroHint,
  showPlaybackWaitHint,
  posterOnlyLowPower,
  introRevealed,
  conservationHintKey,
}: {
  t: ReturnType<typeof useLocale>["t"];
  videoBroken: boolean;
  hasConfiguredVideoSrc: boolean;
  showFullFetchProgress: boolean;
  fullFetchProgress: number | null;
  showSlowIntroHint: boolean;
  showPlaybackWaitHint: boolean;
  posterOnlyLowPower: boolean;
  introRevealed: boolean;
  conservationHintKey: string | null;
}) {
  return videoBroken && hasConfiguredVideoSrc ? (
    <p
      className="pointer-events-none absolute bottom-[max(5.25rem,calc(env(safe-area-inset-bottom,0px)+4.75rem))] left-3 right-3 z-[3] text-center text-[12px] leading-snug text-amber-100/80 sm:left-6 sm:right-6 sm:text-[13px]"
      role="status"
      aria-live="polite"
    >
      {t("nature.videoDecodeErrorShort")}
    </p>
  ) : showFullFetchProgress ? (
    <NatureVideoLoadProgress
      progress={fullFetchProgress}
      label={t("nature.downloadProgressHint")}
    />
  ) : (showSlowIntroHint || showPlaybackWaitHint) && !posterOnlyLowPower ? (
    <p
      className="pointer-events-none absolute bottom-[max(5.25rem,calc(env(safe-area-inset-bottom,0px)+4.75rem))] left-3 right-3 z-[3] text-center text-[12px] leading-snug text-white/50 sm:left-6 sm:right-6 sm:text-[13px]"
      aria-live="polite"
    >
      {showSlowIntroHint && !introRevealed ? t("nature.slowVisualHint") : t("nature.playbackBufferingHint")}
    </p>
  ) : conservationHintKey ? (
    <p
      className="pointer-events-none absolute bottom-[max(5.25rem,calc(env(safe-area-inset-bottom,0px)+4.75rem))] left-3 right-3 z-[3] text-center text-[12px] leading-snug text-white/50 sm:left-6 sm:right-6 sm:text-[13px]"
      aria-live="polite"
    >
      {conservationHintKey === "lowBattery"
        ? t("nature.lowBatteryStillHint")
        : conservationHintKey === "saveData"
          ? t("nature.saveDataStillHint")
          : t("nature.lowMemoryStillHint")}
    </p>
  ) : null;
}

/** 金句适配框；从 NatureVideoExperience 原样搬出 */
export function NatureVerseFitBox({
  boxRef,
  measureRef,
  compress,
  verseTextZoom,
  natureVerseAppearance,
  verseTightLineClamp,
}: {
  boxRef: Ref<HTMLDivElement>;
  measureRef: Ref<HTMLDivElement>;
  compress: number;
  verseTextZoom: number;
  natureVerseAppearance: typeof DEFAULT_NATURE_HOME_VERSE_APPEARANCE;
  verseTightLineClamp: boolean;
}) {
  return (
    <div
      ref={boxRef}
      className={[
        "nature-verse-fit-box pointer-events-none absolute inset-x-0 top-[38.2%] z-[12]",
        "flex max-h-[min(52dvh,calc(100%-env(safe-area-inset-top,0px)-env(safe-area-inset-bottom,0px)-11rem))]",
        "-translate-y-1/2 flex-col items-center justify-center overflow-hidden px-5 sm:px-6",
        "[@media(max-height:500px)_and_(orientation:portrait)]:top-[32%]",
        "landscape:max-h-[min(44dvh,calc(100%-env(safe-area-inset-top,0px)-env(safe-area-inset-bottom,0px)-9.5rem))]",
      ].join(" ")}
    >
      <div
        className="mx-auto flex min-w-0 max-w-full justify-center"
        style={{
          transform: `scale(${compress})`,
          transformOrigin: "center center",
        }}
      >
        <div
          ref={measureRef}
          className="mx-auto min-w-0 overflow-x-clip"
          style={
            {
              zoom: verseTextZoom,
              maxWidth: `min(80vw, ${80 / verseTextZoom}vw)`,
            } satisfies CSSProperties
          }
        >
          <HomeVerseRotator
            variant="dark"
            prominence="nature"
            natureHomeFontFamily={natureVerseAppearance.fontFamily}
            natureHomeTextEffect={natureVerseAppearance.textEffect}
            natureTightLineClamp={verseTightLineClamp}
            className="w-full min-h-[6.5rem] sm:min-h-[7.5rem] landscape:min-h-0 [@media(max-height:500px)_and_(orientation:portrait)]:min-h-[4rem] [@media(max-height:500px)_and_(orientation:portrait)]:sm:min-h-[4.25rem]"
          />
        </div>
      </div>
    </div>
  );
}

type GestureStart = { x: number; y: number; height: number; top: number } | null;

/** 背景空白处手势（左右换场景、上滑开工具、下滑去音乐）；从 NatureVideoExperience 原样搬出 */
export function createNatureBackdropGestureHandlers({
  gestureStart,
  dragged,
  sceneToolsOpen,
  setHomeChromeHidden,
  sceneEntries,
  activeVideoId,
  selectScene,
  setSceneToolsOpen,
  router,
  shellRoot,
}: {
  gestureStart: { current: GestureStart };
  dragged: { current: boolean };
  sceneToolsOpen: boolean;
  setHomeChromeHidden: (v: boolean) => void;
  sceneEntries: readonly { id: string }[];
  activeVideoId: string;
  selectScene: (id: string) => void;
  setSceneToolsOpen: (v: boolean) => void;
  router: ReturnType<typeof useRouter>;
  shellRoot: string;
}) {
  return {
    onPointerDown: (e: PointerEvent<HTMLButtonElement>) => {
      const box = e.currentTarget.getBoundingClientRect();
      dragged.current = false;
      gestureStart.current = { x: e.clientX, y: e.clientY, height: box.height, top: box.top };
      e.currentTarget.setPointerCapture(e.pointerId);
    },
    onPointerCancel: () => { gestureStart.current = null; },
    onPointerUp: (e: PointerEvent<HTMLButtonElement>) => {
      const start = gestureStart.current; gestureStart.current = null;
      if (!start || sceneToolsOpen) return;
      const dx = e.clientX - start.x, dy = e.clientY - start.y;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 50) return;
      dragged.current = true;
      setHomeChromeHidden(false);
      if (Math.abs(dx) > Math.abs(dy) * 1.5 && sceneEntries.length) {
        const index = Math.max(0, sceneEntries.findIndex(v => v.id === activeVideoId));
        selectScene(sceneEntries[(index + (dx < 0 ? 1 : -1) + sceneEntries.length) % sceneEntries.length].id);
      } else if (dy < -50 && start.y - start.top > start.height * .55) setSceneToolsOpen(true);
      else if (dy > 60) router.push(`${shellRoot}/music`);
    },
    onKeyDown: (e: KeyboardEvent<HTMLButtonElement>) => { if (e.key === "ArrowUp") { e.preventDefault(); setSceneToolsOpen(true); } else if (e.key === "ArrowDown") { e.preventDefault(); router.push(`${shellRoot}/music`); } },
  };
}
