import type { NatureSettingsV2, NatureVideoEntry } from "./types";
import {
  NATURE_VIDEO_AMBIENT_AUDIO_ENABLED,
  buildNatureAmbientPlaybackLayers,
} from "./nature-video-ambient-audio";

/** 自然场景成片播放地址（固定 720p `src`） */
export function resolveNatureVideoSrcForEntry(entry: NatureVideoEntry | undefined): string {
  if (!entry) return "";
  return entry.src.trim();
}

export function resolveNaturePlayback(
  s: NatureSettingsV2,
): {
  videoSrc: string;
  posterSrc?: string;
  /** 预览条静态图：首帧 JPEG / stillSrc 优先，否则正方形 thumb */
  previewStillSrc?: string;
  /** 若配置了微动效预设，则前端走独立黑盒微动层而非 MP4 解码 */
  fxPresetId?: string;
  /** 环境声层；`NATURE_VIDEO_AMBIENT_AUDIO_ENABLED` 为 false 时恒为空（后台 mix 仍保留在 JSON）。 */
  ambientLayers: { layerId: string; src: string; volume: number }[];
} {
  const posterSrc = s.posterSrc?.trim();
  if (!s.videos.length) {
    return { videoSrc: "", ambientLayers: [], ...(posterSrc ? { posterSrc } : {}) };
  }
  const want = s.activeVideoId.trim();
  const hit = want ? s.videos.find((v) => v.id === want) : undefined;
  const row = hit ?? s.videos[0];
  const videoSrc = resolveNatureVideoSrcForEntry(row);
  const rowThumb = row?.thumbSrc?.trim();
  const rowPreview = row?.previewFrameSrc?.trim();
  const rowStill = row?.stillSrc?.trim();
  const fxPresetId = row?.fxPresetId?.trim() || undefined;
  const posterFromRow =
    (rowStill && rowStill.length > 0 ? rowStill : undefined) ??
    (rowPreview && rowPreview.length > 0 ? rowPreview : undefined) ??
    (rowThumb && rowThumb.length > 0 ? rowThumb : undefined);
  const previewStillSrc = posterFromRow;
  const ambientLayers = NATURE_VIDEO_AMBIENT_AUDIO_ENABLED
    ? buildNatureAmbientPlaybackLayers(s.ambientClips, row?.mix)
    : [];
  const posterSrcMerged = posterFromRow ?? posterSrc;
  return {
    videoSrc,
    ambientLayers,
    ...(fxPresetId ? { fxPresetId } : {}),
    ...(previewStillSrc ? { previewStillSrc } : {}),
    ...(posterSrcMerged ? { posterSrc: posterSrcMerged } : {}),
  };
}
