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
  "--ab-bg-site": "#FBF6EC",
  "--ab-bg-glow": "#FFFCF5",
  "--ab-bg-deep": "#F4EADB",
  "--ab-surface": "#F5EBE0",
  "--ab-surface-elevated": "#FAF5EC",
  "--ab-surface-translucent": "rgba(245, 235, 224, 0.92)",
  "--ab-surface-scrim": "rgba(28, 20, 16, 0.42)",
  "--ab-ink": "#1C1410",
  "--ab-ink-secondary": "#5C4030",
  "--ab-ink-muted": "rgba(92, 64, 48, 0.68)",
  "--ab-ink-faint": "rgba(92, 64, 48, 0.44)",
  "--ab-border": "rgba(120, 90, 52, 0.24)",
  "--ab-border-strong": "rgba(120, 53, 15, 0.42)",
  "--ab-hairline": "rgba(92, 64, 48, 0.16)",
  "--ab-accent": "#D97707",
  "--ab-accent-ink": "#9A5206",
  "--ab-accent-soft": "rgba(217, 119, 7, 0.14)",
  "--ab-logo-gold": PIGMENT_HIGHLIGHT_PALETTE.lampGold,
  "--ab-agarwood": "#3D2E24",
  "--ab-agarwood-panel": "#4A382C",
  "--ab-agarwood-ink": "#F4EBE1",
  "--ab-status-ok": STATUS_PALETTE.ok.light,
  "--ab-status-warn": STATUS_PALETTE.warn.light,
  "--ab-status-danger": STATUS_PALETTE.danger.light,
  "--ab-status-disabled": STATUS_PALETTE.disabled.light,
  "--ab-pigment-gold": PIGMENT_HIGHLIGHT_PALETTE.lampGold,
  "--ab-pigment-olive": PIGMENT_HIGHLIGHT_PALETTE.oliveGreen,
  "--ab-pigment-slate": PIGMENT_HIGHLIGHT_PALETTE.slateBlue,
  "--ab-pigment-garnet": PIGMENT_HIGHLIGHT_PALETTE.garnetRed,
  "--ab-probe-accent": "#B55D08",
  "--ab-probe-frame-bg": "rgba(181, 93, 8, 0.12)",
  "--ab-probe-hud-bg": "rgba(36, 27, 19, 0.96)",
  "--ab-probe-hud-border": "rgba(227, 160, 74, 0.52)",
  "--ab-probe-hud-ink": "#F7F3E9",
  "--ab-probe-hud-title": "#FFB103",
  "--ab-probe-hud-muted": "rgba(244, 235, 225, 0.68)",
  "--ab-stage-bg": "#241C16",
  "--ab-stage-bar-bg": "rgba(46, 35, 27, 0.94)",
  "--ab-stage-bar-border": "rgba(220, 198, 166, 0.20)",
  "--ab-stage-bar-ink": "#F4EBE1",
  "--ab-stage-bar-muted": "rgba(244, 235, 225, 0.68)",
  "--ab-stage-pill-active-bg": "#ECD9B9",
  "--ab-stage-pill-active-ink": "#1C1410",
  "--ab-phone-bezel-bg": "#18130F",
  "--ab-phone-bezel-border": "rgba(220, 198, 166, 0.24)",
  "--ab-phone-notch-bg": "rgba(244, 235, 225, 0.22)",
  "--ab-phone-shadow": "0 28px 72px rgba(0, 0, 0, 0.48), 0 4px 18px rgba(0, 0, 0, 0.28)",
  /* 读经页 / 羊皮卷专属精调令牌（成对主题色 + 纸墨矿物基色） */
  "--ab-read-ot-speech": "#38486C",
  "--ab-read-oracle-speech": "#994812",
  "--ab-read-open-book-paper": "#F4EFE6",
  "--ab-read-control-fill": "rgba(255, 252, 245, 0.52)",
  "--ab-read-control-fill-muted": "rgba(255, 252, 245, 0.38)",
  "--ab-read-control-fill-strong": "rgba(255, 252, 245, 0.62)",
  "--ab-read-control-border": "rgba(120, 53, 15, 0.28)",
  "--ab-read-black": "#000000",
  "--ab-read-white": "#FFFFFF",
  "--ab-read-espresso": "#1C1410",
  "--ab-read-obsidian": "#1A1208",
  "--ab-read-dark-canvas": "#1A1512",
  "--ab-read-cream": "#F4EBE1",
  "--ab-read-vellum": "#F5E6D2",
  "--ab-read-sand-light": "#EADBC4",
  "--ab-read-sand-gold": "#E8CFA3",
  "--ab-read-taupe-light": "#D8C8B4",
  "--ab-read-paper-bright": "#FFFCF5",
  "--ab-read-paper-warm": "#FAF3E8",
  "--ab-read-paper-tan": "#E0C9A8",
  "--ab-read-umber": "#3D2A10",
  "--ab-read-walnut": "#483422",
  "--ab-read-mahogany": "#5C3A18",
  "--ab-read-muted-ink": "#5C4030",
  "--ab-read-sepia": "#784B1E",
  "--ab-read-amber-bark": "#78350F",
  "--ab-read-brass": "#8B6914",
  "--ab-read-bronze": "#6B4F1A",
  "--ab-read-ochre": "#8B5A2B",
  "--ab-read-olive-bark": "#765F3E",
  "--ab-read-gold-soft": "#DAB26E",
  "--ab-read-amber-warm": "#E2A84B",
  "--ab-read-peach-glow": "#FFC68C",
  "--ab-read-done-glow": "#B98B2E",
  "--ab-read-bookmark-gold": "#FFAF00",
  "--ab-read-discover": "#2F5C44",
  "--ab-read-consult": "#355A78",
  "--ab-read-discover-gold": "#E5A525",
  "--ab-read-consult-terracotta": "#8A3B2D",
  "--ab-read-consult-rose": "#D08A78",
  "--ab-read-ot-strong": "#C2410C",
  "--ab-read-ot-accent": "#B45309",
  "--ab-read-ot-gold": "#D97707",
  "--ab-read-ot-amber": "#F59E0B",
  "--ab-read-ot-peach": "#F0B88A",
  "--ab-read-ot-tint-light": "#F0DCC0",
  "--ab-read-nt-strong": "#1D4ED8",
  "--ab-read-nt-accent": "#2563EB",
  "--ab-read-nt-navy": "#1E3A5F",
  "--ab-read-nt-royal": "#1E40AF",
  "--ab-read-nt-sky": "#60A5FA",
  "--ab-read-nt-ice": "#93C5FD",
  "--ab-read-nt-tint-light": "#E4E9F4",
  "--ab-read-stone-dark": "#292524",
  "--ab-read-stone-mid": "#44403C",
  "--ab-read-stone-soft": "#57534E",
};

