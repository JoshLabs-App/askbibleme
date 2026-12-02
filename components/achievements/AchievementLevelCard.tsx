"use client";

import Link from "next/link";
import { XPBar } from "@/components/achievements/XPBar";

/**
 * 书房「手抄本藏书票与书卷火漆印」卡片（对齐 iOS ExploreView / Android ExploreScreen）：
 * 整张卡片可点进 66 卷书卷印鉴墙。
 */
export function AchievementLevelCard() {
  return (
    <Link
      href="/explore/achievements"
      className="block rounded-[var(--ab-radius-card)] border border-[var(--ab-c-tan-200)] bg-ab-paper-50/[0.92] p-4 no-underline transition hover:border-ab-amber-600/45 dark:border-[var(--ab-c-bark-700)] dark:bg-ab-bark-800/[0.92]"
    >
      <XPBar />
    </Link>
  );
}
