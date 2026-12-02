import type { GoldenVerseTextEffectV1 } from "@/lib/home-prayer-pools/types";

const MR = "motion-reduce:[text-shadow:none]";

/** 金句字效只用三种色板颜色：暖白亮边、深棕暗影、赭色柔光，各档只调透明度（D-278）。 */
const glint = (a: number) => `rgb(var(--ab-c-paper-50-rgb) / ${a})`;
const shade = (a: number) => `rgb(var(--ab-c-ink-900-rgb) / ${a})`;
const bloom = (a: number) => `rgb(var(--ab-c-amber-800-rgb) / ${a})`;

export type GoldenVerseTextShadowTier = "primary" | "secondary" | "ref";

/**
 * 金句字面 `text-shadow` 原值（供内联 style；不依赖 Tailwind 扫描 `lib/`）。
 * `flat` 返回 `undefined`。
 */
export function goldenVerseTextShadowValue(
  effect: GoldenVerseTextEffectV1,
  tier: GoldenVerseTextShadowTier,
): string | undefined {
  switch (effect) {
    case "flat":
      return undefined;
    case "engraved":
      if (tier === "ref") {
        return `0 0.05em 0 ${glint(0.45)}, 0 -0.035em 0.06em ${shade(0.3)}`;
      }
      if (tier === "secondary") {
        return `0 0.06em 0 ${glint(0.5)}, 0 -0.04em 0.07em ${shade(0.32)}, 0 0.08em 0.16em ${shade(0.11)}`;
      }
      return `0 0.06em 0 ${glint(0.52)}, 0 -0.045em 0.08em ${shade(0.34)}, 0 0.1em 0.2em ${shade(0.12)}`;
    case "insetCarved":
      if (tier === "ref") {
        return `0 0.04em 0 ${glint(0.55)}, 0 -0.04em 0.1em ${shade(0.48)}, 0 0.06em 0.1em ${shade(0.22)}, 0 0 2px ${shade(0.28)}`;
      }
      if (tier === "secondary") {
        return `0 0.055em 0 ${glint(0.5)}, 0 -0.05em 0.11em ${shade(0.5)}, 0 0.08em 0.14em ${shade(0.2)}, 0 0 3px ${shade(0.22)}`;
      }
      return `0 0.065em 0 ${glint(0.58)}, 0 -0.055em 0.12em ${shade(0.56)}, 0 0.1em 0.16em ${shade(0.2)}, 0 0 4px ${shade(0.26)}`;
    case "letterpress":
      if (tier === "ref") {
        return `0 1px 0 ${glint(0.42)}, 0 1px 1px ${shade(0.28)}`;
      }
      if (tier === "secondary") {
        return `0 1px 0 ${glint(0.46)}, 0 1px 1px ${shade(0.3)}`;
      }
      return `0 1px 0 ${glint(0.5)}, 0 2px 1px ${shade(0.32)}`;
    case "softBloom":
      if (tier === "ref") {
        return `0 0 0.35em ${bloom(0.14)}, 0 0.05em 0.12em ${shade(0.1)}`;
      }
      if (tier === "secondary") {
        return `0 0 0.45em ${bloom(0.15)}, 0 0.06em 0.16em ${shade(0.11)}`;
      }
      return `0 0 0.55em ${bloom(0.16)}, 0 0.08em 0.2em ${shade(0.12)}`;
    default:
      return goldenVerseTextShadowValue("insetCarved", tier);
  }
}

/**
 * 金句专页字效：以多层 `text-shadow` 模拟阳刻、阴刻内凹、铅印等。
 * 优先用 `goldenVerseTextShadowValue` + 内联 style；本函数保留给自然首页等仍走 class 的路径。
 */
export function goldenVerseTextShadowClass(effect: GoldenVerseTextEffectV1, tier: GoldenVerseTextShadowTier): string {
  const value = goldenVerseTextShadowValue(effect, tier);
  if (!value) return MR;
  const escaped = value.replace(/ /g, "_");
  return `[text-shadow:${escaped}] ${MR}`;
}
