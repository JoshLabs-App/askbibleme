// 空闲时把「看到」内嵌地图冷开要用的文件（地图引擎、worker、首屏地形，约 650KB）预先下进缓存，
// 第一次点开地图也能像第二次一样 1 秒内出来。kd 那边的 /warm 页列出当前版本的文件并逐个低优先级下载（圣经世界 D-352）。
// 省流量 / 2G 不下；成功后 24 小时内不再跑（缓存命中时也只花约 1KB）。
const KEY = "ab-kd-warm-at";
const DAY = 86_400_000;

export function scheduleKdMapWarm(): void {
  try {
    if (/^(?:\/web)?\/(panorama|journey)$/.test(window.location.pathname)) return; // 地图页自己就在下
    const c = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
    if (c?.saveData || /2g/.test(c?.effectiveType ?? "")) return;
    if (Date.now() - Number(window.localStorage.getItem(KEY) || 0) < DAY) return;
  } catch {
    return;
  }
  const start = () => {
    const idle = (window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => void }).requestIdleCallback;
    const run = () => {
      const f = document.createElement("iframe");
      f.src = "https://kd.askbible.me/warm";
      f.title = "";
      f.setAttribute("aria-hidden", "true");
      f.tabIndex = -1;
      f.setAttribute("style", "position:absolute;width:0;height:0;border:0;visibility:hidden");
      const cleanup = () => {
        window.removeEventListener("message", onMsg);
        f.remove();
      };
      const onMsg = (ev: MessageEvent) => {
        if (ev.origin !== "https://kd.askbible.me" || ev.data?.type !== "kandao:warm-done") return;
        try {
          window.localStorage.setItem(KEY, String(Date.now()));
        } catch {
          /* ignore */
        }
        cleanup();
      };
      window.addEventListener("message", onMsg);
      window.setTimeout(cleanup, 180_000);
      document.body.appendChild(f);
    };
    window.setTimeout(() => (idle ? idle(run, { timeout: 4000 }) : run()), 5000);
  };
  if (document.readyState === "complete") start();
  else window.addEventListener("load", start, { once: true });
}
