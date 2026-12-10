/**
 * 第几次发布的编号（显示给人看的版本号，如 V1001）。由 deploy-direct.sh 在构建时注入
 * （线上上一次 + 1，从 1001 起）；本机开发服务为空。JOSHUA 2026-12-10「不要 deb3dc8 这种号，而是 V1001」。
 */
declare const __ASKBIBLE_RELEASE_NO__: string | undefined;

export function getReleaseLabel(): string {
  const raw = typeof __ASKBIBLE_RELEASE_NO__ === "string" ? __ASKBIBLE_RELEASE_NO__.trim() : "";
  return /^\d+$/.test(raw) ? `V${raw}` : "";
}
