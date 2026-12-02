/**
 * 正典各段目录配色。D-286（JOSHUA「全部并成最少的使用色」）：十段不再各用一色，统一走核心橙色；
 * 暗色版由 bible-catalog.css 的 html.dark 规则换成 amber-300。分区靠标题区分。
 */
export type CanonSectionTheme = {
  accent: string;
  accentMuted: string;
  bgTint: string;
};

export const READ_NEW_TESTAMENT_ACCENT = "var(--ab-c-amber-600)";
export const READ_OLD_TESTAMENT_ACCENT = "var(--ab-c-amber-800)";

const SECTION_THEME: CanonSectionTheme = {
  accent: "var(--ab-c-amber-800)",
  accentMuted: "rgb(var(--ab-c-amber-800-rgb) / 0.72)",
  bgTint: "rgb(var(--ab-c-amber-600-rgb) / 0.08)",
};

export function canonSectionTheme(
  _sectionId: string,
  _testament: "old" | "new",
): CanonSectionTheme {
  return SECTION_THEME;
}
