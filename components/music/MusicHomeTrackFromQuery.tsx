"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";
import type { AudioTrack } from "@/lib/music-companion/types";

export function MusicHomeTrackFromQuery({
  tracksWithSrc,
  bumpUserSkip,
  setTrackPoolIdx,
}: {
  tracksWithSrc: AudioTrack[];
  bumpUserSkip: () => void;
  setTrackPoolIdx: (n: number) => void;
}) {
  const sp = useSearchParams();
  const appliedTrackRef = useRef<string | null>(null);
  useEffect(() => {
    const tid = sp.get("track")?.trim();
    if (!tid || appliedTrackRef.current === tid) return;
    const idx = tracksWithSrc.findIndex((t) => t.id === tid);
    if (idx < 0) return;
    appliedTrackRef.current = tid;
    bumpUserSkip();
    setTrackPoolIdx(idx);
  }, [sp, tracksWithSrc, bumpUserSkip, setTrackPoolIdx]);
  return null;
}
