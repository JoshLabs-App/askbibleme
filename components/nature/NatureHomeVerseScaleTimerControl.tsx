"use client";

import { useEffect, useState } from "react";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { useMusicShellPlayback } from "@/components/music/MusicShellPlaybackContext";
import { ShellMaterialIcon } from "@/components/shell/ShellMaterialIcon";
import {
  NATURE_HOME_TEXT_SCALE_STEPS,
  readNatureHomeTextScaleStepIndex,
  writeNatureHomeTextScaleStepIndex,
} from "@/lib/home/nature-home-text-scale-prefs";
import { cycleShellSleepTimerMinutes } from "@/lib/music/shell-sleep-timer";

const IDLE = "currentColor";
const LOGO_COLOR = "var(--brand-logo-background)";

type Props = {
  prefsVersion: number;
  onPrefsChanged: () => void;
};

/** 首页底栏展开时：字号 −/+ 与睡眠定时（对齐 App `HomeVerseScaleTimerControl`） */
export function NatureHomeVerseScaleTimerControl({ prefsVersion, onPrefsChanged }: Props) {
  const { t, locale } = useLocale();
  const text = (zh: string, en: string) => (locale === "en" ? en : locale === "zh-TW" ? zh.replace("经文字号", "經文字號").replace("定时停止", "定時停止").replace("分钟", "分鐘").replace("关闭", "關閉") : zh);
  const { sleepTimerMinutes, setSleepTimerMinutes } = useMusicShellPlayback();
  const [scaleIndex, setScaleIndex] = useState(readNatureHomeTextScaleStepIndex());
  const atMin = scaleIndex <= 0;
  const atMax = scaleIndex >= NATURE_HOME_TEXT_SCALE_STEPS.length - 1;
  const timerOn = sleepTimerMinutes > 0;

  useEffect(() => {
    setScaleIndex(readNatureHomeTextScaleStepIndex());
  }, [prefsVersion]);

  const bumpScale = (delta: -1 | 1) => {
    const next = Math.max(0, Math.min(NATURE_HOME_TEXT_SCALE_STEPS.length - 1, scaleIndex + delta));
    if (next === scaleIndex) return;
    setScaleIndex(next);
    writeNatureHomeTextScaleStepIndex(next);
    onPrefsChanged();
  };

  const pct = Math.round((NATURE_HOME_TEXT_SCALE_STEPS[scaleIndex] ?? 1) * 100);
  return (
    <div className="nature-home-scale-timer-rows" data-shell-swipe-nav-exclude>
      <div className="nature-home-adjustment-row">
        <span>{text("经文字号", "Verse size")}</span>
        <span className="nature-home-stepper">
          <button
            type="button"
            disabled={atMin}
            aria-label={t("nature.textScaleSmallerAria")}
            className={["nature-home-scale-timer-btn", atMin ? "nature-home-scale-timer-btn--disabled" : ""].filter(Boolean).join(" ")}
            onClick={() => bumpScale(-1)}
          >
            <ShellMaterialIcon name="remove" size={22} color={IDLE} />
          </button>
          <span className="nature-home-stepper__value">{pct}%</span>
          <button
            type="button"
            disabled={atMax}
            aria-label={t("nature.textScaleLargerAria")}
            className={["nature-home-scale-timer-btn", atMax ? "nature-home-scale-timer-btn--disabled" : ""].filter(Boolean).join(" ")}
            onClick={() => bumpScale(1)}
          >
            <ShellMaterialIcon name="add" size={22} color={IDLE} />
          </button>
        </span>
      </div>
      <div className="nature-home-adjustment-row">
        <span>{text("定时停止", "Sleep timer")}</span>
        <button
          type="button"
          aria-pressed={timerOn}
          aria-label={timerOn ? t("music.sleepTimer.watchAria") + ` ${sleepTimerMinutes}` : t("nature.homeSettings.sleepSection")}
          className={["nature-home-timer-pill", timerOn ? "nature-home-timer-pill--on" : ""].filter(Boolean).join(" ")}
          onClick={() => setSleepTimerMinutes(cycleShellSleepTimerMinutes(sleepTimerMinutes))}
        >
          <ShellMaterialIcon name="timer" size={18} color={timerOn ? LOGO_COLOR : IDLE} />
          <span>{timerOn ? text(`${sleepTimerMinutes} 分钟`, `${sleepTimerMinutes} min`) : text("关闭", "Off")}</span>
        </button>
      </div>
    </div>
  );
}
