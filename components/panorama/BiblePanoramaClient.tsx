"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useCuvChapterAudioVoice } from "@/components/bible/CuvChapterAudioVoiceContext";
import { ReadChapterCatalogQuickPicker } from "@/components/bible/ReadChapterCatalogQuickPicker";
import { useReadBibleTranslationSettings } from "@/components/bible/ReadBibleTypographyProvider";
import { ReadChapterVersesClient } from "@/components/bible/ReadChapterVersesClient";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { useMusicShellPlayback } from "@/components/music/MusicShellPlaybackContext";
import { KandaoMapStage } from "@/components/panorama/KandaoMapStage";
import { ShellMaterialIcon } from "@/components/shell/ShellMaterialIcon";
import { isCuvChapterAudioEffectiveSrc } from "@/lib/bible/parse-cuv-chapter-audio-src";
import { resolveChapterAudioPlayableSrcSync } from "@/lib/bible/read-chapter-audio";
import { resolveReadChapterNeighbors } from "@/lib/bible/read-chapter-neighbors";
import { getScriptureBookDisplayName } from "@/lib/bible/scripture-book-display-name";
import type { ScriptureVerseXrefs } from "@/lib/bible/scripture-xref-types";
import { toZhTwText } from "@/lib/i18n/zh-tw-text";
import { warmAudioMetadata } from "@/lib/media/web-audio-fast-start";
import { resolveKandaoTarget } from "@/lib/read/kandao-index";
import { resolveReadChapterPrimaryTranslationId } from "@/lib/read/read-bible-translation-prefs";
import {
  loadReadChapterClient,
  loadReadChapterXrefsClient,
  type ReadChapterClientData,
} from "@/lib/read/read-chapter-client";
import {
  formatReadChapterFallbackNotice,
  formatReadChapterTitleChapterSuffix,
} from "@/lib/read/read-chapter-format";
import { readLastReadPosition, writeLastReadPosition } from "@/lib/read/read-last-position";

type SheetSnap = "collapsed" | "half" | "expanded";

type LoadState =
  | { status: "loading" }
  | { status: "missing"; key: string }
  | { status: "ready"; key: string; data: ReadChapterClientData };

const COLLAPSED_HEIGHT_PX = 76;

function pickCopy(zh: string, en: string, locale: string): string {
  if (locale === "en") return en;
  return locale === "zh-TW" ? toZhTwText(zh) : zh;
}

function getViewportAvailableHeightPx(): number {
  if (typeof window === "undefined") return 720;
  const clearanceRaw = getComputedStyle(document.documentElement)
    .getPropertyValue("--shell-bottom-dock-clearance")
    .trim();
  const clearance = Number.parseFloat(clearanceRaw) || 0;
  return Math.max(360, window.innerHeight - clearance);
}

function snapHeightPx(snap: SheetSnap, availablePx: number): number {
  if (snap === "collapsed") return COLLAPSED_HEIGHT_PX;
  if (snap === "expanded") return Math.max(320, Math.round(availablePx * 0.86));
  return Math.max(240, Math.round(availablePx * 0.5));
}

function resolveInitialTarget(): { bookId: string; chapter: number; shouldRedirectStory: boolean } {
  if (typeof window !== "undefined") {
    const sp = new URLSearchParams(window.location.search);
    const view = sp.get("view");
    if (view === "story" || view === "panorama") {
      return { bookId: "GEN", chapter: 1, shouldRedirectStory: true };
    }
    const qBook = sp.get("book");
    const qCh = Number(sp.get("ch") || "1");
    if (qBook) {
      return {
        bookId: qBook.trim().toUpperCase(),
        chapter: Number.isFinite(qCh) && qCh > 0 ? Math.floor(qCh) : 1,
        shouldRedirectStory: false,
      };
    }
  }
  const last = readLastReadPosition();
  if (last) {
    return { bookId: last.bookId, chapter: last.chapter, shouldRedirectStory: false };
  }
  return { bookId: "GEN", chapter: 1, shouldRedirectStory: false };
}

