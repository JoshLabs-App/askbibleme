/** 读经章页「返回」（窄屏顶栏胶囊、宽屏顶栏同一份，准则 A+）。 */

/** 是否被兄弟 App 以 iframe 嵌入（`data-embed-host` / `?embed=1` / 本会话标记）。 */
export function isAskBibleEmbedHost(): boolean {
  if (typeof window === "undefined") return false;
  try {
    if (document.documentElement.getAttribute("data-embed-host") === "1") return true;
    const embed = new URLSearchParams(window.location.search).get("embed")?.trim().toLowerCase() ?? "";
    if (embed === "1" || embed === "true") return true;
    if (window.sessionStorage.getItem("askbible_embed_host") === "1") return true;
  } catch {
    // 忽略 storage 受限时的异常
  }
  return false;
}

/** 嵌入时通知宿主返回；否则有历史就后退，没有就回读经目录。 */
export function goBackFromReadChapter(router: {
  back: () => void;
  push: (href: string) => void;
  replace: (href: string) => void;
}): void {
  if (isAskBibleEmbedHost()) {
    try {
      if (window.parent !== window) {
        window.parent.postMessage({ type: "askbible:embed-back" }, "*");
        return;
      }
    } catch {
      // ignore cross-origin postMessage errors
    }
    router.replace("/read");
    return;
  }
  if (typeof window !== "undefined" && window.history.length > 1) router.back();
  else router.push("/read");
}
