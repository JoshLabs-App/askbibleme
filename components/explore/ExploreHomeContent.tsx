"use client";

import Link from "next/link";
import { ShellUserSheetContent } from "@/components/shell/ShellUserSheetContent";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { ExploreGreetingNameModal } from "@/components/explore/ExploreGreetingNameModal";
import { ExploreReadingHabitStats } from "@/components/explore/ExploreReadingHabitStats";
import { ExploreSiblingAppsCard } from "@/components/explore/ExploreSiblingAppsCard";
import "./explore-light-modules.css";
import { ShellMaterialCommunityIcon } from "@/components/shell/ShellMaterialCommunityIcon";
import { useAskbibleUser } from "@/components/auth/AskbibleUserProvider";
import { useLocale } from "@/components/i18n/LocaleProvider";
import type { ExploreModulesBundle } from "@/lib/explore/explore-modules-bundle-types";
import { EXPLORE_FEATURED_ARTICLE_ICON_BY_SLUG } from "@/lib/explore/explore-featured-article-icons";
import { exploreFeaturedArticleLabel } from "@/lib/explore/explore-featured-article-labels";
import {
  exploreArticleHref,
  isExploreFeaturedArticleSlug,
} from "@/lib/explore/explore-featured-article-slugs";
import type { ExploreFeaturedArticleView } from "@/lib/explore/read-explore-featured-article-localized";
import type { AppLocale } from "@/lib/i18n/config";
import {
  normalizeExploreDisplayName,
  readExploreDisplayName,
  writeExploreDisplayName,
} from "@/lib/explore/explore-birth-year-prefs";
import { formatGreetingDisplayName } from "@/lib/read/greeting-display-name";
import { useExploreHomeContentRefresh } from "@/hooks/useExploreHomeContentRefresh";
import {
  isReadingPlannerExploreSlug,
  readingPlannerHref,
} from "@/lib/explore/reading-planner-routes";
import { achCopy } from "@/lib/achievements/achievement-copy";
import { openAskBibleSignIn } from "@/lib/auth/native-shell-auth";

type Props = {
  exploreModulesBundle: ExploreModulesBundle;
  featuredByLocale: Record<AppLocale, ExploreFeaturedArticleView[]>;
};

/**
 * 探索页以安卓 `ExploreScreen.kt` 为准（DECISIONS D-12）：
 * 问候 → 年度进度 + 三个统计数 → 成就 → 使用时长 → 最近阅读 → 收藏 → 查经资料文章格子。
 * 欢迎 / 读经计划 / 圣经人物等功能格子不在这里出入口（页面本身还在）。
 */
