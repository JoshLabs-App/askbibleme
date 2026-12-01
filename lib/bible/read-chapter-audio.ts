import {
  resolveCuvChapterAudioPlayableSrc,
  resolveCuvChapterAudioPlayableSrcSync,
  translationSupportsCuvChapterAudio,
} from "@/lib/bible/cuv-chapter-audio";
import type { CuvChapterAudioVoiceId } from "@/lib/bible/cuv-chapter-audio-voices";
import {
  resolveYouVersionChapterAudioPlayableSrc,
  translationHasVerifiedYouVersionChapterAudio,
} from "@/lib/bible/youversion-chapter-audio";
import {
  buildExternalWebChapterAudioUrl,
  resolveWebChapterAudioPlayableSrc,
  translationUsesWebChapterAudio,
} from "@/lib/bible/web-chapter-audio";
import {
  resolveEsvChapterAudioPlayableSrc,
  translationUsesEsvChapterAudio,
} from "@/lib/bible/esv-chapter-audio";

export function translationSupportsChapterAudio(translationId: string): boolean {
  return (
    translationSupportsCuvChapterAudio(translationId) ||
    translationUsesWebChapterAudio(translationId) ||
    translationUsesEsvChapterAudio(translationId) ||
    translationHasVerifiedYouVersionChapterAudio(translationId)
  );
}

/**
 * 同步解析直连音源（和合本普通话 / WEB / KJV / BLM-ES），供点击播放时在用户手势同步帧内
 * 立即设置 `<audio src>` 并 `play()`，避免等待异步 Promise 微任务与网络接口而拖慢首响。
 * 需要走代理的译本（如 ESV / 潮州话）返回 `null`，回退异步 `resolveChapterAudioPlayableSrc`。
 */
export function resolveChapterAudioPlayableSrcSync(args: {
  translationId: string;
  bookId: string;
  chapter: number;
  voiceId?: CuvChapterAudioVoiceId;
}): { ok: true; src: string } | { ok: false } | null {
  if (translationUsesWebChapterAudio(args.translationId)) {
    const src = buildExternalWebChapterAudioUrl(args.bookId, args.chapter, args.translationId);
    return src ? { ok: true, src } : { ok: false };
  }
  if (
    translationUsesEsvChapterAudio(args.translationId) ||
    translationHasVerifiedYouVersionChapterAudio(args.translationId)
  ) {
    return null;
  }
  if (translationSupportsCuvChapterAudio(args.translationId)) {
    return resolveCuvChapterAudioPlayableSrcSync({
      bookId: args.bookId,
      chapter: args.chapter,
      voiceId: args.voiceId,
    });
  }
  return { ok: false };
}

export async function resolveChapterAudioPlayableSrc(args: {
  translationId: string;
  bookName: string;
  bookId: string;
  chapter: number;
  voiceId?: CuvChapterAudioVoiceId;
}): Promise<{ ok: true; src: string } | { ok: false }> {
  if (translationUsesWebChapterAudio(args.translationId)) {
    return resolveWebChapterAudioPlayableSrc({
      bookId: args.bookId,
      chapter: args.chapter,
      translationId: args.translationId,
    });
  }
  if (translationUsesEsvChapterAudio(args.translationId)) {
    return resolveEsvChapterAudioPlayableSrc({
      bookId: args.bookId,
      chapter: args.chapter,
    });
  }
  if (translationHasVerifiedYouVersionChapterAudio(args.translationId)) {
    return resolveYouVersionChapterAudioPlayableSrc({
      translationId: args.translationId,
      bookId: args.bookId,
      chapter: args.chapter,
    });
  }
  if (translationSupportsCuvChapterAudio(args.translationId)) {
    return resolveCuvChapterAudioPlayableSrc({
      bookName: args.bookName,
      bookId: args.bookId,
      chapter: args.chapter,
      voiceId: args.voiceId,
    });
  }
  return { ok: false };
}
