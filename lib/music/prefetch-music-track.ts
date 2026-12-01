import { resolveDirectMediaAudioUrl, warmAudioMetadata } from "@/lib/media/web-audio-fast-start";

const prefetchedMusicUrls = new Set<string>();

function absoluteMusicUrl(src: string): string | null {
  const trimmed = src.trim();
  if (!trimmed) return null;
  const direct = resolveDirectMediaAudioUrl(trimmed);
  if (typeof window === "undefined") return direct;
  try {
    return new URL(direct, window.location.href).href;
  } catch {
    return direct;
  }
}

/** 播放时在后台预拉下一首（音频走 `<audio preload="metadata">` 预热分片头，分析 JSON 走同源 prefetch） */
export function prefetchMusicTrackSrc(src: string | null | undefined): void {
  if (typeof window === "undefined") return;
  const href = absoluteMusicUrl(src ?? "");
  if (!href || prefetchedMusicUrls.has(href)) return;
  prefetchedMusicUrls.add(href);

  const isAudio = /\.(mp3|m4a|aac|ogg|wav)(\?|$)/i.test(href);

  if (isAudio) {
    /**
     * 音乐单曲体积达 20–30MB，使用离屏 `<audio preload="metadata">` 仅预热 TLS 连接与首段 Range 帧头，
     * 既写入 `<audio>` 真实使用的媒体分片缓存分区，又避免 `no-cors fetch` 一次性拉满整首大文件抢占带宽。
     */
    warmAudioMetadata(href);
    return;
  }

  try {
    const link = document.createElement("link");
    link.rel = "prefetch";
    link.href = href;
    link.as = "fetch";
    document.head.appendChild(link);
  } catch {
    /* ignore */
  }

  void fetch(href, { cache: "force-cache", credentials: "same-origin" }).catch(() => {});
}

export function prefetchMusicTrackBundle(args: {
  src: string | null | undefined;
  analysisSrc?: string | null;
}): void {
  prefetchMusicTrackSrc(args.src);
  if (args.analysisSrc?.trim()) prefetchMusicTrackSrc(args.analysisSrc);
}
