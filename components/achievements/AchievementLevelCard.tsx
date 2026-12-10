"use client";

import { XPBar } from "@/components/achievements/XPBar";

/**
 * 探索页读经统计卡：安静相伴（天）· 已读章节。
 * JOSHUA 2026-12-10「这一类去掉」：火漆印与印鉴墙入口已撤，卡片不再可点。
 */
export function AchievementLevelCard() {
  return (
    <div className="block rounded-[var(--ab-radius-card)] border border-[var(--ab-c-tan-200)] bg-ab-paper-50/[0.92] p-4 dark:border-[var(--ab-c-bark-700)] dark:bg-ab-bark-800/[0.92]">
      <XPBar />
    </div>
  );
}
