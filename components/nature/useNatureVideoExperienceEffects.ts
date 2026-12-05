"use client";

import { useEffect, useLayoutEffect, type Dispatch, type SetStateAction } from "react";
import type { NatureSettingsV2 } from "@/lib/nature/types";
import {
  NATURE_HOME_ROOT_THEME,
  NATURE_HOME_THEME_LOCK_DATASET_KEY,
  NATURE_HOME_THEME_LOCK_VALUE,
} from "@/lib/nature/root-theme";
import { DEFAULT_BRAND_COLORS } from "@/lib/site-branding-colors";
import { resolveNatureHomeActiveVideoId } from "@/lib/home/nature-home-active-scene-prefs";
import { readNatureHomeAmbientSceneSlotId } from "@/lib/home/nature-home-ambient-scene-prefs";
import { readNatureHomeLoopAllScenesEnabled } from "@/lib/home/nature-home-loop-all-scenes-prefs";
import {
  NATURE_HOME_LIVE_VIDEO_PREFS_EVENT,
  readNatureLiveVideoEnabled,
} from "@/lib/home/nature-home-live-video-prefs";
import type { NatureAmbientSceneSlotId } from "@/lib/nature/ambient-scene-slots";
import type { DEFAULT_NATURE_HOME_VERSE_APPEARANCE } from "@/lib/home/nature-home-verse-appearance-prefs";
import {
  fetchNatureSettingsIfStale,
  markNatureSettingsRevisionSynced,
  natureSettingsStaleOnVisible,
} from "@/lib/nature/sync-nature-settings-client";
import { isPrefetchableNatureVideoSrc } from "@/lib/nature/is-prefetchable-nature-video-src";
import { isIosLikeUserAgent } from "@/lib/dom/ios";
import type { useNatureMediaPolicy } from "@/hooks/useNatureMediaPolicy";
import {
  HOME_CHROME_AUTO_HIDE_MS,
  NATURE_SCENE_DWELL_MS,
  NATURE_VERSE_FIT_COMPRESS_MIN,
} from "@/components/nature/nature-video-experience-constants";

type MutableRef<T> = { current: T };

