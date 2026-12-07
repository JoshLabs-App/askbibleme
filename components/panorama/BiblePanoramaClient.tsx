"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { KandaoMapStage } from "@/components/panorama/KandaoMapStage";
import { readLastReadPosition } from "@/lib/read/read-last-position";

function resolveInitialTarget(): {
  bookId: string;
  chapter: number;
  defaultTab: "journey" | "read";
  shouldRedirectStory: boolean;
} {
  if (typeof window !== "undefined") {
    const sp = new URLSearchParams(window.location.search);
    const view = sp.get("view");
    if (view === "story" || view === "panorama") {
      return { bookId: "GEN", chapter: 1, defaultTab: "journey", shouldRedirectStory: true };
    }
    const qBook = sp.get("book");
    const qCh = Number(sp.get("ch") || "1");
    if (qBook) {
      return {
        bookId: qBook.trim().toUpperCase(),
        chapter: Number.isFinite(qCh) && qCh > 0 ? Math.floor(qCh) : 1,
        defaultTab: "read",
        shouldRedirectStory: false,
      };
    }
  }
  const last = readLastReadPosition();
  if (last) {
    return { bookId: last.bookId, chapter: last.chapter, defaultTab: "journey", shouldRedirectStory: false };
  }
  return { bookId: "GEN", chapter: 1, defaultTab: "journey", shouldRedirectStory: false };
}

/**
 * 专属「地图页」（第二栏 `/panorama`）：
 * 与「看到 · 圣经世界」（kd.askbible.me）默认首页 100% 同页同源——默认进入 SeamlessAtlasView「路线」总览页，
 * 俯瞰整片圣地山河与书卷路线，点「开始第 N 章」进入听读；当带显式 ?book= 深链或统一播放坞正在播经时自动进入对应章节舞台。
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
      defaultTab={initialResolved.defaultTab}
      bookId={initialResolved.bookId}
      chapter={initialResolved.chapter}
      refSource="askbible-panorama"
    />
  );
}
