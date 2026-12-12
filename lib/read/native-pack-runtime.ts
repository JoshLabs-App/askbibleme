/**
 * 当前网页是否跑在原生壳的离线同源包里（D-381）。
 *
 * - 安卓：`https://pack.askbible.local/`（`NativeBridgeContract.ORIGIN`）
 * - iOS：`askbible-pack:` 协议
 * - 旧安卓壳曾用 `appassets.androidplatform.net`，留着兼容
 *
 * 读经正文、讲解 / 发现、串珠、搜索靠它决定走本地 SQLite（`/local-db/*`）还是远程分片。
 * 之前三处各写一份，只认旧安卓域名，新安卓壳一律被当成网页、绕开自带的本地库。
 */
export function isNativePackRuntime(): boolean {
  if (typeof window === "undefined") return false;
  const loc = window.location;
  if (!loc) return false;
  return (
    Boolean((window as unknown as { __ASKBIBLE_NATIVE_SHELL__?: boolean }).__ASKBIBLE_NATIVE_SHELL__) ||
    loc.protocol === "askbible-pack:" ||
    loc.hostname === "pack.askbible.local" ||
    loc.hostname === "appassets.androidplatform.net"
  );
}
