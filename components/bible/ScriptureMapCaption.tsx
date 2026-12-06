"use client";

import { useState } from "react";
import { useReadBibleTranslationSettings } from "@/components/bible/ReadBibleTypographyProvider";
import { useMusicShellPlayback } from "@/components/music/MusicShellPlaybackContext";
import { useDockCaptionPref } from "@/hooks/useDockCaptionPref";
import { useShellScriptureNowPlaying } from "@/hooks/useShellScriptureNowPlaying";

/**
 * 地图页顶部经文字幕：统一播放坞在播经时显示当前节（点一下展开整节）。
 * 独立于播放坞，播放坞各页面保持同一个样子（D-320 调整）。开关沿用播放坞设置里的「字幕」。
 */
export function ScriptureMapCaption({ topPx }: { topPx: number }) {
  const { chapterAudioTranslationId } = useReadBibleTranslationSettings();
  const { playing } = useMusicShellPlayback();
  const [captionOn] = useDockCaptionPref();
  const now = useShellScriptureNowPlaying({ translationId: chapterAudioTranslationId, needText: captionOn });
  const [expanded, setExpanded] = useState(false);
  if (!captionOn || !playing || !now?.verseText) return null;

  return (
    <div
      className="pointer-events-none fixed inset-x-3 z-30 flex justify-center"
      style={{ top: `calc(var(--askbible-safe-top, env(safe-area-inset-top, 0px)) + ${topPx}px)` }}
    >
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        aria-expanded={expanded}
        className={[
          "pointer-events-auto block w-full max-w-[560px] rounded-2xl border border-[var(--ab-c-tan-200)] bg-ab-paper-50/[0.94] px-3 py-2 text-left font-serif text-[14px] leading-[1.6] text-[var(--ab-c-bark-800)] shadow-sm dark:border-[var(--ab-c-bark-700)] dark:bg-ab-bark-800/[0.94] dark:text-[var(--ab-c-cream-100)]",
          expanded ? "whitespace-normal" : "line-clamp-2",
        ].join(" ")}
      >
        <span className="mr-1 text-[11px] text-[var(--ab-c-umber-500)]">{now.verse}</span>
        {now.verseText}
      </button>
    </div>
  );
}
