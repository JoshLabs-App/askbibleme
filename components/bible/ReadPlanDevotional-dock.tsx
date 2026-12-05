"use client";

import { useEffect, useState } from "react";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { useMusicShellPlayback } from "@/components/music/MusicShellPlaybackContext";
import { IconPause, IconPlay } from "@/components/ui/MediaPlaybackIcons";
import { SOLID_JOYS_TITLE_TW, SOLID_JOYS_TITLE_ZH, dateFromDevotionalKey, devotionalAudioUrl, devotionalDateLabel, devotionalKey, loadDevotionalDays, type DevotionalDay } from "@/lib/devotional/solid-joys";

export function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(Number.isFinite(sec) ? sec : 0));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, "0")}`;
}

export function shiftMdByDays(md: string, delta: number): string {
  const d = dateFromDevotionalKey(md);
  d.setDate(d.getDate() + delta);
  return devotionalKey(d);
}

/** 今日同行页底部的「每日灵修」紧凑卡片：写明作者（约翰·派博）、简单标题与 2 行简要，默认开启「读经后接着听」，一屏内完整可见。 */
export function ReadDevotionalPlaybackDock({
  md,
  onOpen,
}: {
  md: string;
  onOpen: (md: string) => void;
}) {
  const { locale } = useLocale();
  const shell = useMusicShellPlayback();
  const tw = locale === "zh-TW";
  const [day, setDay] = useState<DevotionalDay>();

  useEffect(() => {
    let cancelled = false;
    void loadDevotionalDays(locale)
      .then((list) => {
        if (!cancelled) {
          setDay(list.find((d) => d.md === md));
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [locale, md]);

  const src = day ? devotionalAudioUrl(day) : null;

  return (
    <div className="pointer-events-auto w-full max-w-[min(100%,var(--read-parchment-column-max,28rem))] px-5 pt-2 pb-1">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => onOpen(md)}
          className="min-w-0 flex-1 border-0 bg-transparent p-0 text-left"
        >
          <div className="text-[12px] text-[var(--ab-c-umber-500)] dark:text-[var(--ab-c-sand-500)]">
            {tw ? SOLID_JOYS_TITLE_TW : SOLID_JOYS_TITLE_ZH}
          </div>
          <div className="truncate text-[15px] font-semibold text-[var(--ab-c-bark-800)] dark:text-[var(--ab-c-cream-200)]">
            {day ? `${devotionalDateLabel(day.md)} · ${day.title}` : devotionalDateLabel(md)}
          </div>
        </button>

        <button
          type="button"
          aria-label={tw ? "關閉靈修播放" : "关闭灵修播放"}
          onClick={() => {
            shell.pausePlayback();
            shell.setPlaybackSrc(null);
          }}
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-0 bg-transparent text-[18px] text-[var(--ab-c-umber-500)] hover:bg-ab-bark-800/5 dark:text-[var(--ab-c-sand-500)]"
        >
          ×
        </button>
      </div>

      <div className="mt-2 flex items-center gap-3">
        <div className="min-w-0 flex-1">
          {shell.durationSec > 0 ? (
            <input
              aria-label={tw ? "播放進度" : "播放进度"}
              type="range"
              min={0}
              max={shell.durationSec}
              step={1}
              value={Math.min(shell.currentSec, shell.durationSec)}
              onChange={(e) => shell.seekRatio(Number(e.target.value) / shell.durationSec)}
              className="h-1.5 w-full cursor-pointer accent-[var(--ab-c-amber-600)] dark:accent-[var(--ab-c-amber-300)]"
            />
          ) : (
            <div className="h-1.5 w-full rounded-full bg-ab-bark-800/10 dark:bg-white/15" />
          )}
          <div className="mt-0.5 flex justify-between text-[11.5px] tabular-nums text-[var(--ab-c-umber-500)] dark:text-[var(--ab-c-sand-500)]">
            <span>{formatClock(shell.currentSec)}</span>
            <span>{shell.durationSec > 0 ? formatClock(shell.durationSec) : "--:--"}</span>
          </div>
        </div>

        <button
          type="button"
          aria-label={shell.playing ? (tw ? "暫停" : "暂停") : (tw ? "播放" : "播放")}
          onClick={() => {
            if (shell.playing) {
              shell.pausePlayback();
            } else if (src) {
              shell.setPlaybackSrc(src, { autoPlay: true });
            }
          }}
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-0 bg-[var(--ab-c-bark-800)] text-ab-cream-100 transition active:scale-95"
        >
          {shell.playing ? (
            <IconPause className="h-4 w-4" />
          ) : (
            <IconPlay className="h-4 w-4 translate-x-[0.5px]" />
          )}
        </button>
      </div>
    </div>
  );
}
