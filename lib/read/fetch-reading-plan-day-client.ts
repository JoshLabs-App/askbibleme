import {
  buildTripleLoopReadingPlanDay,
  isTripleLoopPlanId,
  TRIPLE_LOOP_PLAN_DAY_COUNT,
} from "@/lib/bible/reading-plans/triple-loop-plan";
import { tripleLoopStateForPlanDay } from "@/lib/bible/reading-plans/triple-loop-reading";
import type { ReadingPlanBundle, ReadingPlanDay } from "@/lib/bible/reading-plans/types";
import { getReadingPlanDaySinceEpoch } from "@/lib/read/reading-plan-epoch";

export type ReadingPlanDayPayload = {
  planId: string;
  name: string;
  dayCount: number;
  dayIndex: number;
  day: ReadingPlanDay | null;
};

const planBundleCache = new Map<string, Promise<ReadingPlanBundle | null>>();

function loadPlanBundleStatic(planId: string): Promise<ReadingPlanBundle | null> {
  const hit = planBundleCache.get(planId);
  if (hit) return hit;
  const p = fetch(`/data/bible-reading-plans/${encodeURIComponent(planId)}.json`, { cache: "force-cache" })
    .then(async (res) => {
      if (!res.ok) return null;
      return (await res.json()) as ReadingPlanBundle;
    })
    .catch(() => null)
    .then((v) => {
      if (v === null) planBundleCache.delete(planId);
      return v;
    });
  planBundleCache.set(planId, p);
  return p;
}

export async function fetchReadingPlanDayClient(
  planId: string,
  dayIndex: number,
): Promise<ReadingPlanDayPayload | null> {
  const cleanId = planId.trim();
  if (!/^[a-zA-Z0-9_-]+$/.test(cleanId) || !Number.isInteger(dayIndex) || dayIndex < 0) {
    return null;
  }

  if (isTripleLoopPlanId(cleanId)) {
    const planDay = getReadingPlanDaySinceEpoch();
    const state = tripleLoopStateForPlanDay(planDay);
    return {
      planId: cleanId,
      name: "轻松循环读经计划",
      dayCount: TRIPLE_LOOP_PLAN_DAY_COUNT,
      dayIndex: 0,
      day: buildTripleLoopReadingPlanDay(state),
    };
  }

  const bundle = await loadPlanBundleStatic(cleanId);
  if (!bundle || !Array.isArray(bundle.days)) return null;
  return {
    planId: bundle.planId,
    name: bundle.name,
    dayCount: bundle.days.length,
    dayIndex,
    day: bundle.days[dayIndex] ?? null,
  };
}
