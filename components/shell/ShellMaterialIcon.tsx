"use client";

import type { CSSProperties } from "react";
import { SHELL_ICON_TEXT_SHADOW } from "@/lib/shell/shell-chrome-icons";
import { useResolvedGlyph } from "./use-lazy-extra-glyph";

type ShellMaterialIconName = string;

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
  const { path: materialPath, sfFallback } = useResolvedGlyph(name, "mat");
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
      ) : sfFallback ? (
        sfFallback(name, size, "currentColor")
      ) : (
        <svg width={size} height={size} viewBox="0 0 24 24" className="block" aria-hidden="true" />
      )}
    </span>
  );
}
