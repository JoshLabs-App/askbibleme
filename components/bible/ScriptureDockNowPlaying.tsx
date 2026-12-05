"use client";

import { useState } from "react";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { useReadBibleTranslationSettings } from "@/components/bible/ReadBibleTypographyProvider";
import { useShellScriptureNowPlaying } from "@/hooks/useShellScriptureNowPlaying";
import { scriptureBooks } from "@/lib/bible/scripture-books";

/**
 * 统一播放坞顶行：「书卷 章 · 第 N 节」；地图页再多一行当前节经文字幕（点一下展开整节）。
 * 读经页正文已有跟读高亮，所以字幕只在 caption=true（地图）时出（D-320）。
 */
export function ScriptureDockNowPlaying({ caption, dirty = false }: { caption: boolean; dirty?: boolean }) {
  const { locale } = useLocale();
  const { chapterAudioTranslationId } = useReadBibleTranslationSettings();
  const now = useShellScriptureNowPlaying({ translationId: chapterAudioTranslationId, needText: caption });
  const [expanded, setExpanded] = useState(false);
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
      {caption && now.verseText ? (
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
          className={[
            "mt-0.5 block w-full text-left font-serif text-[13px] leading-[1.55] text-[var(--ab-c-bark-800)]",
            expanded ? "whitespace-normal" : "truncate",
          ].join(" ")}
        >
          <span className="mr-1 text-[11px] text-[var(--ab-c-umber-500)]">{now.verse}</span>
          {now.verseText}
        </button>
      ) : null}
    </div>
  );
}
