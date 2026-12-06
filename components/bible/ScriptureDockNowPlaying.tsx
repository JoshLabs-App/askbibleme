"use client";

import { useLocale } from "@/components/i18n/LocaleProvider";
import { useReadBibleTranslationSettings } from "@/components/bible/ReadBibleTypographyProvider";
import { useShellScriptureNowPlaying } from "@/hooks/useShellScriptureNowPlaying";
import { scriptureBooks } from "@/lib/bible/scripture-books";

/**
 * 统一播放坞顶行：「书卷 章 · 第 N 节」。各页面同一个样子；地图页的经文字幕另在地图顶部（ScriptureMapCaption），
 * 不放进播放坞，切页面播放坞不变形。
 */
export function ScriptureDockNowPlaying({ dirty = false }: { dirty?: boolean }) {
  const { locale } = useLocale();
  const { chapterAudioTranslationId } = useReadBibleTranslationSettings();
  const now = useShellScriptureNowPlaying({ translationId: chapterAudioTranslationId, needText: false });
  if (!now) return null;

  const en = locale === "en";
  const book = scriptureBooks.find((b) => b.bookId === now.bookId);
  const bookLabel = en ? now.bookId : (book?.bookName ?? now.bookId);
  const verseLabel = now.verse == null ? "" : en ? ` · v${now.verse}` : ` · 第 ${now.verse} 节`;

  return (
    <div className="px-1 pb-1">
      <p className="m-0 truncate text-[13px] font-semibold leading-snug text-[var(--ab-c-bark-800)]">
        {bookLabel} {now.chapter}
        <span className="font-medium text-[var(--ab-ink-secondary)]">{verseLabel}</span>
        {dirty ? <span className="read-scripture-dock__dirty" aria-hidden /> : null}
      </p>
    </div>
  );
}
