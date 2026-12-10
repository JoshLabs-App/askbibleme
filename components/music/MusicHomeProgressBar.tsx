"use client";

import { useCallback, useRef, useState } from "react";

type Props = {
  progress: number;
  disabled?: boolean;
  ariaLabel: string;
  onSeekStart?: () => void;
  onSeekPreview?: (ratio: number) => void;
  onSeekRatio: (ratio: number) => void;
};

/** 苹果原生音乐进度条：28px 触控带 + 圆角轨道 + 圆形滑块圆点 */
export function MusicHomeProgressBar({
  progress,
  disabled = false,
  ariaLabel,
  onSeekStart,
  onSeekPreview,
  onSeekRatio,
}: Props) {
  const trackRef = useRef<HTMLButtonElement>(null);
  const draggingRef = useRef(false);
  const [dragging, setDragging] = useState(false);

  const ratioAt = useCallback((clientX: number) => {
    const el = trackRef.current;
    if (!el) return 0;
    const r = el.getBoundingClientRect();
    if (r.width <= 0) return 0;
    return Math.max(0, Math.min(1, (clientX - r.left) / r.width));
  }, []);

  const finishSeek = useCallback(
    (clientX: number) => {
      if (disabled) return;
      const ratio = ratioAt(clientX);
      draggingRef.current = false;
      setDragging(false);
      onSeekRatio(ratio);
    },
    [disabled, onSeekRatio, ratioAt],
  );

  const clampedPct = Math.max(0, Math.min(100, progress * 100));

  return (
    <button
      ref={trackRef}
      type="button"
      className={["music-home-progress", dragging ? "music-home-progress--dragging" : ""]
        .filter(Boolean)
        .join(" ")}
      disabled={disabled}
      aria-label={ariaLabel}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(clampedPct)}
      onClick={(e) => {
        if (draggingRef.current) return;
        onSeekRatio(ratioAt(e.clientX));
      }}
      onPointerDown={(e) => {
        if (disabled) return;
        draggingRef.current = true;
        setDragging(true);
        onSeekStart?.();
        onSeekPreview?.(ratioAt(e.clientX));
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        if (disabled || !draggingRef.current) return;
        onSeekPreview?.(ratioAt(e.clientX));
      }}
      onPointerUp={(e) => {
        if (!draggingRef.current) return;
        finishSeek(e.clientX);
        e.currentTarget.releasePointerCapture(e.pointerId);
      }}
      onPointerCancel={() => {
        draggingRef.current = false;
        setDragging(false);
      }}
    >
      <span className="music-home-progress-track">
        <span className="music-home-progress-fill" style={{ width: `${clampedPct}%` }} />
        {!disabled ? (
          <span className="music-home-progress-thumb" style={{ left: `${clampedPct}%` }} />
        ) : null}
      </span>
    </button>
  );
}
