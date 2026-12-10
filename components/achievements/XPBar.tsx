"use client";

import { useEffect, useSyncExternalStore } from "react";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { useReadingHabitStats } from "@/hooks/useReadingHabitStats";
import {
  getAchievementSnapshot,
  refreshAchievements,
  subscribeAchievements,
  type AchievementSnapshot,
} from "@/lib/achievements/achievement-store-web";
import { toZhTwText } from "@/lib/i18n/zh-tw-text";

const EMPTY_SNAPSHOT: AchievementSnapshot = {
  totalXP: 0,
  level: 1,
  levelProgress: 0,
  xpInLevel: 0,
  xpForLevel: 1,
  streakMultiplier: 1,
  chaptersReadCount: 0,
  earned: {},
  seals: {},
};

export function useAchievementSnapshot(): AchievementSnapshot {
  const snap = useSyncExternalStore(
    subscribeAchievements,
    getAchievementSnapshot,
    () => EMPTY_SNAPSHOT,
  );
  useEffect(() => {
    refreshAchievements();
  }, []);
  return snap;
}

function pickCopy(zh: string, en: string, locale: string): string {
  if (locale === "en") return en;
  return locale === "zh-TW" ? toZhTwText(zh) : zh;
}

/**
 * 去游戏化「手抄本藏书票」（对齐 iOS / Android XPBar）：
 * 只展示「安静相伴(天) | 已读章节」（JOSHUA 2026-12-10 去掉书卷火漆印与印鉴预览）。
 */
export function XPBar({ compact = false }: { compact?: boolean }) {
  const { locale } = useLocale();
  const snap = useAchievementSnapshot();
  const { snapshot: habit } = useReadingHabitStats();
  const calmDays = Math.max(habit.readDays ?? 0, habit.streakDays ?? 0);

  return (
    <div className="flex flex-col" style={{ gap: compact ? 10 : 14 }}>
      <div className="flex items-center">
        <div className="flex flex-1 flex-col items-center gap-0.5">
          <span className="text-[22px] font-bold tabular-nums text-[var(--ab-c-amber-800)] dark:text-[var(--ab-c-amber-300)]">{calmDays}</span>
          <span className="text-[11.5px] text-[var(--ab-c-umber-500)] dark:text-[var(--ab-c-sand-500)]">
            {pickCopy("安静相伴 (天)", "Quiet Days", locale)}
          </span>
        </div>
        <span className="h-8 w-[1px] bg-[var(--ab-c-tan-200)] dark:bg-[var(--ab-c-bark-700)]" aria-hidden />
        <div className="flex flex-1 flex-col items-center gap-0.5">
          <span className="text-[22px] font-bold tabular-nums text-[var(--ab-c-bark-800)] dark:text-[var(--ab-c-cream-200)]">
            {snap.chaptersReadCount}
          </span>
          <span className="text-[11.5px] text-[var(--ab-c-umber-500)] dark:text-[var(--ab-c-sand-500)]">
            {pickCopy("已读章节", "Chapters Read", locale)}
          </span>
        </div>
      </div>

    </div>
  );
}
