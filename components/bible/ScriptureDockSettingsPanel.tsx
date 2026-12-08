"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ShellMaterialIcon } from "@/components/shell/ShellMaterialIcon";
import "./ScriptureDockSettingsPanel.css";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { useMusicShellPlayback } from "@/components/music/MusicShellPlaybackContext";
import { useDockCaptionPref } from "@/hooks/useDockCaptionPref";

const RATES = [0.75, 1, 1.25, 1.5, 2] as const;
type Loop = "off" | "chapter" | "book";
const LOOPS: Loop[] = ["off", "chapter", "book"];

/** 播放设置有非默认值时为 true（坞标题旁小金点） */
export function useDockSettingsDirty(): boolean {
  const { scripturePlaybackRate, scriptureAudioRepeatMode } = useMusicShellPlayback();
  const [caption] = useDockCaptionPref();
  return scripturePlaybackRate !== 1 || (scriptureAudioRepeatMode ?? "off") !== "off" || !caption;
}

/**
 * 播放坞「⋯」弹出的小浮卡：倍速 / 重复 / 地图字幕，点一行轮换值，点别处关闭。
 * 目录抽屉只放目录（JOSHUA 2026-12-05 选「分开」A 稿，D-322）。
 */
export function ScriptureDockSettingsPopover({ onClose }: { onClose: () => void }) {
  const { locale } = useLocale();
  const en = locale === "en";
  const tw = locale === "zh-TW";
  const { scripturePlaybackRate, setScripturePlaybackRate, scriptureAudioRepeatMode, setScriptureAudioRepeatMode } =
    useMusicShellPlayback();
  const [caption, setCaption] = useDockCaptionPref();
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      const el = ref.current;
      if (!el || el.contains(e.target as Node)) return;
      if ((e.target as Element | null)?.closest?.("[data-dock-settings-toggle]")) return;
      onClose();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  const loop: Loop =
    scriptureAudioRepeatMode === "chapter" ? "chapter" : scriptureAudioRepeatMode === "book" ? "book" : "off";
  const rateIdx = RATES.reduce(
    (best, r, i) => (Math.abs(r - scripturePlaybackRate) < Math.abs(RATES[best] - scripturePlaybackRate) ? i : best),
    0,
  );
  const loopText: Record<Loop, string> = {
    off: en ? "Off" : tw ? "不重複" : "不重复",
    chapter: en ? "Chapter" : "本章",
    book: en ? "Book" : "本卷",
  };
  const onText = en ? "On" : "开";
  const offText = en ? "Off" : tw ? "關" : "关";

  return (
    <div ref={ref} className="dock-settings-pop" role="dialog" aria-label={en ? "Playback settings" : tw ? "播放設定" : "播放设置"}>
      <button
        type="button"
        className="dock-settings-pop__row"
        onClick={() => setScripturePlaybackRate(RATES[(rateIdx + 1) % RATES.length])}
      >
        <span>{en ? "Speed" : "倍速"}</span>
        <b className={rateIdx !== 1 ? "dock-settings-pop__val--on" : undefined}>{RATES[rateIdx]}×</b>
      </button>
      <button
        type="button"
        className="dock-settings-pop__row"
        onClick={() => setScriptureAudioRepeatMode(LOOPS[(LOOPS.indexOf(loop) + 1) % LOOPS.length])}
      >
        <span>{en ? "Repeat" : tw ? "重複" : "重复"}</span>
        <b className={loop !== "off" ? "dock-settings-pop__val--on" : undefined}>{loopText[loop]}</b>
      </button>
      <button type="button" className="dock-settings-pop__row" role="switch" aria-checked={caption} onClick={() => setCaption(!caption)}>
        <span>{en ? "Map captions" : tw ? "地圖字幕" : "地图字幕"}</span>
        <b className={!caption ? "dock-settings-pop__val--on" : undefined}>{caption ? onText : offText}</b>
      </button>
    </div>
  );
}

/** 播放坞右侧「调节」键 + 小浮卡，坞的 `trailing` 槽统一用这个（D-322） */
export function ScriptureDockSettingsButton() {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  return (
    <>
      <button
        type="button"
        data-dock-settings-toggle
        className="inline-flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-full border-0 bg-transparent p-0 text-[var(--ab-ink)] outline-none transition active:scale-95 focus-visible:ring-2 focus-visible:ring-amber-700/50"
        aria-label="播放设置"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <ShellMaterialIcon name="tune" size={24} color="currentColor" />
      </button>
      {open ? <ScriptureDockSettingsPopover onClose={close} /> : null}
    </>
  );
}
