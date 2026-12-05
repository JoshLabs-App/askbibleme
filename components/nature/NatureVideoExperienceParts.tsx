"use client";

import type { CSSProperties, KeyboardEvent, PointerEvent, Ref } from "react";
import type { useRouter } from "next/navigation";
import type { useLocale } from "@/components/i18n/LocaleProvider";
import { HomeVerseRotator } from "@/components/home/HomeVerseRotator";
import { NatureVideoLoadProgress } from "@/components/nature/NatureVideoLoadProgress";
import type { DEFAULT_NATURE_HOME_VERSE_APPEARANCE } from "@/lib/home/nature-home-verse-appearance-prefs";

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
  setHomeIdleEpoch,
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
  setHomeIdleEpoch: (fn: (n: number) => number) => void;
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
      setHomeChromeHidden(false); setHomeIdleEpoch(n => n + 1);
      if (Math.abs(dx) > Math.abs(dy) * 1.5 && sceneEntries.length) {
        const index = Math.max(0, sceneEntries.findIndex(v => v.id === activeVideoId));
        selectScene(sceneEntries[(index + (dx < 0 ? 1 : -1) + sceneEntries.length) % sceneEntries.length].id);
      } else if (dy < -50 && start.y - start.top > start.height * .55) setSceneToolsOpen(true);
      else if (dy > 60) router.push(`${shellRoot}/music`);
    },
    onKeyDown: (e: KeyboardEvent<HTMLButtonElement>) => { if (e.key === "ArrowUp") { e.preventDefault(); setSceneToolsOpen(true); } else if (e.key === "ArrowDown") { e.preventDefault(); router.push(`${shellRoot}/music`); } },
  };
}