function PanoramaAudioProgressBar() {
  const { effectiveSrc, currentSec, durationSec } = useMusicShellPlayback();
  const scriptureAudioActive = isCuvChapterAudioEffectiveSrc(effectiveSrc);
  if (!scriptureAudioActive || durationSec <= 0) return null;
  const pct = Math.min(100, Math.max(0, (currentSec / durationSec) * 100));
  return (
    <div className="h-[2px] w-full shrink-0 bg-[var(--ab-c-tan-200)]/45" aria-hidden>
      <div
        className="h-full bg-[var(--ab-c-amber-800)] transition-[width] duration-300"
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

/**
 * 专属「地图读经页」（第二栏 `/panorama`）：
 * - 底层为全屏 3D 圣经地图（地图上方无浮动按钮）
 * - 上层为羊皮卷实底读经抽屉，默认半屏（一半地图一半读经）
 * - 支持拖动手柄或点击按钮在「收起（小占位）↔ 半屏 ↔ 展开（大占位）」三档切换
 * - 顶栏支持一键打开书卷·章选择器及上/下章切换，地图与经文同步联动
 */
export function BiblePanoramaClient() {
  const router = useRouter();
  const { locale } = useLocale();
  const { translation, translationCatalog, translationCatalogReady, chapterAudioTranslationId } =
    useReadBibleTranslationSettings();
  const { effectiveVoiceId } = useCuvChapterAudioVoice();
  const {
    playing,
    loading: audioLoading,
    effectiveSrc,
    playScriptureChapter,
    pauseScripturePlayback,
  } = useMusicShellPlayback();

  const [initialResolved] = useState(resolveInitialTarget);
  const [target, setTarget] = useState<{ bookId: string; chapter: number }>({
    bookId: initialResolved.bookId,
    chapter: initialResolved.chapter,
  });
  const [snap, setSnap] = useState<SheetSnap>("half");
  const [dragHeightPx, setDragHeightPx] = useState<number | null>(null);
  const [catalogOpen, setCatalogOpen] = useState(false);

  const [state, setState] = useState<LoadState>({ status: "loading" });
  const [xrefState, setXrefState] = useState<{
    key: string;
    data: ScriptureVerseXrefs[] | null;
  } | null>(null);

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const dragSessionRef = useRef<{
    pointerId: number;
    startY: number;
    startHeight: number;
    availablePx: number;
    moved: boolean;
  } | null>(null);

  useEffect(() => {
    if (initialResolved.shouldRedirectStory) {
      router.replace("/read?tab=panorama");
    }
  }, [initialResolved.shouldRedirectStory, router]);

  const selectChapter = useCallback(
    (nextBookId: string, nextChapter: number) => {
      const normalizedBook = (nextBookId || "GEN").trim().toUpperCase();
      const safeChapter = Number.isFinite(nextChapter) && nextChapter >= 1 ? Math.floor(nextChapter) : 1;
      setTarget({ bookId: normalizedBook, chapter: safeChapter });
      const bookName = getScriptureBookDisplayName(normalizedBook, locale);
      writeLastReadPosition({ bookId: normalizedBook, chapter: safeChapter, bookName });
      if (typeof window !== "undefined") {
        const nextUrl = `${window.location.pathname}?book=${encodeURIComponent(normalizedBook)}&ch=${safeChapter}`;
        window.history.replaceState(null, "", nextUrl);
      }
      scrollRef.current?.scrollTo({ top: 0, behavior: "smooth" });
      if (snap === "collapsed") {
        setSnap("half");
      }
      if (playing && isCuvChapterAudioEffectiveSrc(effectiveSrc)) {
        void playScriptureChapter({
          bookId: normalizedBook,
          chapter: safeChapter,
          bookName,
          translationId: chapterAudioTranslationId?.trim() || "cuv-simp",
          stayInPlace: true,
        });
      }
    },
    [chapterAudioTranslationId, effectiveSrc, locale, playScriptureChapter, playing, snap],
  );

  const selectChapterRef = useRef(selectChapter);
  selectChapterRef.current = selectChapter;
  const stableMapSelectChapter = useCallback((nextBookId: string, nextChapter: number) => {
    selectChapterRef.current(nextBookId, nextChapter);
  }, []);

  useEffect(() => {
    const onPanoramaSync = (ev: Event) => {
      const detail = (ev as CustomEvent<{ bookId?: string; chapter?: number }>).detail;
      if (!detail?.bookId || !detail.chapter) return;
      const normalizedBook = detail.bookId.trim().toUpperCase();
      const safeChapter = Math.floor(detail.chapter);
      if (normalizedBook === target.bookId && safeChapter === target.chapter) return;
      setTarget({ bookId: normalizedBook, chapter: safeChapter });
      const bookName = getScriptureBookDisplayName(normalizedBook, locale);
      writeLastReadPosition({ bookId: normalizedBook, chapter: safeChapter, bookName });
      if (typeof window !== "undefined") {
        const nextUrl = `${window.location.pathname}?book=${encodeURIComponent(normalizedBook)}&ch=${safeChapter}`;
        window.history.replaceState(null, "", nextUrl);
      }
      scrollRef.current?.scrollTo({ top: 0, behavior: "smooth" });
    };
    window.addEventListener("askbible:panorama-select-chapter", onPanoramaSync);
    return () => window.removeEventListener("askbible:panorama-select-chapter", onPanoramaSync);
  }, [locale, target.bookId, target.chapter]);

  const index = useMemo(
    () => ({ translations: translationCatalog, defaultTranslationId: null }),
    [translationCatalog],
  );
  const ready = translationCatalogReady && translation !== null;
  const primaryTranslationId = useMemo(
    () => (ready && translation ? resolveReadChapterPrimaryTranslationId(translation, index, locale) : null),
    [ready, translation, index, locale],
  );
  const contrastKey = translation?.contrastTranslationIds.join(",") ?? "";
  const loadKey = `${primaryTranslationId ?? ""}|${contrastKey}|${target.bookId}|${target.chapter}|${locale}`;
  const xrefKey = `${target.bookId}|${target.chapter}`;

  useEffect(() => {
    if (!primaryTranslationId) return;
    let cancelled = false;
    void (async () => {
      const data = await loadReadChapterClient({
        index,
        primaryTranslationId,
        contrastTranslationIds: contrastKey ? contrastKey.split(",") : [],
        bookId: target.bookId,
        chapter: target.chapter,
        locale,
      });
      if (cancelled) return;
      setState(data ? { status: "ready", key: loadKey, data } : { status: "missing", key: loadKey });
    })();
    return () => {
      cancelled = true;
    };
  }, [primaryTranslationId, contrastKey, index, target.bookId, target.chapter, locale, loadKey]);

  useEffect(() => {
    let cancelled = false;
    void loadReadChapterXrefsClient(target.bookId, target.chapter).then((data) => {
      if (!cancelled) setXrefState({ key: xrefKey, data });
    });
    return () => {
      cancelled = true;
    };
  }, [target.bookId, target.chapter, xrefKey]);

  const displayBookName = getScriptureBookDisplayName(target.bookId, locale);
  const chapterLabel = formatReadChapterTitleChapterSuffix(target.chapter, locale);
  const { prev, next } = resolveReadChapterNeighbors(target.bookId, target.chapter);
  const kandaoTarget = useMemo(
    () => resolveKandaoTarget(target.bookId, target.chapter, locale, "askbible-panorama"),
    [target.bookId, target.chapter, locale],
  );

  const scriptureAudioActive = isCuvChapterAudioEffectiveSrc(effectiveSrc);
  const isAudioPlaying = playing && scriptureAudioActive;
  const isAudioBusy = audioLoading && scriptureAudioActive;

  useEffect(() => {
    const tid = chapterAudioTranslationId?.trim();
    if (!tid) return;
    const syncSrc = resolveChapterAudioPlayableSrcSync({
      translationId: tid,
      bookId: target.bookId,
      chapter: target.chapter,
      voiceId: effectiveVoiceId(target.bookId),
    });
    if (syncSrc?.ok) {
      warmAudioMetadata(syncSrc.src);
    }
  }, [chapterAudioTranslationId, effectiveVoiceId, target.bookId, target.chapter]);

  const onToggleScriptureAudio = useCallback(() => {
    if (isAudioPlaying) {
      pauseScripturePlayback();
      return;
    }
    void playScriptureChapter({
      bookId: target.bookId,
      chapter: target.chapter,
      bookName: displayBookName,
      translationId: chapterAudioTranslationId?.trim() || "cuv-simp",
      stayInPlace: true,
    });
  }, [
    chapterAudioTranslationId,
    displayBookName,
    isAudioPlaying,
    pauseScripturePlayback,
    playScriptureChapter,
    target.bookId,
    target.chapter,
  ]);

  const loaded = state.status === "ready" && state.key === loadKey ? state : null;
  const missing = state.status === "missing" && state.key === loadKey;

  const onHandlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (e.button !== 0 && e.pointerType === "mouse") return;
      const availablePx = getViewportAvailableHeightPx();
      const startHeight = snapHeightPx(snap, availablePx);
      dragSessionRef.current = {
        pointerId: e.pointerId,
        startY: e.clientY,
        startHeight,
        availablePx,
        moved: false,
      };
      e.currentTarget.setPointerCapture(e.pointerId);
      setDragHeightPx(startHeight);
    },
    [snap],
  );

  const onHandlePointerMove = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    const session = dragSessionRef.current;
    if (!session || session.pointerId !== e.pointerId) return;
    const deltaY = session.startY - e.clientY;
    if (Math.abs(deltaY) >= 6) {
      session.moved = true;
    }
    const maxHeight = snapHeightPx("expanded", session.availablePx);
    const nextHeight = Math.max(COLLAPSED_HEIGHT_PX, Math.min(maxHeight, session.startHeight + deltaY));
    setDragHeightPx(nextHeight);
  }, []);

  const finishDrag = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    const session = dragSessionRef.current;
    if (!session || session.pointerId !== e.pointerId) return;
    dragSessionRef.current = null;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }

    if (!session.moved) {
      setDragHeightPx(null);
      setSnap((cur) => (cur === "collapsed" ? "half" : cur === "half" ? "expanded" : "half"));
      return;
    }

    const deltaY = session.startY - e.clientY;
    const finalHeight = Math.max(
      COLLAPSED_HEIGHT_PX,
      Math.min(snapHeightPx("expanded", session.availablePx), session.startHeight + deltaY),
    );
    const hCollapsed = snapHeightPx("collapsed", session.availablePx);
    const hHalf = snapHeightPx("half", session.availablePx);
    const hExpanded = snapHeightPx("expanded", session.availablePx);

    let nextSnap: SheetSnap = "half";
    if (deltaY > 36) {
      nextSnap = finalHeight > (hHalf + hExpanded) / 2 || snap === "half" ? "expanded" : "half";
    } else if (deltaY < -36) {
      nextSnap = finalHeight < (hCollapsed + hHalf) / 2 || snap === "half" ? "collapsed" : "half";
    } else {
      const distCollapsed = Math.abs(finalHeight - hCollapsed);
      const distHalf = Math.abs(finalHeight - hHalf);
      const distExpanded = Math.abs(finalHeight - hExpanded);
      if (distCollapsed <= distHalf && distCollapsed <= distExpanded) nextSnap = "collapsed";
      else if (distExpanded <= distHalf) nextSnap = "expanded";
      else nextSnap = "half";
    }

    setDragHeightPx(null);
    setSnap(nextSnap);
  }, [snap]);

  const sheetHeightStyle = useMemo(() => {
    if (dragHeightPx !== null) {
      return { height: `${dragHeightPx}px` };
    }
    if (snap === "collapsed") {
      return { height: `${COLLAPSED_HEIGHT_PX}px` };
    }
    if (snap === "expanded") {
      return {
        height: "calc((100dvh - var(--shell-bottom-dock-clearance, 0px)) * 0.86)",
      };
    }
    return {
      height: "calc((100dvh - var(--shell-bottom-dock-clearance, 0px)) * 0.50)",
    };
  }, [dragHeightPx, snap]);

  return (
    <div className="panorama-atlas-reader fixed inset-0 z-10 overflow-hidden bg-[var(--ab-c-ink-900)]">
      {/* 底层：全屏 3D 圣经地图（地图上方无浮动按钮） */}
      <KandaoMapStage
        fullScreen
        hideTopControls
        bookId={target.bookId}
        chapter={target.chapter}
        refSource="askbible-panorama"
        onSelectChapter={stableMapSelectChapter}
      />

      {/* 拖拽把手期间在地图上盖一层透明拦截，防止 iframe 吞掉指针事件 */}
      {dragHeightPx !== null ? (
        <div className="fixed inset-0 z-20 cursor-ns-resize" aria-hidden />
      ) : null}

      {/* 上层：可收起 / 半屏 / 展开的三档羊皮卷读经抽屉 */}
      <section
        aria-label={pickCopy("地图读经", "Atlas Reader", locale)}
        style={sheetHeightStyle}
        className={[
          "panorama-reader-sheet fixed inset-x-0 bottom-[var(--shell-bottom-dock-clearance,0px)] z-30 flex flex-col overflow-hidden rounded-t-[20px] border-t border-[var(--ab-c-tan-200)] bg-[var(--ab-c-paper-50)] text-[var(--ab-c-bark-800)]",
          dragHeightPx === null ? "transition-[height] duration-250 ease-out" : "",
        ]
          .filter(Boolean)
          .join(" ")}
      >
        {/* 顶部拖拽把手 */}
        <div
          role="slider"
          tabIndex={0}
          aria-label={pickCopy("拖动调整读经面板高度", "Drag to resize scripture panel", locale)}
          aria-valuemin={0}
          aria-valuemax={2}
          aria-valuenow={snap === "collapsed" ? 0 : snap === "half" ? 1 : 2}
          onPointerDown={onHandlePointerDown}
          onPointerMove={onHandlePointerMove}
          onPointerUp={finishDrag}
          onPointerCancel={finishDrag}
          onKeyDown={(e) => {
            if (e.key === "ArrowUp") {
              e.preventDefault();
              setSnap((cur) => (cur === "collapsed" ? "half" : "expanded"));
            } else if (e.key === "ArrowDown") {
              e.preventDefault();
              setSnap((cur) => (cur === "expanded" ? "half" : "collapsed"));
            }
          }}
          className="flex shrink-0 cursor-ns-resize touch-none items-center justify-center pt-2.5 pb-1.5"
        >
          <span className="h-1 w-9 rounded-full bg-[var(--ab-c-tan-200)]" aria-hidden />
        </div>

        {/* iPhone 原生 Sheet 风格顶栏：零圆圈边框，左侧无框标题选择器 + 右侧无框纯图标 */}
        <header className="flex shrink-0 items-center justify-between gap-2 px-4 pb-2">
          <button
            type="button"
            onClick={() => setCatalogOpen(true)}
            aria-label={pickCopy("切换书卷与章", "Switch book and chapter", locale)}
            className="inline-flex min-w-0 items-center gap-1 py-1 text-left text-[17px] font-semibold tracking-tight text-[var(--ab-c-bark-800)] transition active:opacity-50"
          >
            <span className="truncate">
              {displayBookName} {chapterLabel}
            </span>
            <ShellMaterialIcon name="chevron-down" size={14} color="currentColor" className="shrink-0 opacity-65" />
          </button>

          <div className="flex shrink-0 items-center">
            <button
              type="button"
              onClick={onToggleScriptureAudio}
              aria-label={
                isAudioPlaying
                  ? pickCopy("暂停朗读", "Pause audio", locale)
                  : pickCopy("朗读本章", "Listen to chapter", locale)
              }
              aria-pressed={isAudioPlaying}
              className={[
                "inline-flex h-10 w-10 items-center justify-center transition active:opacity-45",
                isAudioPlaying || isAudioBusy
                  ? "text-[var(--ab-c-amber-800)]"
                  : "text-[var(--ab-c-bark-800)]",
              ].join(" ")}
            >
              <ShellMaterialIcon
                name={isAudioPlaying ? "pause" : "play"}
                size={22}
                color="currentColor"
              />
            </button>

            <button
              type="button"
              disabled={!prev}
              onClick={() => prev && selectChapter(prev.bookId, prev.chapter)}
              aria-label={pickCopy("上一章", "Previous chapter", locale)}
              className="inline-flex h-10 w-9 items-center justify-center text-[var(--ab-c-bark-800)] transition active:opacity-45 disabled:opacity-25"
            >
              <ShellMaterialIcon name="chevron-left" size={22} color="currentColor" />
            </button>

            <button
              type="button"
              disabled={!next}
              onClick={() => next && selectChapter(next.bookId, next.chapter)}
              aria-label={pickCopy("下一章", "Next chapter", locale)}
              className="inline-flex h-10 w-9 items-center justify-center text-[var(--ab-c-bark-800)] transition active:opacity-45 disabled:opacity-25"
            >
              <ShellMaterialIcon name="chevron-right" size={22} color="currentColor" />
            </button>

            <button
              type="button"
              onClick={() =>
                setSnap((cur) => (cur === "collapsed" ? "half" : cur === "half" ? "collapsed" : "half"))
              }
              aria-label={
                snap === "collapsed"
                  ? pickCopy("展开读经面板", "Expand reader", locale)
                  : snap === "expanded"
                    ? pickCopy("恢复一半读经一半地图", "Restore split view", locale)
                    : pickCopy("收起读经面板", "Collapse reader", locale)
              }
              className="inline-flex h-10 w-9 items-center justify-center text-[var(--ab-c-umber-500)] transition active:opacity-45"
            >
              <ShellMaterialIcon
                name={snap === "collapsed" ? "chevron-up" : "chevron-down"}
                size={20}
                color="currentColor"
              />
            </button>
          </div>
        </header>

        <PanoramaAudioProgressBar />

        {/* 经文滚动阅读区（收起态隐藏内容，避免误触） */}
        {snap !== "collapsed" ? (
          <div
            ref={scrollRef}
            className="read-bible-typography min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pt-1 pb-4 sm:px-6"
          >
            <div className="mx-auto max-w-[680px]">
              <p className="m-0 mb-3 text-[12.5px] text-[var(--ab-c-umber-500)]">
                {kandaoTarget.subtitle}
              </p>

              {loaded?.data.fallbackFrom ? (
                <p className="read-chapter-fallback-notice mb-3" role="status">
                  {formatReadChapterFallbackNotice(loaded.data.fallbackFrom, loaded.data.primary, locale)}
                </p>
              ) : null}

              {missing ? (
                <p className="read-chapter-fallback-notice" role="status">
                  {pickCopy("暂时无法取得本章经文。", "This chapter isn't available right now.", locale)}
                </p>
              ) : null}

              {!loaded && !missing ? (
                <p className="read-chapter-fallback-notice py-6" role="status">
                  {pickCopy("正在载入本章经文…", "Loading this chapter…", locale)}
                </p>
              ) : null}

              {loaded ? (
                <div className="read-chapter-scripture">
                  <Suspense fallback={null}>
                    <ReadChapterVersesClient
                      translationId={loaded.data.primary.translationId}
                      bookId={target.bookId}
                      bookName={displayBookName}
                      chapter={target.chapter}
                      verses={loaded.data.primary.verses}
                      segments={loaded.data.primary.segments ?? null}
                      contrasts={loaded.data.contrasts.map((c) => ({
                        translationId: c.translationId,
                        verses: c.chapter.verses,
                      }))}
                      chapterXrefs={xrefState?.key === xrefKey ? xrefState.data : null}
                    />
                  </Suspense>
                </div>
              ) : null}

              {/* 章末翻章条 */}
              <div className="mt-6 flex items-center justify-between gap-3 border-t border-[var(--ab-c-tan-200)] pt-4 pb-6">
                <button
                  type="button"
                  disabled={!prev}
                  onClick={() => prev && selectChapter(prev.bookId, prev.chapter)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[var(--ab-c-tan-200)] bg-[var(--ab-c-cream-200)] px-3.5 py-2 text-[13px] font-medium text-[var(--ab-c-bark-800)] transition hover:opacity-90 disabled:opacity-35"
                >
                  <ShellMaterialIcon name="chevron-left" size={15} color="currentColor" />
                  <span>
                    {prev
                      ? `${getScriptureBookDisplayName(prev.bookId, locale)} ${prev.chapter}`
                      : pickCopy("已是第一章", "First chapter", locale)}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={!next}
                  onClick={() => next && selectChapter(next.bookId, next.chapter)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[var(--ab-c-tan-200)] bg-[var(--ab-c-cream-200)] px-3.5 py-2 text-[13px] font-medium text-[var(--ab-c-bark-800)] transition hover:opacity-90 disabled:opacity-35"
                >
                  <span>
                    {next
                      ? `${getScriptureBookDisplayName(next.bookId, locale)} ${next.chapter}`
                      : pickCopy("已是最后一章", "Last chapter", locale)}
                  </span>
                  <ShellMaterialIcon name="chevron-right" size={15} color="currentColor" />
                </button>
              </div>
            </div>
          </div>
        ) : null}
      </section>

      {/* 书卷与章选择器弹窗（就地切换，不离开地图读经页） */}
      <ReadChapterCatalogQuickPicker
        bookId={target.bookId}
        chapter={target.chapter}
        open={catalogOpen}
        onOpenChange={setCatalogOpen}
        onSelectChapter={selectChapter}
      />
    </div>
  );
}
