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
    <>
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 z-20 h-44 bg-gradient-to-b from-ab-paper-50/[0.94] via-ab-paper-50/[0.78] to-transparent dark:from-ab-bark-850/[0.9] dark:via-ab-bark-850/[0.68] dark:to-transparent"
      />
      <div
        className="pointer-events-none fixed inset-x-4 z-30 flex justify-center"
        style={{ top: `calc(var(--askbible-safe-top, env(safe-area-inset-top, 0px)) + ${topPx}px)` }}
      >
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
          className={[
            "pointer-events-auto block w-full max-w-[560px] border-0 bg-transparent px-1 py-0.5 text-left font-serif text-[15px] font-medium leading-[1.65] text-[var(--ab-c-bark-800)] dark:text-[var(--ab-c-cream-100)]",
            expanded ? "whitespace-normal" : "line-clamp-3",
          ].join(" ")}
        >
          <span className="mr-1.5 text-[11.5px] font-bold text-[var(--ab-c-amber-800)] dark:text-[var(--ab-c-amber-300)]">{now.verse}</span>
          {now.verseText}
        </button>
      </div>
    </>
  );
}
