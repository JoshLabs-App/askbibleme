"use client";

import type { ReactNode } from "react";
import "./ScriptureDockSettingsPanel.css";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { useMusicShellPlayback } from "@/components/music/MusicShellPlaybackContext";
import { useDockCaptionPref } from "@/hooks/useDockCaptionPref";

const RATES = [0.75, 1, 1.25, 1.5, 2] as const;
type Loop = "off" | "chapter" | "book";

function Seg<T extends string | number>({
  label,
  value,
  options,
  onPick,
}: {
  label: string;
  value: T;
  options: { v: T; text: string }[];
  onPick: (v: T) => void;
}) {
  return (
    <div className="dock-settings__row">
      <span className="dock-settings__label">{label}</span>
      <div className="dock-settings__seg" role="radiogroup" aria-label={label}>
        {options.map((o) => (
          <button
            key={String(o.v)}
            type="button"
            role="radio"
            aria-checked={o.v === value}
            className={o.v === value ? "dock-settings__opt dock-settings__opt--on" : "dock-settings__opt"}
            onClick={() => onPick(o.v)}
          >
            {o.text}
          </button>
        ))}
      </div>
    </div>
  );
}

/** 播放设置有非默认值时为 true（坞标题旁小金点） */
export function useDockSettingsDirty(): boolean {
  const { scripturePlaybackRate, scriptureAudioRepeatMode } = useMusicShellPlayback();
  const [caption] = useDockCaptionPref();
  return scripturePlaybackRate !== 1 || (scriptureAudioRepeatMode ?? "off") !== "off" || !caption;
}

/** 目录抽屉顶部三行：倍速 / 重复 / 地图字幕（JOSHUA 选 A 稿，2026-12-05） */
export function ScriptureDockSettingsPanel(): ReactNode {
  const { locale } = useLocale();
  const en = locale === "en";
  const tw = locale === "zh-TW";
  const { scripturePlaybackRate, setScripturePlaybackRate, scriptureAudioRepeatMode, setScriptureAudioRepeatMode } =
    useMusicShellPlayback();
  const [caption, setCaption] = useDockCaptionPref();
  const loop: Loop =
    scriptureAudioRepeatMode === "chapter" ? "chapter" : scriptureAudioRepeatMode === "book" ? "book" : "off";
  const rate = RATES.reduce((a, b) => (Math.abs(b - scripturePlaybackRate) < Math.abs(a - scripturePlaybackRate) ? b : a));

  return (
    <section className="dock-settings" aria-label={en ? "Playback settings" : tw ? "播放設定" : "播放设置"}>
      <Seg
        label={en ? "Speed" : tw ? "倍速" : "倍速"}
        value={rate}
        options={RATES.map((r) => ({ v: r, text: r === 1 ? "1.0" : String(r) }))}
        onPick={(r) => setScripturePlaybackRate(r)}
      />
      <Seg<Loop>
        label={en ? "Repeat" : tw ? "重複" : "重复"}
        value={loop}
        options={[
          { v: "off", text: en ? "Off" : tw ? "不重複" : "不重复" },
          { v: "chapter", text: en ? "Chapter" : "本章" },
          { v: "book", text: en ? "Book" : tw ? "本卷" : "本卷" },
        ]}
        onPick={(v) => setScriptureAudioRepeatMode(v)}
      />
      <div className="dock-settings__row dock-settings__row--inline">
        <span className="dock-settings__label">{en ? "Map captions" : tw ? "地圖字幕" : "地图字幕"}</span>
        <button
          type="button"
          role="switch"
          aria-checked={caption}
          className={caption ? "dock-settings__switch dock-settings__switch--on" : "dock-settings__switch"}
          onClick={() => setCaption(!caption)}
        />
      </div>
    </section>
  );
}
