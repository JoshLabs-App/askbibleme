"use client";

import type { CSSProperties } from "react";
import { MATERIAL_ORIGINAL_GLYPH_PATHS, MDI_ORIGINAL_GLYPH_PATHS } from "./original-icon-glyphs";
import { renderSfVectorGlyph } from "./sf-vector-glyphs";

export type ShellMaterialCommunityIconName = string;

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
  const key = name.trim();
  const mdiPath =
    MDI_ORIGINAL_GLYPH_PATHS[key.replace(/_/g, "-")] ?? MATERIAL_ORIGINAL_GLYPH_PATHS[key.replace(/-/g, "_")];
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
