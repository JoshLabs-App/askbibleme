import { isNtDeepRepeatPlanId } from "@/lib/bible/reading-plans/nt-deep-repeat-plan";
import { isTripleLoopPlanId } from "@/lib/bible/reading-plans/triple-loop-plan";
import { resolveNtDeepRepeatPlanDay } from "@/lib/read/nt-deep-repeat-plan-day";
import { getReadingPlanDaySinceEpoch } from "@/lib/read/reading-plan-epoch";
import {
  readEffectiveReadingPlanPrefs,
  resolveReadingPlanDayIndex,
  writeReadingPlanPrefs,
  type ReadingPlanPrefs,
} from "@/lib/read/reading-plan-prefs";
import {
  jumpNtDeepRepeatProgressToPlanDay,
} from "@/lib/read/nt-deep-repeat-progress";
import {
  jumpTripleLoopProgressToPlanDay,
} from "@/lib/read/triple-loop-progress";
import { flushMemberReadingSyncWebNow } from "@/lib/member-reading-sync/client/run-member-reading-sync-web";
import {
  mergeReadingPlanPrefsValue,
  shouldSyncReadingPlanPrefs,
} from "./reading-plan-prefs-merge";

export { mergeReadingPlanPrefsValue, shouldSyncReadingPlanPrefs };

export type { ReadingPlanPrefs };

export function readAheadDays(prefs: ReadingPlanPrefs): number {
  const n = prefs.aheadDays;
  if (typeof n !== "number" || !Number.isFinite(n)) return 0;
  return Math.max(0, Math.floor(n));
}

export function resolveEffectiveEpochDay(prefs: ReadingPlanPrefs, now = new Date()): number {
  if (isNtDeepRepeatPlanId(prefs.planId)) {
    return resolveNtDeepRepeatPlanDay(prefs, now) + readAheadDays(prefs);
  }
  return getReadingPlanDaySinceEpoch(now) + readAheadDays(prefs);
}

export function resolveEffectiveReadingPlanDayIndex(
  prefs: ReadingPlanPrefs,
  dayCount: number,
  now = new Date(),
): number {
  if (!Number.isFinite(dayCount) || dayCount < 1) return 0;
  const calendarIndex = resolveReadingPlanDayIndex(prefs, dayCount, now);
  const next = calendarIndex + readAheadDays(prefs);
  if (next < 0) return 0;
  if (next >= dayCount) return dayCount - 1;
  return next;
}


function notifyReadingPlanChangedWeb(): void {
  flushMemberReadingSyncWebNow("readingPlanPrefs");
}

/** 将超前进度设为指定天数（0 = 日历今天）。 */
export function setReadingPlanAheadDays(targetAhead: number, now = new Date()): ReadingPlanPrefs {
  const target = Math.max(0, Math.floor(targetAhead));
  const prefs = readEffectiveReadingPlanPrefs();
  if (target === readAheadDays(prefs)) return prefs;

  const nextPrefs: ReadingPlanPrefs =
    target > 0
      ? { ...prefs, aheadDays: target, chosen: true }
      : (() => {
          const { aheadDays: _omit, ...rest } = prefs;
          return { ...rest, chosen: true } as ReadingPlanPrefs;
        })();

  writeReadingPlanPrefs(nextPrefs);

  if (isNtDeepRepeatPlanId(prefs.planId)) {
    const planDay = resolveNtDeepRepeatPlanDay(prefs, now) + target;
    jumpNtDeepRepeatProgressToPlanDay(planDay, now);
  } else if (isTripleLoopPlanId(prefs.planId)) {
    const planDay = getReadingPlanDaySinceEpoch(now) + target;
    jumpTripleLoopProgressToPlanDay(planDay);
  }

  notifyReadingPlanChangedWeb();
  return nextPrefs;
}
