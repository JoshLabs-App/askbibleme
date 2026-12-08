"use client";

import type { CSSProperties } from "react";
import { useResolvedGlyph } from "./use-lazy-extra-glyph";

type ShellMaterialCommunityIconName = string;

type Props = {
  name: ShellMaterialCommunityIconName;
  size: number;
  color?: string;
  className?: string;
  style?: CSSProperties;
};

/** 内联单色矢量图标（零 MDI Webfont、0ms 离线直绘）：原版 MDI 造型（original-icon-glyphs），未收录的回落 SF 风格 */
export function ShellMaterialCommunityIcon({
  name,
  size,
  color = "currentColor",
  className = "",
  style,
}: Props) {
  const { path: mdiPath, sfFallback } = useResolvedGlyph(name, "mdi");
  if (mdiPath) {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        className={`inline-block shrink-0 select-none ${className}`}
        style={{ color, ...style }}
        aria-hidden="true"
      >
        <path d={mdiPath} fill="currentColor" />
      </svg>
    );
  }
  if (sfFallback) {
    return sfFallback(name, size, color, className, style);
  }
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      className={`inline-block shrink-0 select-none ${className}`}
      style={{ color, ...style }}
      aria-hidden="true"
    />
  );
}
