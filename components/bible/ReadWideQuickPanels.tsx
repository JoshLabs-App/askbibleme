"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { usePathname } from "next/navigation";
import { AppShellModal } from "@/components/ui/AppShellModal";
import { ReadFavoritesClient } from "@/components/bible/ReadFavoritesClient";
import { ReadScriptureSearchClient } from "@/components/bible/ReadScriptureSearchClient";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { useReadChapterSpreadLayout } from "@/hooks/useReadChapterSpreadLayout";
import {
  writeCompanionModulesPrefs,
  writeCompanionSidebarTab,
  type CompanionModuleKey,
} from "@/lib/read/companion-modules-prefs";
import { parseReadChapterPathname } from "@/lib/read/resolve-chapter-page-scripture-play-target";

export type ReadWideQuickPanel = "search" | "favorites" | null;
export type ReadWideRightPanel = "companion" | "xref" | "search" | "favorites" | null;

/** 左目录栏 ≥1280 才并排，窄一些时作浮层抽屉 */
const WIDE_INLINE_SIDEBAR_MIN_PX = 1280;
const WIDE_DUAL_SIDEBAR_MIN_PX = 1440;
const LEFT_SIDEBAR_WIDTH_PX = 280;
/** 右侧伴读栏在整个宽屏区间（≥1024，含 iPad 横竖屏）都与经文并排常驻；宽度随屏幕在 320–400 之间，与 CSS 同算法 */
const RIGHT_SIDEBAR_MIN_PX = 300;
/** 经文栏至少留这么宽，拖伴读栏时不会把经文挤没 */
const STAGE_MIN_PX = 420;
/** 用户拖过就用用户的宽度（按当前屏宽夹在可用范围内），没拖过用默认 320–400 */
export function rightSidebarWidthPx(viewportWidth: number, userWidth: number | null = null): number {
  if (userWidth == null) return Math.round(Math.min(400, Math.max(320, viewportWidth * 0.34)));
  const max = Math.max(RIGHT_SIDEBAR_MIN_PX, Math.min(viewportWidth * 0.62, viewportWidth - STAGE_MIN_PX));
  return Math.round(Math.min(max, Math.max(RIGHT_SIDEBAR_MIN_PX, userWidth)));
}
/** 伴读栏宽度（用户拖动后记住，全站宽屏通用） */
const COMPANION_WIDTH_KEY = "askbible.read.wide.companionWidth";
function readCompanionWidth(): number | null {
  try {
    const n = Number(window.localStorage.getItem(COMPANION_WIDTH_KEY));
    return Number.isFinite(n) && n > 0 ? n : null;
  } catch {
    return null;
  }
}
/** 伴读栏默认打开；用户手动关掉后记住，下次不再自动打开 */
const COMPANION_PINNED_KEY = "askbible.read.wide.companionPinned";
function readCompanionPinned(): boolean {
  try {
    return window.localStorage.getItem(COMPANION_PINNED_KEY) !== "0";
  } catch {
    return true;
  }
}
function writeCompanionPinned(pinned: boolean): void {
  try {
    window.localStorage.setItem(COMPANION_PINNED_KEY, pinned ? "1" : "0");
  } catch {
    /* 隐私模式等写不进就算了 */
  }
}

type ReadWideQuickPanelsContextValue = {
  isWideScreen: boolean;
  isWideChapter: boolean;
  openPanel: (panel: Exclude<ReadWideQuickPanel, null>) => void;
  closePanel: () => void;
  isPanelOpen: (panel: Exclude<ReadWideQuickPanel, null>) => boolean;
  leftCatalogOpen: boolean;
  setLeftCatalogOpen: (open: boolean) => void;
  toggleLeftCatalog: () => void;
  rightPanel: ReadWideRightPanel;
  xrefVerse: number | null;
  chapterScrolled: boolean;
  setChapterScrolled: (scrolled: boolean) => void;
  openRightPanel: (tab: Exclude<ReadWideRightPanel, null>) => void;
  openCompanionModule: (mod: CompanionModuleKey) => void;
  toggleStudyInspector: () => void;
  openXrefVerse: (verse: number) => void;
  closeRightPanel: () => void;
  closeAllWideDrawers: () => void;
  /** 用户拖出来的伴读栏宽度；null = 默认宽度 */
  rightWidth: number | null;
  /** 拖动结束时记住宽度；传 null 恢复默认 */
  setRightWidth: (width: number | null) => void;
};

