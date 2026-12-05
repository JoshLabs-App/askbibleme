"use client";

import type { Dispatch, SetStateAction } from "react";
import {
  IconRepeatAll,
  IconRepeatOne,
  IconSkipNext,
  IconSkipPrev,
  IconTimer,
} from "@/components/music/MusicHomeIcons";
import type { useLocale } from "@/components/i18n/LocaleProvider";
import type { MusicRepeatMode } from "@/components/music/music-home-helpers";

export function MusicHomeControls({
  t,
  landscapeNarrow,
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
  musicRepeatMode: MusicRepeatMode;
  setMusicRepeatMode: Dispatch<SetStateAction<MusicRepeatMode>>;
  sleepTimerMinutes: number;
  sleepTimerBadge: string | null | undefined;
  cycleSleepTimer: () => void;
  onPrev: () => void;
  onNext: () => void;
}) {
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
        className="music-home-icon-btn"
        aria-label={t("music.home.prevTrack")}
        onClick={onPrev}
      >
        <IconSkipPrev />
      </button>
      <button
        type="button"
        className={[
          "music-home-icon-btn",
          musicRepeatMode === "one" ? "music-home-icon-btn--on" : "",
        ]
          .filter(Boolean)
          .join(" ")}
        aria-pressed={musicRepeatMode === "one"}
        aria-label={musicRepeatMode === "one" ? "单曲循环已开启" : "单曲循环已关闭"}
        onClick={() =>
          setMusicRepeatMode((mode) => (mode === "one" ? "off" : "one"))
        }
      >
        <IconRepeatOne />
      </button>
      <button
        type="button"
        className={[
          "music-home-icon-btn",
          musicRepeatMode === "all" ? "music-home-icon-btn--on" : "",
        ]
          .filter(Boolean)
          .join(" ")}
        aria-pressed={musicRepeatMode === "all"}
        aria-label={musicRepeatMode === "all" ? "全部循环已开启" : "全部循环已关闭"}
        onClick={() =>
          setMusicRepeatMode((mode) => (mode === "all" ? "off" : "all"))
        }
      >
        <IconRepeatAll />
      </button>
      <button
        type="button"
        className={[
          "music-home-icon-btn music-home-timer-btn",
          sleepTimerMinutes > 0 ? "music-home-icon-btn--on" : "",
        ]
          .filter(Boolean)
          .join(" ")}
        aria-pressed={sleepTimerMinutes > 0}
        aria-label={
          sleepTimerMinutes > 0
            ? `睡眠定时 ${sleepTimerMinutes} 分钟，点按切换`
            : t("music.sleepTimer.watchAria")
        }
        onClick={cycleSleepTimer}
      >
        <IconTimer />
        {sleepTimerBadge ? (
          <span className="music-home-timer-badge">{sleepTimerBadge}</span>
        ) : null}
      </button>
      <button
        type="button"
        className="music-home-icon-btn"
        aria-label={t("music.home.nextTrack")}
        onClick={onNext}
      >
        <IconSkipNext />
      </button>
    </div>
  );
}
