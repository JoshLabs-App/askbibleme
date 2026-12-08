"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { readChapterHrefFromVerseKey } from "@/lib/bible/parse-verse-key";
import { HOME_VERSE_FADE_MS, NATURE_HOME_VERSE_FADE_MS } from "@/components/home/home-verse-constants";
import { useOptionalHomePrayerVerseFeedContext } from "@/components/home/HomePrayerVerseFeedContext";
import { useStandaloneVerseCarousel } from "@/components/home/useStandaloneVerseCarousel";
import { useLocale } from "@/components/i18n/LocaleProvider";
import type { AppLocale } from "@/lib/i18n/config";
import type { GoldenVerseFontFamilyV1, GoldenVerseTextEffectV1 } from "@/lib/home-prayer-pools/types";
import {
  goldenVerseTextShadowClass,
  goldenVerseTextShadowValue,
  type GoldenVerseTextShadowTier,
} from "@/lib/home-prayer-pools/golden-verse-text-effects";
import type { HomeVerseEntry } from "@/lib/i18n/home-verses";
import { READ_SCRIPTURE_ABOUT_VERSES_BY_LOCALE } from "@/lib/i18n/read-scripture-about-verses";
import type { NatureHomeVerseTextEffectV1 } from "@/lib/home/nature-home-verse-appearance-prefs";
import {
  natureHomeVerseContrastStyle,
  natureHomeVerseShadowStyle,
} from "@/lib/home/nature-home-verse-video-style";

function natureHomePrimaryOnVideo(effect: NatureHomeVerseTextEffectV1, isDark: boolean): string {
  if (effect === "flat" || effect === "classic") {
    return isDark
      ? "[text-shadow:0_1px_2px_rgb(var(--ab-c-black-rgb)/0.38),0_2px_14px_rgb(var(--ab-c-black-rgb)/0.22)]"
      : "";
  }
  const g = goldenVerseTextShadowClass(effect as GoldenVerseTextEffectV1, "primary");
  return isDark
    ? `drop-shadow-[0_1px_1px_rgb(var(--ab-c-black-rgb)/0.55)] drop-shadow-[0_2px_14px_rgb(var(--ab-c-black-rgb)/0.32)] ${g}`
    : `drop-shadow-[0_1px_2px_rgb(var(--ab-c-black-rgb)/0.1)] ${g}`;
}

function natureHomeSecondaryOnVideo(effect: NatureHomeVerseTextEffectV1, isDark: boolean): string {
  if (effect === "flat" || effect === "classic") {
    return isDark
      ? "[text-shadow:0_1px_2px_rgb(var(--ab-c-black-rgb)/0.42),0_1px_10px_rgb(var(--ab-c-black-rgb)/0.22)]"
      : "";
  }
  const g = goldenVerseTextShadowClass(effect as GoldenVerseTextEffectV1, "secondary");
  return isDark
    ? `drop-shadow-[0_1px_1px_rgb(var(--ab-c-black-rgb)/0.5)] drop-shadow-[0_1px_10px_rgb(var(--ab-c-black-rgb)/0.28)] ${g}`
    : `drop-shadow-[0_1px_1px_rgb(var(--ab-c-black-rgb)/0.08)] ${g}`;
}

function natureHomeRefOnVideo(effect: NatureHomeVerseTextEffectV1, isDark: boolean): string {
  if (effect === "flat" || effect === "classic") {
    return isDark
      ? "[text-shadow:0_1px_1px_rgb(var(--ab-c-black-rgb)/0.36),0_1px_10px_rgb(var(--ab-c-black-rgb)/0.22)]"
      : "[text-shadow:0_1px_1px_rgb(var(--ab-c-white-rgb)/0.45),0_1px_8px_rgb(var(--ab-c-black-rgb)/0.08)]";
  }
  const g = goldenVerseTextShadowClass(effect as GoldenVerseTextEffectV1, "ref");
  return isDark
    ? `drop-shadow-[0_1px_1px_rgb(var(--ab-c-black-rgb)/0.48)] drop-shadow-[0_1px_8px_rgb(var(--ab-c-black-rgb)/0.25)] ${g}`
    : `drop-shadow-[0_1px_1px_rgb(var(--ab-c-black-rgb)/0.06)] ${g}`;
}

/** `flow`：多段 `lines` 连成一段自然换行，避免多 `<p>` + 自动折行造成「孤字行」。 */
function joinVerseLinesForFlow(lines: string[], locale: AppLocale): string {
  const parts = lines.map((s) => s.trim()).filter(Boolean);
  if (parts.length === 0) return "";
  return locale === "zh-CN" ? parts.join("") : parts.join(" ");
}

const GOLDEN_WIDE_FIT_MQ = "(min-width: 1024px)";

function goldenVerseTextShadowStyle(
  effect: GoldenVerseTextEffectV1,
  tier: GoldenVerseTextShadowTier,
  prefersReducedMotion: boolean,
): CSSProperties | undefined {
  if (prefersReducedMotion) return undefined;
  const textShadow = goldenVerseTextShadowValue(effect, tier);
  return textShadow ? { textShadow } : undefined;
}

function clearGoldenWideFitStyles(root: HTMLElement) {
  root.querySelectorAll<HTMLElement>("[data-golden-fit]").forEach((el) => {
    el.style.removeProperty("font-size");
    el.style.removeProperty("white-space");
  });
}

