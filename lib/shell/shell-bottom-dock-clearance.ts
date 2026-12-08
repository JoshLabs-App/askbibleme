export const SHELL_BOTTOM_DOCK_CLEARANCE_VAR = "--shell-bottom-dock-clearance";
export const SHELL_BOTTOM_TABBAR_CLEARANCE_VAR = "--shell-bottom-tabbar-clearance";

type ShellBottomClearanceInput = {
  /** `window.innerHeight`（可视窗口高度） */
  viewportHeight: number;
  /** 实际滚动容器（如 `.read-bible-parchment-scroll`）的 `getBoundingClientRect().bottom` */
  scrollBottom: number;
  /** 固定底栏/播放坞外层（`.home-bottom-nav`）的 `getBoundingClientRect()` */
  navTop: number;
  navBottom: number;
  navHeight: number;
};

/**
 * 计算固定底栏 + 播放坞（以及安卓浏览器地址栏/底栏展开导致的视口差）遮挡滚动容器底部的像素高度。
 *
 * 当安卓浏览器（如 Samsung Internet / Chrome / WebView）展开工具栏时，若滚动区底边仍高于可视底栏顶边，
 * `Math.max(viewportHeight, scrollBottom, navBottom) - navTop` 会同时涵盖播放坞高度与浏览器工具栏差值，
 * 保证滚到底部时正文与「继续阅读与思考」卡片完整露出在播放坞上方。
 */
export function computeShellBottomDockClearancePx(input: ShellBottomClearanceInput): number {
  if (!Number.isFinite(input.navHeight) || input.navHeight <= 0) return 0;
  if (!Number.isFinite(input.navTop)) return 0;
  const bottomEdge = Math.max(
    Number.isFinite(input.viewportHeight) ? input.viewportHeight : 0,
    Number.isFinite(input.scrollBottom) ? input.scrollBottom : 0,
    Number.isFinite(input.navBottom) ? input.navBottom : 0,
  );
  return Math.max(0, Math.ceil(bottomEdge - input.navTop));
}
