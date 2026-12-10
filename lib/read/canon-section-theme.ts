/**
 * 正典各段目录配色（单一来源：首页目录、章页跳转目录、宽屏目录都从这里取）。
 * D-363（JOSHUA 2026-12-09「不同的分类，色彩还是要明显不一样」）：十段各用一色，取代 D-286 的统一橙色。
 * 颜色在 lib/theme-palette.ts 的 --ab-c-canon-*；暗色提亮版在 bible-catalog.css 的 --ab-canon-*。
 */
type CanonSectionTheme = {
  accent: string;
  accentMuted: string;
  bgTint: string;
};

export const READ_NEW_TESTAMENT_ACCENT = "var(--ab-c-amber-600)";
export const READ_OLD_TESTAMENT_ACCENT = "var(--ab-c-amber-800)";

const CANON_KEYS = new Set([
  "torah",
  "history",
  "wisdom",
  "major-prophets",
  "minor-prophets",
  "gospels",
  "church-history",
  "pauline",
  "general-epistles",
  "apocalyptic",
]);

const FALLBACK: CanonSectionTheme = {
  accent: "var(--ab-c-amber-800)",
  accentMuted: "rgb(var(--ab-c-amber-800-rgb) / 0.72)",
  bgTint: "rgb(var(--ab-c-amber-600-rgb) / 0.08)",
};

export function canonSectionTheme(sectionId: string, _testament: "old" | "new"): CanonSectionTheme {
  const key = sectionId.replace(/^canon-/, "");
  if (!CANON_KEYS.has(key)) return FALLBACK;
  return {
    accent: `var(--ab-canon-${key})`,
    accentMuted: `rgb(var(--ab-c-canon-${key}-rgb) / 0.72)`,
    bgTint: `rgb(var(--ab-c-canon-${key}-rgb) / 0.15)`,
  };
}
