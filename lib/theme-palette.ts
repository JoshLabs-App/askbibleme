/**
 * AskBible.me 全站唯一系统色彩总表（Single Source of Truth）
 *
 * 对齐 `docs/design-color-system.md` 与 `lib/site-branding-colors.ts`：
 * - 浅色「读经羊皮 + 沉香木」与深色「夜读古卷」成对定义；
 * - 全站状态色锁死四档（成功橄榄绿 / 提醒琥珀 / 危险砖红 / 中性禁用墨色透明度）；
 * - 划重点颜料锁死四支（灯油黄 / 橄榄绿 / 青石蓝 / 石榴红）；
 * - 所有新增业务组件与样式统一引用 `var(--ab-*)` 或 `var(--brand-*)`，禁止私自裸写 #hex / rgb() / hsl()。
 * - 修改本文件后运行 `node scripts/sync-theme-tokens.mjs` 自动同步 `app/tokens.css`。
 */

/** 四档锁定状态色（浅/深成对） */
export const STATUS_PALETTE = {
  ok: { light: "#65775C", dark: "#A8BC72" },
  warn: { light: "#D97707", dark: "#E8952C" },
  danger: { light: "#A63D2F", dark: "#D9705E" },
  disabled: { light: "rgba(28, 20, 16, 0.30)", dark: "rgba(244, 235, 225, 0.28)" },
} as const;

/** 羊皮纸四色颜料板（浅/深共用色相，由 alpha 区分） */
export const PIGMENT_HIGHLIGHT_PALETTE = {
  lampGold: "#FFB103",
  oliveGreen: "#A3B565",
  slateBlue: "#4E86A0",
  garnetRed: "#C0625F",
} as const;

/** 浅色主题（`:root`）系统语义变量 */
export const LIGHT_THEME_TOKENS: Record<string, string> = {
  "--ab-bg": "#ECD9B9",
  "--ab-bg-site": "#FAF5EC",
  "--ab-bg-glow": "#FAF5EC",
  "--ab-bg-deep": "#F4EBE1",
  "--ab-surface": "#F4EBE1",
  "--ab-surface-elevated": "#FAF5EC",
  "--ab-surface-translucent": "rgba(244, 235, 225, 0.92)",
  "--ab-surface-scrim": "rgba(28, 20, 16, 0.42)",
  "--ab-ink": "#1C1410",
  "--ab-ink-secondary": "#5C4030",
  "--ab-ink-muted": "rgba(92, 64, 48, 0.68)",
  "--ab-ink-faint": "rgba(92, 64, 48, 0.44)",
  "--ab-border": "rgba(117, 97, 75, 0.24)",
  "--ab-border-strong": "rgba(154, 82, 6, 0.42)",
  "--ab-hairline": "rgba(92, 64, 48, 0.16)",
  "--ab-accent": "#D97707",
  "--ab-accent-ink": "#9A5206",
  "--ab-accent-soft": "rgba(217, 119, 7, 0.14)",
  "--ab-logo-gold": PIGMENT_HIGHLIGHT_PALETTE.lampGold,
  "--ab-agarwood": "#3E3328",
  "--ab-agarwood-panel": "#3E3328",
  "--ab-agarwood-ink": "#F4EBE1",
  "--ab-status-ok": STATUS_PALETTE.ok.light,
  "--ab-status-warn": STATUS_PALETTE.warn.light,
  "--ab-status-danger": STATUS_PALETTE.danger.light,
  "--ab-status-disabled": STATUS_PALETTE.disabled.light,
  "--ab-pigment-gold": PIGMENT_HIGHLIGHT_PALETTE.lampGold,
  "--ab-pigment-olive": PIGMENT_HIGHLIGHT_PALETTE.oliveGreen,
  "--ab-pigment-slate": PIGMENT_HIGHLIGHT_PALETTE.slateBlue,
  "--ab-pigment-garnet": PIGMENT_HIGHLIGHT_PALETTE.garnetRed,
  "--ab-stage-bg": "#241E18",
  "--ab-stage-pill-active-bg": "#ECD9B9",
  /* 读经页 / 羊皮卷专属精调令牌（成对主题色 + 纸墨矿物基色） */
  "--ab-read-ot-speech": "#38486C",
  "--ab-read-oracle-speech": "#994812",
  "--ab-read-open-book-paper": "#F4EBE1",
  "--ab-read-control-fill": "rgba(250, 245, 236, 0.52)",
  "--ab-read-control-fill-muted": "rgba(250, 245, 236, 0.38)",
  "--ab-read-control-fill-strong": "rgba(250, 245, 236, 0.62)",
  "--ab-read-control-border": "rgba(154, 82, 6, 0.28)",
};

