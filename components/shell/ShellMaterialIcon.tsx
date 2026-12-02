"use client";

import type { CSSProperties } from "react";
import { SHELL_ICON_TEXT_SHADOW } from "@/lib/shell/shell-chrome-icons";
import { MATERIAL_ORIGINAL_GLYPH_PATHS, MDI_ORIGINAL_GLYPH_PATHS } from "./original-icon-glyphs";
import { renderSfVectorGlyph } from "./sf-vector-glyphs";

export type ShellMaterialIconName = string;

type Props = {
  name: ShellMaterialIconName;
  size: number;
  color?: string;
  className?: string;
  style?: CSSProperties;
  /** 壳层视频上角标/底栏：与 App `shellIconTextShadow` 一致 */
  legibilityShadow?: boolean;
};

/** 原版 Google Material Icons 造型的内联单色矢量（original-icon-glyphs，零图标字体）；未收录的回落 SF 风格 */
export function ShellMaterialIcon({
  name,
  size,
  color = "currentColor",
  className = "",
  style,
  legibilityShadow = false,
}: Props) {
  const key = name.trim();
  const materialPath =
    MATERIAL_ORIGINAL_GLYPH_PATHS[key.replace(/-/g, "_")] ?? MDI_ORIGINAL_GLYPH_PATHS[key.replace(/_/g, "-")];
  return (
    <span
      className={`shell-material-icon inline-flex select-none items-center justify-center ${className}`}
      style={{
        width: size,
        height: size,
        color,
        textShadow: legibilityShadow ? SHELL_ICON_TEXT_SHADOW : undefined,
        ...style,
      }}
      aria-hidden
    >
      {materialPath ? (
        <svg width={size} height={size} viewBox="0 0 24 24" className="block" aria-hidden="true">
          <path d={materialPath} fill="currentColor" />
        </svg>
      ) : (
        renderSfVectorGlyph(name, size, "currentColor")
      )}
    </span>
  );
}
