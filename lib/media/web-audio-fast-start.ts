import { endpointBase, rebaseMediaUrl } from "@/lib/endpoints";

const MAX_WARMED_URLS = 64;
const warmedAudioUrls = new Set<string>();

/**
 * 提取曲库相对路径或任意域名下的 `music/uploads/<filename>` 对象键（保留百分号编码）。
 * 与 iOS `MusicAudioSource.objectKey` / Android `MusicAudioSource.objectKey` 语义对齐。
 */
export function extractMusicUploadsKey(raw: string): string | null {
  const s = String(raw ?? "").trim();
  if (!s || s.startsWith("blob:") || s.startsWith("data:")) return null;

  let pathPart = s;
  const lower = s.toLowerCase();
  if (lower.startsWith("http://") || lower.startsWith("https://")) {
    try {
      const u = new URL(s);
      pathPart = u.pathname;
    } catch {
      return null;
    }
  } else {
    const qIdx = pathPart.search(/[?#]/);
    if (qIdx >= 0) pathPart = pathPart.slice(0, qIdx);
  }

  const cleaned = pathPart.replace(/^\/+/, "");
  if (/^music\/uploads\/[^/?#]+$/i.test(cleaned)) {
    return `music/uploads/${cleaned.slice("music/uploads/".length)}`;
  }
  const match = cleaned.match(/(music\/uploads\/[^/?#]+)$/i);
  return match ? `music/uploads/${match[1]!.slice("music/uploads/".length)}` : null;
}

/**
 * 将 `/music/uploads/*` 或旧 `r2.dev` 地址直接解析到当前最优 R2 媒体域（默认 `https://media.askbible.me`），
 * 省去 Web 端打主站 Worker 再 `307` 跳转的额外往返（实测减少 ~1.2s 首包等待）。
 */
export function resolveDirectMediaAudioUrl(
  raw: string,
  mediaBase: string = endpointBase("media"),
): string {
  const trimmed = String(raw ?? "").trim();
  if (!trimmed || trimmed.startsWith("blob:") || trimmed.startsWith("data:")) {
    return trimmed;
  }
  const musicKey = extractMusicUploadsKey(trimmed);
  if (musicKey) {
    return `${mediaBase.replace(/\/+$/, "")}/${musicKey}`;
  }
  return rebaseMediaUrl(trimmed, mediaBase);
}

/**
 * 判断两个音频地址是否指向同一条资源：
 * 兼容 `/music/uploads/x.mp3`、`https://askbible.me/music/uploads/x.mp3`、
 * `https://media.askbible.me/music/uploads/x.mp3` 与 `https://pub-*.r2.dev/music/uploads/x.mp3`。
 */
export function areMediaAudioUrlsEquivalent(a: string, b: string): boolean {
  const x = String(a ?? "").trim();
  const y = String(b ?? "").trim();
  if (!x || !y) return false;
  if (x === y) return true;

  const keyX = extractMusicUploadsKey(x);
  const keyY = extractMusicUploadsKey(y);
  if (keyX && keyY) return keyX === keyY;

  if (typeof window === "undefined") return false;
  try {
    return new URL(x, window.location.href).href === new URL(y, window.location.href).href;
  } catch {
    return false;
  }
}

/**
 * 使用离屏 `<audio preload="metadata">` 预热 DNS/TLS 握手与首段 Range 帧头（约 32–64KB）：
 * 1. 不受跨域 CORS 头缺失限制（如 `media.fhl.net` 无 CORS 头，`fetch(mode:"cors")` 会直接报错）；
 * 2. 直接写入浏览器 `<audio>` 媒体分片缓存区，避免 `no-cors fetch` 整首拉取 26MB 大文件且与 Range 缓存分区隔离。
 */
export function warmAudioMetadata(rawSrc: string | null | undefined): void {
  if (typeof window === "undefined" || typeof Audio === "undefined") return;
  const resolved = resolveDirectMediaAudioUrl(rawSrc ?? "");
  if (!resolved || warmedAudioUrls.has(resolved)) return;

  if (warmedAudioUrls.size >= MAX_WARMED_URLS) {
    const oldest = warmedAudioUrls.values().next().value;
    if (oldest) warmedAudioUrls.delete(oldest);
  }
  warmedAudioUrls.add(resolved);

  try {
    const probe = new Audio();
    probe.preload = "metadata";
    probe.muted = true;
    let cleaned = false;
    const cleanup = () => {
      if (cleaned) return;
      cleaned = true;
      clearTimeout(timer);
      probe.removeEventListener("loadedmetadata", cleanup);
      probe.removeEventListener("error", cleanup);
      try {
        probe.pause();
        probe.removeAttribute("src");
        probe.load();
      } catch {
        /* ignore */
      }
    };
    const timer = window.setTimeout(cleanup, 6000);
    probe.addEventListener("loadedmetadata", cleanup, { once: true });
    probe.addEventListener("error", cleanup, { once: true });
    probe.src = resolved;
    probe.load();
  } catch {
    /* ignore environments without HTMLMediaElement */
  }
}