/** 首屏/回到前台按 revision 拉 nature 设置（从 NatureVideoExperience 原样搬出） */
export function useNatureSettingsSync(
  settingsRevision: string,
  setNatureSettings: Dispatch<SetStateAction<NatureSettingsV2>>,
  setActiveVideoId: Dispatch<SetStateAction<string>>,
): void {
  useEffect(() => {
    markNatureSettingsRevisionSynced(settingsRevision);
    let cancelled = false;

    const apply = (data: NatureSettingsV2) => {
      setNatureSettings(data);
      setActiveVideoId((prev) => {
        const ids = new Set(data.videos.map((v) => v.id.trim()).filter(Boolean));
        const p = prev.trim();
        if (p && ids.has(p)) return prev;
        return resolveNatureHomeActiveVideoId(data);
      });
    };

    void (async () => {
      const data = await fetchNatureSettingsIfStale(settingsRevision);
      if (cancelled || !data) return;
      apply(data);
    })();

    const onVis = () => {
      if (document.visibilityState !== "visible") return;
      if (!natureSettingsStaleOnVisible()) return;
      void (async () => {
        const data = await fetchNatureSettingsIfStale(settingsRevision, { force: true });
        if (cancelled || !data) return;
        apply(data);
      })();
    };
    document.addEventListener("visibilitychange", onVis);

    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [settingsRevision]);
}

/** 预拉成片、流式 preload=auto、后台标签暂停（从 NatureVideoExperience 原样搬出） */
export function useNatureVideoPreload({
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
}: {
  videoRef: MutableRef<HTMLVideoElement | null>;
  videoSrc: string;
  playbackVideoSrc: string;
  videoBroken: boolean;
  hasStillIntro: boolean;
  hasConfiguredVideoSrc: boolean;
  posterOnlyLowPower: boolean;
  mediaPolicy: ReturnType<typeof useNatureMediaPolicy>;
  sceneIntroKey: string;
  useFullVideoIntro: boolean;
  showNatureVideoDecoder: boolean;
}): void {
  /** 首屏起预拉当前成片（整段 fetch 路径不用，避免重复拉流） */
  useEffect(() => {
    if (useFullVideoIntro) return;
    if (!hasConfiguredVideoSrc || !videoSrc.trim() || posterOnlyLowPower) return;
    if (!isPrefetchableNatureVideoSrc(videoSrc)) return;
    if (isIosLikeUserAgent()) return;
    if (mediaPolicy.saveData) return;
    if (mediaPolicy.lowBatteryStatic) return;
    if (
      typeof mediaPolicy.deviceMemoryGb === "number" &&
      mediaPolicy.deviceMemoryGb > 0 &&
      mediaPolicy.deviceMemoryGb <= 4
    ) {
      return;
    }
    let abs: string;
    try {
      abs = new URL(videoSrc, window.location.origin).href;
    } catch {
      return;
    }
    const link = document.createElement("link");
    link.rel = "preload";
    link.as = "video";
    link.href = abs;
    document.head.appendChild(link);
    return () => {
      try {
        link.remove();
      } catch {
        /* ignore */
      }
    };
  }, [
    sceneIntroKey,
    videoSrc,
    hasConfiguredVideoSrc,
    posterOnlyLowPower,
    mediaPolicy.saveData,
    mediaPolicy.lowBatteryStatic,
    mediaPolicy.deviceMemoryGb,
    useFullVideoIntro,
  ]);

  /** 流式路径：解码器挂载后 preload=auto */
  useEffect(() => {
    if (useFullVideoIntro) return;
    if (!showNatureVideoDecoder) return;
    if (isIosLikeUserAgent()) return;
    if (!mediaPolicy.documentVisible) return;
    if (mediaPolicy.lowBatteryStatic) return;
    if (mediaPolicy.saveData) return;
    if (
      typeof mediaPolicy.deviceMemoryGb === "number" &&
      mediaPolicy.deviceMemoryGb > 0 &&
      mediaPolicy.deviceMemoryGb <= 4
    ) {
      return;
    }
    const el = videoRef.current;
    if (!el || !videoSrc || videoBroken) return;
    let cancelled = false;
    let idleHandle: number | null = null;
    let kickTimeout: ReturnType<typeof setTimeout> | null = null;

    const kick = () => {
      if (cancelled) return;
      const v = videoRef.current;
      if (!v || !videoSrc) return;
      v.preload = "auto";
      try {
        v.load();
      } catch {
        /* ignore */
      }
    };

    if (typeof requestIdleCallback !== "undefined") {
      idleHandle = requestIdleCallback(
        () => {
          idleHandle = null;
          kick();
        },
        { timeout: 900 },
      );
    } else {
      kickTimeout = setTimeout(() => {
        kickTimeout = null;
        kick();
      }, 32);
    }

    return () => {
      cancelled = true;
      if (idleHandle != null && typeof cancelIdleCallback !== "undefined") {
        cancelIdleCallback(idleHandle);
      }
      if (kickTimeout != null) clearTimeout(kickTimeout);
    };
  }, [
    videoSrc,
    videoBroken,
    hasStillIntro,
    mediaPolicy.documentVisible,
    mediaPolicy.lowBatteryStatic,
    mediaPolicy.saveData,
    mediaPolicy.deviceMemoryGb,
    showNatureVideoDecoder,
    useFullVideoIntro,
  ]);

  /** 后台标签：暂停解码；前台且解码器已挂则静音播放 */
  useEffect(() => {
    const v = videoRef.current;
    if (!v || !playbackVideoSrc.trim() || videoBroken || posterOnlyLowPower) return;
    if (!showNatureVideoDecoder) return;
    if (!mediaPolicy.documentVisible) {
      v.pause();
      return;
    }
    void v.play().catch(() => {});
  }, [
    mediaPolicy.documentVisible,
    playbackVideoSrc,
    videoBroken,
    posterOnlyLowPower,
    showNatureVideoDecoder,
  ]);
}

/** 自然首页锁 theme-color 与根背景（从 NatureVideoExperience 原样搬出） */
export function useNatureHomeRootThemeLock(): void {
  useLayoutEffect(() => {
    const metas = [...document.querySelectorAll('meta[name="theme-color"]')] as HTMLMetaElement[];
    const snapshot = metas.map((el) => ({
      el,
      content: el.getAttribute("content"),
      media: el.getAttribute("media"),
    }));
    for (const m of metas) {
      m.setAttribute("content", NATURE_HOME_ROOT_THEME);
    }
    const html = document.documentElement;
    const body = document.body;
    html.dataset[NATURE_HOME_THEME_LOCK_DATASET_KEY] = NATURE_HOME_THEME_LOCK_VALUE;
    const prevHtmlBg = html.style.backgroundColor;
    const prevBodyBg = body.style.backgroundColor;
    const prevColorScheme = html.style.colorScheme;
    html.style.backgroundColor = DEFAULT_BRAND_COLORS.canvas;
    body.style.backgroundColor = DEFAULT_BRAND_COLORS.canvas;
    html.style.colorScheme = "dark";
    return () => {
      Reflect.deleteProperty(html.dataset, NATURE_HOME_THEME_LOCK_DATASET_KEY);
      for (const { el, content, media } of snapshot) {
        if (content != null) el.setAttribute("content", content);
        else el.removeAttribute("content");
        if (media != null) el.setAttribute("media", media);
        else el.removeAttribute("media");
      }
      html.style.backgroundColor = prevHtmlBg;
      body.style.backgroundColor = prevBodyBg;
      html.style.colorScheme = prevColorScheme;
    };
  }, []);
}

/** 首页闲置收起计时 + 按键算一次操作（从 NatureVideoExperience 原样搬出） */
export function useNatureHomeChromeIdle({
  homeChromeHidden,
  sceneToolsOpen,
  albumOptionsOpen,
  homeIdleEpoch,
  setHomeChromeHidden,
  setHomeIdleEpoch,
}: {
  homeChromeHidden: boolean;
  sceneToolsOpen: boolean;
  albumOptionsOpen: boolean;
  homeIdleEpoch: number;
  setHomeChromeHidden: Dispatch<SetStateAction<boolean>>;
  setHomeIdleEpoch: Dispatch<SetStateAction<number>>;
}): void {
  /** 闲置 7 秒：先收设置簇（NatureHomeBottomBand 自己计时），再过 7 秒收起整层界面；任何一次操作都重新计时 */
  useEffect(() => {
    if (homeChromeHidden || sceneToolsOpen || albumOptionsOpen) return;
    const id = window.setTimeout(() => setHomeChromeHidden(true), HOME_CHROME_AUTO_HIDE_MS);
    return () => window.clearTimeout(id);
  }, [homeChromeHidden, sceneToolsOpen, albumOptionsOpen, homeIdleEpoch]);

  /** 点到任何按键都算一次操作：重新计时，收起状态下顺便叫回界面（空白处由 onNatureVideoBlankClick 处理） */
  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      setHomeIdleEpoch((n) => n + 1);
      const el = e.target instanceof Element ? e.target : null;
      if (el?.closest("button, a, [role='button'], input") && !el.closest("[data-nature-blank]")) setHomeChromeHidden(false);
    };
    document.addEventListener("pointerdown", onPointerDown, true);
    return () => document.removeEventListener("pointerdown", onPointerDown, true);
  }, []);
}

