"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { KandaoMapStage } from "@/components/panorama/KandaoMapStage";
import { readLastReadPosition } from "@/lib/read/read-last-position";

function resolveInitialTarget(): { bookId: string; chapter: number; shouldRedirectStory: boolean } {
  if (typeof window !== "undefined") {
    const sp = new URLSearchParams(window.location.search);
    const view = sp.get("view");
    if (view === "story" || view === "panorama") {
      return { bookId: "GEN", chapter: 1, shouldRedirectStory: true };
    }
    const qBook = sp.get("book");
    const qCh = Number(sp.get("ch") || "1");
    if (qBook) {
      return {
        bookId: qBook.trim().toUpperCase(),
        chapter: Number.isFinite(qCh) && qCh > 0 ? Math.floor(qCh) : 1,
        shouldRedirectStory: false,
      };
    }
  }
  const last = readLastReadPosition();
  if (last) {
    return { bookId: last.bookId, chapter: last.chapter, shouldRedirectStory: false };
  }
  return { bookId: "GEN", chapter: 1, shouldRedirectStory: false };
}

/**
 * 专属「地图读经页」（第二栏 `/panorama`）：
 * 直接复用「看到 · 圣经世界」（kd.askbible.me）的 SeamlessAtlasView 读经页（`?seamless=1`），
 * 隐藏对方返回键与底栏，与 AskBible 底部导航无缝衔接，所有地图/分幕/选章/语音能力与看到端完全同步。
 */
export function BiblePanoramaClient() {
  const router = useRouter();
  const [initialResolved] = useState(resolveInitialTarget);

  useEffect(() => {
    if (initialResolved.shouldRedirectStory) {
      router.replace("/read?tab=panorama");
    }
  }, [initialResolved.shouldRedirectStory, router]);

  return (
    <KandaoMapStage
      fullScreen
      hideTopControls
      seamlessRead
      bookId={initialResolved.bookId}
      chapter={initialResolved.chapter}
      refSource="askbible-panorama"
    />
  );
}