export function ExploreHomeContent({ exploreModulesBundle, featuredByLocale }: Props) {
  const router = useRouter();
  const { t, locale } = useLocale();
  const { user } = useAskbibleUser();
  const { featuredArticles: liveFeaturedArticles } = useExploreHomeContentRefresh({
    initialModulesBundle: exploreModulesBundle,
    initialFeaturedByLocale: featuredByLocale,
  });
  const [exploreDisplayName, setExploreDisplayName] = useState<string | null>(null);
  const [nameEditorOpen, setNameEditorOpen] = useState(false);

  useEffect(() => {
    setExploreDisplayName(readExploreDisplayName());
  }, []);

  const rawGreetingName = (exploreDisplayName?.trim() || user?.name || "").trim();
  const greetingName = user
    ? formatGreetingDisplayName(rawGreetingName) || achCopy("native.authDefaultName", locale)
    : "";
  const greetingTitle = user
    ? locale === "en"
      ? `Peace, ${greetingName}`
      : `平安，${greetingName}`
    : locale === "en"
      ? "Peace, Pilgrim"
      : locale === "zh-TW"
        ? "平安，天路客"
        : "平安，天路客";
  const greetingSubtitle = user
    ? locale === "en"
      ? "Explore · Quietly enter God's Word"
      : locale === "zh-TW"
        ? "探索 · 安靜進入神的話語"
        : "探索 · 安静进入神的话语"
    : locale === "en"
      ? "Tap to sign in and sync notes & seals ›"
      : locale === "zh-TW"
        ? "點此登入，跨設備同步印記與摘錄 ›"
        : "点此登录，跨设备同步印记与摘录 ›";

  const gridFeaturedArticles = liveFeaturedArticles.filter(
    (article) => !isReadingPlannerExploreSlug(article.slug),
  );

  const onGreetingPress = useCallback(() => {
    if (user) {
      setNameEditorOpen(true);
      return;
    }
    openAskBibleSignIn((href) => router.push(href), "/explore");
  }, [router, user]);

  const renderFeaturedArticleTile = (article: ExploreFeaturedArticleView) => {
    const icon = isExploreFeaturedArticleSlug(article.slug)
      ? EXPLORE_FEATURED_ARTICLE_ICON_BY_SLUG[article.slug]
      : "file-document-outline";
    const href = isReadingPlannerExploreSlug(article.slug)
      ? readingPlannerHref()
      : exploreArticleHref(article.slug);

    return (
      <Link key={article.slug} href={href} className="explore-icon-tile">
        <span aria-hidden className="explore-icon-circle">
          <ShellMaterialCommunityIcon name={icon} size={28} />
        </span>
        <span className="explore-icon-label">
          {exploreFeaturedArticleLabel(article.slug, locale) ?? article.exploreLabel}
        </span>
      </Link>
    );
  };

  return (
    <div className="explore-home">
      <div className="mx-auto mb-5 flex w-full max-w-[460px] items-start justify-between gap-3 px-0 pt-3">
        <button
          type="button"
          className="block min-w-0 border-0 bg-transparent p-0 text-left"
          onClick={onGreetingPress}
          aria-label={user ? t("pages.explore.greetingEditA11y") : greetingTitle}
        >
          <h1 className="ab-page-title" data-compact-title={locale === "en" ? "Explore" : locale === "zh-TW" ? "探索" : "探索"}>
            {greetingTitle}
          </h1>
          {/* 未登录时不再显示「点此登录」：下方登录卡已在大标题正下方 */}
          {user ? (
            <p className="mt-1 mb-0 text-[13px] text-[var(--ab-c-umber-500)] dark:text-[var(--ab-ink-secondary)]">
              {greetingSubtitle}
            </p>
          ) : null}
        </button>
      </div>

      {/* 账户与设置放在探索页最上面（JOSHUA 2026-12-10「设置里面内容放出来在这个页」「这部分应该放最上面」）；与原头像弹层同一个组件 */}
      <section className="explore-settings mx-auto mb-6 w-full max-w-[460px] px-0">
        <div className="explore-settings__card">
          <ShellUserSheetContent onClose={() => {}} part="top" />
        </div>
      </section>

      <ExploreReadingHabitStats />

      <section className="explore-page-section px-0">
        <div
          className={[
            "explore-icon-grid",
            gridFeaturedArticles.length + 1 === 4 ? "explore-icon-grid--cols-4" : "",
          ]
            .filter(Boolean)
            .join(" ")}
        >
          <Link href="/explore/figures" className="explore-icon-tile">
            <span aria-hidden className="explore-icon-circle">
              <ShellMaterialCommunityIcon name="account-group-outline" size={28} />
            </span>
            <span className="explore-icon-label">{t("pages.explore.figuresIconLabel")}</span>
          </Link>
          {gridFeaturedArticles.map(renderFeaturedArticleTile)}
        </div>
      </section>

      <div className="mx-auto mt-8 w-full max-w-[460px] px-0">
        <ExploreSiblingAppsCard />
      </div>

      {/* 反馈、安装、检查更新、回主页放页底，无底色（JOSHUA 2026-12-10「这部分放最下面，不需要底色」） */}
      <section className="explore-settings-foot mx-auto mt-6 w-full max-w-[460px] px-0">
        <ShellUserSheetContent onClose={() => {}} part="bottom" />
      </section>


      {user ? (
        <ExploreGreetingNameModal
          open={nameEditorOpen}
          initialName={
            normalizeExploreDisplayName(exploreDisplayName || user.name || "") || greetingName
          }
          onClose={() => setNameEditorOpen(false)}
          onSave={async (name) => {
            const ok = writeExploreDisplayName(name);
            if (!ok) return;
            setExploreDisplayName(normalizeExploreDisplayName(name));
            setNameEditorOpen(false);
          }}
        />
      ) : null}
    </div>
  );
}
