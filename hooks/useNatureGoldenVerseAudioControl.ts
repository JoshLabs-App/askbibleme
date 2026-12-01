"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useHomePrayerVerseFeedContext } from "@/components/home/HomePrayerVerseFeedContext";
import { useMusicShellPlayback } from "@/components/music/MusicShellPlaybackContext";
import { useMediaPlaybackCoordinator } from "@/components/media/MediaPlaybackCoordinatorProvider";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { buildGoldenVerseAudioRemoteSrc, type GoldenVerseAudioTranslationId } from "@/lib/bible/golden-verse-audio";
import { useEndpointBase } from "@/lib/endpoints/use-endpoint-base";
import { isCuvChapterAudioEffectiveSrc } from "@/lib/bible/parse-cuv-chapter-audio-src";
import { addHomeListeningSeconds } from "@/lib/home-listening/progress";
import { warmAudioMetadata } from "@/lib/media/web-audio-fast-start";

function normalizeAudioSrc(src: string): string {
  try {
    return new URL(src, window.location.href).href;
  } catch {
    return src.trim();
  }
}

export function useNatureGoldenVerseAudioControl(verseKey?: string | null) {
  const {
    activeIndex,
    verseKeys,
    advanceVerseAudioNow,
    onVerseAudioCompleted,
    setVerseAudioSequenceActive,
  } = useHomePrayerVerseFeedContext();
  const shellPlayback = useMusicShellPlayback();
  const { policy, prepareForegroundAudioPlayback, setForegroundAudioActive } = useMediaPlaybackCoordinator();
  const getShellAudioElement = shellPlayback.getAudioElement;
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [active, setActive] = useState(false);
  const [ready, setReady] = useState(false);
  const [preparing, setPreparing] = useState(false);
  /**
   * 朗读用哪种语言跟着首页金句的语言走（界面英文读英文，中文读中文），和安卓一致（D-18）；
   * 原来菜单里单独的「金句朗读 中文 / 英文」开关已撤，存着的旧值不再读。
   */
  const { locale } = useLocale();
  const audioTranslationId: GoldenVerseAudioTranslationId = locale === "en" ? "web-en" : "cuv-simp";
  const musicVolumeBeforeRef = useRef<number | null>(null);
  const lastAudioTimeRef = useRef(0);
  const unflushedListeningSecondsRef = useRef(0);

  // 防封换线：线路换了要重拼地址
  const mediaBase = useEndpointBase("media");
  const src = useMemo(
    () => (verseKey ? buildGoldenVerseAudioRemoteSrc(verseKey, audioTranslationId, mediaBase) : null),
    [audioTranslationId, mediaBase, verseKey],
  );

  useEffect(() => {
    setReady(true);
  }, []);

  useEffect(() => {
    if (!active || !verseKeys?.length) return;
    const nextKey = verseKeys[(activeIndex + 1) % verseKeys.length];
    if (!nextKey) return;
    const nextSrc = buildGoldenVerseAudioRemoteSrc(nextKey, audioTranslationId, mediaBase);
    if (nextSrc) warmAudioMetadata(nextSrc);
  }, [active, activeIndex, audioTranslationId, mediaBase, verseKeys]);

  const flushListeningTime = useCallback(() => {
    const seconds = unflushedListeningSecondsRef.current;
    unflushedListeningSecondsRef.current = 0;
    if (seconds > 0) addHomeListeningSeconds(seconds);
  }, []);

  const restoreMusicVolume = useCallback(() => {
    const shellAudio = getShellAudioElement();
    const before = musicVolumeBeforeRef.current;
    musicVolumeBeforeRef.current = null;
    if (shellAudio && typeof before === "number") shellAudio.volume = before;
  }, [getShellAudioElement]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    if (!src) {
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
      setActive(false);
      setPreparing(false);
      return;
    }

    const currentSrc = (audio.currentSrc || audio.src || "").trim();
    if (normalizeAudioSrc(currentSrc) !== normalizeAudioSrc(src)) {
      audio.pause();
      audio.src = src;
      audio.load();
      if (active) {
        audio.currentTime = 0;
        setPreparing(true);
        void audio.play().catch(() => {
          setActive(false);
          setPreparing(false);
        });
      }
    }
  }, [src, active]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const onEnded = () => {
      if (!active) return;
      flushListeningTime();
      if (verseKey) onVerseAudioCompleted(verseKey, activeIndex);
      advanceVerseAudioNow();
    };
    const onPlay = () => {
      lastAudioTimeRef.current = audio.currentTime;
      setPreparing(false);
    };
    const onTimeUpdate = () => {
      const now = audio.currentTime;
      const delta = now - lastAudioTimeRef.current;
      lastAudioTimeRef.current = now;
      if (delta > 0 && delta < 5 && !audio.paused) {
        unflushedListeningSecondsRef.current += delta;
        if (unflushedListeningSecondsRef.current >= 10) flushListeningTime();
      }
    };
    const onPause = () => flushListeningTime();
    const onError = () => {
      setActive(false);
      setPreparing(false);
    };
    const onWaiting = () => {
      if (active) setPreparing(true);
    };
    const onCanPlay = () => {
      if (active) setPreparing(false);
    };

    audio.addEventListener("ended", onEnded);
    audio.addEventListener("play", onPlay);
    audio.addEventListener("timeupdate", onTimeUpdate);
    audio.addEventListener("pause", onPause);
    audio.addEventListener("error", onError);
    audio.addEventListener("waiting", onWaiting);
    audio.addEventListener("canplay", onCanPlay);
    return () => {
      audio.removeEventListener("ended", onEnded);
      audio.removeEventListener("play", onPlay);
      audio.removeEventListener("timeupdate", onTimeUpdate);
      audio.removeEventListener("pause", onPause);
      audio.removeEventListener("error", onError);
      audio.removeEventListener("waiting", onWaiting);
      audio.removeEventListener("canplay", onCanPlay);
    };
  }, [active, activeIndex, advanceVerseAudioNow, flushListeningTime, onVerseAudioCompleted, verseKey]);

  useEffect(() => {
    setVerseAudioSequenceActive(active);
    setForegroundAudioActive("nature-golden-verse-audio", active);
    if (!active) {
      flushListeningTime();
      restoreMusicVolume();
      setPreparing(false);
    }
  }, [active, flushListeningTime, restoreMusicVolume, setForegroundAudioActive, setVerseAudioSequenceActive]);

  useEffect(() => {
    const audio = audioRef.current;
    return () => {
      flushListeningTime();
      audio?.pause();
      setVerseAudioSequenceActive(false);
      setForegroundAudioActive("nature-golden-verse-audio", false);
      restoreMusicVolume();
    };
  }, [flushListeningTime, restoreMusicVolume, setForegroundAudioActive, setVerseAudioSequenceActive]);

  const pauseVerseTransport = useCallback(() => {
    audioRef.current?.pause();
    setActive(false);
  }, []);

  const resumeVerseTransport = useCallback(async () => {
    const audio = audioRef.current;
    if (!audio || !src) return;
    await prepareForegroundAudioPlayback("nature-golden-verse-audio");
    setPreparing(true);
    setActive(true);
    void audio.play().catch(() => {
      setActive(false);
      setPreparing(false);
    });
  }, [prepareForegroundAudioPlayback, src]);

  const toggle = useCallback(async () => {
    const audio = audioRef.current;
    if (!audio || !src) return;

    if (active) {
      audio.pause();
      setActive(false);
      return;
    }

    if (normalizeAudioSrc(audio.currentSrc || audio.src || "") !== normalizeAudioSrc(src)) {
      audio.src = src;
      audio.load();
    }

    const shellAudio = getShellAudioElement();
    if (shellPlayback.playing && policy === "tvCoexist") {
      shellPlayback.pausePlayback();
    } else if (shellPlayback.playing && isCuvChapterAudioEffectiveSrc(shellPlayback.effectiveSrc)) {
      shellPlayback.pausePlayback();
    } else if (shellPlayback.playing && shellAudio) {
      musicVolumeBeforeRef.current = shellAudio.volume;
      shellAudio.volume = Math.max(0, Math.min(1, shellAudio.volume * 0.28));
    }
    audio.currentTime = 0;
    await prepareForegroundAudioPlayback("nature-golden-verse-audio");
    setPreparing(true);
    setActive(true);
    void audio.play().catch(() => {
      setActive(false);
      setPreparing(false);
    });
  }, [
    active,
    getShellAudioElement,
    policy,
    prepareForegroundAudioPlayback,
    shellPlayback,
    src,
  ]);

  const audible = active && !preparing && Boolean(audioRef.current && !audioRef.current.paused);

  return {
    src,
    ready,
    active,
    preparing,
    audible,
    toggle,
    pauseVerseTransport,
    resumeVerseTransport,
    audioRef,
  };
}
