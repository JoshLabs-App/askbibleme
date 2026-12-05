import { Suspense, lazy, useCallback, useEffect, useState } from "react";
import { ExploreParchmentChrome } from "@/components/explore/ExploreParchmentChrome";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { NarrowParchmentChrome } from "@/components/shell/NarrowParchmentChrome";
import { ScriptureChrome } from "@/components/scripture/ScriptureChrome";
import { ShellTemplateChromeLayout } from "@/components/shell/ShellTemplateChromeLayout";
import type { readExploreFeaturedArticles } from "@/lib/explore/explore-featured-articles";
import { EMPTY_EXPLORE_MODULES_BUNDLE, type ExploreModulesBundle } from "@/lib/explore/explore-modules-bundle-types";
import type { AppLocale } from "@/lib/i18n/config";
import type { LegacyFigureProfile } from "@/lib/legacy-figure-preview";
import type { MusicCompanionStore } from "@/lib/music-companion/types";
import type { readNatureSettings } from "@/lib/nature/read-nature-settings";
import { natureSettingsRevision } from "@/lib/nature/nature-settings-revision";
import type { readLegacyFiguresTimelineBookRows } from "@/lib/read-legacy-figures-timeline";
import type { readRelaxSettings } from "@/lib/relax/read-relax-settings";
import { WEB_APP_HOME_PATH } from "@/lib/web-app-home-path";
import "@/app/(app-shell)/explore/explore-parchment.css";
import "@/app/(app-shell)/read/read-chapter-surfaces.css";
import "@/components/panorama/panorama.css";
import "@/components/figures/figure-parchment.css";
import "@/app/(app-shell)/explore/figures/legacy-figures.css";
import "@/app/(app-shell)/music/music-home.css";
import "@/app/(app-shell)/narrow-parchment.css";
import bootstrapShell from "../generated/bootstrap-shell.json";
import { useRouter, useSearchParams } from "../shims/next-navigation";

// 每个探索子页的界面按需加载，人物页不再整包下载全部探索页（D-304）
const AboutPage = lazy(() => import("@/components/about/AboutPage").then((m) => ({ default: m.AboutPage })));
const AchievementsView = lazy(() => import("@/components/achievements/AchievementsView").then((m) => ({ default: m.AchievementsView })));
const ExploreArticleScriptureContent = lazy(() => import("@/components/explore/ExploreArticleScriptureContent").then((m) => ({ default: m.ExploreArticleScriptureContent })));
const ExploreFigureDetailClient = lazy(() => import("@/components/explore/ExploreFigureDetailClient").then((m) => ({ default: m.ExploreFigureDetailClient })));
const ExploreFiguresPageClient = lazy(() => import("@/components/explore/ExploreFiguresPageClient").then((m) => ({ default: m.ExploreFiguresPageClient })));
const ExploreHistoricalCreedsContent = lazy(() => import("@/components/explore/ExploreHistoricalCreedsContent").then((m) => ({ default: m.ExploreHistoricalCreedsContent })));
const ExploreHomeContent = lazy(() => import("@/components/explore/ExploreHomeContent").then((m) => ({ default: m.ExploreHomeContent })));
const ExploreScriptureAccordionContent = lazy(() => import("@/components/explore/ExploreScriptureAccordionContent").then((m) => ({ default: m.ExploreScriptureAccordionContent })));
const ExploreYearDayCountContent = lazy(() => import("@/components/explore/ExploreYearDayCountContent").then((m) => ({ default: m.ExploreYearDayCountContent })));
const UnifiedReadingWelcomeFlow = lazy(() => import("@/components/explore/reading-planner/UnifiedReadingWelcomeFlow").then((m) => ({ default: m.UnifiedReadingWelcomeFlow })));
const FeedbackPageClient = lazy(() => import("@/components/feedback/FeedbackPageClient").then((m) => ({ default: m.FeedbackPageClient })));
const AppInstallGuidePage = lazy(() => import("@/components/install/AppInstallGuidePage").then((m) => ({ default: m.AppInstallGuidePage })));
/** 音乐页界面和曲库一起按需加载（D-304） */
const MusicHomeWithStore = lazy(() =>
  Promise.all([import("@/components/music/MusicHomeClient"), import("../generated/bootstrap-music.json")]).then(([m, b]) => ({
    default: () => (
      <m.MusicHomeClient
        initialStore={(b.default ?? b).musicStore as unknown as MusicCompanionStore}
        layout="templateChrome"
      />
    ),
  })),
);
const NatureScenesPickerPage = lazy(() => import("@/components/nature/NatureScenesPickerPage").then((m) => ({ default: m.NatureScenesPickerPage })));
const NatureVideoExperience = lazy(() => import("@/components/nature/NatureVideoExperience").then((m) => ({ default: m.NatureVideoExperience })));
const OnboardingDevotionIntro = lazy(() => import("@/components/onboarding/OnboardingDevotionIntro").then((m) => ({ default: m.OnboardingDevotionIntro })));
const OfflinePageClient = lazy(() => import("@/components/pwa/OfflinePageClient").then((m) => ({ default: m.OfflinePageClient })));
const RelaxCalmExperience = lazy(() => import("@/components/relax/RelaxCalmExperience").then((m) => ({ default: m.RelaxCalmExperience })));
const PanoramaClient = lazy(() => import("@/components/panorama/BiblePanoramaClient").then((m) => ({ default: m.BiblePanoramaClient })));
const PrivacyRoutePage = lazy(() => import("@/components/legal/PrivacyPage"));

