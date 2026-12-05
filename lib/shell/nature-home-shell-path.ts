import { isWebAppHomePath } from "@/lib/web-app-home-path";

/** 自然首页 `/web`、`/nature` 等（根路径 `/` 是官网，不算）：底区场景卡首轮进入时定时展示；点主画面可即时展开/收起（打断自动序列）。 */
export function isNatureHomeShellPath(pathname: string) {
  const p = pathname || "";
  return (
    isWebAppHomePath(p) ||
    p === "" ||
    p === "/nature" ||
    p.startsWith("/nature/") ||
    p === "/tv" ||
    p === "/tv/"
  );
}
