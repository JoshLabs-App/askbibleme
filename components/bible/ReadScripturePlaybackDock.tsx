"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { ShellMaterialIcon } from "@/components/shell/ShellMaterialIcon";
import { ScriptureSpeedRateIcon } from "@/components/bible/ScriptureSpeedRateIcon";
import { IconScriptureRepeatGlyph } from "@/components/ui/MediaPlaybackIcons";

function formatClock(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return "0:00";
  const s = Math.floor(sec);
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, "0")}`;
}

function clamp01(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(1, n));
}

type LoopMode = "off" | "chapter" | "book";

type Props = {
  visible?: boolean;
  busy?: boolean;
  disabled?: boolean;
  className?: string;
  playing: boolean;
  preparing?: boolean;
  currentSec: number;
  durationSec: number;
  seekRatio: (ratio: number) => void;
  scripturePlaybackRate?: number;
  loopMode?: LoopMode;
  onTogglePlay: () => void;
  onNext: () => void;
  onRead?: () => void;
  /** 不传时语速 / 循环两格留空（灵修）；全 App 只有这一个播放坞（D-309） */
  onCycleRate?: () => void;
  onCycleLoop?: () => void;
  /** 坞顶一行（灵修：日期 · 篇名 + ×） */
  header?: ReactNode;
  readIconName?: "search" | "menu-book" | "skip-previous";
  readAccessibilityLabel?: string;
  /** 方案 B：左键打开目录抽屉，中间 上一章 / 播放 / 下一章，倍速与循环收进抽屉 */
  onOpenCatalog?: () => void;
  onPrev?: () => void;
  /** 方案 B 右侧槽（「⋯」播放设置，D-322） */
  trailing?: ReactNode;
  prevLabel?: string;
  nextLabel?: string;
};

/**
 * 读经播放坞 — 100% 对齐安卓 `PlaybackDock.kt`（D-45）：
 * - 进度行：左已播时长 · 中 3px 金色细进度条（无浏览器圆滑块） · 右总时长
 * - 传输行：左 `MI.SEARCH` (24) | 中 `SpeedRateImage` (56×22) + `MI.PLAY_ARROW/PAUSE` (34 in 圆钮) + `RepeatGlyph` (24, 角标 1/B/无) | 右 `MI.SKIP_NEXT` (36)
 */
export function ReadScripturePlaybackDock({
  visible = true,
  busy = false,
  disabled = false,
  className,
  playing,
  preparing = false,
  currentSec,
  durationSec,
  seekRatio,
  scripturePlaybackRate = 1,
  loopMode = "off",
  onTogglePlay,
  onNext,
  onRead,
  onCycleRate,
  onCycleLoop,
  readIconName = "menu-book",
  readAccessibilityLabel,
  header,
  onOpenCatalog,
  onPrev,
  trailing,
  prevLabel,
  nextLabel,
}: Props) {
  const { locale, t } = useLocale();
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [dragFraction, setDragFraction] = useState<number | null>(null);
  const [firstTimeSetupDone, setFirstTimeSetupDone] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    try {
      return window.localStorage.getItem("askbible:first-audio-prepared:v1") === "1";
    } catch {
      return false;
    }
  });

  useEffect(() => {
    if (playing && durationSec > 0 && !firstTimeSetupDone) {
      setFirstTimeSetupDone(true);
      try {
        window.localStorage.setItem("askbible:first-audio-prepared:v1", "1");
      } catch {
        // Ignore storage error
      }
    }
  }, [playing, durationSec, firstTimeSetupDone]);

  const showFirstTimePreparing = Boolean((preparing || busy) && !firstTimeSetupDone);
  const firstTimeLabel =
    locale === "en"
      ? "First-time setup: preparing audio data…"
      : locale === "zh-TW"
        ? "首次準備資料中…"
        : "首次准备资料中…";

  const durOk = durationSec > 0.05 && Number.isFinite(durationSec);
  const prog = durOk ? clamp01(currentSec / durationSec) : 0;
  const fraction = dragFraction ?? prog;
  const playLocked = disabled || busy;

  const ratioFromClientX = useCallback((clientX: number): number | null => {
    const el = trackRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return null;
    return clamp01((clientX - rect.left) / rect.width);
  }, []);

  if (!visible) return null;

  const loopLabel =
    loopMode === "chapter"
      ? t("pages.read.planPlayRepeatChapter")
      : loopMode === "book"
        ? t("playback.scriptureRepeatBookShort")
        : t("pages.read.planPlayRepeatOff");

  const repeatBadge = loopMode === "chapter" ? "1" : loopMode === "book" ? "B" : null;

  const iconBtn =
    "inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-0 bg-transparent p-0 text-[var(--ab-ink)] outline-none transition active:scale-95 disabled:opacity-35 focus-visible:ring-2 focus-visible:ring-amber-700/50";
  const playButton = (
    <button
      type="button"
      className={[
        "read-scripture-dock__play inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-0 p-0 outline-none transition active:scale-[0.97] disabled:opacity-35 focus-visible:ring-2 focus-visible:ring-amber-700/50",
        playing
          ? "read-scripture-dock__play--playing"
          : "read-scripture-dock__play--paused",
      ].join(" ")}
      disabled={playLocked}
      aria-label={
        preparing
          ? t("pages.read.chapterAudioPreparing")
          : playing
            ? t("pages.read.chapterAudioPause")
            : t("pages.read.planPlayPlay")
      }
      aria-pressed={playing}
      aria-busy={preparing || busy}
      onClick={onTogglePlay}
    >
      {busy || preparing ? (
        <span className="inline-block h-5 w-5 animate-spin rounded-full border-2 border-current border-r-transparent" aria-hidden />
      ) : (
        <ShellMaterialIcon
          name={playing ? "pause" : "play-arrow"}
          size={26}
          color="currentColor"
        />
      )}
    </button>
  );

  return (
    <div
      data-shell-swipe-nav-exclude
      className={[
        "read-scripture-dock pointer-events-auto relative w-[min(100%,25rem)] min-w-0 rounded-[26px] border border-[rgb(var(--ab-c-umber-500-rgb)/0.24)] bg-[var(--ab-c-cream-200)] px-3.5 pt-2 pb-2 text-[var(--ab-ink)] shadow-[0_8px_26px_rgb(var(--ab-c-ink-900-rgb)/0.16)] dark:border-[var(--ab-border-strong)] dark:bg-[var(--ab-surface-elevated)] dark:shadow-[0_8px_26px_rgb(var(--ab-c-black-rgb)/0.45)]",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      aria-label={t("playback.scriptureDockLabel")}
    >
      {header}
      {showFirstTimePreparing ? (
        <p className="m-0 pb-0.5 text-center text-[11px] font-medium text-[var(--ab-ink-secondary)]">
          {firstTimeLabel}
        </p>
      ) : null}
      {/* 进度行：对齐 iOS PlaybackDock.swift（左时间 · 3px 细进度轨 44px 触控高 · 右总时长）。
          外层 .home-bottom-nav 已有 px-4，这里 px-1 + 行内 px-1 = 离屏边 24，与 iOS dockPaddingH 20 + 4 一致（D-283） */}
      <div className="flex min-h-[23px] items-center gap-2 px-1 pb-0.5 text-[12px] font-medium tabular-nums text-[var(--ab-ink-secondary)]">
        <span className="min-w-[36px] shrink-0">{formatClock(currentSec)}</span>

        <div
          ref={trackRef}
          role="slider"
          tabIndex={durOk ? 0 : -1}
          aria-label={t("playback.scriptureSeekAria")}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(fraction * 100)}
          onPointerDown={(e) => {
            if (!durOk) return;
            if (e.pointerType === "mouse" && e.button !== 0) return;
            try {
              e.currentTarget.setPointerCapture(e.pointerId);
            } catch {
              /* ignore */
            }
            const r = ratioFromClientX(e.clientX);
            if (r != null) setDragFraction(r);
          }}
          onPointerMove={(e) => {
            if (dragFraction == null || !durOk) return;
            const r = ratioFromClientX(e.clientX);
            if (r != null) setDragFraction(r);
          }}
          onPointerUp={(e) => {
            if (!durOk) return;
            const r = ratioFromClientX(e.clientX) ?? dragFraction;
            setDragFraction(null);
            if (r != null) seekRatio(r);
          }}
          onPointerCancel={() => setDragFraction(null)}
          onKeyDown={(e) => {
            if (!durOk) return;
            if (e.key === "ArrowRight") {
              e.preventDefault();
              seekRatio(clamp01(prog + 0.05));
            } else if (e.key === "ArrowLeft") {
              e.preventDefault();
              seekRatio(clamp01(prog - 0.05));
            }
          }}
          className={[
            "flex h-7 flex-1 items-center",
            durOk ? "cursor-pointer touch-none" : "cursor-default",
          ].join(" ")}
        >
          <div className="read-scripture-dock__track h-[3px] w-full overflow-hidden rounded-full">
            <div
              className="h-full rounded-full bg-[var(--ab-logo-gold)]"
              style={{ width: `${fraction * 100}%` }}
            />
          </div>
        </div>

        <span className="min-w-[36px] shrink-0 text-right">
          {durOk ? formatClock(durationSec) : "—:—"}
        </span>
      </div>

      {/* 传输行：独立悬浮胶囊内紧凑 5 键对称布局 */}
      {onOpenCatalog ? (
        <div className="mt-0.5 flex items-center justify-between px-0.5">
          <button type="button" className={iconBtn} disabled={disabled} aria-label={t("pages.read.chapterJumpTitle")} onClick={onOpenCatalog}>
            <ShellMaterialIcon name="menu-book" size={22} color="currentColor" />
          </button>
          <div className="flex items-center justify-center gap-6">
            <button type="button" className={iconBtn} disabled={playLocked || !onPrev} aria-label={prevLabel ?? t("pages.read.planPlayPrevChapter")} onClick={onPrev}>
              <ShellMaterialIcon name="skip-previous" size={28} color="currentColor" />
            </button>
            {playButton}
            <button type="button" className={iconBtn} disabled={playLocked} aria-label={nextLabel ?? t("pages.read.planPlayNextChapter")} onClick={onNext}>
              <ShellMaterialIcon name="skip-next" size={28} color="currentColor" />
            </button>
          </div>
          {trailing ?? <div className="h-10 w-10 shrink-0" aria-hidden />}
        </div>
      ) : (
      <div className="mt-0.5 flex items-center justify-between px-0.5">
        {onRead ? (
          <button
            type="button"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-0 bg-transparent p-0 text-[var(--ab-ink)] outline-none transition active:scale-95 disabled:opacity-35 focus-visible:ring-2 focus-visible:ring-amber-700/50"
            disabled={disabled}
            aria-label={readAccessibilityLabel ?? t("pages.read.planPlayReadChapter")}
            onClick={onRead}
          >
            <ShellMaterialIcon
              name={readIconName}
              size={readIconName === "skip-previous" ? 28 : 22}
              color="currentColor"
            />
          </button>
        ) : (
          <div className="h-10 w-10 shrink-0" aria-hidden />
        )}

        <div className="flex items-center justify-center gap-5">
          {onCycleRate ? <button
            type="button"
            className="inline-flex min-h-[40px] min-w-[48px] shrink-0 items-center justify-center rounded-full border-0 bg-transparent p-0 text-[var(--ab-ink)] outline-none transition active:scale-95 disabled:opacity-35 focus-visible:ring-2 focus-visible:ring-amber-700/50"
            disabled={disabled}
            aria-label={`语音速度 ${scripturePlaybackRate}x`}
            onClick={onCycleRate}
          >
            <ScriptureSpeedRateIcon rate={scripturePlaybackRate} />
          </button> : <div className="h-10 w-12 shrink-0" aria-hidden />}

          {playButton}

          {onCycleLoop ? <button
            type="button"
            className={[
              "read-scripture-dock__loop inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-0 p-0 outline-none transition active:scale-95 focus-visible:ring-2 focus-visible:ring-amber-700/50",
              loopMode !== "off"
                ? "read-scripture-dock__loop--active"
                : "read-scripture-dock__loop--idle",
            ].join(" ")}
            aria-pressed={loopMode !== "off"}
            aria-label={loopLabel}
            onClick={onCycleLoop}
          >
            <IconScriptureRepeatGlyph badge={repeatBadge} className="h-5 w-5" />
          </button> : <div className="h-10 w-10 shrink-0" aria-hidden />}
        </div>

        <button
          type="button"
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-0 bg-transparent p-0 text-[var(--ab-ink)] outline-none transition active:scale-95 disabled:opacity-35 focus-visible:ring-2 focus-visible:ring-amber-700/50"
          disabled={playLocked}
          aria-label={t("pages.read.planPlayNextChapter")}
          onClick={onNext}
        >
          <ShellMaterialIcon name="skip-next" size={28} color="currentColor" />
        </button>
      </div>
      )}
    </div>
  );
}
