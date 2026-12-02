import { isNatureHomeShellPath } from "@/components/home/HomeDockChromeContext";

function normalizePath(pathname: string): string {
  return pathname.replace(/\/$/, "") || "/";
}

/**
 * 应用壳一级页：显示左上用户菜单（`AppShellTopBar`）。
 * 读经章、计划详情等子路由不显示。
 */
export function isShellPrimaryAppRoute(pathname: string): boolean {
  const p = normalizePath(pathname);
  if (isNatureHomeShellPath(p)) return true;
  if (p === "/music") return true;
  if (p === "/explore") return true;
  if (p === "/read") return true;
  // 底栏「全景」「今日」也是一级页（D-270）
  if (p === "/panorama") return true;
  // App 底栏「今日」打开的是 `/plan`（iOS / 安卓壳），与 `/read/plan-play` 同一页（D-290）
  if (p === "/read/plan-play" || p === "/plan") return true;
  if (p === "/about") return true;
  if (p === "/feedback") return true;
  if (p === "/install") return true;
  if (p === "/privacy") return true;
  if (p === "/scenes") return true;
  return false;
}

/** 自带顶栏 / 全屏浮层、不需要壳层返回键的子路由。 */
function hasOwnTopChrome(p: string): boolean {
  if (/^\/read\/[^/]+\/\d+$/.test(p)) return true; // 章节页 ReadChapterTopActions
  if (p === "/read/translations") return true; // 全屏选译本浮层自带关闭
  if (p === "/verse" || p.startsWith("/verse/")) return true;
  if (p === "/tv" || p.startsWith("/tv/")) return true;
  if (p === "/welcome") return true;
  return false;
}

/**
 * 二级页统一返回目标（D-270）：一级页返回 null（显示菜单）；其余按路径回上一级栏目。
 * 固定目标而不用 history.back()，冷启动 / 深链进来也能回到正确栏目。
 */
export function shellSecondaryBackHref(pathname: string): string | null {
  const p = normalizePath(pathname);
  if (isShellPrimaryAppRoute(p) || hasOwnTopChrome(p)) return null;
  if (p.startsWith("/explore/figures/")) return "/explore/figures";
  if (p.startsWith("/explore/")) return "/explore";
  if (/^\/read\/plans\/[^/]+/.test(p)) return "/read/plans";
  if (p.startsWith("/read/plans")) return "/read/plan-play";
  if (p.startsWith("/read/")) return "/read";
  if (p.startsWith("/music/")) return "/music";
  return "/explore";
}
