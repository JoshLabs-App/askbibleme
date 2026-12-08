import path from "node:path";
import type { MetadataRoute } from "next";
import staticBrandingData from "@/data/branding.json";
import generatedBrandingAssets from "@/lib/generated/branding-assets.json";
import { ASKBIBLE_HOME_ICON_NAME_ZH, getAskBibleBrandName } from "@/lib/askbible-product-name";
import type { BrandColors, BrandPresetId, SiteBrandingState } from "@/lib/site-branding-colors";
import {
  BRAND_PRESET_ORDER,
  coerceBrandPresetId,
  DEFAULT_BRAND_COLORS,
  isValidHex6,
  normalizeBrandColors,
} from "@/lib/site-branding-colors";
import { WEB_APP_HOME_PATH } from "@/lib/web-app-home-path";

export type { SiteBrandingState } from "@/lib/site-branding-colors";

const cwd = process.cwd();

const VALID_PRESET: Set<BrandPresetId> = new Set([...BRAND_PRESET_ORDER, "custom"]);

function coercePreset(id: unknown): BrandPresetId {
  const coerced = coerceBrandPresetId(id);
  return coerced === "custom" || VALID_PRESET.has(coerced) ? coerced : "parchment";
}

function coerceLogoKind(v: unknown): "svg" | "raster" {
  return v === "svg" ? "svg" : "raster";
}

async function readBrandingState(): Promise<SiteBrandingState | null> {
  try {
    const j = staticBrandingData as Partial<SiteBrandingState>;
    if (!j || typeof j.updatedAt !== "string" || typeof j.originalName !== "string") return null;
    const base: SiteBrandingState = {
      updatedAt: j.updatedAt,
      originalName: j.originalName,
      logoKind: coerceLogoKind(j.logoKind),
      presetId: coercePreset(j.presetId),
      colors: normalizeBrandColors(j.colors),
    };
    if (typeof j.appIconsUpdatedAt === "string" && j.appIconsUpdatedAt.trim()) {
      base.appIconsUpdatedAt = j.appIconsUpdatedAt.trim();
    }
    if (typeof j.appIconOriginalName === "string" && j.appIconOriginalName.trim()) {
      base.appIconOriginalName = j.appIconOriginalName.trim();
    }
    if (typeof j.logoBackground === "string" && isValidHex6(j.logoBackground)) {
      base.logoBackground = j.logoBackground.trim().toUpperCase();
    }
    if (typeof j.logoTextAccent === "string" && isValidHex6(j.logoTextAccent)) {
      base.logoTextAccent = j.logoTextAccent.trim().toUpperCase();
    }
    return base;
  } catch {
    return null;
  }
}

/** 无 branding.json 时使用默认色；有文件则合并校验。 */
export async function getResolvedBrandColors(): Promise<BrandColors> {
  const st = await readBrandingState();
  if (!st) return DEFAULT_BRAND_COLORS;
  return normalizeBrandColors(st.colors);
}

/** 顶栏 LOGO 方块底色；未单独保存时与品牌 `canvas` 一致。 */
export async function getResolvedLogoBackground(): Promise<string> {
  const st = await readBrandingState();
  const colors = await getResolvedBrandColors();
  if (st?.logoBackground && isValidHex6(st.logoBackground)) {
    return st.logoBackground.trim().toUpperCase();
  }
  return colors.canvas;
}

export async function brandingAssetsExist(): Promise<boolean> {
  return Boolean(generatedBrandingAssets?.iconsExist);
}

function buildManifestIcons(useBranding: boolean): MetadataRoute.Manifest["icons"] {
  const base = useBranding ? "/branding" : "/icons";
  return [
    {
      src: `${base}/icon-192.png`,
      sizes: "192x192",
      type: "image/png",
      purpose: "any",
    },
    {
      src: `${base}/icon-512.png`,
      sizes: "512x512",
      type: "image/png",
      purpose: "any",
    },
    {
      src: `${base}/icon-512.png`,
      sizes: "512x512",
      type: "image/png",
      purpose: "maskable",
    },
  ];
}

export async function buildManifestBody(): Promise<MetadataRoute.Manifest> {
  const useBranding = await brandingAssetsExist();
  const colors = await getResolvedBrandColors();
  const canvas = colors.canvas;
  return {
    id: "/",
    scope: "/",
    name: getAskBibleBrandName("zh-CN"),
    short_name: ASKBIBLE_HOME_ICON_NAME_ZH,
    description: "安静回到经文的入口 — 正在成型。",
    /** 根路径是官网；装到主屏的应用直接开网页版。`id` / `scope` 不能动，否则已装的会被当成另一个应用。 */
    start_url: WEB_APP_HOME_PATH,
    /** `fullscreen` 会隐藏 Android 状态栏（含系统时间）；`standalone` 与 iOS 主屏「半透明顶栏」观感更接近 */
    display: "standalone",
    display_override: ["standalone", "minimal-ui", "fullscreen"],
    background_color: canvas,
    theme_color: canvas,
    lang: "zh-CN",
    icons: buildManifestIcons(useBranding),
  };
}