/** 深色主题（`html.dark`）系统语义变量 */
export const DARK_THEME_TOKENS: Record<string, string> = {
  "--ab-bg": "#1C1410",
  "--ab-bg-site": "#1C1410",
  "--ab-bg-glow": "#241E18",
  "--ab-bg-deep": "#1C1410",
  "--ab-surface": "#241E18",
  "--ab-surface-elevated": "#2C241D",
  "--ab-surface-translucent": "rgba(36, 30, 24, 0.92)",
  "--ab-surface-scrim": "rgba(0, 0, 0, 0.62)",
  "--ab-ink": "#F4EBE1",
  "--ab-ink-secondary": "#D8C8B4",
  "--ab-ink-muted": "rgba(216, 200, 180, 0.78)",
  "--ab-ink-faint": "rgba(216, 200, 180, 0.56)",
  "--ab-border": "rgba(236, 217, 185, 0.18)",
  "--ab-border-strong": "rgba(236, 217, 185, 0.32)",
  "--ab-hairline": "rgba(216, 200, 180, 0.16)",
  "--ab-accent": "#D97707",
  "--ab-accent-ink": "#E2A84B",
  "--ab-accent-soft": "rgba(217, 119, 7, 0.18)",
  "--ab-status-ok": STATUS_PALETTE.ok.dark,
  "--ab-status-warn": STATUS_PALETTE.warn.dark,
  "--ab-status-danger": STATUS_PALETTE.danger.dark,
  "--ab-status-disabled": STATUS_PALETTE.disabled.dark,
  "--ab-stage-bg": "#000000",
  "--ab-read-ot-speech": "#9DB2DE",
  "--ab-read-oracle-speech": "#FFDCB9",
  "--ab-read-open-book-paper": "#241E18",
  "--ab-read-control-fill": "rgba(44, 36, 29, 0.72)",
  "--ab-read-control-fill-muted": "rgba(44, 36, 29, 0.58)",
  "--ab-read-control-fill-strong": "rgba(44, 36, 29, 0.88)",
  "--ab-read-control-border": "rgba(244, 235, 225, 0.16)",
};

/**
 * 固定色板（D-272）：明暗两套主题下值都不变，用来收编各页手抄的同一批色值。
 * 页面里不再写 #D97707 这类色值，统一写 var(--ab-c-amber-600)；要随主题变的颜色仍用上面的语义令牌。
 */
const STATIC_PALETTE_TOKENS: Record<string, string> = {
  "--ab-c-ink-900": "#1C1410",
  "--ab-c-cream-200": "#EDE2CF",
  "--ab-c-cream-100": "#F4EBE1",
  "--ab-c-umber-500": "#75614B",
  "--ab-c-umber-700": "#5C4030",
  "--ab-c-sand-500": "#9E8E78",
  "--ab-c-amber-600": "#D97707",
  "--ab-c-amber-800": "#9A5206",
  "--ab-c-amber-300": "#E2A84B",
  "--ab-c-bark-700": "#3E3328",
  "--ab-c-bark-800": "#241E18",
  "--ab-c-bark-850": "#2C241D",
  "--ab-c-gold": "#FFB101",
  "--ab-c-paper-50": "#FAF5EC",
  "--ab-c-black": "#000000",
  "--ab-c-green-500": "#65775C",
  "--ab-c-tan-150": "#ECD9B9",
  "--ab-c-tan-200": "#D8C8B4",
  "--ab-c-white": "#FFFFFF",
  // 圣经目录十段分类色（D-363，JOSHUA 2026-12-09「不同的分类，色彩还是要明显不一样」）：只给正典分段用，别处不用
  "--ab-c-canon-torah": "#C0504D",
  "--ab-c-canon-history": "#B47A0C",
  "--ab-c-canon-wisdom": "#2A8582",
  "--ab-c-canon-major-prophets": "#4E7D35",
  "--ab-c-canon-minor-prophets": "#3D6EA6",
  "--ab-c-canon-gospels": "#7B4FA0",
  "--ab-c-canon-church-history": "#D0651C",
  "--ab-c-canon-pauline": "#8C5A2E",
  "--ab-c-canon-general-epistles": "#B04A82",
  "--ab-c-canon-apocalyptic": "#45458F",
};

