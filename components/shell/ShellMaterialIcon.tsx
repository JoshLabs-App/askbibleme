"use client";

import type { CSSProperties } from "react";
import { SHELL_ICON_TEXT_SHADOW } from "@/lib/shell/shell-chrome-icons";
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

/** 苹果 SF Symbols 风格内联单色矢量图标（零外部图标字体、0ms 离线直绘） */
export function ShellMaterialIcon({
  name,
  size,
  color = "currentColor",
  className = "",
  style,
  legibilityShadow = false,
}: Props) {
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
      {renderSfVectorGlyph(name, size, "currentColor")}
    </span>
  );
}
