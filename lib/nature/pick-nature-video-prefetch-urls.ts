import type { NatureSettingsV2 } from "./types";
import { isPrefetchableNatureVideoSrc } from "./is-prefetchable-nature-video-src";
import { resolveNatureVideoSrcForEntry } from "./resolve-nature-playback";

/** 配置列表中前 `limit` 条可预取的视频地址（跳过已启用独立微动效的场景，去重） */
export function pickNatureVideoPrefetchUrls(settings: NatureSettingsV2, limit = 5): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const v of settings.videos) {
    if (v.fxPresetId?.trim()) continue;
    const u = resolveNatureVideoSrcForEntry(v).trim();
    if (!u || seen.has(u) || !isPrefetchableNatureVideoSrc(u)) continue;
    seen.add(u);
    out.push(u);
    if (out.length >= limit) break;
  }
  return out;
}
