"use client";

import type { Dispatch, SetStateAction } from "react";
import {
  IconRepeatAll,
  IconRepeatOne,
  IconSkipNext,
  IconSkipPrev,
  IconTimer,
} from "@/components/music/MusicHomeIcons";
import { IconPause, IconPlay } from "@/components/ui/MediaPlaybackIcons";
import type { useLocale } from "@/components/i18n/LocaleProvider";
import type { MusicRepeatMode } from "@/components/music/music-home-helpers";

function cycleRepeatMode(mode: MusicRepeatMode): MusicRepeatMode {
  if (mode === "all") return "one";
  if (mode === "one") return "off";
  return "all";
}

function repeatAriaLabel(mode: MusicRepeatMode): string {
  if (mode === "one") return "单曲循环已开启，点按关闭循环";
  if (mode === "all") return "列表循环已开启，点按切为单曲循环";
  return "循环已关闭，点按开启列表循环";
}

export function MusicHomeControls({
  t,
  landscapeNarrow,
  playing,
  canPlay,
  onTogglePlay,
  musicRepeatMode,
  setMusicRepeatMode,
  sleepTimerMinutes,
  sleepTimerBadge,
  cycleSleepTimer,
  onPrev,
  onNext,
}: {
  t: ReturnType<typeof useLocale>["t"];
  landscapeNarrow: boolean;
  playing: boolean;
  canPlay: boolean;
  onTogglePlay: () => void;
  musicRepeatMode: MusicRepeatMode;
  setMusicRepeatMode: Dispatch<SetStateAction<MusicRepeatMode>>;
  sleepTimerMinutes: number;
  sleepTimerBadge: string | null | undefined;
  cycleSleepTimer: () => void;
  onPrev: () => void;
  onNext: () => void;
}) {
  const repeatOn = musicRepeatMode !== "off";
  const timerOn = sleepTimerMinutes > 0;

  return (
    <div
      className={[
        "music-home-controls",
        landscapeNarrow ? "music-home-controls--landscape" : "",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <button
        type="button"
        className={[
          "music-home-icon-btn",
          repeatOn ? "music-home-icon-btn--on" : "",
        ]
          .filter(Boolean)
          .join(" ")}
        aria-pressed={repeatOn}
        aria-label={repeatAriaLabel(musicRepeatMode)}
        onClick={() => setMusicRepeatMode(cycleRepeatMode)}
      >
        {musicRepeatMode === "one" ? <IconRepeatOne /> : <IconRepeatAll />}
        {repeatOn ? <span className="music-home-btn-dot" aria-hidden /> : null}
      </button>

      <button
        type="button"
        className="music-home-icon-btn music-home-icon-btn--skip"
        aria-label={t("music.home.prevTrack")}
        onClick={onPrev}
      >
        <IconSkipPrev className="h-[26px] w-[26px]" />
      </button>

      <button
        type="button"
        className={[
          "music-home-icon-btn",
          "music-home-icon-btn--play",
          playing ? "music-home-icon-btn--on" : "",
        ]
          .filter(Boolean)
          .join(" ")}
        aria-label={playing ? t("playback.pauseMusic") : t("playback.playMusic")}
        aria-pressed={playing}
        disabled={!canPlay}
        onClick={onTogglePlay}
      >
        {playing ? (
          <IconPause className="music-home-pause-glyph" />
        ) : (
          <IconPlay className="music-home-play-glyph" />
        )}
      </button>

      <button
        type="button"
        className="music-home-icon-btn music-home-icon-btn--skip"
        aria-label={t("music.home.nextTrack")}
        onClick={onNext}
      >
        <IconSkipNext className="h-[26px] w-[26px]" />
      </button>

      <button
        type="button"
        className={[
          "music-home-icon-btn music-home-timer-btn",
          timerOn ? "music-home-icon-btn--on" : "",
        ]
          .filter(Boolean)
          .join(" ")}
        aria-pressed={timerOn}
        aria-label={
          timerOn
            ? `睡眠定时 ${sleepTimerMinutes} 分钟，点按切换`
            : t("music.sleepTimer.watchAria")
        }
        onClick={cycleSleepTimer}
      >
        <IconTimer />
        {sleepTimerBadge ? (
          <span className="music-home-timer-badge">{sleepTimerBadge}</span>
        ) : null}
        {timerOn ? <span className="music-home-btn-dot" aria-hidden /> : null}
      </button>
    </div>
  );
}