/**
 * Tailwind 自带色阶（amber / stone / zinc / sky …）一律改指核心色（D-286）：
 * 组件里写的 `text-amber-800`、`bg-stone-50` 实际画出的是最近的核心色，全站不再出现第 19 种颜色。
 * 红 / 玫红 / 绿 / 翠绿保留 Tailwind 原色，只用于报错与成功提示。表由脚本按色差（CIELAB ΔE）就近生成。
 */
const TAILWIND_NAMED_TO_CORE: Record<string, Record<string, string>> = {
  slate: { "50": "white", "100": "white", "200": "white", "300": "cream-100", "400": "sand-500", "500": "sand-500", "600": "bark-700", "700": "bark-700", "800": "bark-800", "900": "black", "950": "black" },
  gray: { "50": "white", "100": "white", "200": "cream-100", "300": "cream-100", "400": "sand-500", "500": "umber-500", "600": "bark-700", "700": "bark-700", "800": "bark-800", "900": "black", "950": "black" },
  zinc: { "50": "white", "100": "white", "200": "cream-100", "300": "cream-100", "400": "sand-500", "500": "umber-500", "600": "bark-700", "700": "bark-700", "800": "bark-800", "900": "ink-900", "950": "black" },
  neutral: { "50": "white", "100": "white", "200": "cream-100", "300": "cream-100", "400": "sand-500", "500": "umber-500", "600": "bark-700", "700": "bark-700", "800": "bark-800", "900": "ink-900", "950": "black" },
  stone: { "50": "white", "100": "white", "200": "cream-100", "300": "cream-100", "400": "sand-500", "500": "umber-500", "600": "umber-500", "700": "bark-700", "800": "bark-850", "900": "ink-900", "950": "black" },
  orange: { "50": "paper-50", "100": "cream-200", "200": "tan-150", "300": "amber-300", "400": "amber-600", "500": "amber-600", "600": "amber-600", "700": "amber-800", "800": "amber-800", "900": "amber-800", "950": "umber-700" },
  amber: { "50": "paper-50", "100": "tan-150", "200": "amber-300", "300": "amber-300", "400": "gold", "500": "gold", "600": "amber-600", "700": "amber-800", "800": "amber-800", "900": "amber-800", "950": "umber-700" },
  yellow: { "50": "paper-50", "100": "tan-150", "200": "amber-300", "300": "gold", "400": "gold", "500": "gold", "600": "amber-300", "700": "amber-800", "800": "amber-800", "900": "amber-800", "950": "umber-700" },
  lime: { "50": "paper-50", "100": "tan-150", "200": "tan-150", "300": "amber-300", "400": "amber-300", "500": "amber-300", "600": "amber-300", "700": "umber-500", "800": "umber-500", "900": "umber-500", "950": "bark-700" },
  teal: { "50": "white", "100": "white", "200": "paper-50", "300": "paper-50", "400": "cream-200", "500": "sand-500", "600": "sand-500", "700": "umber-500", "800": "bark-700", "900": "bark-700", "950": "bark-800" },
  cyan: { "50": "white", "100": "white", "200": "white", "300": "white", "400": "white", "500": "white", "600": "sand-500", "700": "bark-700", "800": "bark-700", "900": "bark-700", "950": "bark-800" },
  sky: { "50": "white", "100": "white", "200": "white", "300": "white", "400": "white", "500": "white", "600": "sand-500", "700": "bark-700", "800": "bark-700", "900": "bark-850", "950": "bark-800" },
  blue: { "50": "white", "100": "white", "200": "white", "300": "white", "400": "white", "500": "sand-500", "600": "bark-850", "700": "bark-850", "800": "ink-900", "900": "ink-900", "950": "ink-900" },
  indigo: { "50": "white", "100": "white", "200": "white", "300": "white", "400": "white", "500": "bark-700", "600": "ink-900", "700": "ink-900", "800": "ink-900", "900": "ink-900", "950": "ink-900" },
  violet: { "50": "white", "100": "white", "200": "white", "300": "white", "400": "white", "500": "umber-700", "600": "bark-850", "700": "ink-900", "800": "ink-900", "900": "ink-900", "950": "ink-900" },
  purple: { "50": "white", "100": "white", "200": "white", "300": "white", "400": "white", "500": "umber-700", "600": "umber-700", "700": "ink-900", "800": "ink-900", "900": "ink-900", "950": "ink-900" },
  fuchsia: { "50": "white", "100": "white", "200": "white", "300": "white", "400": "white", "500": "umber-700", "600": "umber-700", "700": "umber-700", "800": "umber-700", "900": "umber-700", "950": "ink-900" },
  pink: { "50": "white", "100": "white", "200": "cream-100", "300": "tan-200", "400": "sand-500", "500": "umber-700", "600": "umber-700", "700": "umber-700", "800": "umber-700", "900": "umber-700", "950": "umber-700" },
};

