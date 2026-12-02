

export function localeValueWithReadingPlan(locale: unknown, plan: unknown): Record<string, unknown> {
  const base =
    locale && typeof locale === "object"
      ? { ...(locale as Record<string, unknown>) }
      : { version: 1, locale: "zh-CN" };
  return { ...base, readingPlanPrefs: plan };
}

export function readingPlanFromAppLocale(value: unknown): unknown {
  if (!value || typeof value !== "object") return null;
  return (value as { readingPlanPrefs?: unknown }).readingPlanPrefs ?? null;
}
