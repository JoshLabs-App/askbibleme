"use client";

import { useEffect, useRef } from "react";
import { useMusicShellPlayback } from "@/components/music/MusicShellPlaybackContext";
import type { NatureAmbientSceneSlotId } from "@/lib/nature/ambient-scene-slots";

/** 壳层主音乐在播时，环境声乘子（对齐 App `HomeNatureScreen`） */
const AMBIENT_GAIN_WHEN_SHELL_MUSIC_PLAYING = 0.2;

type Props = {
  volume?: number;
  slotId: NatureAmbientSceneSlotId | "";
  src: string;
  playbackRate: number;
};

type NativeAmbientWindow = Window & {
  AskBibleBridge?: {
    call?: (method: string, params?: Record<string, unknown>) => Promise<unknown>;
  };
};

function isNativePureAmbientHost(): boolean {
  if (typeof window === "undefined" || typeof document === "undefined") return false;
  return Boolean(
    document.documentElement.dataset.pureWebShell === "1" &&
      (window as NativeAmbientWindow).AskBibleBridge?.call,
  );
}

/** 首页底部环境音槽：单轨循环 MP3（来自 `nature-settings.json` `ambientClips`）；A1 纯轻壳优先走原生环境音播放器，保证锁屏混播不断音 */
export function NatureHomeAmbientSlotAudio({ slotId, src, playbackRate, volume = 1 }: Props) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const { playing: shellMusicPlaying } = useMusicShellPlayback();
  const normalizedSrc = src.trim();
  const useNativeAmbient = isNativePureAmbientHost();

  useEffect(() => {
    if (!useNativeAmbient) return;
    const bridge = (window as NativeAmbientWindow).AskBibleBridge;
    if (!bridge?.call) return;
    if (!slotId) {
      void bridge.call("audio.intent", { stream: "ambient", action: "stop", payload: {} }).catch(() => {});
      return;
    }
    void bridge
      .call("audio.intent", {
        stream: "ambient",
        action: "play",
        payload: {
          slotId,
          url: normalizedSrc || undefined,
          gain: shellMusicPlaying ? AMBIENT_GAIN_WHEN_SHELL_MUSIC_PLAYING : 1,
          volume: Math.min(1, Math.max(0, volume)),
        },
      })
      .catch(() => {});
  }, [useNativeAmbient, slotId, normalizedSrc, shellMusicPlaying, volume]);

  useEffect(() => {
    if (useNativeAmbient) return;
    const a = audioRef.current;
    if (!a || !slotId || !normalizedSrc) {
      if (a) a.pause();
      return;
    }

    const gain = shellMusicPlaying ? AMBIENT_GAIN_WHEN_SHELL_MUSIC_PLAYING : 1;
    a.loop = true;
    a.volume = Math.min(1, Math.max(0, gain * volume));
    try {
      a.playbackRate = Math.min(2, Math.max(0.5, playbackRate));
    } catch {
      /* ignore */
    }
    void a.play().catch(() => {});
  }, [useNativeAmbient, slotId, normalizedSrc, shellMusicPlaying, playbackRate, volume]);

  useEffect(() => {
    return () => {
      if (useNativeAmbient) {
        void (window as NativeAmbientWindow).AskBibleBridge?.call?.("audio.intent", {
          stream: "ambient",
          action: "stop",
          payload: {},
        })?.catch?.(() => {});
        return;
      }
      audioRef.current?.pause();
    };
  }, [useNativeAmbient]);

  if (useNativeAmbient || !slotId || !normalizedSrc) return null;

  return (
    <audio
      ref={audioRef}
      key={`${slotId}:${normalizedSrc}`}
      src={normalizedSrc}
      className="hidden"
      playsInline
      preload="metadata"
      aria-hidden
    />
  );
}