/** tailwind.config 用：`amber: { 800: "rgb(var(--ab-c-amber-800-rgb) / <alpha-value>)", … }` */
export function tailwindNamedPaletteOverrides(): Record<string, Record<string, string>> {
  const out: Record<string, Record<string, string>> = {};
  for (const [fam, shades] of Object.entries(TAILWIND_NAMED_TO_CORE)) {
    out[fam] = {};
    for (const [shade, core] of Object.entries(shades)) {
      out[fam][shade] = `rgb(var(--ab-c-${core}-rgb) / <alpha-value>)`;
    }
  }
  return out;
}

/** `--ab-c-amber-600-rgb: 217 119 7`，供 `rgb(var(--ab-c-amber-600-rgb) / 0.14)` 与 Tailwind `bg-ab-amber-600/15` 带透明度使用。 */
function staticPaletteRgbTokens(): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, hex] of Object.entries(STATIC_PALETTE_TOKENS)) {
    const h = hex.replace("#", "");
    const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
    out[`${k}-rgb`] = `${r} ${g} ${b}`;
  }
  return out;
}

/** Tailwind 颜色名：`ab-amber-600` → `rgb(var(--ab-c-amber-600-rgb) / <alpha-value>)`。 */
export function staticPaletteTailwindColors(): Record<string, string> {
  const out: Record<string, string> = {};
  for (const k of Object.keys(STATIC_PALETTE_TOKENS)) {
    out[k.replace("--ab-c-", "")] = `rgb(var(${k}-rgb) / <alpha-value>)`;
  }
  return out;
}

export function renderTokensCss(): string {
  const formatBlock = (selector: string, map: Record<string, string>) => {
    const lines = Object.entries(map).map(([k, v]) => `  ${k}: ${v};`);
    return `${selector} {\n${lines.join("\n")}\n}`;
  };
  return [
    "/* AUTO-GENERATED FROM lib/theme-palette.ts — DO NOT HAND-EDIT WILD COLORS IN COMPONENTS */",
    "/* Run `node scripts/sync-theme-tokens.mjs` after updating lib/theme-palette.ts */",
    "",
    formatBlock(":root", { ...LIGHT_THEME_TOKENS, ...STATIC_PALETTE_TOKENS, ...staticPaletteRgbTokens() }),
    "",
    formatBlock("html.dark", DARK_THEME_TOKENS),
    "",
  ].join("\n");
}
