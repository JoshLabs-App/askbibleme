"use client";

import { useMemo, useState } from "react";
import { ShellMaterialCommunityIcon } from "@/components/shell/ShellMaterialCommunityIcon";
import { DevotionOptionIcon } from "@/components/shell/devotion-option-icon";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { getAskBibleBrandName } from "@/lib/askbible-product-name";
import type { AppLocale } from "@/lib/i18n/config";
import { getLocalePickerLabel } from "@/lib/i18n/locale-display-labels";
import { toZhTwText } from "@/lib/i18n/zh-tw-text";
import {
  getCompanionNeedOptions,
  getSolutionCards,
  type CompanionNeedOption,
  type SolutionCard,
} from "@/lib/onboarding/onboarding-devotion-data";
import {
  completeOnboardingDevotionIntro,
  type CompanionNeedId,
} from "@/lib/onboarding/onboarding-devotion-prefs";

const LOGO_YELLOW = "#ffb101";

type OnboardingDevotionIntroProps = {
  onComplete: () => void;
};



function OnboardingNeedStep({
  locale,
  onLocaleChange,
  selectedNeeds,
  onToggleNeed,
  options,
}: {
  locale: AppLocale;
  onLocaleChange: (next: AppLocale) => void;
  selectedNeeds: CompanionNeedId[];
  onToggleNeed: (id: CompanionNeedId) => void;
  options: CompanionNeedOption[];
}) {
  const zhText = (text: string) => (locale === "zh-TW" ? toZhTwText(text) : text);

  return (
    <div>
      <div className="mb-3.5 flex flex-wrap justify-center gap-2.5">
        {(["en", "zh-TW", "zh-CN"] as const).map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => onLocaleChange(item)}
            aria-pressed={locale === item}
            aria-label={getLocalePickerLabel(item)}
            className={[
              "inline-flex min-h-9 items-center justify-center rounded-full border px-3.5 text-[13px] font-semibold transition",
              locale === item
                ? "border-ab-gold/[0.72] bg-ab-gold/[0.16]"
                : "border-ab-amber-800/[0.18] dark:border-[var(--ab-border)] bg-white/70 dark:bg-[var(--ab-surface-elevated)]",
            ].join(" ")}
          >
            {getLocalePickerLabel(item)}
          </button>
        ))}
      </div>
      <h2 className="text-center text-[clamp(1.35rem,4vw,1.75rem)] font-bold leading-snug tracking-[0.01em] text-[var(--ab-c-bark-850)] dark:text-[var(--ab-ink)]">
        {locale === "en" ? "What kind of support do you need most?" : zhText("你最需要哪一种陪伴？")}
      </h2>
      <div className="mt-3.5 space-y-2.5">
        {options.map((option) => {
          const selected = selectedNeeds.includes(option.id);
          return (
            <button
              key={option.id}
              type="button"
              onClick={() => onToggleNeed(option.id)}
              className={[
                "flex w-full items-center gap-2.5 rounded-[var(--ab-radius-card)] border px-3 py-3 text-left transition",
                selected
                  ? "border-ab-gold/[0.55] bg-ab-paper-50/[0.95] dark:bg-[var(--ab-surface-elevated)]"
                  : "border-ab-amber-800/[0.2] dark:border-[var(--ab-border)] bg-ab-paper-50/[0.88] dark:bg-[var(--ab-surface-elevated)]",
              ].join(" ")}
            >
              <span
                className={[
                  "inline-flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-[11px] text-[18px]",
                  selected ? "bg-ab-gold/[0.22]" : "bg-ab-gold/[0.12]",
                ].join(" ")}
              >
                <DevotionOptionIcon icon={option.icon} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[16px] font-semibold leading-snug text-ink">{option.title}</span>
                <span className="mt-0.5 block whitespace-pre-line text-[14px] leading-relaxed text-ab-bark-850/[0.76] dark:text-[var(--ab-ink-secondary)]">
                  {option.description}
                </span>
              </span>
              <span
                className={[
                  "inline-flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full text-[14px] font-bold",
                  selected ? "text-[var(--ab-c-gold)]" : "text-ab-amber-800/[0.45] dark:text-[var(--ab-ink-faint)]",
                ].join(" ")}
                aria-hidden
              >
                <ShellMaterialCommunityIcon
                  name={selected ? "check-circle" : "checkbox-blank-circle-outline"}
                  size={18}
                  color="currentColor"
                />
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function OnboardingSolutionStep({ locale, cards }: { locale: AppLocale; cards: SolutionCard[] }) {
  const zhText = (text: string) => (locale === "zh-TW" ? toZhTwText(text) : text);

  return (
    <div>
      <h2 className="text-center text-[clamp(1.35rem,4vw,1.75rem)] font-bold leading-snug tracking-[0.01em] text-[var(--ab-c-bark-850)] dark:text-[var(--ab-ink)]">
        {locale === "en" ? "What Makes This Different" : zhText("这里与众不同")}
      </h2>
      <p className="mt-1.5 px-2 text-center text-[14px] leading-relaxed text-ab-bark-850/[0.74] dark:text-[var(--ab-ink-secondary)]">
        {locale === "en"
          ? "No pressure. No performance. With devotional music and Scripture support, you can always return to God's Word."
          : zhText("不靠压力，不靠打卡；用音乐灵修 + 经文支持，帮你稳定地回到神的话语。")}
      </p>
      <div className="mt-3.5 space-y-2.5">
        {cards.map((card) => (
          <article
            key={card.id}
            className="flex items-center gap-2.5 rounded-[var(--ab-radius-card)] border border-ab-amber-800/[0.2] dark:border-[var(--ab-border)] bg-ab-paper-50/[0.88] dark:bg-[var(--ab-surface-elevated)] px-3 py-3"
          >
            <span className="inline-flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-[11px] bg-ab-gold/[0.16] text-[18px]">
              <DevotionOptionIcon icon={card.icon} />
            </span>
            <div className="min-w-0 flex-1">
              <h3 className="whitespace-pre-line text-[16px] font-semibold leading-snug text-ink">{card.title}</h3>
              <p className="mt-0.5 whitespace-pre-line text-[14px] leading-relaxed text-ab-bark-850/[0.76] dark:text-[var(--ab-ink-secondary)]">
                {card.description}
              </p>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

export function OnboardingDevotionIntro({ onComplete }: OnboardingDevotionIntroProps) {
  const { locale, setLocale } = useLocale();
  const zhText = (text: string) => (locale === "zh-TW" ? toZhTwText(text) : text);
  const [step, setStep] = useState<1 | 2>(1);
  const [selectedNeeds, setSelectedNeeds] = useState<CompanionNeedId[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const companionNeedOptions = useMemo(() => getCompanionNeedOptions(locale), [locale]);
  const solutionCards = useMemo(() => getSolutionCards(locale), [locale]);
  const isLastStep = step === 2;

  const progressText = useMemo(() => {
    if (locale === "en") return step === 1 ? "Step 1 of 2" : "Step 2 of 2";
    return step === 1 ? zhText("第 1 步（共 2 步）") : zhText("第 2 步（共 2 步）");
  }, [locale, step]);

  const toggleNeed = (id: CompanionNeedId) => {
    setSelectedNeeds((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  };

  const openDevotionCompanionSpace = async () => {
    if (submitting) return;
    setSubmitting(true);
    await completeOnboardingDevotionIntro(selectedNeeds);
    onComplete();
  };

  const handleSkip = async () => {
    if (submitting) return;
    setSubmitting(true);
    await completeOnboardingDevotionIntro([]);
    onComplete();
  };

  const handlePrimaryButtonPress = () => {
    if (step === 1) {
      setStep(2);
      return;
    }
    void openDevotionCompanionSpace();
  };

  return (
    <div className="fixed inset-0 z-[130] overflow-y-auto bg-ab-cream-200 dark:bg-[var(--ab-bg)]">
      <div className="pointer-events-none absolute -bottom-9 -left-11 h-[148px] w-[148px] rounded-full bg-[rgb(var(--ab-c-umber-500-rgb)/0.09)]" />
      <div className="pointer-events-none absolute -bottom-14 -right-13 h-[180px] w-[180px] rounded-full bg-ab-gold/[0.1]" />

      <div className="relative mx-auto flex min-h-full w-full max-w-lg flex-col px-5 pb-6 pt-[calc(var(--askbible-safe-top,env(safe-area-inset-top,0px))+1rem)]">
        <div className="pt-1.5">
          <div className="flex min-h-6 items-center justify-end">
            <button
              type="button"
              onClick={() => void handleSkip()}
              className="px-1 text-[14px] font-semibold text-ab-umber-700/[0.76] dark:text-[var(--ab-ink-secondary)]"
            >
              {locale === "en" ? "Skip" : zhText("跳过")}
            </button>
          </div>
          <p className="text-center text-[18px] font-semibold tracking-[0.04em] text-ab-umber-700 dark:text-[var(--ab-ink)]">{getAskBibleBrandName(locale)}</p>
          <div className="mx-auto mt-2 h-px w-[86px] bg-ab-gold/[0.62]" />
          <p className="mt-3 text-center text-[13px] text-ab-umber-700/[0.76] dark:text-[var(--ab-ink-secondary)]">{progressText}</p>
          <div className="mt-2 flex justify-center gap-2">
            <span className="h-[5px] w-6 rounded-full bg-[var(--ab-c-gold)]" />
            <span
              className={[
                "h-[5px] w-6 rounded-full",
                step === 2 ? "bg-[var(--ab-c-gold)]" : "bg-ab-gold/[0.28]",
              ].join(" ")}
            />
          </div>
        </div>

        <div className="mt-2 flex-1 pb-[max(1rem,env(safe-area-inset-bottom))]">
          {step === 1 ? (
            <OnboardingNeedStep
              locale={locale}
              onLocaleChange={setLocale}
              selectedNeeds={selectedNeeds}
              onToggleNeed={toggleNeed}
              options={companionNeedOptions}
            />
          ) : (
            <OnboardingSolutionStep locale={locale} cards={solutionCards} />
          )}

          <div className="mt-2 pt-2">
            <button
              type="button"
              onClick={handlePrimaryButtonPress}
              disabled={submitting}
              className={[
                "inline-flex min-h-[54px] w-full items-center justify-center rounded-full px-4 text-[16px] font-bold tracking-[0.02em] text-ab-ink-900 transition",
                submitting ? "opacity-45" : "hover:brightness-[0.98] active:scale-[0.99]",
              ].join(" ")}
              style={{ backgroundColor: LOGO_YELLOW }}
            >
              {isLastStep
                ? locale === "en"
                  ? "Open my space"
                  : zhText("打开我的空间")
                : locale === "en"
                  ? "Next"
                  : zhText("下一步")}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
