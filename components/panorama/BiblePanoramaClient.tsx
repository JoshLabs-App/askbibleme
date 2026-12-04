"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { KandaoMapStage } from "@/components/panorama/KandaoMapStage";
import { readLastReadPosition } from "@/lib/read/read-last-position";

/**
 * 全屏「3D 圣经地图」主视图（原 `/panorama` 页面）：
 * 直接全屏让给 3D 圣地高程与历史实景地图，支持 `?book=GEN&ch=1` 定位；
 * 兼容旧入口 `?view=story` / `?view=panorama` 自动导向 `/read?tab=panorama`。
 */
export function BiblePanoramaClient() {
  const router = useRouter();
  const [target, setTarget] = useState<{ bookId: string; chapter: number }>({
    bookId: "GEN",
    chapter: 1,
  });

  useEffect(() => {
    if (typeof window !== "undefined") {
      const sp = new URLSearchParams(window.location.search);
      const view = sp.get("view");
      if (view === "story" || view === "panorama") {
        router.replace("/read?tab=panorama");
        return;
      }
      const qBook = sp.get("book");
      const qCh = Number(sp.get("ch") || "1");
      if (qBook) {
        setTarget({
          bookId: qBook,
          chapter: Number.isFinite(qCh) && qCh > 0 ? qCh : 1,
        });
        return;
      }
    }
    const last = readLastReadPosition();
    if (last) {
      setTarget({ bookId: last.bookId, chapter: last.chapter });
    }
  }, [router]);

  return (
    <KandaoMapStage
      fullScreen
      bookId={target.bookId}
      chapter={target.chapter}
      refSource="askbible-panorama"
    />
  );
}