type ExploreFeaturedArticle = ReturnType<typeof readExploreFeaturedArticles>[number];
type NatureSettings = Awaited<ReturnType<typeof readNatureSettings>>;
type RelaxSettings = Awaited<ReturnType<typeof readRelaxSettings>>;
type LegacyFiguresTimelineBookRow = ReturnType<typeof readLegacyFiguresTimelineBookRows>[number];

type ExploreHomePayload = {
  exploreModulesBundle: ExploreModulesBundle;
  featuredByLocale: Record<AppLocale, ExploreFeaturedArticle[]>;
  legacyFiguresBookRows: LegacyFiguresTimelineBookRow[];
};

let cachedExploreHome: ExploreHomePayload | null = null;
let exploreHomePromise: Promise<ExploreHomePayload | null> | null = null;

function loadExploreHomeStatic(): Promise<ExploreHomePayload | null> {
  if (cachedExploreHome) return Promise.resolve(cachedExploreHome);
  if (!exploreHomePromise) {
    const early = (window as unknown as { __abEarlyFetch?: Record<string, Promise<Response>> }).__abEarlyFetch;
    const pending = early?.["/api-static/explore-home.json"];
    if (pending) delete early!["/api-static/explore-home.json"];
    exploreHomePromise = (pending ?? fetch("/api-static/explore-home.json"))
      .then((res) => (res.ok ? (res.json() as Promise<ExploreHomePayload>) : null))
      .then((v) => {
        if (v) cachedExploreHome = v;
        else exploreHomePromise = null;
        return v;
      })
      .catch(() => {
        exploreHomePromise = null;
        return null;
      });
  }
  return exploreHomePromise;
}

export function NatureHomeRoute() {
  const settings = bootstrapShell.natureSettings as unknown as NatureSettings;
  return <NatureVideoExperience initial={settings} settingsRevision={natureSettingsRevision(settings)} />;
}

export function ScenesRoute() {
  const settings = bootstrapShell.natureSettings as unknown as NatureSettings;
  return <NatureScenesPickerPage initial={settings} />;
}

export function MusicRoute() {
  return (
    <ShellTemplateChromeLayout
      contentClassName="gap-0"
      immersive
      topBarTone="onDark"
      appShellBackground="var(--bg-canvas)"
    >
      <MusicHomeWithStore />
    </ShellTemplateChromeLayout>
  );
}

export function RelaxRoute() {
  const settings = bootstrapShell.relaxSettings as unknown as RelaxSettings;
  return (
    <ShellTemplateChromeLayout contentClassName="gap-0" immersive>
      <RelaxCalmExperience initial={settings} layout="templateChrome" />
    </ShellTemplateChromeLayout>
  );
}

function WelcomeBody() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const isGate = searchParams.get("gate") === "1";
  const handleComplete = useCallback(() => {
    if (!isGate && typeof window !== "undefined" && window.history.length > 1) {
      router.back();
      return;
    }
    router.replace(WEB_APP_HOME_PATH);
  }, [isGate, router]);

  return (
    <ExploreParchmentChrome>
      <OnboardingDevotionIntro onComplete={handleComplete} />
    </ExploreParchmentChrome>
  );
}

export function WelcomeRoute() {
  return (
    <Suspense fallback={null}>
      <WelcomeBody />
    </Suspense>
  );
}

export function OfflineRoute() {
  return (
    <NarrowParchmentChrome>
      <OfflinePageClient />
    </NarrowParchmentChrome>
  );
}

export function PanoramaRoute(_props?: { withExploreChrome?: boolean }) {
  return (
    <ShellTemplateChromeLayout contentClassName="gap-0" immersive>
      <PanoramaClient />
    </ShellTemplateChromeLayout>
  );
}

