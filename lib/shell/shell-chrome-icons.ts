

export const SHELL_ICON_TEXT_SHADOW =
  "0 1px 6px rgba(0, 0, 0, 0.55), 0 0 1px rgba(0, 0, 0, 0.8)";
/** 与 App `AMBIENT_ICON_SIZE` 触控区一致 */
export const SHELL_AMBIENT_CHIP_SIZE_PX = 28;
/** App `MaterialCommunityIcons` size={22}；Web 用 28 填满触控区，视觉更接近 iPhone */
export const SHELL_AMBIENT_ICON_GLYPH_PX = 28;
export const SHELL_AMBIENT_ICON_GAP_PX = 10;

export type ShellTabMaterialIconName = "home" | "layers" | "map" | "today" | "music-note" | "menu-book" | "auto-stories" | "explore";

export function shellTabMaterialIcon(tab: "home" | "panorama" | "today" | "music" | "read" | "explore"): ShellTabMaterialIconName {
  switch (tab) {
    case "home":
      return "home";
    case "panorama":
      return "map";
    case "today":
      return "today";
    case "music":
      return "music-note";
    case "read":
      return "menu-book";
    case "explore":
      return "explore"; // 指南针，与 iOS / 安卓一致（O-51）
  }
}