const ReadWideQuickPanelsContext = createContext<ReadWideQuickPanelsContextValue | null>(null);

export function useReadWideQuickPanels(): ReadWideQuickPanelsContextValue {
  const ctx = useContext(ReadWideQuickPanelsContext);
  if (!ctx) throw new Error("useReadWideQuickPanels must be used within ReadWideQuickPanelsProvider");
  return ctx;
}

export function useReadWideShell(): ReadWideQuickPanelsContextValue {
  return useReadWideQuickPanels();
}

export function useReadWideShellOptional(): ReadWideQuickPanelsContextValue | null {
  return useContext(ReadWideQuickPanelsContext);
}

function PanelCard({
  title,
  titleId,
  onClose,
  children,
}: {
  title: string;
  titleId?: string;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <section className="parchment-control-sheet relative w-[min(56rem,calc(100vw-1rem))] max-w-[56rem] overflow-hidden rounded-[1.35rem]">
      <header className="flex items-center justify-between gap-3 border-b border-ab-umber-700/[0.14] px-5 py-4 dark:border-ab-cream-100/[0.1]">
        <h2 id={titleId} className="text-[1rem] font-semibold tracking-[0.02em] text-[var(--ab-c-ink-900)] dark:text-stone-50">
          {title}
        </h2>
        <button
          type="button"
          className="rounded-full px-2.5 py-1 text-sm font-medium text-[var(--ab-c-umber-700)] transition hover:bg-black/5 dark:text-stone-300 dark:hover:bg-white/5"
          onClick={onClose}
        >
          关闭
        </button>
      </header>
      <div className="max-h-[min(78dvh,46rem)] overflow-y-auto px-5 py-5">{children}</div>
    </section>
  );
}


