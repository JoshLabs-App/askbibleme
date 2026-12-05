"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useLandscapeNarrow } from "@/hooks/useLandscapeNarrow";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { AppShellTopBar } from "@/components/app-shell/AppShellTopBar";
import { useRouter } from "next/navigation";
import { SCENE_DEFAULT_AMBIENT } from "@/lib/nature/ambient-scene-slots";
import { useHomePrayerVerseFeedContext } from "@/components/home/HomePrayerVerseFeedContext";
import type { NatureSettingsV2 } from "@/lib/nature/types";
import { resolveNaturePlayback } from "@/lib/nature/resolve-nature-playback";
import { useNatureMediaPolicy } from "@/hooks/useNatureMediaPolicy";
import {
  NATURE_HOME_TEXT_SCALE_DEFAULT_STEP_INDEX,
  natureHomeTextScaleAtStep,
  readNatureHomeTextScaleStepIndex,
} from "@/lib/home/nature-home-text-scale-prefs";
import { DEFAULT_NATURE_HOME_VERSE_APPEARANCE } from "@/lib/home/nature-home-verse-appearance-prefs";
import { NATURE_HOME_VERSE_FADE_MS } from "@/components/home/home-verse-constants";
import { setNatureHomeVerseTimingOverride } from "@/lib/home/nature-home-verse-timing-override";
import {
  defaultNatureHomeActiveVideoId,
  resolveNatureHomeActiveVideoId,
  writeNatureHomeActiveSceneId,
} from "@/lib/home/nature-home-active-scene-prefs";
import { exitFullscreenCompat, requestFullscreenCompat } from "@/lib/dom/fullscreen";
import { isIosLikeUserAgent } from "@/lib/dom/ios";
import "@/components/nature/nature-home-portrait-pan.css";
import "@/app/(app-shell)/nature/nature-home-shell.css";
import { canNatureHomeFullVideoFetch } from "@/lib/nature/can-nature-home-full-video-fetch";
import { useNatureHomeFullVideoFetch } from "@/hooks/useNatureHomeFullVideoFetch";
import { useShellBackgroundVideoCoordination } from "@/hooks/useShellBackgroundVideoCoordination";
import { HomeShellFloatingRouteNav } from "@/components/home/HomeShellFloatingRouteNav";
import { NatureHomeBottomBand } from "@/components/nature/NatureHomeBottomBand";
import { NatureHomeAmbientSlotAudio } from "@/components/nature/NatureHomeAmbientSlotAudio";
import { writeNatureHomeAmbientSceneSlotId } from "@/lib/home/nature-home-ambient-scene-prefs";
import { writeNatureHomeLoopAllScenesEnabled } from "@/lib/home/nature-home-loop-all-scenes-prefs";
import { SCENE_LOOP_SWITCH_MS } from "@/lib/nature/home-scene-strip-metrics";
import type { NatureAmbientSceneSlotId } from "@/lib/nature/ambient-scene-slots";
import { useScreenWakeLock } from "@/hooks/useScreenWakeLock";
import { writeNatureLiveVideoEnabled } from "@/lib/home/nature-home-live-video-prefs";
import {
  INTRO_REVEAL_MIN_DELAY_MS,
  isNatureVideoFullyLoaded,
  NATURE_BG_COVER_MEDIA,
  NATURE_VIDEO_STAGE_FRAME,
  PLAYBACK_WAIT_HINT_DELAY_MS,
  SLOW_INTRO_HINT_DELAY_MS,
} from "@/components/nature/nature-video-experience-constants";
import {
  useNatureHomeChromeIdle,
  useNatureHomePrefsHydration,
  useNatureHomeRootThemeLock,
  useNatureSceneDwell,
  useNatureSettingsSync,
  useNatureVerseFit,
  useNatureVideoPreload,
} from "@/components/nature/useNatureVideoExperienceEffects";
import {
  createNatureBackdropGestureHandlers,
  NatureVerseFitBox,
  NatureVideoStatusHint,
} from "@/components/nature/NatureVideoExperienceParts";