/** 深色主题（`html.dark`）系统语义变量 */
export const DARK_THEME_TOKENS: Record<string, string> = {
  "--ab-bg": "#1A1512",
  "--ab-bg-site": "#1A1512",
  "--ab-bg-glow": "#261E19",
  "--ab-bg-deep": "#14100D",
  "--ab-surface": "#241E18",
  "--ab-surface-elevated": "#2C241D",
  "--ab-surface-translucent": "rgba(36, 30, 24, 0.92)",
  "--ab-surface-scrim": "rgba(0, 0, 0, 0.62)",
  "--ab-ink": "#F4EBE1",
  "--ab-ink-secondary": "#D8C8B4",
  "--ab-ink-muted": "rgba(216, 200, 180, 0.68)",
  "--ab-ink-faint": "rgba(216, 200, 180, 0.42)",
  "--ab-border": "rgba(220, 198, 166, 0.18)",
  "--ab-border-strong": "rgba(220, 198, 166, 0.32)",
  "--ab-hairline": "rgba(216, 200, 180, 0.16)",
  "--ab-accent": "#E8952C",
  "--ab-accent-ink": "#E3A04A",
  "--ab-accent-soft": "rgba(232, 149, 44, 0.18)",
  "--ab-status-ok": STATUS_PALETTE.ok.dark,
  "--ab-status-warn": STATUS_PALETTE.warn.dark,
  "--ab-status-danger": STATUS_PALETTE.danger.dark,
  "--ab-status-disabled": STATUS_PALETTE.disabled.dark,
  "--ab-probe-accent": "#FFB103",
  "--ab-probe-frame-bg": "rgba(255, 177, 3, 0.14)",
  "--ab-stage-bg": "#110D0A",
  "--ab-stage-bar-bg": "rgba(32, 25, 20, 0.95)",
  "--ab-phone-bezel-bg": "#16110D",
  "--ab-read-ot-speech": "#9DB2DE",
  "--ab-read-oracle-speech": "#FFDCB9",
  "--ab-read-open-book-paper": "#221C17",
  "--ab-read-control-fill": "rgba(41, 37, 36, 0.72)",
  "--ab-read-control-fill-muted": "rgba(41, 37, 36, 0.58)",
  "--ab-read-control-fill-strong": "rgba(41, 37, 36, 0.88)",
  "--ab-read-control-border": "rgba(244, 235, 225, 0.16)",
};

/**
 * 固定色板（D-272）：明暗两套主题下值都不变，用来收编各页手抄的同一批色值。
 * 页面里不再写 #C1660B 这类色值，统一写 var(--ab-c-ember)；要随主题变的颜色仍用上面的语义令牌。
 */
