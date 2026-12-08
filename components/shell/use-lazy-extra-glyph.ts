"use client";

import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { MATERIAL_ORIGINAL_GLYPH_PATHS, MDI_ORIGINAL_GLYPH_PATHS } from "./original-icon-glyphs";

type ExtraGlyphTables = {
  mdi: Record<string, string>;
  mat: Record<string, string>;
};

type SfRenderer = (
  rawName: string,
  size: number,
  color?: string,
  className?: string,
  style?: CSSProperties,
) => ReactNode;

let extraCache: ExtraGlyphTables | null = null;
let extraPromise: Promise<ExtraGlyphTables> | null = null;
let sfCache: SfRenderer | null = null;
let sfPromise: Promise<SfRenderer> | null = null;

function loadExtraGlyphs(): Promise<ExtraGlyphTables> {
  extraPromise ??= import("./original-icon-glyphs-extra").then((mod) => {
    extraCache = {
      mdi: mod.MDI_EXTRA_GLYPH_PATHS,
      mat: mod.MATERIAL_EXTRA_GLYPH_PATHS,
    };
    return extraCache;
  });
  return extraPromise;
}

function loadSfFallback(): Promise<SfRenderer> {
  sfPromise ??= import("./sf-vector-glyphs").then((mod) => {
    sfCache = mod.renderSfVectorGlyph;
    return sfCache;
  });
  return sfPromise;
}

export function lookupGlyphPathSync(key: string, prefer: "mdi" | "mat"): string | undefined {
  const kDash = key.replace(/_/g, "-");
  const kUnder = key.replace(/-/g, "_");
  if (prefer === "mdi") {
    return (
      MDI_ORIGINAL_GLYPH_PATHS[kDash] ??
      MATERIAL_ORIGINAL_GLYPH_PATHS[kUnder] ??
      extraCache?.mdi[kDash] ??
      extraCache?.mat[kUnder]
    );
  }
  return (
    MATERIAL_ORIGINAL_GLYPH_PATHS[kUnder] ??
    MDI_ORIGINAL_GLYPH_PATHS[kDash] ??
    extraCache?.mat[kUnder] ??
    extraCache?.mdi[kDash]
  );
}

/**
 * 同步查核心表；未命中时异步拉取低频扩展表，仍未命中再懒加载 SF 风格回落。
 */
export function useResolvedGlyph(
  rawName: string,
  prefer: "mdi" | "mat",
): { path: string | undefined; sfFallback: SfRenderer | null } {
  const key = rawName.trim();
  const path = lookupGlyphPathSync(key, prefer);
  const [, setTick] = useState(0);

  useEffect(() => {
    if (path) return;
    let alive = true;
    void loadExtraGlyphs().then((tables) => {
      if (!alive) return;
      const kDash = key.replace(/_/g, "-");
      const kUnder = key.replace(/-/g, "_");
      const hit = prefer === "mdi"
        ? (tables.mdi[kDash] ?? tables.mat[kUnder])
        : (tables.mat[kUnder] ?? tables.mdi[kDash]);
      if (hit) {
        setTick((n) => n + 1);
        return;
      }
      void loadSfFallback().then(() => {
        if (alive) setTick((n) => n + 1);
      });
    });
    return () => {
      alive = false;
    };
  }, [key, path, prefer]);

  return { path, sfFallback: path ? null : sfCache };
}