/** 金句适配缩放（从 NatureVideoExperience 原样搬出） */
export function useNatureVerseFit({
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
}: {
  hasNatureVisual: boolean;
  natureVerseFitBoxRef: MutableRef<HTMLDivElement | null>;
  natureVerseFitMeasureRef: MutableRef<HTMLDivElement | null>;
  natureVerseFitCompressRef: MutableRef<number>;
  setNatureVerseFitCompress: Dispatch<SetStateAction<number>>;
  verseTightLineClamp: boolean;
  setVerseTightLineClamp: Dispatch<SetStateAction<boolean>>;
  bilingual: unknown;
  homeVerseVisible: unknown;
  verseTextZoom: number;
  activeIndex: unknown;
  natureVerseAppearance: typeof DEFAULT_NATURE_HOME_VERSE_APPEARANCE;
}): void {
  /**
   * 金句装不下所在区域时整体缩小（先限行数，再等比缩）。
   * 量的是「没缩之前」的大小：外层 transform 会把 getBoundingClientRect 一起缩小，所以要除回当前缩放，
   * 否则缩过一次之后下一次会以为装得下、又放回原大，字就被区域裁掉一半。
   * 字体是后到的（宋体 webfont swap 之后字会变宽），内容和区域两个都要盯，字体到了也重算。
   */
  useLayoutEffect(() => {
    if (!hasNatureVisual) return;
    const box = natureVerseFitBoxRef.current;
    const inner = natureVerseFitMeasureRef.current;
    if (!box || !inner) return;

    const applyFit = () => {
      const bw = box.clientWidth;
      const bh = box.clientHeight;
      const current = natureVerseFitCompressRef.current || 1;
      const r = inner.getBoundingClientRect();
      const w = r.width / current;
      const h = r.height / current;
      if (!(bw >= 8 && bh >= 8 && w >= 0.5 && h >= 0.5)) return;

      const raw = Math.min(bw / w, bh / h);
      if (raw < 0.998 && !verseTightLineClamp) setVerseTightLineClamp(true);

      const next = Math.min(1, Math.max(NATURE_VERSE_FIT_COMPRESS_MIN, Number.isFinite(raw) ? raw : 1));
      if (Math.abs(current - next) >= 0.004) {
        natureVerseFitCompressRef.current = next;
        setNatureVerseFitCompress(next);
      }
    };

    applyFit();
    const ro = new ResizeObserver(() => applyFit());
    ro.observe(box);
    ro.observe(inner);
    const fonts = typeof document !== "undefined" ? document.fonts : undefined;
    fonts?.addEventListener?.("loadingdone", applyFit);
    return () => {
      ro.disconnect();
      fonts?.removeEventListener?.("loadingdone", applyFit);
    };
  }, [
    hasNatureVisual,
    bilingual,
    homeVerseVisible,
    verseTextZoom,
    activeIndex,
    verseTightLineClamp,
    natureVerseAppearance.fontFamily,
    natureVerseAppearance.textEffect,
  ]);

}

