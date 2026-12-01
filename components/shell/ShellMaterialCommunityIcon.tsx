"use client";

import type { CSSProperties } from "react";
import { renderSfVectorGlyph } from "./sf-vector-glyphs";

export type ShellMaterialCommunityIconName = string;

type Props = {
  name: ShellMaterialCommunityIconName;
  size: number;
  color?: string;
  className?: string;
  style?: CSSProperties;
};

/** 苹果 SF Symbols 风格内联单色矢量图标（零 MDI Webfont、0ms 离线直绘） */
export function ShellMaterialCommunityIcon({
  name,
  size,
  color = "currentColor",
  className = "",
  style,
}: Props) {
  return renderSfVectorGlyph(name, size, color, className, style);
}
