"use client";

import { Fragment, useCallback } from "react";
import {
  getCompanionModuleItems,
  SfCheckIcon,
  SfPlusIcon,
  CompanionGroupDivider,
  isCompanionGroupStart,
} from "@/components/bible/ReadChapterCompanion-parts";
import { useReadWideShell } from "@/components/bible/ReadWideQuickPanels";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { toZhTwText } from "@/lib/i18n/zh-tw-text";
import {
  toggleCompanionModule,
  useCompanionModulesPrefs,
  type CompanionModuleKey,
} from "@/lib/read/companion-modules-prefs";

/** 宽屏章末统一伴读轻模块胶囊条：与手机版 5 枚模块完全同源，点任一未开启项自动展开右侧伴读栏 */
export function ReadWideEndCards() {
  const { locale } = useLocale();
  const prefs = useCompanionModulesPrefs();
  const { rightPanel, openCompanionModule } = useReadWideShell();
  const zhText = useCallback(
    (text: string) => (locale === "zh-TW" ? toZhTwText(text) : text),
    [locale],
  );
  const items = getCompanionModuleItems(locale, zhText);

  const heading =
    locale === "en" ? "Companion modules (optional)" : zhText("自由组合伴读轻模块");

  const handleToggle = (key: CompanionModuleKey) => {
    const isEnabled = prefs[key];
    if (!isEnabled || rightPanel !== "companion") {
      openCompanionModule(key);
      return;
    }
    toggleCompanionModule(key);
  };

  return (
    <section className="read-wide-end-cards" aria-label={heading}>
      <div className="read-companion-quiet-optin read-wide-end-companion-bar">
        <span className="read-companion-quiet-optin-label">{heading}</span>
        <div className="read-companion-pill-group">
          {items.map((item) => {
            const pressed = prefs[item.key];
            return (
              <Fragment key={item.key}>
                {isCompanionGroupStart(item.key) ? <CompanionGroupDivider /> : null}
              <button
                type="button"
                className="read-companion-toggle-pill"
                aria-pressed={pressed}
                onClick={() => handleToggle(item.key)}
              >
                {pressed ? <SfCheckIcon /> : <SfPlusIcon />}
                <span>{item.optInLabel}</span>
              </button>
              </Fragment>
            );
          })}
        </div>
      </div>
    </section>
  );
}