function applyGoldenWideFit(root: HTMLElement) {
  if (typeof window === "undefined") return;
  if (!window.matchMedia(GOLDEN_WIDE_FIT_MQ).matches) {
    clearGoldenWideFitStyles(root);
    return;
  }
  const blockquote = root.querySelector("blockquote");
  if (!blockquote) return;
  const lines = [
    ...blockquote.querySelectorAll<HTMLElement>('p[data-golden-fit="line"], p[data-golden-fit="secondary"]'),
  ];
  if (lines.length === 0) return;
  const maxW = blockquote.clientWidth;
  if (maxW < 40) return;

  const MIN_PX = 10;
  const MAX_PX = 280;
  let unit = MAX_PX;
  let measured = false;

  for (const el of lines) {
    const t = el.textContent?.replace(/\s+/g, " ").trim() ?? "";
    if (!t) continue;
    measured = true;
    el.style.removeProperty("font-size");
    el.style.whiteSpace = "nowrap";
    let lo = MIN_PX;
    let hi = MAX_PX;
    for (let k = 0; k < 30; k++) {
      const mid = (lo + hi) / 2;
      el.style.fontSize = `${mid}px`;
      void el.offsetWidth;
      if (el.scrollWidth <= maxW + 1) lo = mid;
      else hi = mid;
    }
    unit = Math.min(unit, lo);
  }

  if (!measured) {
    clearGoldenWideFitStyles(root);
    return;
  }

  const u = Math.max(MIN_PX, Math.min(MAX_PX, unit));
  for (const el of lines) {
    el.style.fontSize = `${u}px`;
    el.style.whiteSpace = "nowrap";
  }

  blockquote.querySelectorAll<HTMLElement>('footer[data-golden-fit="ref"]').forEach((footer) => {
    const fr = Math.max(10, Math.min(52, Math.round(u * 0.42)));
    footer.style.fontSize = `${fr}px`;
    footer.style.whiteSpace = "normal";
  });
}

type Props = {
  /** 深色底（音乐首页）或浅色底（旧首页氛围） */
  variant?: "dark" | "light";
  /** default：中部轮播；hero：音乐播放首页主标题区大字；relax：放松页较大读经区；nature：自然页全屏视频上，对比更强 */
  prominence?: "default" | "hero" | "relax" | "nature";
  className?: string;
  /**
   * 金句专页：独立排版（`#5F2E00`）、字面阴影由 `goldenVerseTextEffect` 控制；`motion-reduce` 下无阴影。
   * 仅在与 `prominence="nature"` 同用时生效。
   */
  verseStyle?: "default" | "goldenVerses";
  /** 金句排版用字体；与 `verseStyle="goldenVerses"` 同用时由父级从偏好注入 */
  goldenVerseFontFamily?: GoldenVerseFontFamilyV1;
  /** 金句字面阴影预设；与 `verseStyle="goldenVerses"` 同用时由父级从偏好注入 */
  goldenVerseTextEffect?: GoldenVerseTextEffectV1;
  /**
   * 自然首页中间轮播：`prominence="nature"` 且非金句排版时，由父级从 `nature-home-verse-appearance-prefs` 注入。
   * 未传时保持原先默认（无衬线 + 轻轮廓），与金句专页偏好无关。
   */
  natureHomeFontFamily?: GoldenVerseFontFamilyV1;
  natureHomeTextEffect?: NatureHomeVerseTextEffectV1;
  /**
   * 自然首页视频槽：由父级在「整体 scale 仍装不下」时置为 true，主/副文启用 `line-clamp`、卷标单行省略。
   */
  natureTightLineClamp?: boolean;
  /**
   * 若传入：仅用此处列表在本组件内轮播，**不**与全站 `HomePrayerVerseFeedProvider` 的经文池与进度同步；
   * 双语时仍读取 Provider 的 `bilingual` 以决定主/副文语言。用于 `/read` 等固定主题的经文位。
   */
  standaloneVersesByLocale?: Record<AppLocale, HomeVerseEntry[]>;
};

/**
 * 首页经文轮播：节奏与淡出通常由 `HomePrayerVerseFeedProvider` 驱动；若传入 `standaloneVersesByLocale`，
 * 则在本组件内独立轮播该列表，不与全站经文池进度同步。
 */
