import { Suspense, lazy, useEffect, useState, type ReactNode } from "react";
import { ReadChapterPageClient } from "@/components/bible/ReadChapterPageClient";
import { ReadTripleLoopPlanSync } from "@/components/bible/ReadTripleLoopPlanSync";
import { ReadWideQuickPanelsProvider } from "@/components/bible/ReadWideQuickPanels";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { ScriptureChrome } from "@/components/scripture/ScriptureChrome";
import { isNtDeepRepeatPlanId } from "@/lib/bible/reading-plans/nt-deep-repeat-plan";
import { isTripleLoopPlanId } from "@/lib/bible/reading-plans/triple-loop-plan";
import type { ReadingPlanBundle } from "@/lib/bible/reading-plans/types";
import type { ReadHomeVerseItem } from "@/lib/read/read-home-verse-rotation";
import "@/app/(app-shell)/read/read-chapter-surfaces.css";
import "@/app/(app-shell)/read/catalog/bible-catalog.css";
import "@/app/(app-shell)/read/plan-play/read-plan-play.css";
import bootstrapShell from "../generated/bootstrap-shell.json";

// 章页之外的读经子页按需加载，冷开章页只下章页代码（D-304）
const ReadBibleHomeClient = lazy(() => import("@/components/bible/ReadBibleHomeClient").then((m) => ({ default: m.ReadBibleHomeClient })));
const ReadBibleTranslationsPageClient = lazy(() => import("@/components/bible/ReadBibleTranslationsPageClient").then((m) => ({ default: m.ReadBibleTranslationsPageClient })));
const ReadCatalogStandaloneClient = lazy(() => import("@/components/bible/ReadCatalogStandaloneClient").then((m) => ({ default: m.ReadCatalogStandaloneClient })));
const ReadFavoritesClient = lazy(() => import("@/components/bible/ReadFavoritesClient").then((m) => ({ default: m.ReadFavoritesClient })));
const ReadNtDeepRepeatPlanDetailClient = lazy(() => import("@/components/bible/ReadNtDeepRepeatPlanDetailClient").then((m) => ({ default: m.ReadNtDeepRepeatPlanDetailClient })));
const ReadPlanPlayClient = lazy(() => import("@/components/bible/ReadPlanPlayClient").then((m) => ({ default: m.ReadPlanPlayClient })));
const ReadScriptureSearchClient = lazy(() => import("@/components/bible/ReadScriptureSearchClient").then((m) => ({ default: m.ReadScriptureSearchClient })));
const ReadTripleLoopPlanDetailClient = lazy(() => import("@/components/bible/ReadTripleLoopPlanDetailClient").then((m) => ({ default: m.ReadTripleLoopPlanDetailClient })));
const ReadPlanDetailClient = lazy(() => import("@/components/bible/ReadPlansPageClient").then((m) => ({ default: m.ReadPlanDetailClient })));
const ReadPlansPageClient = lazy(() => import("@/components/bible/ReadPlansPageClient").then((m) => ({ default: m.ReadPlansPageClient })));

function ReadLayoutWrap({ children }: { children: ReactNode }) {
  return (
    <ReadWideQuickPanelsProvider>
      <ReadTripleLoopPlanSync />
      {children}
    </ReadWideQuickPanelsProvider>
  );
}

export function ReadHomeRoute() {
  const { locale } = useLocale();
  const homeVerses = (
    bootstrapShell.homeVersesByLocale[locale as keyof typeof bootstrapShell.homeVersesByLocale] ??
    bootstrapShell.homeVersesByLocale["zh-CN"]
  ) as unknown as ReadHomeVerseItem[];

  return (
    <ReadLayoutWrap>
      <ScriptureChrome scrollHome>
        <ReadBibleHomeClient
          readingPlanRegistry={bootstrapShell.readingPlanRegistry}
          homeVerses={homeVerses}
        />
      </ScriptureChrome>
    </ReadLayoutWrap>
  );
}

export function ReadStandaloneCatalogRoute() {
  return (
    <ReadLayoutWrap>
      <ScriptureChrome scrollHome>
        <ReadCatalogStandaloneClient />
      </ScriptureChrome>
    </ReadLayoutWrap>
  );
}

export function ReadSearchRoute() {
  return (
    <ReadLayoutWrap>
      <ScriptureChrome scrollHome>
        <Suspense fallback={null}>
          <ReadScriptureSearchClient />
        </Suspense>
      </ScriptureChrome>
    </ReadLayoutWrap>
  );
}

export function ReadFavoritesRoute() {
  return (
    <ReadLayoutWrap>
      <ScriptureChrome scrollHome>
        <ReadFavoritesClient />
      </ScriptureChrome>
    </ReadLayoutWrap>
  );
}

export function ReadTranslationsRoute() {
  return (
    <ReadLayoutWrap>
      <ScriptureChrome scrollHome>
        <Suspense fallback={null}>
          <ReadBibleTranslationsPageClient />
        </Suspense>
      </ScriptureChrome>
    </ReadLayoutWrap>
  );
}

export function ReadPlanPlayRoute() {
  return (
    <ReadLayoutWrap>
      <ScriptureChrome scrollHome>
        <ReadPlanPlayClient readingPlanRegistry={bootstrapShell.readingPlanRegistry} />
      </ScriptureChrome>
    </ReadLayoutWrap>
  );
}

export function ReadPlansListRoute() {
  return (
    <ReadLayoutWrap>
      <ScriptureChrome>
        <ReadPlansPageClient plans={bootstrapShell.readingPlanRegistry} />
      </ScriptureChrome>
    </ReadLayoutWrap>
  );
}

export function ReadPlanDetailRoute({ planId }: { planId: string }) {
  const [bundle, setBundle] = useState<ReadingPlanBundle | null>(null);

  useEffect(() => {
    if (isTripleLoopPlanId(planId) || isNtDeepRepeatPlanId(planId)) return;
    let cancelled = false;
    fetch(`/data/bible-reading-plans/${encodeURIComponent(planId)}.json`)
      .then((res) => (res.ok ? res.json() : null))
      .then((json: ReadingPlanBundle | null) => {
        if (!cancelled && json) setBundle(json);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [planId]);

  if (isTripleLoopPlanId(planId)) {
    return (
      <ReadLayoutWrap>
        <ScriptureChrome>
          <ReadTripleLoopPlanDetailClient />
        </ScriptureChrome>
      </ReadLayoutWrap>
    );
  }
  if (isNtDeepRepeatPlanId(planId)) {
    return (
      <ReadLayoutWrap>
        <ScriptureChrome>
          <ReadNtDeepRepeatPlanDetailClient />
        </ScriptureChrome>
      </ReadLayoutWrap>
    );
  }
  if (!bundle) {
    return (
      <ReadLayoutWrap>
        <ScriptureChrome>{null}</ScriptureChrome>
      </ReadLayoutWrap>
    );
  }
  return (
    <ReadLayoutWrap>
      <ScriptureChrome>
        <ReadPlanDetailClient bundle={bundle} />
      </ScriptureChrome>
    </ReadLayoutWrap>
  );
}

export function ReadChapterRoute({ bookId, chapter }: { bookId: string; chapter: number }) {
  return (
    <ReadLayoutWrap>
      <ReadChapterPageClient bookId={bookId} chapter={chapter} />
    </ReadLayoutWrap>
  );
}
