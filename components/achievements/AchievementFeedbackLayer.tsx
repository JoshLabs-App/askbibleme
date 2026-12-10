"use client";

import { useEffect } from "react";
import { MEDAL_XP } from "@/lib/achievements/medal-catalog";
import {
  consumeAchievementEvent,
  getPendingAchievementEvents,
  subscribeAchievements,
} from "@/lib/achievements/achievement-store-web";
import { playAchievementXp } from "@/lib/achievements/achievement-feedback-web";

/**
 * 读经反馈层（去游戏化）：
 * - 读完一章：章标题柔和亮金（ab-chapter-done）与一记小钵声
 * - 其余事件（xp / 连续天数 / 升级 / 火漆印 / 纪念章）静默消化，不弹任何卡片
 *   （JOSHUA 2026-12-10 删掉印鉴墙，火漆印与纪念章弹卡一并撤掉）
 */
export function AchievementFeedbackLayer() {
  useEffect(() => {
    const drain = () => {
      let hasMilestone = false;
      for (let e = getPendingAchievementEvents()[0]; e; e = getPendingAchievementEvents()[0]) {
        consumeAchievementEvent();
        if (e.kind === "xp") {
          if (e.amount >= MEDAL_XP.perChapterRead) hasMilestone = true;
        } else if (e.kind === "chapterRead") {
          const root = document.documentElement;
          root.classList.remove("ab-chapter-done");
          void root.offsetWidth;
          root.classList.add("ab-chapter-done");
          window.setTimeout(() => root.classList.remove("ab-chapter-done"), 2300);
        }
      }
      if (hasMilestone) playAchievementXp(true);
    };
    drain();
    return subscribeAchievements(drain);
  }, []);

  return null;
}
