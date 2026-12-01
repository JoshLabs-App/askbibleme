"use client";

import { useEffect, useMemo, useState } from "react";
import type { ReadingPlanRegistryEntry } from "@/lib/bible/reading-plans/types";
import { isTripleLoopPlanId } from "@/lib/bible/reading-plans/triple-loop-plan";
import { getReadingPlanDaySinceEpoch } from "@/lib/read/reading-plan-epoch";
import {
  readAheadDays,
  resolveEffectiveEpochDay,
  resolveEffectiveReadingPlanDayIndex,
} from "@/lib/read/reading-plan-ahead";
import { resolveReadingPlanDayIndex } from "@/lib/read/reading-plan-prefs";
import {
  getEffectiveReadingPlanPrefsServerSnapshot,
  getEffectiveReadingPlanPrefsSnapshot,
  subscribeReadingPlanPrefs,
} from "@/lib/read/reading-plan-prefs";
import {
  getTripleLoopProgressServerSnapshot,
  getTripleLoopProgressSnapshot,
  subscribeTripleLoopProgress,
} from "@/lib/read/triple-loop-progress";
import { loadTodayReadingPlanPayload, type TodayReadingPlanPayload } from "@/lib/read/today-reading-plan-payload";
import { useSyncExternalStore } from "react";

const subscribeNoop = () => () => {};
const getHydratedClient = () => true;
const getHydratedServer = () => false;

export function planTitleKey(planId: string): string {
  return `pages.read.plansCatalog.${planId}.title`;
}

export function useTodayReadingPlan(registryPlans: ReadingPlanRegistryEntry[]) {
  const hydrated = useSyncExternalStore(subscribeNoop, getHydratedClient, getHydratedServer);
  const prefs = useSyncExternalStore(
    subscribeReadingPlanPrefs,
    getEffectiveReadingPlanPrefsSnapshot,
    getEffectiveReadingPlanPrefsServerSnapshot,
  );
  const progress = useSyncExternalStore(
    subscribeTripleLoopProgress,
    getTripleLoopProgressSnapshot,
    getTripleLoopProgressServerSnapshot,
  );

  const registryById = useMemo(() => new Map(registryPlans.map((p) => [p.planId, p])), [registryPlans]);

  const [loaded, setLoaded] = useState<{
    prefs: typeof prefs;
    progressKey: string;
    payload: TodayReadingPlanPayload | null;
  } | null>(null);
  const [loading, setLoading] = useState(false);

  const isTripleLoop = isTripleLoopPlanId(prefs.planId);
  const dayCount = registryById.get(prefs.planId)?.dayCount ?? prefs.dayCount;
  const aheadDays = hydrated ? readAheadDays(prefs) : 0;
  const calendarEpochDay = hydrated ? getReadingPlanDaySinceEpoch() : 0;
  const effectiveEpochDay = hydrated ? resolveEffectiveEpochDay(prefs) : 0;
  const dayIndex = hydrated && !isTripleLoop && dayCount ? resolveReadingPlanDayIndex(prefs, dayCount) : null;
  const effectiveDayIndex =
    hydrated && !isTripleLoop && dayCount ? resolveEffectiveReadingPlanDayIndex(prefs, dayCount) : null;

  const tripleProgressKey = isTripleLoop
    ? `${progress.ot.bookId}:${progress.ot.chapter}|${progress.nt.bookId}:${progress.nt.chapter}|${progress.wisdom.bookId}:${progress.wisdom.chapter}|a:${aheadDays}|r:${progress.chaptersRead?.ot ?? 0},${progress.chaptersRead?.nt ?? 0},${progress.chaptersRead?.wisdom ?? 0}`
    : `ahead:${aheadDays}`;

  useEffect(() => {
    if (!hydrated) return;
    let cancelled = false;
    if (!isTripleLoop && effectiveDayIndex == null) {
      setLoaded(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    void loadTodayReadingPlanPayload(prefs, { dayCount: dayCount ?? undefined })
      .then((payload) => {
        if (!cancelled) setLoaded({ prefs, progressKey: tripleProgressKey, payload });
      })
      .catch(() => {
        if (!cancelled) setLoaded(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, [hydrated, prefs, effectiveDayIndex, dayCount, isTripleLoop, tripleProgressKey]);

  // A new plan must not hand the previous plan's queue to the playback effects,
  // even during the render before the new request's effect starts.
  const payload = loaded?.prefs === prefs && loaded.progressKey === tripleProgressKey
    ? loaded.payload
    : null;

  return {
    hydrated,
    prefs,
    payload,
    loading: !hydrated || loading,
    isTripleLoop,
    dayCount,
    aheadDays,
    dayIndex,
    effectiveDayIndex,
    calendarEpochDay,
    effectiveEpochDay,
    epochDay: effectiveEpochDay,
  };
}

export type TodayReadingPlanState = ReturnType<typeof useTodayReadingPlan>;