type Props = {
  initial: NatureSettingsV2;
  /** 与 RSC 嵌入的 settings 指纹一致时可跳过首屏重复拉取 */
  settingsRevision: string;
  /** 电视壳：导航链到 `/tv/*` */
  shellRoot?: string;
};

/**
 * 自然：有首图时进页显静图、后台 fetch 整段 MP4，下完再挂 `<video>` 并淡出静图；否则约 3s 起流式缓冲揭晓。
 */
export function NatureVideoExperience({ initial, settingsRevision, shellRoot = "" }: Props) {
  const { t } = useLocale();
  const router = useRouter();
  const [ambientVolume, setAmbientVolume] = useState(1);
  const gestureStart = useRef<{ x: number; y: number; height: number; top: number } | null>(null);
  const dragged = useRef(false);
  const {
    activeIndex,
    bilingual,
    homeVerseVisible,
    verseKeys,
  } = useHomePrayerVerseFeedContext();
  const videoRef = useRef<HTMLVideoElement>(null);
  const introRevealGuardRef = useRef(false);
  /** 本会话内 `<video poster>` 是否仍用 HTML poster（首场景揭晓后不再重复挂） */
  const introSessionRevealedRef = useRef(false);
  const introStillLoadStartedAtRef = useRef(0);
  const playbackWaitTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [textScaleStepIndex, setTextScaleStepIndex] = useState(NATURE_HOME_TEXT_SCALE_DEFAULT_STEP_INDEX);
  /** 底部「字号与定时 · 环境音 · 场景」三排是否展开；开关在右上角齿轮（对齐安卓 `HomeScreen.toolsOpen`） */
  const [sceneToolsOpen, setSceneToolsOpen] = useState(false);
  const [albumOptionsOpen, setAlbumOptionsOpen] = useState(false);
  /**
   * 暗度 / 模糊 / 金句特效这几项网页专有设置已撤（DECISIONS D-13，安卓首页没有）：
   * 浏览器里存着或从云端同步来的旧值不再生效，一律按默认显示。
   */
  const natureVerseAppearance = DEFAULT_NATURE_HOME_VERSE_APPEARANCE;
  const [videoBroken, setVideoBroken] = useState(false);
  const [dwellVideoAllowed, setDwellVideoAllowed] = useState(false);
  const [dwellPolicyResolved, setDwellPolicyResolved] = useState(false);
  const [natureSettings, setNatureSettings] = useState<NatureSettingsV2>(initial);
  const [activeVideoId, setActiveVideoId] = useState(() => defaultNatureHomeActiveVideoId(initial));
  const [loopAllScenesEnabled, setLoopAllScenesEnabled] = useState(false);
  const [activeAmbientSlotId, setActiveAmbientSlotId] = useState<NatureAmbientSceneSlotId | "">("");
  const [liveVideoEnabled, setLiveVideoEnabled] = useState(true);
  const [natureHomePrefsVersion, setNatureHomePrefsVersion] = useState(0);
  const ambientPrefsHydratedRef = useRef(false);
  const liveVideoPrefsHydratedRef = useRef(false);
  const loopAllPrefsHydratedRef = useRef(false);
  const activeSceneHydratedRef = useRef(false);
  const landscapeNarrow = useLandscapeNarrow();
  /** 用户用右上按钮进入整页全屏时保留，避免与「竖屏 / 换源」自动退出逻辑冲突 */
  const natureHomeUserDocFullscreenRef = useRef(false);
  const [docElementFullscreen, setDocElementFullscreen] = useState(false);
  useEffect(() => {
    setNatureHomeVerseTimingOverride({ fadeMs: NATURE_HOME_VERSE_FADE_MS });
    return () => setNatureHomeVerseTimingOverride(null);
  }, []);
  const natureVerseFitBoxRef = useRef<HTMLDivElement>(null);
  const natureVerseFitMeasureRef = useRef<HTMLDivElement>(null);
  const [natureVerseFitCompress, setNatureVerseFitCompress] = useState(1);
  /** 当前缩放的同步副本：适配时要用它把量到的尺寸除回「没缩之前」 */
  const natureVerseFitCompressRef = useRef(1);
  const [verseTightLineClamp, setVerseTightLineClamp] = useState(false);
  /** 闲置收起（D-28，照 iOS HomeView）：底栏藏起、齿轮和三个常用键压淡；点空白处切换 */
  const [homeChromeHidden, setHomeChromeHidden] = useState(false);
  /** 每次操作 +1，重新计闲置的 7 秒 */
  const [homeIdleEpoch, setHomeIdleEpoch] = useState(0);

  useScreenWakeLock(true);
  const activeVerseKey = verseKeys?.[activeIndex] ?? null;

  useEffect(() => {
    setNatureSettings(initial);
    setActiveVideoId(resolveNatureHomeActiveVideoId(initial));
  }, [initial]);

  useNatureHomePrefsHydration({
    natureSettings,
    activeSceneHydratedRef,
    liveVideoPrefsHydratedRef,
    ambientPrefsHydratedRef,
    loopAllPrefsHydratedRef,
    setActiveVideoId,
    setLiveVideoEnabled,
    setActiveAmbientSlotId,
    setLoopAllScenesEnabled,
  });

  useNatureSettingsSync(settingsRevision, setNatureSettings, setActiveVideoId);

  const playbackSettings = useMemo(
    () => ({
      ...natureSettings,
      activeVideoId: activeVideoId.trim() || natureSettings.activeVideoId.trim() || natureSettings.videos[0]?.id || "",
    }),
    [natureSettings, activeVideoId],
  );
  const sceneEntries = playbackSettings.videos;

  const ambientClipById = useMemo(
    () => new Map((natureSettings.ambientClips ?? []).map((clip) => [clip.id, clip])),
    [natureSettings.ambientClips],
  );

  useEffect(() => {
    if (!activeAmbientSlotId) return;
    if (ambientClipById.has(activeAmbientSlotId)) return;
    setActiveAmbientSlotId("");
    writeNatureHomeAmbientSceneSlotId("");
  }, [activeAmbientSlotId, ambientClipById]);

  const activeAmbientSrc = activeAmbientSlotId
    ? ambientClipById.get(activeAmbientSlotId)?.src.trim() ?? ""
    : "";

  const selectScene = useCallback(
    (id: string, opts?: { keepLoopMode?: boolean }) => {
      const next = id.trim();
      if (!next) return;
      if (!opts?.keepLoopMode) {
        setLoopAllScenesEnabled(false);
        writeNatureHomeLoopAllScenesEnabled(false);
      }
      setActiveAmbientSlotId((prev) => {
        const nextSlot = prev ? (SCENE_DEFAULT_AMBIENT[next] ?? prev) : "";
        writeNatureHomeAmbientSceneSlotId(nextSlot);
        return nextSlot;
      });
      setActiveVideoId((prev) => {
        if (prev === next) return prev;
        writeNatureHomeActiveSceneId(next);
        return next;
      });
    },
    [],
  );


  const onToggleAmbientSlot = useCallback((slotId: NatureAmbientSceneSlotId) => {
    setActiveAmbientSlotId((prev) => {
      const next = prev === slotId ? "" : slotId;
      writeNatureHomeAmbientSceneSlotId(next);
      return next;
    });
  }, []);

  useEffect(() => {
    if (!loopAllScenesEnabled) return;
    if (sceneEntries.length < 2) return;
    const timer = window.setInterval(() => {
      const idx = sceneEntries.findIndex((v) => v.id === activeVideoId);
      const nextIdx = idx >= 0 ? (idx + 1) % sceneEntries.length : 0;
      const nextId = sceneEntries[nextIdx]?.id;
      if (!nextId) return;
      selectScene(nextId, { keepLoopMode: true });
    }, SCENE_LOOP_SWITCH_MS);
    return () => window.clearInterval(timer);
  }, [loopAllScenesEnabled, activeVideoId, sceneEntries, selectScene]);

  const activeNatureRow = useMemo(() => {
    const s = playbackSettings;
    if (!s.videos.length) return undefined;
    const want = s.activeVideoId.trim();
    return (want ? s.videos.find((v) => v.id === want) : undefined) ?? s.videos[0];
  }, [playbackSettings]);

  const { videoSrc, posterSrc, previewStillSrc } = useMemo(
    () => resolveNaturePlayback(playbackSettings),
    [playbackSettings],
  );
  const stillImageUrl = (posterSrc?.trim() || previewStillSrc?.trim() || "").trim();
  const posterUrl = stillImageUrl;
  const hasStillIntro = posterUrl.length > 0;
  /** 仅场景 id 变化时重置流式策略；切换场景不再因海报 URL 重播静图 */
  const sceneIntroKey = activeNatureRow?.id?.trim() ?? "";
  /** 配置里是否有主片地址（与解码是否成功无关） */
  const hasConfiguredVideoSrc = Boolean(videoSrc.trim());
  /** 可挂载 `<video>` 且不处于解码错误态 */
  const hasPlayableVideo = hasConfiguredVideoSrc && !videoBroken;
  /**
   * 是否展示自然主舞台（含静图兜底）。勿用 `!videoBroken` 判断：解码失败时仍应有预览图，
   * 否则误落入「仍未配置背景影片」空态。
   */
  const hasNatureVisual = hasConfiguredVideoSrc || hasStillIntro;
  const mediaPolicy = useNatureMediaPolicy();
  const { blockVideoDecoder, onVideoPlaying, shellAudioBlocksVideo } = useShellBackgroundVideoCoordination(
    videoRef,
    {
      enabled: hasConfiguredVideoSrc && !videoBroken,
      surfaceId: "nature-home",
    },
  );

  /** 低电量：仅静图，不挂载解码 `<video>` */
  const posterOnlyLowPower = mediaPolicy.lowBatteryStatic && hasStillIntro;

  const wantsFullVideoFetch =
    hasStillIntro && hasConfiguredVideoSrc && !posterOnlyLowPower && !videoBroken;
  const fullFetchEligible = wantsFullVideoFetch && canNatureHomeFullVideoFetch(videoSrc, mediaPolicy);
  const {
    objectUrl: fullFetchObjectUrl,
    ready: fullFetchReady,
    failed: fullFetchFailed,
    progress: fullFetchProgress,
    loading: fullFetchLoading,
  } = useNatureHomeFullVideoFetch({
    enabled: fullFetchEligible,
    videoSrc,
    sceneKey: sceneIntroKey,
  });
  /** 有首图且整段 fetch 成功：静图 → 下完再挂 video；否则走 dwell + 流式缓冲 */
  const useFullVideoIntro = fullFetchEligible && !fullFetchFailed;
  const introUsesStreaming = hasStillIntro && !useFullVideoIntro;
  const showFullFetchProgress =
    useFullVideoIntro && fullFetchLoading && !fullFetchReady && hasStillIntro && !posterOnlyLowPower;

  const showNatureVideoDecoder =
    hasPlayableVideo &&
    liveVideoEnabled &&
    !posterOnlyLowPower &&
    !blockVideoDecoder &&
    (useFullVideoIntro ? fullFetchReady && Boolean(fullFetchObjectUrl) : dwellVideoAllowed);

  const playbackVideoSrc =
    useFullVideoIntro && fullFetchObjectUrl ? fullFetchObjectUrl : videoSrc;

  useNatureSceneDwell({
    activeVideoId,
    hasConfiguredVideoSrc,
    posterOnlyLowPower,
    mediaPolicy,
    useFullVideoIntro,
    setDwellVideoAllowed,
    setDwellPolicyResolved,
  });

  const conservationHintKey = useMemo(() => {
    if (!hasConfiguredVideoSrc || videoBroken || showNatureVideoDecoder) return null;
    if (!dwellPolicyResolved) return null;
    if (mediaPolicy.lowBatteryStatic) return "lowBattery" as const;
    return null;
  }, [
    hasConfiguredVideoSrc,
    videoBroken,
    showNatureVideoDecoder,
    mediaPolicy.lowBatteryStatic,
    dwellPolicyResolved,
  ]);

  const rate = natureSettings.playbackRate;

  const [introRevealed, setIntroRevealed] = useState(!hasStillIntro);
  const lastBufferRevealPollRef = useRef(0);
  const [showSlowIntroHint, setShowSlowIntroHint] = useState(false);
  const [showPlaybackWaitHint, setShowPlaybackWaitHint] = useState(false);

  const clearPlaybackWaitHint = useCallback(() => {
    if (playbackWaitTimerRef.current) {
      clearTimeout(playbackWaitTimerRef.current);
      playbackWaitTimerRef.current = null;
    }
    setShowPlaybackWaitHint(false);
  }, []);

  const schedulePlaybackWaitHint = useCallback(() => {
    if (playbackWaitTimerRef.current) clearTimeout(playbackWaitTimerRef.current);
    playbackWaitTimerRef.current = setTimeout(() => {
      playbackWaitTimerRef.current = null;
      setShowPlaybackWaitHint(true);
    }, PLAYBACK_WAIT_HINT_DELAY_MS);
  }, []);

  const commitIntroReveal = useCallback(() => {
    if (!posterUrl) return;
    if (posterOnlyLowPower) return;
    if (introRevealGuardRef.current) return;
    introRevealGuardRef.current = true;
    const reduce =
      typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    introSessionRevealedRef.current = true;
    if (reduce) {
      setIntroRevealed(true);
    } else {
      requestAnimationFrame(() => setIntroRevealed(true));
    }
  }, [posterUrl, posterOnlyLowPower]);

  const maybeRevealIntroFromBuffer = useCallback(() => {
    if (!posterUrl || posterOnlyLowPower) return;
    if (introRevealGuardRef.current) return;
    if (useFullVideoIntro) {
      if (!fullFetchReady) return;
      commitIntroReveal();
      return;
    }
    if (performance.now() - introStillLoadStartedAtRef.current < INTRO_REVEAL_MIN_DELAY_MS) return;
    const v = videoRef.current;
    if (!v) return;
    if (!isNatureVideoFullyLoaded(v)) return;
    commitIntroReveal();
  }, [
    posterUrl,
    posterOnlyLowPower,
    commitIntroReveal,
    useFullVideoIntro,
    fullFetchReady,
  ]);

  const onTimeUpdatePollIntroReveal = useCallback(() => {
    const now = performance.now();
    if (now - lastBufferRevealPollRef.current < 220) return;
    lastBufferRevealPollRef.current = now;
    maybeRevealIntroFromBuffer();
  }, [maybeRevealIntroFromBuffer]);

  const landscapeImmersive = landscapeNarrow && showNatureVideoDecoder;

  useEffect(() => {
    if (typeof document === "undefined") return;
    document.documentElement.dataset.natureHomeShell = "1";
    return () => {
      Reflect.deleteProperty(document.documentElement.dataset, "natureHomeShell");
    };
  }, []);

  useEffect(() => {
    if (!landscapeImmersive) {
      document.documentElement.removeAttribute("data-nature-landscape-immersive");
      return;
    }
    document.documentElement.setAttribute("data-nature-landscape-immersive", "");
    return () => document.documentElement.removeAttribute("data-nature-landscape-immersive");
  }, [landscapeImmersive]);

  useEffect(() => {
    if (homeChromeHidden) {
      document.documentElement.setAttribute("data-nature-home-chrome-hidden", "");
    } else {
      document.documentElement.removeAttribute("data-nature-home-chrome-hidden");
    }
    return () => document.documentElement.removeAttribute("data-nature-home-chrome-hidden");
  }, [homeChromeHidden]);

  useEffect(() => {
    if (typeof document === "undefined") return;
    const sync = () => {
      setDocElementFullscreen(document.fullscreenElement === document.documentElement);
      if (document.fullscreenElement !== document.documentElement) {
        natureHomeUserDocFullscreenRef.current = false;
      }
    };
    document.addEventListener("fullscreenchange", sync);
    sync();
    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);

  useEffect(() => {
    if (typeof document === "undefined") return;
    /** iOS / iPadOS：对 `documentElement` 自动全屏易导致系统退出、手势与误触（含底栏「首页」）；仅桌面系横屏窄窗使用。 */
    if (isIosLikeUserAgent()) {
      natureHomeUserDocFullscreenRef.current = false;
      if (document.fullscreenElement === document.documentElement) {
        void exitFullscreenCompat();
      }
      return;
    }
    if (!videoSrc.trim() || videoBroken) {
      natureHomeUserDocFullscreenRef.current = false;
      if (document.fullscreenElement === document.documentElement) {
        void exitFullscreenCompat();
      }
      return;
    }
    if (!landscapeNarrow) {
      if (
        document.fullscreenElement === document.documentElement &&
        !natureHomeUserDocFullscreenRef.current
      ) {
        void exitFullscreenCompat();
      }
      return;
    }
    void requestFullscreenCompat(document.documentElement).catch(() => {});
  }, [landscapeNarrow, videoSrc, videoBroken]);

  useEffect(() => {
    introRevealGuardRef.current = false;
    introStillLoadStartedAtRef.current = performance.now();
    lastBufferRevealPollRef.current = 0;
    setShowSlowIntroHint(false);
    clearPlaybackWaitHint();
    setIntroRevealed(!hasStillIntro);
  }, [sceneIntroKey, hasStillIntro, clearPlaybackWaitHint]);

  useEffect(() => {
    if (!introUsesStreaming || !posterUrl || posterOnlyLowPower || !dwellVideoAllowed) return;
    introStillLoadStartedAtRef.current = performance.now();
    const id = window.setTimeout(() => {
      maybeRevealIntroFromBuffer();
    }, INTRO_REVEAL_MIN_DELAY_MS);
    return () => clearTimeout(id);
  }, [
    sceneIntroKey,
    introUsesStreaming,
    posterUrl,
    posterOnlyLowPower,
    dwellVideoAllowed,
    maybeRevealIntroFromBuffer,
  ]);

  useEffect(() => {
    if (!useFullVideoIntro || !fullFetchReady || introRevealed || !posterUrl || posterOnlyLowPower) return;
    maybeRevealIntroFromBuffer();
  }, [
    useFullVideoIntro,
    fullFetchReady,
    introRevealed,
    posterUrl,
    posterOnlyLowPower,
    sceneIntroKey,
    maybeRevealIntroFromBuffer,
  ]);

  useEffect(() => {
    if (!hasStillIntro || introRevealed || !posterUrl || posterOnlyLowPower) {
      setShowSlowIntroHint(false);
      return;
    }
    const stillWaiting = useFullVideoIntro ? fullFetchLoading && !fullFetchReady : !dwellVideoAllowed;
    if (!stillWaiting) {
      setShowSlowIntroHint(false);
      return;
    }
    const id = window.setTimeout(() => setShowSlowIntroHint(true), SLOW_INTRO_HINT_DELAY_MS);
    return () => {
      clearTimeout(id);
      setShowSlowIntroHint(false);
    };
  }, [
    hasStillIntro,
    introRevealed,
    posterUrl,
    posterOnlyLowPower,
    useFullVideoIntro,
    fullFetchReady,
    fullFetchLoading,
    dwellVideoAllowed,
  ]);

  useEffect(() => {
    return () => clearPlaybackWaitHint();
  }, [clearPlaybackWaitHint]);

  useEffect(() => {
    const el = videoRef.current;
    if (!el || !playbackVideoSrc || videoBroken || posterOnlyLowPower) return;
    el.muted = true;
    try {
      el.playbackRate = rate;
    } catch {
      /* ignore */
    }
  }, [rate, playbackVideoSrc, videoBroken, posterOnlyLowPower]);

  useNatureVideoPreload({
    videoRef,
    videoSrc,
    playbackVideoSrc,
    videoBroken,
    hasStillIntro,
    hasConfiguredVideoSrc,
    posterOnlyLowPower,
    mediaPolicy,
    sceneIntroKey,
    useFullVideoIntro,
    showNatureVideoDecoder,
  });

  useEffect(() => {
    setVideoBroken(false);
  }, [videoSrc]);

  useNatureHomeRootThemeLock();

  useLayoutEffect(() => {
    setTextScaleStepIndex(readNatureHomeTextScaleStepIndex());
  }, []);


  /** 与 iOS 一致（D-28）：点主画面空白处，收起的界面叫回来；已显示时再点就立即收起。 */
  const onNatureVideoBlankClick = useCallback(() => {
    if (dragged.current) { dragged.current = false; return; }
    setSceneToolsOpen(false);
    setHomeChromeHidden((hidden) => !hidden);
    setHomeIdleEpoch((n) => n + 1);
  }, []);

  useNatureHomeChromeIdle({
    homeChromeHidden,
    sceneToolsOpen,
    albumOptionsOpen,
    homeIdleEpoch,
    setHomeChromeHidden,
    setHomeIdleEpoch,
  });

  const verseTextZoom = natureHomeTextScaleAtStep(textScaleStepIndex);

  const onNatureHomePrefsChanged = useCallback(() => {
    setTextScaleStepIndex(readNatureHomeTextScaleStepIndex());
    setNatureHomePrefsVersion((v) => v + 1);
  }, []);

  const onToggleLiveVideo = useCallback(() => {
    const next = !liveVideoEnabled;
    setLiveVideoEnabled(next);
    writeNatureLiveVideoEnabled(next);
    onNatureHomePrefsChanged();
  }, [liveVideoEnabled, onNatureHomePrefsChanged]);

  const renderBottomBand = () => {
    if (sceneEntries.length === 0) return null;
    return (
      <NatureHomeBottomBand
        onAlbumOptionsOpenChange={setAlbumOptionsOpen}
        ambientVolume={ambientVolume}
        onAmbientVolumeChange={setAmbientVolume}
        settings={natureSettings}
        scenes={sceneEntries}
        activeVideoId={activeVideoId}
        activeAmbientSlotId={activeAmbientSlotId}
        activeVerseKey={activeVerseKey}
        liveVideoActive={liveVideoEnabled}
        onToggleLiveVideo={onToggleLiveVideo}
        prefsVersion={natureHomePrefsVersion}
        onPrefsChanged={onNatureHomePrefsChanged}
        onSelectScene={(id) => selectScene(id)}
        onToggleAmbientSlot={onToggleAmbientSlot}
        sceneToolsOpen={sceneToolsOpen}
        onSceneToolsOpenChange={setSceneToolsOpen}
      />
    );
  };

  /** 换了一节 / 换了字号档位：先放开行数限制，下面的适配再按这一节的真实大小重新判断 */
  useLayoutEffect(() => {
    setVerseTightLineClamp(false);
  }, [activeIndex, verseTextZoom, bilingual, hasNatureVisual]);

  useNatureVerseFit({
    hasNatureVisual,
    natureVerseFitBoxRef,
    natureVerseFitMeasureRef,
    natureVerseFitCompressRef,
    setNatureVerseFitCompress,
    verseTightLineClamp,
    setVerseTightLineClamp,
    bilingual,
    homeVerseVisible,
    verseTextZoom,
    activeIndex,
    natureVerseAppearance,
  });

  const backdropGestureHandlers = createNatureBackdropGestureHandlers({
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
  });
  return (
    <div data-shell-swipe-nav-exclude className="relative flex min-h-0 w-full min-w-0 flex-1 flex-col overflow-x-hidden overflow-y-hidden bg-canvas text-white [color-scheme:dark]">
      <AppShellTopBar
        tone="onDark"
        landscapeImmersive={false}
        showTopInsetTime={false}
        hideTopShellInsetTime={!landscapeImmersive}

      />

      {hasNatureVisual ? (
        <div className={NATURE_VIDEO_STAGE_FRAME}>
          <div
            className="pointer-events-none absolute inset-0 z-0 bg-gradient-to-b from-sky-300/25 via-teal-950/15 to-transparent"
            aria-hidden
          />
          <div className="pointer-events-none absolute inset-0 z-[1] overflow-hidden bg-canvas">
            {showNatureVideoDecoder ? (
              <video
                ref={videoRef}
                key={`${activeNatureRow?.id ?? videoSrc}`}
                className={[
                  NATURE_BG_COVER_MEDIA,
                  "z-[1] border-0 outline-none",
                  "transition-opacity duration-700 ease-out motion-reduce:transition-none",
                  introRevealed ? "opacity-100" : "opacity-0",
                ].join(" ")}
                style={{ maxWidth: "none" }}
                src={playbackVideoSrc}
                poster={hasStillIntro && !introSessionRevealedRef.current ? undefined : posterSrc?.trim() || undefined}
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
          </div>
          <NatureVideoStatusHint
            t={t}
            videoBroken={videoBroken}
            hasConfiguredVideoSrc={hasConfiguredVideoSrc}
            showFullFetchProgress={showFullFetchProgress}
            fullFetchProgress={fullFetchProgress}
            showSlowIntroHint={showSlowIntroHint}
            showPlaybackWaitHint={showPlaybackWaitHint}
            posterOnlyLowPower={posterOnlyLowPower}
            introRevealed={introRevealed}
            conservationHintKey={conservationHintKey}
          />
          <button
            type="button"
            className="absolute inset-0 z-[7] cursor-default touch-none border-0 bg-transparent p-0 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/35"
            aria-label={t("nature.homeBackdropTapAria")}
            data-nature-blank
            onClick={onNatureVideoBlankClick}
            {...backdropGestureHandlers}
          />
          <p className="sr-only">{t("nature.videoBgAnnounced")}</p>
          <NatureVerseFitBox
            boxRef={natureVerseFitBoxRef}
            measureRef={natureVerseFitMeasureRef}
            compress={natureVerseFitCompress}
            verseTextZoom={verseTextZoom}
            natureVerseAppearance={natureVerseAppearance}
            verseTightLineClamp={verseTightLineClamp}
          />
          {renderBottomBand()}
          <HomeShellFloatingRouteNav placement="videoStage" shellRoot={shellRoot} />
          <NatureHomeAmbientSlotAudio
            volume={ambientVolume}
            slotId={activeAmbientSlotId}
            src={activeAmbientSrc}
            playbackRate={rate}
          />
        </div>
      ) : (
        <div className={NATURE_VIDEO_STAGE_FRAME}>
          <div
            className="pointer-events-none absolute inset-0 bg-gradient-to-b from-sky-300/20 via-canvas to-canvas"
            aria-hidden
          />
          <div className="relative flex min-h-0 flex-1 flex-col">
            <button
              type="button"
              className="absolute inset-0 z-0 cursor-default touch-none border-0 bg-transparent p-0 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/35"
              aria-label={t("nature.homeBackdropTapAria")}
              data-nature-blank
              onClick={onNatureVideoBlankClick}
            {...backdropGestureHandlers}
            />
            <div className="relative z-10 flex min-h-0 flex-1 flex-col pointer-events-none">
              <div className="mx-auto mt-6 max-w-sm rounded-2xl bg-ab-bark-800 px-5 py-6 text-center ring-1 ring-white/18 sm:mt-8">
                <p className="text-[15px] font-medium leading-snug text-white/90 sm:text-[16px]">{t("nature.emptyTitle")}</p>
                <p className="mt-3 text-[12px] leading-relaxed text-white/55 sm:text-[13px]">{t("nature.emptyHint")}</p>
              </div>
            </div>
          </div>
          {renderBottomBand()}
          <HomeShellFloatingRouteNav placement="videoStage" shellRoot={shellRoot} />
          <NatureHomeAmbientSlotAudio
            volume={ambientVolume}
            slotId={activeAmbientSlotId}
            src={activeAmbientSrc}
            playbackRate={rate}
          />
        </div>
      )}
    </div>
  );
}