export function ExploreHomeRoute() {
  const [data, setData] = useState<ExploreHomePayload | null>(() => cachedExploreHome);

  useEffect(() => {
    if (data) return;
    let cancelled = false;
    loadExploreHomeStatic().then((loaded) => {
      if (!cancelled && loaded) setData(loaded);
    });
    return () => {
      cancelled = true;
    };
  }, [data]);

  const emptyFeatured: Record<AppLocale, ExploreFeaturedArticle[]> = {
    "zh-CN": [],
    "zh-TW": [],
    en: [],
  };

  return (
    <ExploreParchmentChrome>
      <ExploreHomeContent
        exploreModulesBundle={data?.exploreModulesBundle ?? EMPTY_EXPLORE_MODULES_BUNDLE}
        featuredByLocale={data?.featuredByLocale ?? emptyFeatured}
      />
    </ExploreParchmentChrome>
  );
}

export function AchievementsRoute() {
  return (
    <ExploreParchmentChrome>
      <AchievementsView />
    </ExploreParchmentChrome>
  );
}

export function ExploreFiguresRoute() {
  const [rows, setRows] = useState<LegacyFiguresTimelineBookRow[]>(
    () => cachedExploreHome?.legacyFiguresBookRows ?? [],
  );

  useEffect(() => {
    if (rows.length > 0) return;
    let cancelled = false;
    loadExploreHomeStatic().then((loaded) => {
      if (!cancelled && loaded?.legacyFiguresBookRows) {
        setRows(loaded.legacyFiguresBookRows);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [rows.length]);

  return (
    <ExploreParchmentChrome>
      <ExploreFiguresPageClient initialBookRows={rows} />
    </ExploreParchmentChrome>
  );
}

export function ExploreFigureDetailRoute({ slug }: { slug: string }) {
  const { locale } = useLocale();
  const [profile, setProfile] = useState<LegacyFigureProfile | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/data/static-bundles/legacy-figure-preview.json")
      .then((res) => (res.ok ? res.json() : null))
      .then((bundle: { profiles?: Record<string, LegacyFigureProfile> | LegacyFigureProfile[] } | LegacyFigureProfile[] | null) => {
        if (cancelled || !bundle) return;
        // 数据文件的 profiles 是数组（不是按 slug 的对象），两种都认
        const list = Array.isArray(bundle) ? bundle : bundle.profiles;
        if (Array.isArray(list)) {
          setProfile(list.find((p) => p.slug === slug) ?? null);
        } else if (list && typeof list === "object") {
          setProfile(list[slug] ?? null);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [slug]);

  if (!profile) {
    return <ExploreParchmentChrome>{null}</ExploreParchmentChrome>;
  }

  return (
    <ExploreParchmentChrome>
      <ExploreFigureDetailClient slug={slug} initialProfile={profile} locale={locale} />
    </ExploreParchmentChrome>
  );
}

export function ExploreArticleRoute({ slug }: { slug: string }) {
  const { locale } = useLocale();
  const [article, setArticle] = useState<ExploreFeaturedArticle | null>(null);

  useEffect(() => {
    let cancelled = false;
    loadExploreHomeStatic().then((loaded) => {
      if (cancelled || !loaded) return;
      const list = loaded.featuredByLocale[locale] ?? loaded.featuredByLocale["zh-CN"] ?? [];
      setArticle(list.find((a) => a.slug === slug) ?? null);
    });
    return () => {
      cancelled = true;
    };
  }, [slug, locale]);

  if (!article) {
    return <ExploreParchmentChrome>{null}</ExploreParchmentChrome>;
  }

  return (
    <ExploreParchmentChrome>
      <ExploreArticleScriptureContent article={article} locale={locale} />
    </ExploreParchmentChrome>
  );
}

export function ExploreHistoricalCreedsRoute() {
  return (
    <ExploreParchmentChrome>
      <ExploreHistoricalCreedsContent />
    </ExploreParchmentChrome>
  );
}

export function ExploreReadingPlannerRoute() {
  return (
    <ExploreParchmentChrome>
      <UnifiedReadingWelcomeFlow entry="explore" registryPlans={bootstrapShell.readingPlanRegistry} />
    </ExploreParchmentChrome>
  );
}

type SubpagesBundle = {
  narrowGate: {
    categories: Array<{ title: string; titleEn?: string; refs: string[] }>;
    bookAbbrMap: Record<string, string>;
    verseTextsByLocale: Record<AppLocale, Record<string, string>>;
  };
  praiseWorship: {
    categories: Array<{ title: string; titleEn?: string; refs: string[] }>;
    bookAbbrMap: Record<string, string>;
    verseTextsByLocale: Record<AppLocale, Record<string, string>>;
  };
  prayer: {
    categories: Array<{ title: string; titleTw?: string; titleEn?: string; refs: string[] }>;
    bookAbbrMap: Record<string, string>;
    verseTextsByLocale: Record<AppLocale, Record<string, string>>;
  };
  yearDayCount: {
    textsByLocale: Record<AppLocale, Record<string, string>>;
    enOverrides: { enScriptureBodyByRef: Record<string, string>; enRefLabelByRaw: Record<string, string> };
  };
};

let cachedSubpages: SubpagesBundle | null = null;
function loadSubpagesBundle(): Promise<SubpagesBundle | null> {
  if (cachedSubpages) return Promise.resolve(cachedSubpages);
  return fetch("/api-static/explore-subpages.json")
    .then((r) => (r.ok ? (r.json() as Promise<SubpagesBundle>) : null))
    .then((v) => {
      if (v) cachedSubpages = v;
      return v;
    })
    .catch(() => null);
}

export function ExplorePoolSubpageRoute({ kind }: { kind: "narrow-gate" | "praise-worship" | "prayer" }) {
  const [bundle, setBundle] = useState<SubpagesBundle | null>(() => cachedSubpages);

  useEffect(() => {
    if (bundle) return;
    let cancelled = false;
    loadSubpagesBundle().then((v) => {
      if (!cancelled && v) setBundle(v);
    });
    return () => {
      cancelled = true;
    };
  }, [bundle]);

  if (!bundle) return <ExploreParchmentChrome>{null}</ExploreParchmentChrome>;

  const cfg =
    kind === "narrow-gate"
      ? {
          data: bundle.narrowGate,
          backKey: "pages.explore.narrowGateBack" as const,
          titleKey: "pages.explore.narrowGateTitle" as const,
          subKey: "pages.explore.narrowGateSubtitle" as const,
        }
      : kind === "praise-worship"
        ? {
            data: bundle.praiseWorship,
            backKey: "pages.explore.praiseWorshipBack" as const,
            titleKey: "pages.explore.praiseWorshipTitle" as const,
            subKey: "pages.explore.praiseWorshipSubtitle" as const,
          }
        : {
            data: bundle.prayer,
            backKey: "pages.explore.prayerBack" as const,
            titleKey: "pages.explore.prayerTitle" as const,
            subKey: "pages.explore.prayerSubtitle" as const,
          };

  return (
    <ExploreParchmentChrome>
      <ExploreScriptureAccordionContent
        backLabelKey={cfg.backKey}
        titleKey={cfg.titleKey}
        subtitleKey={cfg.subKey}
        categories={cfg.data.categories}
        bookAbbrMap={cfg.data.bookAbbrMap}
        verseTextsByLocale={cfg.data.verseTextsByLocale}
      />
    </ExploreParchmentChrome>
  );
}

export function ExploreYearDayCountRoute() {
  const { locale } = useLocale();
  const [bundle, setBundle] = useState<SubpagesBundle | null>(() => cachedSubpages);

  useEffect(() => {
    if (bundle) return;
    let cancelled = false;
    loadSubpagesBundle().then((v) => {
      if (!cancelled && v) setBundle(v);
    });
    return () => {
      cancelled = true;
    };
  }, [bundle]);

  if (!bundle) return <ExploreParchmentChrome>{null}</ExploreParchmentChrome>;

  const texts = bundle.yearDayCount.textsByLocale[locale] ?? bundle.yearDayCount.textsByLocale["zh-CN"] ?? {};
  return (
    <ExploreParchmentChrome>
      <ExploreYearDayCountContent
        initialScriptureTexts={texts}
        enScriptureBodyByRef={bundle.yearDayCount.enOverrides.enScriptureBodyByRef}
        enRefLabelByRaw={bundle.yearDayCount.enOverrides.enRefLabelByRaw}
      />
    </ExploreParchmentChrome>
  );
}

export function NarrowStaticRoute({ kind }: { kind: "about" | "feedback" | "install" | "privacy" }) {
  if (kind === "privacy") {
    return <PrivacyRoutePage />;
  }
  return (
    <NarrowParchmentChrome>
      {kind === "about" && <AboutPage />}
      {kind === "feedback" && <FeedbackPageClient />}
      {kind === "install" && <AppInstallGuidePage />}
    </NarrowParchmentChrome>
  );
}
