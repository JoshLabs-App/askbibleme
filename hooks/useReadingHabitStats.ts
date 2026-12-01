"use client";

import { useCallback, useEffect, useState } from "react";
import { getYearDayTimeline } from "@/lib/read/year-day-timeline";
import {
  readReadingHabitStats,
  snapshotFromRecord,
  subscribeReadingHabitStats,
  syncReadingHabitDayCompletion,
  type ReadingHabitStatsSnapshot,
} from "@/lib/read/reading-habit-stats";
import { toLocalDateString } from "@/lib/read/reading-plan-prefs";

const EMPTY_COMPLETED_DATES: readonly string[] = [];
const INITIAL_SERVER_SNAPSHOT: ReadingHabitStatsSnapshot = snapshotFromRecord(
  { version: 1, completedDates: [] },
  "1970-01-01",
);

export function useReadingHabitStats() {
  const [yearDay, setYearDay] = useState<number>(1);
  const [snapshot, setSnapshot] = useState<ReadingHabitStatsSnapshot>(INITIAL_SERVER_SNAPSHOT);
  const [completedDates, setCompletedDates] = useState<readonly string[]>(EMPTY_COMPLETED_DATES);

  const refresh = useCallback(() => {
    setYearDay(getYearDayTimeline().dayOfYear);
    const record = readReadingHabitStats();
    setSnapshot(snapshotFromRecord(record, toLocalDateString(new Date())));
    setCompletedDates(record.completedDates);
  }, []);

  useEffect(() => {
    refresh();
    return subscribeReadingHabitStats(refresh);
  }, [refresh]);

  const syncTodayComplete = useCallback(async (hasReadingToday: boolean | undefined) => {
    const next = syncReadingHabitDayCompletion(hasReadingToday);
    setSnapshot(snapshotFromRecord(next, toLocalDateString(new Date())));
    setCompletedDates(next.completedDates);
  }, []);

  return { yearDay, snapshot, completedDates, syncTodayComplete };
}