export function ReadWideQuickPanelsProvider({ children }: { children: ReactNode }) {
  const { t } = useLocale();
  const isWideScreen = useReadChapterSpreadLayout();
  const pathname = usePathname();
  const chapterSearchRef = useMemo(() => parseReadChapterPathname(pathname ?? ""), [pathname]);
  const isWideChapter = isWideScreen && chapterSearchRef !== null;

  const [panel, setPanel] = useState<ReadWideQuickPanel>(null);
  const [leftCatalogOpen, setLeftCatalogOpenState] = useState(false);
  const [rightPanel, setRightPanel] = useState<ReadWideRightPanel>(null);
  const [xrefVerse, setXrefVerse] = useState<number | null>(null);
  const [chapterScrolled, setChapterScrolled] = useState(false);
  const [rightWidth, setRightWidthState] = useState<number | null>(null);
  useEffect(() => {
    setRightWidthState(readCompanionWidth());
  }, []);
  const setRightWidth = useCallback((width: number | null) => {
    setRightWidthState(width);
    try {
      if (width == null) window.localStorage.removeItem(COMPANION_WIDTH_KEY);
      else window.localStorage.setItem(COMPANION_WIDTH_KEY, String(Math.round(width)));
    } catch {
      /* 写不进就只在本次生效 */
    }
  }, []);

  /** 左栏是浮层（<1280）或屏幕够宽（≥1440）时，两侧可同时开；1280–1439 两栏并排会把经文挤太窄 */
  const canKeepDualSidebars = () =>
    typeof window !== "undefined" &&
    (window.innerWidth >= WIDE_DUAL_SIDEBAR_MIN_PX || window.innerWidth < WIDE_INLINE_SIDEBAR_MIN_PX);

  const setLeftCatalogOpen = useCallback((open: boolean) => {
    setLeftCatalogOpenState(open);
    if (open && !canKeepDualSidebars()) {
      setRightPanel(null);
    }
  }, []);

  const toggleLeftCatalog = useCallback(() => {
    setLeftCatalogOpenState((prev) => {
      const next = !prev;
      if (next && !canKeepDualSidebars()) {
        setRightPanel(null);
      }
      return next;
    });
  }, []);

  const openRightPanel = useCallback((tab: Exclude<ReadWideRightPanel, null>) => {
    setRightPanel(tab);
    if (tab !== "xref") {
      setXrefVerse(null);
    }
    if (!canKeepDualSidebars()) {
      setLeftCatalogOpenState(false);
    }
  }, []);

  const openCompanionModule = useCallback((mod: CompanionModuleKey) => {
    writeCompanionModulesPrefs({ [mod]: true });
    writeCompanionSidebarTab(mod);
    writeCompanionPinned(true);
    setRightPanel("companion");
    setXrefVerse(null);
    if (!canKeepDualSidebars()) {
      setLeftCatalogOpenState(false);
    }
  }, []);

  const toggleStudyInspector = useCallback(() => {
    setRightPanel((prev) => {
      if (prev === "companion" || prev === "xref") {
        writeCompanionPinned(false);
        return null;
      }
      writeCompanionPinned(true);
      if (!canKeepDualSidebars()) {
        setLeftCatalogOpenState(false);
      }
      setXrefVerse(null);
      return "companion";
    });
  }, []);

  const openXrefVerse = useCallback((verse: number) => {
    setXrefVerse(verse);
    setRightPanel("xref");
    if (!canKeepDualSidebars()) {
      setLeftCatalogOpenState(false);
    }
  }, []);

  const closeRightPanel = useCallback(() => {
    setRightPanel((prev) => {
      if (prev === "companion" || prev === "xref") writeCompanionPinned(false);
      return null;
    });
    setXrefVerse(null);
  }, []);

  const closeAllWideDrawers = useCallback(() => {
    setLeftCatalogOpenState(false);
    setRightPanel(null);
    setXrefVerse(null);
  }, []);

  const openPanel = useCallback(
    (next: Exclude<ReadWideQuickPanel, null>) => {
      if (isWideChapter) {
        setRightPanel((prev) => (prev === next ? null : next));
        setXrefVerse(null);
        if (!canKeepDualSidebars()) {
          setLeftCatalogOpenState(false);
        }
        return;
      }
      setPanel(next);
    },
    [isWideChapter],
  );

  const closePanel = useCallback(() => {
    setPanel(null);
    if (isWideChapter) {
      setRightPanel((prev) => (prev === "search" || prev === "favorites" ? null : prev));
    }
  }, [isWideChapter]);

  const isPanelOpen = useCallback(
    (next: Exclude<ReadWideQuickPanel, null>) => (isWideChapter ? rightPanel === next : panel === next),
    [isWideChapter, panel, rightPanel],
  );

  useEffect(() => {
    setPanel(null);
    setChapterScrolled(false);
    setXrefVerse(null);
    // 换章：串珠回到本章伴读；伴读栏常驻（用户没关过）就保持打开
    setRightPanel((prev) => (prev === "xref" ? (readCompanionPinned() ? "companion" : null) : prev));
    if (typeof window !== "undefined" && window.innerWidth < WIDE_INLINE_SIDEBAR_MIN_PX) {
      setLeftCatalogOpenState(false);
    }
  }, [pathname]);

  useEffect(() => {
    if (!isWideChapter) {
      setPanel(null);
      setLeftCatalogOpenState(false);
      setRightPanel(null);
      setXrefVerse(null);
      setChapterScrolled(false);
      return;
    }
    // 进入宽屏读经（含 iPad 转到横屏）：伴读栏默认与经文并排打开
    if (readCompanionPinned()) setRightPanel((prev) => prev ?? "companion");
  }, [isWideChapter]);

  useLayoutEffect(() => {
    if (typeof document === "undefined") return;
    const root = document.documentElement;
    if (!isWideChapter) {
      root.removeAttribute("data-read-wide-chapter");
      root.style.removeProperty("--read-wide-left-inset");
      root.style.removeProperty("--read-wide-right-inset");
      root.style.removeProperty("--read-wide-right-width");
      return;
    }

    const syncInsets = () => {
      const inline = window.innerWidth >= WIDE_INLINE_SIDEBAR_MIN_PX;
      root.setAttribute("data-read-wide-chapter", "1");
      root.style.setProperty(
        "--read-wide-left-inset",
        inline && leftCatalogOpen ? `${LEFT_SIDEBAR_WIDTH_PX}px` : "0px",
      );
      root.style.setProperty(
        "--read-wide-right-inset",
        rightPanel !== null ? `${rightSidebarWidthPx(window.innerWidth, rightWidth)}px` : "0px",
      );
      root.style.setProperty("--read-wide-right-width", `${rightSidebarWidthPx(window.innerWidth, rightWidth)}px`);
    };

    syncInsets();
    window.addEventListener("resize", syncInsets);
    return () => {
      window.removeEventListener("resize", syncInsets);
      root.removeAttribute("data-read-wide-chapter");
      root.style.removeProperty("--read-wide-left-inset");
      root.style.removeProperty("--read-wide-right-inset");
      root.style.removeProperty("--read-wide-right-width");
    };
  }, [isWideChapter, leftCatalogOpen, rightPanel, rightWidth]);

  const value = useMemo<ReadWideQuickPanelsContextValue>(
    () => ({
      isWideScreen,
      isWideChapter,
      openPanel,
      closePanel,
      isPanelOpen,
      leftCatalogOpen,
      setLeftCatalogOpen,
      toggleLeftCatalog,
      rightPanel,
      xrefVerse,
      chapterScrolled,
      setChapterScrolled,
      openRightPanel,
      openCompanionModule,
      toggleStudyInspector,
      openXrefVerse,
      closeRightPanel,
      closeAllWideDrawers,
      rightWidth,
      setRightWidth,
    }),
    [
      isWideScreen,
      isWideChapter,
      openPanel,
      closePanel,
      isPanelOpen,
      leftCatalogOpen,
      setLeftCatalogOpen,
      toggleLeftCatalog,
      rightPanel,
      xrefVerse,
      chapterScrolled,
      openRightPanel,
      openCompanionModule,
      toggleStudyInspector,
      openXrefVerse,
      closeRightPanel,
      closeAllWideDrawers,
      rightWidth,
      setRightWidth,
    ],
  );

  const title =
    panel === "search"
      ? t("pages.read.scriptureSearchTitle")
      : panel === "favorites"
        ? t("pages.read.favoritesTitle")
        : "";
  const titleId = panel ? `read-wide-panel-${panel}-title` : undefined;

  return (
    <ReadWideQuickPanelsContext.Provider value={value}>
      {children}
      <AppShellModal
        open={isWideScreen && !isWideChapter && panel !== null}
        onDismiss={() => setPanel(null)}
        labelledBy={titleId}
        scrimLabel="关闭"
      >
        {panel ? (
          <PanelCard title={title} titleId={titleId} onClose={() => setPanel(null)}>
            {panel === "search" ? (
              <ReadScriptureSearchClient routeChapterRef={chapterSearchRef} />
            ) : (
              <ReadFavoritesClient />
            )}
          </PanelCard>
        ) : null}
      </AppShellModal>
    </ReadWideQuickPanelsContext.Provider>
  );
}