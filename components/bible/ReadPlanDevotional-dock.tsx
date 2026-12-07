"use client";

import { ScriptureDockSettingsButton } from "@/components/bible/ScriptureDockSettingsPanel";
import { useEffect, useState } from "react";
import { useLocale } from "@/components/i18n/LocaleProvider";
import {
  useMusicShellPlayback,
  useMusicShellPlaybackProgress,
} from "@/components/music/MusicShellPlaybackContext";
import { ReadScripturePlaybackDock } from "@/components/bible/ReadScripturePlaybackDock";
import { ShellMaterialIcon } from "@/components/shell/ShellMaterialIcon";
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
  const progress = useMusicShellPlaybackProgress();
  const tw = locale === "zh-TW";
  const [day, setDay] = useState<DevotionalDay>();
  const [list, setList] = useState<DevotionalDay[]>([]);

  useEffect(() => {
    let cancelled = false;
    void loadDevotionalDays(locale)
      .then((list) => {
        if (!cancelled) {
          setList(list);
          setDay(list.find((d) => d.md === md));
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [locale, md]);

  const src = day ? devotionalAudioUrl(day) : null;
  const playNeighbor = (delta: number) => {
    const target = list.find((d) => d.md === shiftMdByDays(md, delta));
    const url = target ? devotionalAudioUrl(target) : null;
    if (url) shell.setPlaybackSrc(url, { autoPlay: true });
  };
  const close = () => {
    shell.pausePlayback();
    shell.setPlaybackSrc(null);
  };

  // D-309：画的是全 App 唯一的播放坞，坞顶多一行「日期 · 篇名 + ×」；左右键换前一天 / 后一天
  return (
    <ReadScripturePlaybackDock
      playing={shell.playing}
      currentSec={progress.currentSec}
      durationSec={progress.durationSec}
      seekRatio={shell.seekRatio}
      disabled={!src}
      onTogglePlay={() => {
        if (shell.playing) shell.pausePlayback();
        else if (src) shell.setPlaybackSrc(src, { autoPlay: true });
      }}
      onPrev={() => playNeighbor(-1)}
      onNext={() => playNeighbor(1)}
      onOpenCatalog={() => onOpen(md)}
      prevLabel={tw ? "前一天" : "前一天"}
      nextLabel={tw ? "後一天" : "后一天"}
      trailing={<ScriptureDockSettingsButton />}
      header={
        <div className="flex items-center gap-2 px-1 pb-0.5">
          <button
            type="button"
            onClick={() => onOpen(md)}
            className="min-w-0 flex-1 truncate border-0 bg-transparent p-0 text-left text-[14px] font-semibold text-[var(--ab-c-bark-800)] dark:text-[var(--ab-c-cream-200)]"
          >
            {day ? `${devotionalDateLabel(day.md)} · ${day.title}` : tw ? SOLID_JOYS_TITLE_TW : SOLID_JOYS_TITLE_ZH}
          </button>
          <button
            type="button"
            aria-label={tw ? "關閉靈修播放" : "关闭灵修播放"}
            onClick={close}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-0 bg-transparent p-0 text-[var(--ab-c-umber-500)] dark:text-[var(--ab-c-sand-500)]"
          >
            <ShellMaterialIcon name="close" size={18} color="currentColor" />
          </button>
        </div>
      }
    />
  );
}
