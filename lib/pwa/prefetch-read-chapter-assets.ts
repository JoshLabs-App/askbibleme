import { getNextScriptureChapter } from "@/lib/bible/next-scripture-chapter";
import {
  resolveChapterAudioPlayableSrc,
  translationSupportsChapterAudio,
} from "@/lib/bible/read-chapter-audio";
import { translationUsesWebChapterAudio } from "@/lib/bible/web-chapter-audio";
import { fetchChapterVerseTimings } from "@/lib/bible/cuv-chapter-verse-timings";
import { isCuvChapterAudioVoiceId, type CuvChapterAudioVoiceId } from "@/lib/bible/cuv-chapter-audio-voices";

const PARCHMENT_ASSETS = [
  "/read/parchment-scroll-bg-wide.webp",
  "/read/parchment-scroll-bg.webp",
] as const;

function prefetchImageUrl(url: string): void {
  if (!url.trim() || typeof Image === "undefined") return;
  try {
    const img = new Image();
    img.decoding = "async";
    img.src = url;
  } catch {
    /* ignore */
  }
}

function prefetchUrl(url: string, signal?: AbortSignal): void {
  if (!url.trim() || signal?.aborted) return;
  try {
    // 预取失败（离线、被重定向到别的域、文件还没有）不该冒成「未处理的 Promise 报错」；
    // 外面的 try/catch 只接得住同步异常，接不住 fetch 返回的 Promise。
    void fetch(url, {
      mode: "same-origin",
      credentials: "same-origin",
      cache: "default",
      signal,
    }).catch(() => {});
  } catch {
    /* ignore */
  }
}

/**
 * 空闲时预取下一章静态资源（ verse-timings、章音频、羊皮背景），供 SW runtime 缓存。
 */
export function prefetchNextReadChapterAssetsIdle(opts: {
  bookId: string;
  bookName: string;
  chapter: number;
  translationId: string;
  voiceId: string;
}): () => void {
  const next = getNextScriptureChapter(opts.bookId, opts.chapter);
  if (!next) return () => undefined;
  const voice: CuvChapterAudioVoiceId | null = isCuvChapterAudioVoiceId(opts.voiceId)
    ? opts.voiceId
    : null;

  let cancelled = false;
  let idleId: number | null = null;
  let timeoutId: number | null = null;
  const controller = typeof AbortController !== "undefined" ? new AbortController() : null;

  const cancel = () => {
    if (cancelled) return;
    cancelled = true;
    if (typeof window !== "undefined") {
      if (idleId !== null && typeof window.cancelIdleCallback === "function") {
        window.cancelIdleCallback(idleId);
      }
      if (timeoutId !== null) {
        window.clearTimeout(timeoutId);
      }
      window.removeEventListener("pagehide", cancel);
      window.removeEventListener("beforeunload", cancel);
    }
    idleId = null;
    timeoutId = null;
    controller?.abort();
  };

  if (typeof window !== "undefined") {
    window.addEventListener("pagehide", cancel, { once: true });
    window.addEventListener("beforeunload", cancel, { once: true });
  }

  const run = () => {
    if (cancelled || (typeof document !== "undefined" && document.visibilityState === "hidden")) {
      return;
    }
    for (const u of PARCHMENT_ASSETS) prefetchImageUrl(u);
    if (!translationSupportsChapterAudio(opts.translationId)) return;
    if (!translationUsesWebChapterAudio(opts.translationId) && !voice) return;
    void (async () => {
      try {
        await fetchChapterVerseTimings(
          opts.translationId,
          voice ?? "mandarin",
          next.bookId,
          next.chapter,
        );
        if (cancelled) return;
        const r = await resolveChapterAudioPlayableSrc({
          translationId: opts.translationId,
          bookName: opts.bookName,
          bookId: next.bookId,
          chapter: next.chapter,
          voiceId: voice ?? "mandarin",
        });
        if (cancelled) return;
        if (r.ok && r.src) prefetchUrl(r.src, controller?.signal);
      } catch {
        /* ignore */
      }
    })();
  };

  if (typeof window !== "undefined" && typeof window.requestIdleCallback === "function") {
    idleId = window.requestIdleCallback(() => run(), { timeout: 4000 });
  } else if (typeof window !== "undefined") {
    timeoutId = window.setTimeout(run, 800);
  }

  return cancel;
}