export function HomeVerseRotator({
  variant = "dark",
  prominence = "default",
  className = "",
  verseStyle = "default",
  goldenVerseFontFamily = "sans",
  goldenVerseTextEffect = "insetCarved",
  natureHomeFontFamily,
  natureHomeTextEffect,
  natureTightLineClamp = false,
  standaloneVersesByLocale,
}: Props) {
  const { locale } = useLocale();
  const ctx = useOptionalHomePrayerVerseFeedContext();
  const useStandaloneFeed = Boolean(standaloneVersesByLocale);

  if (!useStandaloneFeed && !ctx) {
    throw new Error(
      "HomeVerseRotator must be used within HomePrayerVerseFeedProvider unless standaloneVersesByLocale is set.",
    );
  }

  /** 独立池时仍沿用全站双语开关（若有 Provider）；无 Provider 时视为单语。 */
  const bilingual = useStandaloneFeed ? (ctx?.bilingual ?? false) : ctx!.bilingual;
  /** 双语时固定「英文大在上、中文小在下」；单语时随界面语言。 */
  const primaryLocale: AppLocale = bilingual ? "en" : locale;
  const secondaryLocale: AppLocale | null = bilingual
    ? locale === "zh-TW"
      ? "zh-TW"
      : "zh-CN"
    : null;

  const HOME_VERSES = useMemo(() => {
    if (standaloneVersesByLocale) {
      const list = standaloneVersesByLocale[primaryLocale];
      if (list && list.length > 0) return list;
      return READ_SCRIPTURE_ABOUT_VERSES_BY_LOCALE[primaryLocale];
    }
    const fromServer = ctx!.entriesByLocale?.[primaryLocale];
    return fromServer ?? [];
  }, [standaloneVersesByLocale, primaryLocale, ctx?.entriesByLocale]);

  const secondaryList = useMemo(() => {
    if (!bilingual || !secondaryLocale) return null;
    if (standaloneVersesByLocale) {
      return standaloneVersesByLocale[secondaryLocale] ?? null;
    }
    return ctx!.entriesByLocale?.[secondaryLocale] ?? null;
  }, [bilingual, secondaryLocale, standaloneVersesByLocale, ctx?.entriesByLocale]);

  const nVerses = HOME_VERSES.length;
  const standaloneCarousel = useStandaloneVerseCarousel({
    enabled: useStandaloneFeed,
    nVerses,
    resetKey: `${locale}-${bilingual}`,
  });

  const activeIndex = useStandaloneFeed ? standaloneCarousel.activeIndex : ctx!.activeIndex;
  const homeVerseVisible = useStandaloneFeed ? standaloneCarousel.homeVerseVisible : ctx!.homeVerseVisible;
  const isDark = variant === "dark";
  const isGoldenVerses = verseStyle === "goldenVerses" && prominence === "nature";
  const isHero = prominence === "hero";
  const isRelax = prominence === "relax";
  const isNature = prominence === "nature";
  const natureHomeTypography =
    natureHomeFontFamily !== undefined || natureHomeTextEffect !== undefined;
  const nhFont = natureHomeFontFamily ?? "sans";
  const nhSerif = nhFont === "serif";
  const nhFace = nhSerif ? "font-serif" : "font-sans";
  const nhEffect: NatureHomeVerseTextEffectV1 = natureHomeTextEffect ?? "classic";
  /** 自然首页视频上：对齐 App `HomeVerseOverlay` + `verseTextStyle` */
  const nhMobileVideo = isNature && natureHomeTypography && isDark && !isGoldenVerses;
  const nhBoldFx = nhEffect === "bold";
  /** 无衬线 +（首页原版｜平面）：与加偏好前首页经文视觉完全一致 */
  const nhLegacyDefault =
    natureHomeTypography && nhFont === "sans" && (nhEffect === "classic" || nhEffect === "flat");
  /** 自定义自然首页经文：无衬线 / 衬线均加粗（「首页原版 / 平面」无衬线时仍走 nhLegacyDefault 旧视觉） */
  const nhPrimaryWt = "font-bold";
  const nhSecondaryWt = "font-bold";
  const nhRefWt = "font-bold";
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const goldenShellRef = useRef<HTMLDivElement | null>(null);
  const goldenFitRafRef = useRef<number | null>(null);

  const showVerse = nVerses > 0;
  const safeIndex = Math.min(activeIndex, Math.max(0, nVerses - 1));

  const sec = secondaryList?.[safeIndex];
  const showSecondary = Boolean(bilingual && sec?.lines?.length);
  const activeVerse = HOME_VERSES[safeIndex];
  const activeVerseKey = useStandaloneFeed ? undefined : ctx?.verseKeys?.[safeIndex];
  const readChapterHref = activeVerseKey ? readChapterHrefFromVerseKey(activeVerseKey) : null;
  const primaryFlowText = useMemo(
    () => joinVerseLinesForFlow(activeVerse?.lines ?? [], primaryLocale),
    [activeVerse, primaryLocale],
  );
  const secondaryFlowText = useMemo(
    () => joinVerseLinesForFlow(sec?.lines ?? [], secondaryLocale ?? "zh-CN"),
    [sec, secondaryLocale],
  );
  const flowPrettyClass = "text-pretty";

  const natureClampPrimary =
    isNature && !isGoldenVerses && natureTightLineClamp
      ? bilingual
        ? "line-clamp-6 max-w-full sm:line-clamp-7"
        : "line-clamp-8 max-w-full"
      : "";
  const natureClampSecondary =
    isNature && !isGoldenVerses && natureTightLineClamp && bilingual ? "line-clamp-5 max-w-full" : "";
  const natureClampFoot =
    isNature && !isGoldenVerses && natureTightLineClamp ? "max-w-full truncate" : "";

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setPrefersReducedMotion(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  useLayoutEffect(() => {
    if (!isGoldenVerses) return;
    const root = goldenShellRef.current;
    if (!root) return;

    const schedule = () => {
      if (goldenFitRafRef.current != null) cancelAnimationFrame(goldenFitRafRef.current);
      goldenFitRafRef.current = requestAnimationFrame(() => {
        goldenFitRafRef.current = null;
        applyGoldenWideFit(root);
      });
    };

    const mq = window.matchMedia(GOLDEN_WIDE_FIT_MQ);
    const onMq = () => schedule();
    mq.addEventListener("change", onMq);
    const ro = new ResizeObserver(schedule);
    ro.observe(root);
    schedule();

    return () => {
      mq.removeEventListener("change", onMq);
      ro.disconnect();
      if (goldenFitRafRef.current != null) cancelAnimationFrame(goldenFitRafRef.current);
      goldenFitRafRef.current = null;
      clearGoldenWideFitStyles(root);
    };
  }, [isGoldenVerses, safeIndex, bilingual, HOME_VERSES, secondaryList, goldenVerseFontFamily, goldenVerseTextEffect, primaryFlowText, secondaryFlowText]);

  const lineClass = (() => {
    /** 双语时英文主文：行距空隙减半 `1 + (L-1)/2` */
    const L = (loose: number, tight: string) => (bilingual && !nhMobileVideo ? tight : `leading-[${loose}]`);
    if (nhMobileVideo) {
      const wt = nhBoldFx ? "font-black" : "font-bold";
      /**
       * Josh 2026-10-01：「经文实际要更小一些，不是铺满屏，而是一个有品味、有呼吸感的空间」。
       * 手机约 17px，大屏最多 20px；一行最多 17 个字（`max-w-[17em]`），不横着铺满；行距、字距放松一点。
       * （前三版 24→46px、24→34px、20→26px 都嫌大。）字体见 globals.css `.font-verse-song`（D-27 起是系统字体）。
       */
      return `m-0 mx-auto max-w-[17em] font-verse-song text-[clamp(1.0625rem,0.4vmin+0.97rem,1.25rem)] ${wt} leading-[1.7] tracking-[0.04em] text-white`;
    }
    if (isGoldenVerses) {
      const face = goldenVerseFontFamily === "serif" ? "font-serif" : "font-sans";
      const ink = isDark ? "text-ab-cream-200" : "text-ab-amber-800";
      return `m-0 ${face} text-[clamp(2.04rem,7.2vw+0.28rem,2.56rem)] font-bold ${L(1.46, "leading-[1.23]")} tracking-[0.018em] ${ink} [@media(max-height:500px)_and_(orientation:portrait)]:text-[clamp(1.92rem,6.5vw+0.2rem,2.28rem)] [@media(max-height:500px)_and_(orientation:portrait)]:${L(1.4, "leading-[1.2]")}`;
    }
    if (isHero) {
      return isDark
        ? `m-0 font-serif text-[clamp(1.12rem,2.85vw+0.22rem,1.82rem)] font-medium ${L(1.22, "leading-[1.11]")} tracking-[0.028em] text-white/[0.92] drop-shadow-sm transition-colors duration-200 group-hover:text-white/[0.96]`
        : `m-0 font-serif text-[clamp(1.12rem,2.85vw+0.22rem,1.82rem)] font-medium ${L(1.22, "leading-[1.11]")} tracking-[0.028em] text-ink/88 transition-colors duration-200 group-hover:text-ink/92`;
    }
    /** 首页金句（JOSHUA 2026-12-08「宽屏主页让文字自动放在合适的大小」）：按屏幕短边 vmin 自动放大，手机约 18px、1440×900 约 26px、上限 2.2rem；原先 vw 写法大屏封顶 21px 显小 */
    if (isNature) {
      if (nhLegacyDefault) {
        return isDark
          ? `m-0 font-sans text-[clamp(1.04rem,1.6vmin+0.75rem,2.2rem)] font-bold ${L(1.46, "leading-[1.23]")} tracking-[0.018em] text-white/[0.96] [text-shadow:0_1px_2px_rgb(var(--ab-c-black-rgb)/0.38),0_2px_14px_rgb(var(--ab-c-black-rgb)/0.22)] [@media(max-height:500px)_and_(orientation:portrait)]:text-[clamp(0.95rem,3.2vw+0.12rem,1.12rem)] [@media(max-height:500px)_and_(orientation:portrait)]:${L(1.4, "leading-[1.2]")}`
          : `m-0 font-sans text-[clamp(1.02rem,1.6vmin+0.75rem,2.2rem)] font-bold ${L(1.46, "leading-[1.23]")} tracking-[0.02em] text-ink/90`;
      }
      if (natureHomeTypography) {
        const fx = natureHomePrimaryOnVideo(nhEffect, isDark);
        return isDark
          ? `m-0 ${nhFace} text-[clamp(1.04rem,1.6vmin+0.75rem,2.2rem)] ${nhPrimaryWt} ${L(1.46, "leading-[1.23]")} tracking-[0.018em] text-white/[0.96] ${fx} [@media(max-height:500px)_and_(orientation:portrait)]:text-[clamp(0.95rem,3.2vw+0.12rem,1.12rem)] [@media(max-height:500px)_and_(orientation:portrait)]:${L(1.4, "leading-[1.2]")}`
          : `m-0 ${nhFace} text-[clamp(1.02rem,1.6vmin+0.75rem,2.2rem)] ${nhPrimaryWt} ${L(1.46, "leading-[1.23]")} tracking-[0.02em] text-ink/90 ${fx}`;
      }
      return isDark
        ? `m-0 font-sans text-[clamp(1.04rem,1.6vmin+0.75rem,2.2rem)] font-bold ${L(1.46, "leading-[1.23]")} tracking-[0.018em] text-white/[0.96] [text-shadow:0_1px_2px_rgb(var(--ab-c-black-rgb)/0.38),0_2px_14px_rgb(var(--ab-c-black-rgb)/0.22)] [@media(max-height:500px)_and_(orientation:portrait)]:text-[clamp(0.95rem,3.2vw+0.12rem,1.12rem)] [@media(max-height:500px)_and_(orientation:portrait)]:${L(1.4, "leading-[1.2]")}`
        : `m-0 font-sans text-[clamp(1.02rem,1.6vmin+0.75rem,2.2rem)] font-bold ${L(1.46, "leading-[1.23]")} tracking-[0.02em] text-ink/90`;
    }
    if (isRelax) {
      return isDark
        ? `m-0 font-serif text-[clamp(1.02rem,3.6vw+0.15rem,1.32rem)] font-medium ${L(1.68, "leading-[1.34]")} tracking-[0.032em] text-white/[0.9] drop-shadow-[0_2px_12px_rgb(var(--ab-c-black-rgb)/0.42)]`
        : `m-0 font-serif text-[clamp(1.02rem,3.6vw+0.15rem,1.32rem)] font-medium ${L(1.68, "leading-[1.34]")} tracking-[0.026em] text-ink/85`;
    }
    return isDark
      ? `m-0 font-serif text-[clamp(0.95rem,3.2vw,1.18rem)] font-medium ${L(1.55, "leading-[1.275]")} tracking-[0.02em] text-white/[0.88] drop-shadow-[0_1px_3px_rgb(var(--ab-c-black-rgb)/0.45)]`
      : `m-0 font-serif text-[clamp(0.98rem,3.4vw,1.22rem)] font-medium ${L(1.55, "leading-[1.275]")} tracking-[0.02em] text-ink/86`;
  })();

  const secondaryLineClass = (() => {
    const S = (tight: string, normal: string) => (bilingual && !nhMobileVideo ? tight : normal);
    if (nhMobileVideo) {
      const wt = nhBoldFx ? "font-black" : "font-bold";
      return `m-0 font-verse-song ${wt} text-white`;
    }
    if (isGoldenVerses) {
      const face = goldenVerseFontFamily === "serif" ? "font-serif" : "font-sans";
      const ink = isDark ? "text-ab-cream-200" : "text-ab-amber-800";
      return `m-0 ${face} text-[clamp(1.76rem,6vw+0.2rem,2.08rem)] font-bold ${S("leading-[1.26]", "leading-[1.42]")} tracking-[0.015em] ${ink}`;
    }
    if (isNature) {
      if (nhLegacyDefault) {
        return isDark
          ? `m-0 font-sans text-[clamp(0.88rem,1.2vmin+0.6rem,1.75rem)] font-bold ${S("leading-[1.26]", "leading-[1.42]")} tracking-[0.015em] text-white/[0.88] [text-shadow:0_1px_2px_rgb(var(--ab-c-black-rgb)/0.42),0_1px_10px_rgb(var(--ab-c-black-rgb)/0.22)]`
          : `m-0 font-sans text-[clamp(0.88rem,1.2vmin+0.6rem,1.75rem)] font-bold ${S("leading-[1.26]", "leading-[1.42]")} text-ink/80`;
      }
      if (natureHomeTypography) {
        const fx = natureHomeSecondaryOnVideo(nhEffect, isDark);
        return isDark
          ? `m-0 ${nhFace} text-[clamp(0.88rem,1.2vmin+0.6rem,1.75rem)] ${nhSecondaryWt} ${S("leading-[1.26]", "leading-[1.42]")} tracking-[0.015em] text-white/[0.88] ${fx}`
          : `m-0 ${nhFace} text-[clamp(0.88rem,1.2vmin+0.6rem,1.75rem)] ${nhSecondaryWt} ${S("leading-[1.26]", "leading-[1.42]")} text-ink/80 ${fx}`;
      }
      return isDark
        ? `m-0 font-sans text-[clamp(0.88rem,1.2vmin+0.6rem,1.75rem)] font-bold ${S("leading-[1.26]", "leading-[1.42]")} tracking-[0.015em] text-white/[0.88] [text-shadow:0_1px_2px_rgb(var(--ab-c-black-rgb)/0.42),0_1px_10px_rgb(var(--ab-c-black-rgb)/0.22)]`
        : `m-0 font-sans text-[clamp(0.88rem,1.2vmin+0.6rem,1.75rem)] font-bold ${S("leading-[1.26]", "leading-[1.42]")} text-ink/80`;
    }
    if (isRelax) {
      return isDark
        ? `m-0 font-serif text-[clamp(0.9rem,3.1vw+0.08rem,1.08rem)] font-semibold ${S("leading-[1.38]", "leading-[1.58]")} tracking-[0.028em] text-white/[0.86] drop-shadow-[0_1px_8px_rgb(var(--ab-c-black-rgb)/0.38)]`
        : `m-0 font-serif text-[clamp(0.9rem,3.1vw+0.08rem,1.08rem)] font-semibold ${S("leading-[1.38]", "leading-[1.58]")} tracking-[0.026em] text-ink/78`;
    }
    return isDark
      ? `m-0 font-serif text-[clamp(0.86rem,2.9vw,1.02rem)] font-semibold ${S("leading-[1.32]", "leading-[1.5]")} text-white/[0.84] drop-shadow-[0_1px_3px_rgb(var(--ab-c-black-rgb)/0.4)]`
      : `m-0 font-serif text-[clamp(0.86rem,2.9vw,1.02rem)] font-semibold ${S("leading-[1.32]", "leading-[1.5]")} text-ink/76`;
  })();

  const refClass = (() => {
    if (nhMobileVideo) {
      const wt = nhBoldFx ? "font-black" : "font-bold";
      /** 出处 = 正文的 0.75 倍（安卓 18sp : 24sp），上间距 12 : 18 */
      return `mt-[0.9em] font-verse-song text-[clamp(0.8125rem,0.3vmin+0.74rem,0.9375rem)] ${wt} leading-[1.45] tracking-[0.12em] text-white/85`;
    }
    if (isGoldenVerses) {
      const face = goldenVerseFontFamily === "serif" ? "font-serif" : "font-sans";
      const ink = isDark ? "text-ab-cream-200" : "text-ab-amber-800";
      if (bilingual) {
        return `mt-2 ${face} text-[26px] font-bold tracking-[0.15em] ${ink} sm:mt-2.5 sm:text-[28px] sm:tracking-[0.16em] [@media(max-height:500px)_and_(orientation:portrait)]:mt-1.5 [@media(max-height:500px)_and_(orientation:portrait)]:text-[24px]`;
      }
      return `mt-3 ${face} text-[26px] font-bold tracking-[0.15em] ${ink} sm:mt-3.5 sm:text-[28px] [@media(max-height:500px)_and_(orientation:portrait)]:mt-2 [@media(max-height:500px)_and_(orientation:portrait)]:text-[24px]`;
    }
    if (isHero) {
      return isDark
        ? "mt-3 text-[10px] font-medium tracking-[0.16em] text-white/46 sm:mt-3.5 sm:text-[11px] sm:tracking-[0.18em]"
        : "mt-3 text-[10px] font-medium tracking-[0.18em] text-muted sm:mt-3.5 sm:text-[11px]";
    }
    if (isNature) {
      if (nhLegacyDefault) {
        if (bilingual) {
          return isDark
            ? "mt-2 font-sans text-[12px] font-bold tracking-[0.14em] text-white/[0.78] sm:mt-2.5 sm:text-[13px] sm:tracking-[0.16em] [text-shadow:0_1px_1px_rgb(var(--ab-c-black-rgb)/0.36),0_1px_10px_rgb(var(--ab-c-black-rgb)/0.22)] [@media(max-height:500px)_and_(orientation:portrait)]:mt-1.5 [@media(max-height:500px)_and_(orientation:portrait)]:text-[11px]"
            : "mt-2 font-sans text-[13px] font-bold tracking-[0.16em] text-ink/80 sm:mt-2.5 sm:text-[14px]";
        }
        return isDark
          ? "mt-3 font-sans text-[12px] font-bold tracking-[0.14em] text-white/[0.78] sm:mt-3.5 sm:text-[13px] sm:tracking-[0.16em] [text-shadow:0_1px_1px_rgb(var(--ab-c-black-rgb)/0.36),0_1px_10px_rgb(var(--ab-c-black-rgb)/0.22)] [@media(max-height:500px)_and_(orientation:portrait)]:mt-2 [@media(max-height:500px)_and_(orientation:portrait)]:text-[11px]"
          : "mt-3 font-sans text-[13px] font-bold tracking-[0.16em] text-ink/80 sm:text-[14px]";
      }
      if (natureHomeTypography) {
        const fx = natureHomeRefOnVideo(nhEffect, isDark);
        if (bilingual) {
          return isDark
            ? `mt-2 ${nhFace} text-[12px] ${nhRefWt} tracking-[0.14em] text-white/[0.78] sm:mt-2.5 sm:text-[13px] sm:tracking-[0.16em] ${fx} [@media(max-height:500px)_and_(orientation:portrait)]:mt-1.5 [@media(max-height:500px)_and_(orientation:portrait)]:text-[11px]`
            : `mt-2 ${nhFace} text-[13px] ${nhRefWt} tracking-[0.16em] text-ink/80 sm:mt-2.5 sm:text-[14px] ${fx}`;
        }
        return isDark
          ? `mt-3 ${nhFace} text-[12px] ${nhRefWt} tracking-[0.14em] text-white/[0.78] sm:mt-3.5 sm:text-[13px] sm:tracking-[0.16em] ${fx} [@media(max-height:500px)_and_(orientation:portrait)]:mt-2 [@media(max-height:500px)_and_(orientation:portrait)]:text-[11px]`
          : `mt-3 ${nhFace} text-[13px] ${nhRefWt} tracking-[0.16em] text-ink/80 sm:text-[14px] ${fx}`;
      }
      if (bilingual) {
        return isDark
          ? "mt-2 font-sans text-[12px] font-bold tracking-[0.14em] text-white/[0.78] sm:mt-2.5 sm:text-[13px] sm:tracking-[0.16em] [text-shadow:0_1px_1px_rgb(var(--ab-c-black-rgb)/0.36),0_1px_10px_rgb(var(--ab-c-black-rgb)/0.22)] [@media(max-height:500px)_and_(orientation:portrait)]:mt-1.5 [@media(max-height:500px)_and_(orientation:portrait)]:text-[11px]"
          : "mt-2 font-sans text-[13px] font-bold tracking-[0.16em] text-ink/80 sm:mt-2.5 sm:text-[14px]";
      }
      return isDark
        ? "mt-3 font-sans text-[12px] font-bold tracking-[0.14em] text-white/[0.78] sm:mt-3.5 sm:text-[13px] sm:tracking-[0.16em] [text-shadow:0_1px_1px_rgb(var(--ab-c-black-rgb)/0.36),0_1px_10px_rgb(var(--ab-c-black-rgb)/0.22)] [@media(max-height:500px)_and_(orientation:portrait)]:mt-2 [@media(max-height:500px)_and_(orientation:portrait)]:text-[11px]"
        : "mt-3 font-sans text-[13px] font-bold tracking-[0.16em] text-ink/80 sm:text-[14px]";
    }
    if (isRelax) {
      if (bilingual) {
        return isDark
          ? "mt-3 text-[10px] font-medium tracking-[0.26em] text-white/46 sm:mt-3.5 sm:text-[11px] sm:tracking-[0.28em]"
          : "mt-3 text-[10px] font-medium tracking-[0.22em] text-muted sm:mt-3.5 sm:text-[11px]";
      }
      return isDark
        ? "mt-5 text-[10px] font-medium tracking-[0.26em] text-white/46 sm:text-[11px] sm:tracking-[0.28em]"
        : "mt-5 text-[10px] font-medium tracking-[0.22em] text-muted sm:text-[11px]";
    }
    return isDark
      ? "mt-2.5 text-[9px] font-medium tracking-[0.2em] text-white/42"
      : "mt-3 text-[9px] font-medium tracking-[0.22em] text-muted";
  })();

  const secondaryRefClass = (() => {
    if (nhMobileVideo) {
      const wt = nhBoldFx ? "font-black" : "font-bold";
      return `${bilingual ? "mt-1" : "mt-1.5"} font-verse-song text-[clamp(0.75rem,0.25vmin+0.69rem,0.875rem)] ${wt} leading-[1.45] text-white`;
    }
    if (isGoldenVerses) {
      const face = goldenVerseFontFamily === "serif" ? "font-serif" : "font-sans";
      const ink = isDark ? "text-ab-cream-200" : "text-ab-amber-800";
      return `${bilingual ? "mt-1" : "mt-1.5"} ${face} text-[22px] font-bold tracking-[0.13em] ${ink} sm:text-[24px] [@media(max-height:500px)_and_(orientation:portrait)]:text-[20px]`;
    }
    if (isNature) {
      if (nhLegacyDefault) {
        return isDark
          ? `${bilingual ? "mt-1" : "mt-1.5"} font-sans text-[10px] font-semibold tracking-[0.12em] text-white/[0.78] [text-shadow:0_1px_1px_rgb(var(--ab-c-black-rgb)/0.36),0_1px_10px_rgb(var(--ab-c-black-rgb)/0.22)] sm:text-[11px] [@media(max-height:500px)_and_(orientation:portrait)]:text-[10px]`
          : `${bilingual ? "mt-1" : "mt-1.5"} font-sans text-[11px] font-semibold tracking-[0.14em] text-ink/80 [text-shadow:0_1px_1px_rgb(var(--ab-c-white-rgb)/0.45),0_1px_8px_rgb(var(--ab-c-black-rgb)/0.08)] sm:text-[12px]`;
      }
      if (natureHomeTypography) {
        const fx = natureHomeRefOnVideo(nhEffect, isDark);
        return isDark
          ? `${bilingual ? "mt-1" : "mt-1.5"} ${nhFace} text-[10px] ${nhRefWt} tracking-[0.12em] text-white/[0.78] sm:text-[11px] ${fx} [@media(max-height:500px)_and_(orientation:portrait)]:text-[10px]`
          : `${bilingual ? "mt-1" : "mt-1.5"} ${nhFace} text-[11px] ${nhRefWt} tracking-[0.14em] text-ink/80 sm:text-[12px] ${fx}`;
      }
      return isDark
        ? `${bilingual ? "mt-1" : "mt-1.5"} font-sans text-[10px] font-semibold tracking-[0.12em] text-white/[0.78] [text-shadow:0_1px_1px_rgb(var(--ab-c-black-rgb)/0.36),0_1px_10px_rgb(var(--ab-c-black-rgb)/0.22)] sm:text-[11px] [@media(max-height:500px)_and_(orientation:portrait)]:text-[10px]`
        : `${bilingual ? "mt-1" : "mt-1.5"} font-sans text-[11px] font-semibold tracking-[0.14em] text-ink/80 [text-shadow:0_1px_1px_rgb(var(--ab-c-white-rgb)/0.45),0_1px_8px_rgb(var(--ab-c-black-rgb)/0.08)] sm:text-[12px]`;
    }
    if (isRelax) {
      return isDark
        ? `${bilingual ? "mt-0.5" : "mt-1"} font-serif text-[9px] font-semibold tracking-[0.14em] text-white/[0.72] [text-shadow:0_1px_2px_rgb(var(--ab-c-black-rgb)/0.4),0_1px_8px_rgb(var(--ab-c-black-rgb)/0.2)] sm:text-[10px]`
        : `${bilingual ? "mt-0.5" : "mt-1"} font-serif text-[9px] font-semibold tracking-[0.14em] text-ink/72 [text-shadow:0_1px_1px_rgb(var(--ab-c-white-rgb)/0.5)] sm:text-[10px]`;
    }
    return isDark
      ? "mt-1 text-[9px] font-semibold tracking-[0.14em] text-white/60 [text-shadow:0_1px_2px_rgb(var(--ab-c-black-rgb)/0.45)]"
      : "mt-1 text-[9px] font-semibold tracking-[0.14em] text-ink/70 [text-shadow:0_1px_1px_rgb(var(--ab-c-white-rgb)/0.4)]";
  })();

  const shellWidth = isHero
    ? "max-w-[min(96vw,34rem)] sm:max-w-[36rem] lg:max-w-[38rem]"
    : isGoldenVerses
      ? "max-w-[min(96vw,40rem)] sm:max-w-[42rem] md:max-w-[44rem] landscape:max-w-[80vw]"
    : isNature
      ? "w-full min-w-0 max-w-[min(100%,80vw)]"
      : isRelax
        ? "max-w-[min(96vw,26rem)] sm:max-w-[28rem] md:max-w-[34rem] lg:max-w-[40rem] landscape:max-w-[min(92vw,44rem)] md:landscape:max-w-[min(86vw,50rem)] lg:landscape:max-w-[min(82vw,56rem)]"
        : "max-w-[19rem] sm:max-w-[21.5rem]";

  const blockquoteStack = (() => {
    if (bilingual) {
      if (isHero) return "space-y-1";
      if (isRelax) return "space-y-1 sm:space-y-1.5";
      if (isNature) return "space-y-1 sm:space-y-1 [@media(max-height:500px)_and_(orientation:portrait)]:space-y-0.5";
      return "space-y-0.5";
    }
    if (isHero) return "space-y-2";
    if (isRelax) return "space-y-2 sm:space-y-2.5";
    if (isNature) return "space-y-1.5 sm:space-y-2 [@media(max-height:500px)]:space-y-1";
    return "space-y-1";
  })();

  const secondaryBlockMargin = bilingual ? (isNature ? "mt-2 sm:mt-2.5" : "mt-2") : isNature ? "mt-4 sm:mt-5" : "mt-4";

  const natureVerseContain =
    isNature ? "break-words [word-break:break-word] [overflow-wrap:anywhere] overflow-x-clip" : "";

  if (!showVerse) {
    return null;
  }

  const cinematicNatureFadeMs = Math.max(HOME_VERSE_FADE_MS, 4000);
  const natureFadeMs = nhMobileVideo ? NATURE_HOME_VERSE_FADE_MS : cinematicNatureFadeMs;
  const nhBodyShadowStyle = nhMobileVideo
    ? natureHomeVerseShadowStyle(nhEffect, "body", prefersReducedMotion)
    : undefined;
  const nhRefShadowStyle = nhMobileVideo
    ? natureHomeVerseShadowStyle(nhEffect, "ref", prefersReducedMotion)
    : undefined;
  const nhContrastStyle = nhMobileVideo && showSecondary
    ? natureHomeVerseContrastStyle(nhEffect, prefersReducedMotion)
    : undefined;
  const nhBarStrip = nhMobileVideo && nhEffect === "barStrip";

  const verseContent = (
    <>
        {primaryFlowText ? (
          <p
            key={`${safeIndex}-p-flow`}
            className={`${lineClass} ${natureTightLineClamp ? "" : flowPrettyClass} ${natureClampPrimary}`.trim()}
            style={
              isGoldenVerses
                ? goldenVerseTextShadowStyle(goldenVerseTextEffect, "primary", prefersReducedMotion)
                : nhBodyShadowStyle
            }
            data-golden-fit={isGoldenVerses ? "line" : undefined}
          >
            {primaryFlowText}
          </p>
        ) : null}
        <footer
          className={`${refClass} ${natureClampFoot}`.trim()}
          style={
            isGoldenVerses
              ? goldenVerseTextShadowStyle(goldenVerseTextEffect, "ref", prefersReducedMotion)
              : nhRefShadowStyle
          }
          data-golden-fit={isGoldenVerses ? "ref" : undefined}
        >
          {HOME_VERSES[safeIndex]?.ref ?? ""}
        </footer>
        {showSecondary ? (
          <div className={secondaryBlockMargin}>
            {secondaryFlowText ? (
              <p
                key={`${safeIndex}-s-flow`}
                className={`${secondaryLineClass} ${natureTightLineClamp ? "" : flowPrettyClass} ${natureClampSecondary}`.trim()}
                style={
                  isGoldenVerses
                    ? goldenVerseTextShadowStyle(goldenVerseTextEffect, "secondary", prefersReducedMotion)
                    : nhContrastStyle
                }
                data-golden-fit={isGoldenVerses ? "secondary" : undefined}
              >
                {secondaryFlowText}
              </p>
            ) : null}
            {sec?.ref ? (
              <footer
                className={`${secondaryRefClass} ${natureClampFoot}`.trim()}
                style={
                  isGoldenVerses
                    ? goldenVerseTextShadowStyle(goldenVerseTextEffect, "ref", prefersReducedMotion)
                    : nhRefShadowStyle
                }
                data-golden-fit={isGoldenVerses ? "ref" : undefined}
              >
                {sec.ref}
              </footer>
            ) : null}
          </div>
        ) : null}
    </>
  );

  const blockquoteEl = (
    <blockquote
      className={`m-0 text-center ${nhMobileVideo ? "transition-opacity" : "transition-[opacity,transform,filter]"} ${blockquoteStack} ${isNature ? "min-w-0 max-w-full" : ""} ${readChapterHref ? "cursor-pointer" : ""}`.trim()}
      style={{
        opacity: homeVerseVisible ? 1 : 0,
        transform:
          nhMobileVideo || prefersReducedMotion
            ? "none"
            : homeVerseVisible
              ? "translate3d(0, 0, 0) scale(1)"
              : "translate3d(0, 10px, 0) scale(0.992)",
        filter: nhMobileVideo || prefersReducedMotion ? "none" : homeVerseVisible ? "blur(0px)" : "blur(6px)",
        transitionDuration: `${prefersReducedMotion ? Math.min(800, natureFadeMs) : isNature ? natureFadeMs : HOME_VERSE_FADE_MS}ms`,
        transitionTimingFunction: nhMobileVideo ? "ease-in-out" : isNature ? "cubic-bezier(0.22, 1, 0.36, 1)" : "ease-in-out",
      }}
    >
      {nhBarStrip ? (
        <div className="mx-auto max-w-[88%] overflow-hidden rounded-[10px] bg-black/30 px-2.5 py-2">
          {verseContent}
        </div>
      ) : (
        verseContent
      )}
    </blockquote>
  );

  return (
    <div
      ref={goldenShellRef}
      className={`mx-auto w-full ${shellWidth} text-center ${natureVerseContain} ${className}`.trim()}
      aria-live="polite"
      aria-atomic="true"
    >
      {readChapterHref ? (
        <Link
          href={readChapterHref}
          className="block rounded-lg outline-none transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-white/35 focus-visible:ring-offset-2 focus-visible:ring-offset-transparent motion-reduce:transition-none"
          aria-label={activeVerse?.ref ?? undefined}
        >
          {blockquoteEl}
        </Link>
      ) : (
        blockquoteEl
      )}
    </div>
  );
}
