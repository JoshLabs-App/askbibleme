import { cookies, headers } from "next/headers";
import { ExploreParchmentChrome } from "@/components/explore/ExploreParchmentChrome";
import { ExploreScriptureAccordionContent } from "@/components/explore/ExploreScriptureAccordionContent";
import { KandaoMapStage } from "@/components/panorama/KandaoMapStage";
import { readExploreModulesBundleSync } from "@/lib/explore/explore-modules-bundle-store";
import {
  getExploreStagedRemoteModule,
  hasExploreStagedRemotePoolContent,
  resolveExploreStagedEntryLabel,
} from "@/lib/explore/explore-home-config";
import { loadExploreRefVerseTextsAllLocales } from "@/lib/explore/explore-scripture-ref";
import { getExploreStagedEntry, type ExploreStagedEntryId } from "@/lib/explore/explore-staged-entries";
import { resolveRequestLocale } from "@/lib/i18n/request-locale";
import type { AppLocale } from "@/lib/i18n/config";
import { toZhTwText } from "@/lib/i18n/zh-tw-text";

function resolveRemoteModulePageTitle(
  locale: AppLocale,
  module: NonNullable<ReturnType<typeof getExploreStagedRemoteModule>>,
  entryLabel: string,
): string {
  if (locale === "en") {
    return (module.pageTitleEn || module.pageTitle || entryLabel).trim();
  }
  if (locale === "zh-TW") {
    return toZhTwText((module.pageTitleTw || module.pageTitle || entryLabel).trim());
  }
  return (module.pageTitle || entryLabel).trim();
}

type Props = {
  entryId: ExploreStagedEntryId;
};

/** 预埋探索入口：经文池有远程配置则显示汇编，否则空白占位（对齐 App `ExploreStagedEntryScreen`）。 */
export async function ExploreStagedEntryPage({ entryId }: Props) {
  const bundle = readExploreModulesBundleSync(process.cwd());
  const entry = getExploreStagedEntry(entryId);
  const cookieStore = await cookies();
  const headerList = await headers();
  const locale = resolveRequestLocale(cookieStore, headerList.get("accept-language"));
  const remoteModule = bundle ? getExploreStagedRemoteModule(bundle, entryId) : null;
  const entryLabel =
    entry && bundle ? resolveExploreStagedEntryLabel(entry, locale, bundle) : entryId;

  if (remoteModule && hasExploreStagedRemotePoolContent(remoteModule)) {
    const categories = remoteModule.categories.map((category, index) => ({
      title: category.title,
      titleEn: remoteModule.titlesEn?.[index],
      refs: category.refs,
    }));
    const refs = categories.flatMap((c) => c.refs);
    /**
     * 组件已改为接收全语言（见 ExploreScriptureAccordionContent）。本页仍按请求语言
     * 算标题与提示语，因此保持动态渲染——它是预埋入口，访问量极低，不值得为静态化
     * 把那几处文案也搬到客户端。
     */
    const verseTextsByLocale = await loadExploreRefVerseTextsAllLocales({
      refs,
      bookAbbrMap: remoteModule.bookAbbrToId,
    });
    const pageTitle = resolveRemoteModulePageTitle(locale, remoteModule, entryLabel);
    const tapHint = locale === "en" ? "Tap a section to expand or collapse" : "点按分类可展开或收起";

    return (
      <ExploreParchmentChrome>
        <ExploreScriptureAccordionContent
          backLabelKey="pages.explore.wordOfGodBack"
          titleKey="pages.explore.wordOfGodTitle"
          subtitleKey="pages.explore.wordOfGodSubtitle"
          titleOverride={pageTitle}
          subtitleOverride={tapHint}
          categories={categories}
          bookAbbrMap={remoteModule.bookAbbrToId}
          verseTextsByLocale={verseTextsByLocale}
        />
      </ExploreParchmentChrome>
    );
  }

  if (entryId === "bible-maps") {
    return (
      <ExploreParchmentChrome>
        <div className="mx-auto w-full max-w-[820px] px-4 pb-24 pt-4">
          <h1 className="ab-page-title mb-3">{entryLabel}</h1>
          <KandaoMapStage seamlessRead defaultTab="journey" refSource="askbible-explore" />
        </div>
      </ExploreParchmentChrome>
    );
  }

  const placeholder = locale === "en" ? "Coming soon." : "内容筹备中。";

  return (
    <ExploreParchmentChrome>
      <div className="explore-staged-placeholder">
        <h1 className="explore-staged-placeholder__title">{entryLabel}</h1>
        <p className="explore-staged-placeholder__lead">{placeholder}</p>
      </div>
    </ExploreParchmentChrome>
  );
}
