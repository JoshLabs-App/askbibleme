"use client";

import type { CSSProperties } from "react";
import { MDI_ORIGINAL_GLYPH_PATHS } from "./mdi-original-glyphs";
import { renderSfVectorGlyph } from "./sf-vector-glyphs";

export type ShellMaterialCommunityIconName = string;

type Props = {
  name: ShellMaterialCommunityIconName;
  size: number;
  color?: string;
  className?: string;
  style?: CSSProperties;
};

/** 内联单色矢量图标（零 MDI Webfont、0ms 离线直绘）：有原版 MDI 路径的（探索入口）用原版造型，其余走 SF 风格 */
export function ShellMaterialCommunityIcon({
  name,
  size,
  color = "currentColor",
  className = "",
  style,
}: Props) {
  const mdiPath = MDI_ORIGINAL_GLYPH_PATHS[name];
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
  return renderSfVectorGlyph(name, size, color, className, style);
}