/** 首屏从本地偏好补水：当前场景 / 实景视频开关 / 环境音 / 全部循环（从 NatureVideoExperience 原样搬出） */
export function useNatureHomePrefsHydration({
  natureSettings,
  activeSceneHydratedRef,
  liveVideoPrefsHydratedRef,
  ambientPrefsHydratedRef,
  loopAllPrefsHydratedRef,
  setActiveVideoId,
  setLiveVideoEnabled,
  setActiveAmbientSlotId,
  setLoopAllScenesEnabled,
}: {
  natureSettings: NatureSettingsV2;
  activeSceneHydratedRef: MutableRef<boolean>;
  liveVideoPrefsHydratedRef: MutableRef<boolean>;
  ambientPrefsHydratedRef: MutableRef<boolean>;
  loopAllPrefsHydratedRef: MutableRef<boolean>;
  setActiveVideoId: Dispatch<SetStateAction<string>>;
  setLiveVideoEnabled: Dispatch<SetStateAction<boolean>>;
  setActiveAmbientSlotId: Dispatch<SetStateAction<NatureAmbientSceneSlotId | "">>;
  setLoopAllScenesEnabled: Dispatch<SetStateAction<boolean>>;
}): void {
  useLayoutEffect(() => {
    if (activeSceneHydratedRef.current) return;
    activeSceneHydratedRef.current = true;
    setActiveVideoId(resolveNatureHomeActiveVideoId(natureSettings));
  }, [natureSettings]);

  useLayoutEffect(() => {
    if (liveVideoPrefsHydratedRef.current) return;
    liveVideoPrefsHydratedRef.current = true;
    setLiveVideoEnabled(readNatureLiveVideoEnabled());
  }, []);

  useEffect(() => {
    const onLiveVideoPrefs = () => setLiveVideoEnabled(readNatureLiveVideoEnabled());
    window.addEventListener(NATURE_HOME_LIVE_VIDEO_PREFS_EVENT, onLiveVideoPrefs);
    return () => window.removeEventListener(NATURE_HOME_LIVE_VIDEO_PREFS_EVENT, onLiveVideoPrefs);
  }, []);

  useLayoutEffect(() => {
    if (ambientPrefsHydratedRef.current) return;
    ambientPrefsHydratedRef.current = true;
    const stored = readNatureHomeAmbientSceneSlotId()?.trim() ?? "";
    if (stored) setActiveAmbientSlotId(stored as NatureAmbientSceneSlotId);
  }, []);

  useLayoutEffect(() => {
    if (loopAllPrefsHydratedRef.current) return;
    loopAllPrefsHydratedRef.current = true;
    setLoopAllScenesEnabled(readNatureHomeLoopAllScenesEnabled());
  }, []);
}

/** 停留后再允许挂 `<video>` 解码（从 NatureVideoExperience 原样搬出） */
export function useNatureSceneDwell({
  activeVideoId,
  hasConfiguredVideoSrc,
  posterOnlyLowPower,
  mediaPolicy,
  useFullVideoIntro,
  setDwellVideoAllowed,
  setDwellPolicyResolved,
}: {
  activeVideoId: string;
  hasConfiguredVideoSrc: boolean;
  posterOnlyLowPower: boolean;
  mediaPolicy: ReturnType<typeof useNatureMediaPolicy>;
  useFullVideoIntro: boolean;
  setDwellVideoAllowed: Dispatch<SetStateAction<boolean>>;
  setDwellPolicyResolved: Dispatch<SetStateAction<boolean>>;
}): void {
  useEffect(() => {
    setDwellVideoAllowed(false);
    setDwellPolicyResolved(false);

    if (!hasConfiguredVideoSrc) {
      return;
    }

    if (posterOnlyLowPower) {
      setDwellVideoAllowed(false);
      setDwellPolicyResolved(true);
      return;
    }

    if (useFullVideoIntro) {
      setDwellVideoAllowed(false);
      setDwellPolicyResolved(true);
      return;
    }

    const id = window.setTimeout(() => {
      setDwellPolicyResolved(true);
      setDwellVideoAllowed(!mediaPolicy.lowBatteryStatic);
    }, NATURE_SCENE_DWELL_MS);

    return () => window.clearTimeout(id);
  }, [
    activeVideoId,
    hasConfiguredVideoSrc,
    posterOnlyLowPower,
    mediaPolicy.lowBatteryStatic,
    useFullVideoIntro,
  ]);
}
