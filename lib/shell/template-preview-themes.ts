import type { CSSProperties } from "react";
import type { BrandColors } from "@/lib/site-branding-colors";
import { brandColorsToCssVars, DEFAULT_BRAND_COLORS } from "@/lib/site-branding-colors";

function parseHexRgb(hex: string): { r: number; g: number; b: number } | null {
  const h = hex.trim().replace(/^#/, "");
  if (h.length !== 6) return null;
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  if ([r, g, b].some((n) => Number.isNaN(n))) return null;
  return { r, g, b };
}

function mainFillRgbComponents(pageCanvasHex: string): { r: number; g: number; b: number } {
  const raw = parseHexRgb(pageCanvasHex) ?? parseHexRgb(DEFAULT_BRAND_COLORS.appDark)!;
  const lum = (raw.r * 299 + raw.g * 587 + raw.b * 114) / 1000;
  if (lum >= 130) {
    const t = 0.34;
    return {
      r: Math.round(raw.r + (255 - raw.r) * t),
      g: Math.round(raw.g + (255 - raw.g) * t),
      b: Math.round(raw.b + (255 - raw.b) * t),
    };
  }
  const t = 0.22;
  return {
    r: Math.round(raw.r * (1 - t)),
    g: Math.round(raw.g * (1 - t)),
    b: Math.round(raw.b * (1 - t)),
  };
}

/**
 * 壳模板页 `main` 铺色：在 JS 里把 `pageCanvas` 略向白/黑偏一点得到 `rgb()`，
 * 避免 `color-mix()` 在部分 WebView 失效；渐变叠在其上才有稳定对比。
 */
export function shellTemplateMainFillFromPageCanvas(pageCanvasHex: string): string {
  const f = mainFillRgbComponents(pageCanvasHex);
  return `rgb(${f.r},${f.g},${f.b})`;
}

function isLightPageCanvas(pageCanvasHex: string): boolean {
  const raw = parseHexRgb(pageCanvasHex) ?? parseHexRgb(DEFAULT_BRAND_COLORS.appDark)!;
  const lum = (raw.r * 299 + raw.g * 587 + raw.b * 114) / 1000;
  return lum >= 130;
}

/** 壳模板顶/底压边可视化调节；可调并存 `localStorage`（见 shell-template-chrome-tune-storage） */
export type ShellTemplateChromeTune = {
  topHeightRem: number;
  topHeightMinPx: number;
  bottomHeightRem: number;
  bottomHeightMinPx: number;
  /** 顶渐变：全不透明 `rgb(appDark)` 占高度比例的上限位置（%） */
  topSolidEndPct: number;
  /** 底渐变（to top）：靠底全实色占比例上限（%） */
  bottomSolidEndPct: number;
  topStop1Pct: number;
  topStop1Alpha: number;
  topStop2Pct: number;
  topStop2Alpha: number;
  bottomStop1Pct: number;
  bottomStop1Alpha: number;
  bottomStop2Pct: number;
  bottomStop2Alpha: number;
};

export const DEFAULT_SHELL_TEMPLATE_CHROME_TUNE: ShellTemplateChromeTune = {
  topHeightRem: 5.25,
  topHeightMinPx: 88,
  bottomHeightRem: 13,
  bottomHeightMinPx: 200,
  topSolidEndPct: 2,
  bottomSolidEndPct: 5,
  topStop1Pct: 26,
  topStop1Alpha: 0.42,
  topStop2Pct: 58,
  topStop2Alpha: 0.14,
  bottomStop1Pct: 30,
  bottomStop1Alpha: 0.38,
  bottomStop2Pct: 58,
  bottomStop2Alpha: 0.12,
};

function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

export function clampShellTemplateChromeTune(t: ShellTemplateChromeTune): ShellTemplateChromeTune {
  const topSolidEndPct = clamp(t.topSolidEndPct, 0.25, 22);
  const topStop1Pct = clamp(t.topStop1Pct, topSolidEndPct + 0.5, 94);
  const topStop2Pct = clamp(t.topStop2Pct, topStop1Pct + 0.5, 99.5);
  const bottomSolidEndPct = clamp(t.bottomSolidEndPct, 0.25, 24);
  const bottomStop1Pct = clamp(t.bottomStop1Pct, bottomSolidEndPct + 0.5, 94);
  const bottomStop2Pct = clamp(t.bottomStop2Pct, bottomStop1Pct + 0.5, 99.5);
  return {
    topHeightRem: clamp(t.topHeightRem, 2, 18),
    topHeightMinPx: Math.round(clamp(t.topHeightMinPx, 48, 200)),
    bottomHeightRem: clamp(t.bottomHeightRem, 4, 28),
    bottomHeightMinPx: Math.round(clamp(t.bottomHeightMinPx, 120, 360)),
    topSolidEndPct,
    bottomSolidEndPct,
    topStop1Pct,
    topStop1Alpha: clamp(t.topStop1Alpha, 0, 1),
    topStop2Pct,
    topStop2Alpha: clamp(t.topStop2Alpha, 0, 1),
    bottomStop1Pct,
    bottomStop1Alpha: clamp(t.bottomStop1Alpha, 0, 1),
    bottomStop2Pct,
    bottomStop2Alpha: clamp(t.bottomStop2Alpha, 0, 1),
  };
}

/**
 * 壳模板页顶/底压边：单层 `appDark` → `transparent`；**tune** 控制高度与渐变节点。
 * 深壳时对半透明段 alpha 乘 **0.52**，避免过重。
 */
export function shellTemplateChromeScrimBackgrounds(
  appLightHex: string,
  appDarkHex: string,
  tune: ShellTemplateChromeTune = DEFAULT_SHELL_TEMPLATE_CHROME_TUNE,
): {
  fillBackgroundColor: string;
  topBackground: string;
  bottomBackground: string;
} {
  const d = clampShellTemplateChromeTune(tune);
  const dockRgb = parseHexRgb(appDarkHex) ?? parseHexRgb(DEFAULT_BRAND_COLORS.appDark)!;
  const { r, g, b } = dockRgb;
  const f = mainFillRgbComponents(appLightHex);
  const fillStr = `rgb(${f.r},${f.g},${f.b})`;
  const light = isLightPageCanvas(appLightHex);
  const aMul = light ? 1 : 0.52;
  const a1t = Math.round(d.topStop1Alpha * aMul * 1000) / 1000;
  const a2t = Math.round(d.topStop2Alpha * aMul * 1000) / 1000;
  const a1b = Math.round(d.bottomStop1Alpha * aMul * 1000) / 1000;
  const a2b = Math.round(d.bottomStop2Alpha * aMul * 1000) / 1000;

  const topBackground = `linear-gradient(to bottom, rgb(${r},${g},${b}) 0%, rgb(${r},${g},${b}) ${d.topSolidEndPct}%, rgba(${r},${g},${b},${a1t}) ${d.topStop1Pct}%, rgba(${r},${g},${b},${a2t}) ${d.topStop2Pct}%, transparent 100%)`;

  const bottomBackground = `linear-gradient(to top, rgb(${r},${g},${b}) 0%, rgb(${r},${g},${b}) ${d.bottomSolidEndPct}%, rgba(${r},${g},${b},${a1b}) ${d.bottomStop1Pct}%, rgba(${r},${g},${b},${a2b}) ${d.bottomStop2Pct}%, transparent 100%)`;

  return { fillBackgroundColor: fillStr, topBackground, bottomBackground };
}

/** 顶压边层 `style`：全站与后台「壳层压边」同源，勿在页面手写渐变/高度。 */
export function shellChromeTopLayerStyle(
  chrome: ReturnType<typeof shellTemplateChromeScrimBackgrounds>,
  tune: ShellTemplateChromeTune,
): CSSProperties {
  return {
    background: chrome.topBackground,
    height: `${tune.topHeightRem}rem`,
    minHeight: tune.topHeightMinPx,
  };
}

/**
 * `(app-shell)` 主列浅色壳、`ShellTemplateChromeLayout`：`fixed` 底压边，与 `HomeBottomNav` 槽位对齐。
 */
export function shellChromeBottomLayerStyleForAppShellMain(
  chrome: ReturnType<typeof shellTemplateChromeScrimBackgrounds>,
  tune: ShellTemplateChromeTune,
): CSSProperties {
  return {
    background: chrome.bottomBackground,
    height: `${tune.bottomHeightRem}rem`,
    minHeight: tune.bottomHeightMinPx,
    bottom: "calc(var(--home-bottom-nav-slot, 70px) - 3px)",
    transform: "translateZ(0)",
  };
}

/** 自然首页视频舞台内：`absolute bottom-0`，无底栏偏移。 */
export function shellChromeBottomLayerStyleForNatureVideoStage(
  chrome: ReturnType<typeof shellTemplateChromeScrimBackgrounds>,
  tune: ShellTemplateChromeTune,
): CSSProperties {
  return {
    background: chrome.bottomBackground,
    height: `${tune.bottomHeightRem}rem`,
    minHeight: tune.bottomHeightMinPx,
  };
}

/** 壳主题色板：APP 只用羊皮纸这一套（其余 12 套预览主题随设计参考页一并删除，D-279）。 */
export type ShellTemplatePreviewThemeId = "parchmentShell";

export type ShellTemplatePreviewTheme = {
  id: ShellTemplatePreviewThemeId;
  /** 壳内浅色主区基准，与 `colors.appLight` 一致 */
  pageCanvas: string;
  colors: BrandColors;
};

export const SHELL_TEMPLATE_PREVIEW_THEMES: ShellTemplatePreviewTheme[] = [
  {
    id: "parchmentShell",
    pageCanvas: DEFAULT_BRAND_COLORS.canvas,
    colors: { ...DEFAULT_BRAND_COLORS },
  },
];

export function shellTemplatePreviewThemeById(id: ShellTemplatePreviewThemeId): ShellTemplatePreviewTheme {
  const found = SHELL_TEMPLATE_PREVIEW_THEMES.find((x) => x.id === id);
  return found ?? SHELL_TEMPLATE_PREVIEW_THEMES[0];
}

export function shellTemplatePreviewCssVars(theme: ShellTemplatePreviewTheme): Record<string, string> {
  return brandColorsToCssVars(theme.colors);
}

export function isShellTemplatePreviewThemeId(id: string): id is ShellTemplatePreviewThemeId {
  return SHELL_TEMPLATE_PREVIEW_THEMES.some((t) => t.id === id);
}
