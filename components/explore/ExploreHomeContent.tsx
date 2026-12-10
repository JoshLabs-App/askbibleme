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
import { isNativeAppShellRuntime, openAskBibleSignIn } from "@/lib/auth/native-shell-auth";
import { EmailLoginForm } from "@/components/auth/EmailLoginForm";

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
  const [loginOpen, setLoginOpen] = useState(false);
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
      ? "Sign in · sync favorites, notes and progress ›"
      : locale === "zh-TW"
        ? "登入 · 同步收藏、筆記與讀經進度 ›"
        : "登录 · 同步收藏、笔记与读经进度 ›";

  const gridFeaturedArticles = liveFeaturedArticles.filter(
    (article) => !isReadingPlannerExploreSlug(article.slug),
  );

  const onGreetingPress = useCallback(() => {
    if (user) {
      setNameEditorOpen(true);
      return;
    }
    // 网页与新壳：就地展开邮箱登录（JOSHUA 2026-12-10「不要全页」）；旧原生壳仍走原生登录
    const legacyNative =
      isNativeAppShellRuntime() && document.documentElement.dataset.pureWebShell !== "1";
    if (legacyNative) {
      openAskBibleSignIn((href) => router.push(href), "/explore");
      return;
    }
    setLoginOpen((v) => !v);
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
          <p
            className={
              user
                ? "mt-1 mb-0 text-[13px] text-[var(--ab-c-umber-500)] dark:text-[var(--ab-ink-secondary)]"
                : "mt-1 mb-0 text-[13px] text-[var(--ab-c-amber-800)] dark:text-[var(--ab-accent-ink)]"
            }
          >
            {greetingSubtitle}
          </p>
        </button>
      </div>

      {/* 未登录：点大标题下那行，就地展开邮箱登录，不跳整页（JOSHUA 2026-12-10） */}
      {!user && loginOpen ? (
        <section className="explore-inline-login mx-auto mb-6 w-full max-w-[460px]">
          <EmailLoginForm onSuccess={() => setLoginOpen(false)} />
        </section>
      ) : null}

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
