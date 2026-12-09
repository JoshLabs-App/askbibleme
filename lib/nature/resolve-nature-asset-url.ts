import defaultNatureSettings from "@/data/nature-settings.json";
import { endpointBase } from "@/lib/endpoints";

function collectDefaultBundledPaths(): ReadonlySet<string> {
  const videos = Array.isArray(defaultNatureSettings?.videos) ? defaultNatureSettings.videos : [];
  const activeId = String(defaultNatureSettings?.activeVideoId ?? "").trim();
  const hit = activeId ? videos.find((v) => String(v?.id ?? "").trim() === activeId) : undefined;
  const firstStill = String((hit ?? videos[0])?.stillSrc ?? "").trim();
  return firstStill.startsWith("/nature/") ? new Set([firstStill]) : new Set<string>();
}

/**
 * 随 app-pack 一起内置到原生包里的默认自然场景底图（保证首屏 0ms 离线秒开）。
 * 注意：严格控制仅内置默认首场景，严禁把 1MB+ 全量场景图打入 app-pack（受 4.5MB 体积预算限制）。
 */
export const BUNDLED_DEFAULT_NATURE_STILL_PATHS: ReadonlySet<string> = collectDefaultBundledPaths();

/** 判断当前网页是否运行在原生壳的离线同源包协议下（Android pack.askbible.local / iOS askbible-pack://）。 */
export function isLocalAppPackOrigin(): boolean {
  if (typeof window === "undefined") return false;
  const loc = window.location;
  if (!loc) return false;
  return loc.hostname === "pack.askbible.local" || loc.protocol === "askbible-pack:";
}

export type ResolveNatureAssetUrlOptions = {
  mediaBase?: string;
  forceLocalPackOrigin?: boolean;
  bundledPaths?: ReadonlySet<string>;
};

/**
 * 将 `/nature/...` 相对路径解析为实际可访问的 URL：
 * - 普通网页端（askbible.me / xd.askbible.me / localhost）：原样保留相对路径，走同源站 CDN；
 * - 原生纯轻壳离线协议下：
 *   - 已随 app-pack 内置的默认首图（如 `/nature/stills/snow-lake.webp`）：保持相对路径走本地 0ms 秒开；
 *   - 其余场景底图、缩略图、环境音与视频：拼接防封换线的 R2 媒体基址（如 `https://media.askbible.me/nature/...`）。
 */
export function resolveNatureAssetUrl(
  src: string | undefined,
  opts?: ResolveNatureAssetUrlOptions,
): string {
  const trimmed = String(src ?? "").trim();
  if (!trimmed) return "";
  if (/^(https?:\/\/|blob:|data:)/i.test(trimmed)) return trimmed;

  const isLocalPack = opts?.forceLocalPackOrigin ?? isLocalAppPackOrigin();
  if (!isLocalPack || !trimmed.startsWith("/nature/")) {
    return trimmed;
  }

  const bundled = opts?.bundledPaths ?? BUNDLED_DEFAULT_NATURE_STILL_PATHS;
  if (bundled.has(trimmed)) {
    return trimmed;
  }

  const base = (opts?.mediaBase || endpointBase("media")).trim().replace(/\/+$/, "");
  return base ? `${base}${trimmed}` : trimmed;
}