export const STATIC_PALETTE_TOKENS: Record<string, string> = {
  "--ab-c-ember": "#C1660B",
  "--ab-c-ink-900": "#1C1410",
  "--ab-c-ink-850": "#231A12",
  "--ab-c-ink-800": "#2B1D15",
  "--ab-c-cream-200": "#EDE2CF",
  "--ab-c-cream-100": "#F4EBE1",
  "--ab-c-umber-500": "#75614B",
  "--ab-c-umber-700": "#5C4030",
  "--ab-c-umber-600": "#6E5240",
  "--ab-c-umber-400": "#8B7358",
  "--ab-c-sand-400": "#A99A84",
  "--ab-c-sand-500": "#9E8E78",
  "--ab-c-amber-600": "#D97707",
  "--ab-c-amber-300": "#E2A84B",
  "--ab-c-bark-700": "#3E3328",
  "--ab-c-bark-800": "#262019",
  "--ab-c-bark-850": "#2A241C",
  "--ab-c-parch-300": "#DFD0B8",
  "--ab-c-parch-400": "#D8C6AA",
  "--ab-c-gold": "#FFB101",
  "--ab-c-gold-300": "#FFC845",
  "--ab-c-paper-50": "#FAF5EC",
  "--ab-c-paper-25": "#FFFBF4",
  "--ab-c-paper-100": "#F3E9D8",
  "--ab-c-black": "#000000",
  "--ab-c-blue-100": "#D9E5F3",
  "--ab-c-blue-150": "#C1D6F5",
  "--ab-c-blue-250": "#A0B6DE",
  "--ab-c-blue-50": "#E5F2FF",
  "--ab-c-brown-500": "#A56A2D",
  "--ab-c-brown-525": "#6E563A",
  "--ab-c-brown-550": "#746553",
  "--ab-c-brown-575": "#715435",
  "--ab-c-brown-600": "#765F3E",
  "--ab-c-brown-625": "#8A5A0B",
  "--ab-c-brown-650": "#6A543B",
  "--ab-c-brown-675": "#784B1E",
  "--ab-c-brown-700": "#5A4632",
  "--ab-c-brown-750": "#4E3B28",
  "--ab-c-brown-800": "#3C2E20",
  "--ab-c-brown-825": "#362C22",
  "--ab-c-brown-850": "#2A2218",
  "--ab-c-gray-50": "#EAEEF4",
  "--ab-c-gray-800": "#26332C",
  "--ab-c-gray-950": "#0A0908",
  "--ab-c-green-500": "#65775C",
  "--ab-c-red-650": "#991B1B",
  "--ab-c-rust-300": "#D8A97A",
  "--ab-c-rust-500": "#8B6B55",
  "--ab-c-rust-550": "#B45309",
  "--ab-c-rust-575": "#8B5A2B",
  "--ab-c-rust-675": "#5C3A1E",
  "--ab-c-rust-700": "#78350F",
  "--ab-c-rust-725": "#5F2E00",
  "--ab-c-rust-750": "#4D3522",
  "--ab-c-rust-775": "#463A2E",
  "--ab-c-rust-800": "#3D2E24",
  "--ab-c-rust-850": "#2C1E12",
  "--ab-c-rust-875": "#2F241A",
  "--ab-c-rust-950": "#2A1400",
  "--ab-c-rust-900": "#2A1810",
  "--ab-c-stone-800": "#37352F",
  "--ab-c-stone-850": "#292524",
  "--ab-c-stone-900": "#221C16",
  "--ab-c-stone-925": "#1C1712",
  "--ab-c-stone-950": "#140D0A",
  "--ab-c-tan-100": "#EFE1C8",
  "--ab-c-tan-150": "#ECD9B9",
  "--ab-c-tan-175": "#E6D9C3",
  "--ab-c-tan-200": "#D8C8B4",
  "--ab-c-tan-225": "#E8C4A0",
  "--ab-c-tan-25": "#FFF8EB",
  "--ab-c-tan-300": "#B9A896",
  "--ab-c-tan-350": "#B79B66",
  "--ab-c-tan-375": "#D2951A",
  "--ab-c-tan-50": "#FBF4E4",
  "--ab-c-tan-75": "#FFF4E0",
  "--ab-c-white": "#FFFFFF",
  /** 书卷目录分区强调色的暗色版（只在 html.dark 下用，2026-12-02） */
  "--ab-c-canon-history-dk": "#F0A35E",
  "--ab-c-canon-wisdom-dk": "#B5C77A",
  "--ab-c-canon-major-dk": "#F2899E",
  "--ab-c-canon-minor-dk": "#9BB8D6",
  "--ab-c-canon-gospels-dk": "#8FB0F5",
  "--ab-c-canon-church-dk": "#5FCFC0",
  "--ab-c-canon-pauline-dk": "#B99BF5",
  "--ab-c-canon-epistles-dk": "#5FD1A6",
  "--ab-c-canon-apoc-dk": "#F08A8A",
};

/** `--ab-c-ember-rgb: 193 102 11`，供 `rgb(var(--ab-c-ember-rgb) / 0.14)` 与 Tailwind `bg-ab-ember/15` 带透明度使用。 */
export function staticPaletteRgbTokens(): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, hex] of Object.entries(STATIC_PALETTE_TOKENS)) {
    const h = hex.replace("#", "");
    const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
    out[`${k}-rgb`] = `${r} ${g} ${b}`;
  }
  return out;
}

/** Tailwind 颜色名：`ab-ember` → `rgb(var(--ab-c-ember-rgb) / <alpha-value>)`。 */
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
