"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useLocale } from "@/components/i18n/LocaleProvider";

const BACK_LINK_CLASS =
  "text-amber-900/72 underline decoration-amber-800/25 underline-offset-[0.2em] hover:text-amber-950 dark:text-stone-400 dark:hover:text-stone-200";

/**
 * 读经计划详情页顶部：返回链接 + 标题 / 副标题 / 简介（各计划详情页同一份，准则 A+）。
 * `children` 放在标题区内、简介之后（启用按钮、说明等）。
 */
export function ReadPlanDetailHeading({
  title,
  subtitle,
  blurb,
  children,
}: {
  title: string;
  subtitle?: string;
  blurb?: string;
  children?: ReactNode;
}) {
  const { t, locale } = useLocale();
  const subLang = locale === "en" ? "zh-CN" : "en";
  return (
    <>
      <p className="mb-4 text-[11px] font-medium tracking-[0.12em] text-amber-900/55 dark:text-stone-400">
        <Link href="/read/plans" className={BACK_LINK_CLASS}>
          {t("pages.read.planDetailBackPlans")}
        </Link>
        <span className="mx-2 text-amber-800/35 dark:text-stone-600">·</span>
        <Link href="/read" className={BACK_LINK_CLASS}>
          {t("pages.read.catalogBack")}
        </Link>
      </p>

      <header className="border-b border-amber-900/10 pb-5 dark:border-stone-600/25">
        <h1 className="ab-page-title">{title}</h1>
        {subtitle ? (
          <p className="mt-1.5 text-pretty text-[0.9rem] text-amber-800/72 dark:text-stone-400" lang={subLang}>
            {subtitle}
          </p>
        ) : null}
        {blurb ? (
          <p className="mt-4 text-pretty text-[0.875rem] leading-relaxed text-amber-900/80 dark:text-stone-300">{blurb}</p>
        ) : null}
        {children}
      </header>
    </>
  );
}
