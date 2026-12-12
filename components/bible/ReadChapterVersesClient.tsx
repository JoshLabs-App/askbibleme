"use client";

import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { parseScriptureVerseParam } from "@/lib/bible/parse-scripture-verse-param";
import { normalizeScriptureSearchQuery } from "@/lib/bible/scripture-search";
import { useCuvChapterAudioVoice } from "@/components/bible/CuvChapterAudioVoiceContext";
import { useMusicShellPlayback } from "@/components/music/MusicShellPlaybackContext";
import { useReadChapterFollowSentence } from "@/hooks/useReadChapterFollowSentence";
import { useNativeScripturePlayback } from "@/hooks/useShellScriptureNowPlaying";
import { useReadPureTap } from "@/hooks/useReadPureTap";
import type { LoadedChapterVerse } from "@/lib/bible/loaded-chapter-verse";
import {
  buildVerseToPrimaryMap,
  collapseMergedChapterVerses,
  type DisplayChapterVerse,
} from "@/lib/bible/resolve-same-as-previous-verse";
import { resolveChapterAudioPlayableSrc, translationSupportsChapterAudio } from "@/lib/bible/read-chapter-audio";
import { shellPlaybackUrlsEqual } from "@/lib/music-companion/shell-playback-storage";
import { tryParseCuvChapterAudioEffectiveSrc } from "@/lib/bible/parse-cuv-chapter-audio-src";
import { scrollReadChapterVerseIntoView } from "@/lib/read/scroll-read-chapter-verse-into-view";
import { useReadFollowAutoCenter } from "@/hooks/useReadFollowAutoCenter";
import { fetchStaticChapterSegments } from "@/lib/read/static-chapter-segments-client";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { ReadVerseBookmarkFeedback } from "@/components/bible/ReadVerseBookmarkFeedback";
import { useScriptureVerseBookmarks } from "@/components/bible/useScriptureVerseBookmarks";
import { formatScriptureVerseClipboard } from "@/lib/bible/format-scripture-verse-clipboard";
import { useReadBibleTranslationSettings, useReadBibleTypography } from "@/components/bible/ReadBibleTypographyProvider";
import { resolveChapterSegmentHeadingText } from "@/lib/bible/chapter-segment-display";
import { toZhTwText } from "@/lib/i18n/zh-tw-text";
import { useReadChapterSpreadLayout } from "@/hooks/useReadChapterSpreadLayout";
import { useReadChapterAudioPrefetch } from "@/hooks/useReadChapterAudioPrefetch";
import { useReadWideShellOptional } from "@/components/bible/ReadWideQuickPanels";
import { ReadChapterVerseXrefSheet } from "@/components/bible/ReadChapterVerseXrefSheet";
import type { ScriptureVerseXrefsSerialized } from "@/lib/bible/load-chapter-xrefs";
import { ReadChapterHighlightModeBar, DEFAULT_VERSE_TEXT_HIGHLIGHT_COLOR } from "@/components/bible/ReadChapterHighlightModeBar";
import type { VerseActionMenuState } from "@/components/bible/ReadChapterVerseActionSheet";
import { InstantVerseHighlightPopover, VerseShareCardModal, type VerseShareCardPayload } from "@/components/bible/VerseShareCardModal";
import { cloneHighlightMap, countHighlightedChars, type ChapterHighlightMap, type VerseHighlightMap } from "@/lib/read/read-verse-highlight-utils";
import { readChapterVerseTextHighlights, writeVerseTextHighlightIndices } from "@/lib/read/read-verse-text-highlights";
import { recordTodayReadingChapterFraction } from "@/lib/read/today-reading-chapter-fraction";
import type { ChapterSegment } from "@/lib/bible/load-chapter-segments";
import { type Props, buildContrastByVerse, buildXrefsByVerse, ReadChapterInlineVerseChunk, ReadChapterVerseParagraph, verseHasSearchKeyword } from "@/components/bible/ReadChapterVerses-paragraph";
export function ReadChapterVersesClient({
  translationId,
  bookId,
  bookName,
  chapter,
  verses,
  segments = null,
  contrastVerses = null,
  contrasts = null,
  chapterXrefs = null,
  initialFocusVerse: initialFocusVerseProp = null,
  initialSearchQuery: initialSearchQueryProp = null,
}: Props) {
  const { t, locale } = useLocale();
  const isWideScreen = useReadChapterSpreadLayout();
  const wideShell = useReadWideShellOptional();
  const [xrefSheetVerse, setXrefSheetVerse] = useState<number | null>(null);
  const handleOpenXref = useCallback(
    (verse: number) => {
      if (isWideScreen && wideShell?.isWideChapter) {
        wideShell.openXrefVerse(verse);
        return;
      }
      setXrefSheetVerse(verse);
    },
    [isWideScreen, wideShell],
  );
  const searchParams = useSearchParams();
  const { chapterAudioTranslationId, contrastTranslationIds, translationCatalog } =
    useReadBibleTranslationSettings();
  const { typography } = useReadBibleTypography();
  const [resolvedSegments, setResolvedSegments] = useState<ChapterSegment[] | null>(segments ?? null);
  const { isBookmarked, toggle: toggleVerseBookmark } = useScriptureVerseBookmarks();
  const [highlightedVerseIndexes, setHighlightedVerseIndexes] = useState<ChapterHighlightMap>(
    () => new Map(),
  );
  const [highlightModeActive, setHighlightModeActive] = useState(false);
  const [highlightDraftMap, setHighlightDraftMap] = useState<ChapterHighlightMap | null>(null);
  const [activeHighlightColor, setActiveHighlightColor] = useState(DEFAULT_VERSE_TEXT_HIGHLIGHT_COLOR);
  const [verseActionMenu, setVerseActionMenu] = useState<VerseActionMenuState>(null);
  const [shareCardPayload, setShareCardPayload] = useState<VerseShareCardPayload | null>(null);
  const [verseSelectionMode, setVerseSelectionMode] = useState(false);
  const onScriptureTapTogglePure = useReadPureTap(highlightModeActive || verseSelectionMode);
  const [selectedVerses, setSelectedVerses] = useState<number[]>([]);
  const highlightDraftMapRef = useRef<ChapterHighlightMap | null>(null);
  const highlightedVerseIndexesRef = useRef(highlightedVerseIndexes);
  highlightedVerseIndexesRef.current = highlightedVerseIndexes;
  const registerVerseEl = useCallback((index: number, node: HTMLElement | null) => {
    if (index >= 0) verseElRefs.current[index] = node;
  }, []);

  const activeHighlightMap = highlightModeActive
    ? (highlightDraftMap ?? highlightedVerseIndexes)
    : highlightedVerseIndexes;

  const focusVerseFromUrl = useMemo(() => {
    const fromQuery = parseScriptureVerseParam(searchParams.get("verse"));
    if (fromQuery != null) return fromQuery;
    if (typeof window === "undefined") return null;
    const m = window.location.hash.match(/^#v(\d+)$/i);
    if (!m) return null;
    const n = Number(m[1]);
    return Number.isInteger(n) && n >= 1 ? n : null;
  }, [searchParams]);

  const searchQueryFromUrl = useMemo(() => {
    const fromProp = initialSearchQueryProp?.trim();
    if (fromProp) return normalizeScriptureSearchQuery(fromProp);
    return normalizeScriptureSearchQuery(searchParams.get("q") ?? "");
  }, [initialSearchQueryProp, searchParams]);

  const initialFocusVerse = initialFocusVerseProp ?? focusVerseFromUrl;
  const [bookmarkFeedback, setBookmarkFeedback] = useState<string | null>(null);
  const { effectiveVoiceId } = useCuvChapterAudioVoice();
  const { effectiveSrc, playing, getPlaybackProgress, subscribePlaybackProgress } = useMusicShellPlayback();
  const nativeScripture = useNativeScripturePlayback();
  const playVoice = effectiveVoiceId(bookId);
  const [resolvedChapterSrc, setResolvedChapterSrc] = useState<string | null>(null);
  const verseElRefs = useRef<(HTMLElement | null)[]>([]);
  const searchFocusScrolledRef = useRef(false);
  const [searchFocusVerse, setSearchFocusVerse] = useState<number | null>(initialFocusVerse);
  const anchorKeyRef = useRef("");

  const anchorKey = `${bookId}:${chapter}`;
  if (anchorKeyRef.current !== anchorKey) {
    anchorKeyRef.current = anchorKey;
    verseElRefs.current = [];
    searchFocusScrolledRef.current = false;
    setSearchFocusVerse(initialFocusVerse);
    setHighlightModeActive(false);
    setHighlightDraftMap(null);
    highlightDraftMapRef.current = null;
    setVerseActionMenu(null);
    setVerseSelectionMode(false);
    setSelectedVerses([]);
  }

  useEffect(() => {
    setHighlightedVerseIndexes(
      readChapterVerseTextHighlights({ translationId, bookId, chapter }),
    );
  }, [translationId, bookId, chapter]);

  useEffect(() => {
    setVerseSelectionMode(false);
    setSelectedVerses([]);
  }, [bookId, chapter]);

  useEffect(() => {
    highlightDraftMapRef.current = highlightDraftMap;
  }, [highlightDraftMap]);

  useEffect(() => {
    setSearchFocusVerse(initialFocusVerse);
    searchFocusScrolledRef.current = false;
  }, [initialFocusVerse, anchorKey]);

  useEffect(() => {
    const onOpenHighlight = () => {
      runOpenHighlightEditor();
    };
    window.addEventListener("askbible:read-open-highlight", onOpenHighlight as EventListener);
    return () => {
      window.removeEventListener("askbible:read-open-highlight", onOpenHighlight as EventListener);
    };
  }, []);

  useEffect(() => {
    if (searchFocusVerse == null) return;
    const timer = window.setTimeout(() => setSearchFocusVerse(null), 14_000);
    return () => window.clearTimeout(timer);
  }, [searchFocusVerse, anchorKey]);

  useEffect(() => {
    setResolvedSegments(segments ?? null);
  }, [segments, anchorKey]);

  useEffect(() => {
    const mode = typography.chapterSegmentMode;
    if (mode === "default" && segments && segments.length > 0) {
      setResolvedSegments(segments);
      return;
    }
    let cancelled = false;
    void fetchStaticChapterSegments(bookId, chapter, mode)
      .then((next) => {
        if (cancelled) return;
        setResolvedSegments(next ?? segments ?? null);
      })
      .catch(() => {
        if (!cancelled) setResolvedSegments(segments ?? null);
      });
    return () => {
      cancelled = true;
    };
  }, [bookId, chapter, typography.chapterSegmentMode, segments, anchorKey]);

  const supported = translationSupportsChapterAudio(chapterAudioTranslationId);

  useReadChapterAudioPrefetch({
    bookId,
    bookName,
    chapter,
    translationId: chapterAudioTranslationId,
  });

  useEffect(() => {
    if (!supported) {
      setResolvedChapterSrc(null);
      return;
    }
    let cancelled = false;
    void (async () => {
      const r = await resolveChapterAudioPlayableSrc({
        translationId: chapterAudioTranslationId,
        bookName,
        bookId,
        chapter,
        voiceId: playVoice,
      });
      if (cancelled) return;
      setResolvedChapterSrc(r.ok ? r.src : null);
    })();
    return () => {
      cancelled = true;
    };
  }, [supported, chapterAudioTranslationId, bookName, bookId, chapter, playVoice]);

  const displayVerses = useMemo(() => collapseMergedChapterVerses(verses), [verses]);
  const verseToPrimary = useMemo(() => buildVerseToPrimaryMap(displayVerses), [displayVerses]);

  const contrastByVerse = useMemo(
    () => buildContrastByVerse(contrasts, contrastVerses, displayVerses),
    [contrasts, contrastVerses, displayVerses],
  );

  const xrefsByVerse = useMemo(
    () => buildXrefsByVerse(chapterXrefs, displayVerses),
    [chapterXrefs, displayVerses],
  );

  const xrefSheetBundle =
    xrefSheetVerse != null ? (xrefsByVerse?.get(xrefSheetVerse) ?? null) : null;

  const segmentMeta = useMemo(() => {
    const headingByVerse = new Map<number, string[]>();
    const paragraphStarts = new Set<number>();
    for (const row of resolvedSegments ?? []) {
      if (!Number.isInteger(row.verseStart) || row.verseStart == null) continue;
      if (row.type === "heading") {
        const text = resolveChapterSegmentHeadingText(row, locale, toZhTwText);
        if (text) {
          const bucket = headingByVerse.get(row.verseStart) ?? [];
          bucket.push(text);
          headingByVerse.set(row.verseStart, bucket);
        }
      }
      if (row.type === "paragraph" || row.type === "poetry") {
        paragraphStarts.add(row.verseStart);
      }
    }
    return { headingByVerse, paragraphStarts };
  }, [resolvedSegments, locale]);

  const useParagraphFlowLayout =
    typography.verseParagraphFlow && contrastTranslationIds.length === 0;
  const primaryIsCjk = useMemo(
    () => verses.some((v) => /[\u3400-\u9FFF]/.test(v.text)),
    [verses],
  );

  const paragraphGroups = useMemo(() => {
    if (!useParagraphFlowLayout) return [];
    const groups: Array<{ verses: DisplayChapterVerse<LoadedChapterVerse>[] }> = [];
    let current: DisplayChapterVerse<LoadedChapterVerse>[] = [];
    for (let i = 0; i < displayVerses.length; i += 1) {
      const verse = displayVerses[i]!;
      const isStart =
        i === 0 ||
        verse.coveredVerses.some(
          (cv) => segmentMeta.paragraphStarts.has(cv) || (segmentMeta.headingByVerse.get(cv)?.length ?? 0) > 0,
        );
      if (isStart && current.length > 0) {
        groups.push({ verses: current });
        current = [];
      }
      current.push(verse);
    }
    if (current.length > 0) groups.push({ verses: current });
    return groups;
  }, [useParagraphFlowLayout, displayVerses, segmentMeta.headingByVerse, segmentMeta.paragraphStarts]);

  const nativeMatchesThisChapter =
    supported && nativeScripture.isPlaying && nativeScripture.bookId === bookId.toUpperCase() && nativeScripture.chapter === chapter;
  const audioMatchesThisChapter = (() => {
    if (!supported) return false;
    if (nativeMatchesThisChapter) return true;
    if (!playing || !effectiveSrc.trim()) return false;
    const parsed = tryParseCuvChapterAudioEffectiveSrc(effectiveSrc.trim());
    if (parsed && parsed.bookId === bookId.toUpperCase() && parsed.chapter === chapter) return true;
    return Boolean(resolvedChapterSrc) && shellPlaybackUrlsEqual(resolvedChapterSrc!, effectiveSrc.trim());
  })();
  const follow = useReadChapterFollowSentence({
    enabled: audioMatchesThisChapter,
    translationId: chapterAudioTranslationId,
    voiceId: playVoice,
    bookId,
    chapter,
    verses: displayVerses,
    getPlaybackProgress: nativeMatchesThisChapter ? nativeScripture.getProgress : getPlaybackProgress,
    subscribePlaybackProgress: nativeMatchesThisChapter ? nativeScripture.subscribeProgress : subscribePlaybackProgress,
  });
  const activeVerseForChapter = follow.verse ?? (nativeMatchesThisChapter ? nativeScripture.verse : null);
  const activeIndex = useMemo(() => {
    if (activeVerseForChapter == null) return null;
    const targetVerse = verseToPrimary.get(activeVerseForChapter) ?? activeVerseForChapter;
    const i = displayVerses.findIndex((v) => v.verse === targetVerse);
    return i >= 0 ? i : null;
  }, [activeVerseForChapter, displayVerses, verseToPrimary]);

  // 跟读时正在读的那句自动滚到中间（D-378）；跟读期间章页播放坞常驻，按有坞留白
  const followKey = activeVerseForChapter == null ? null : `${activeVerseForChapter}:${follow.sentence?.start ?? -1}`;
  useReadFollowAutoCenter({ followKey, activeIndex, verseElRefs, audioDockVisible: true });

  useEffect(() => {
    void recordTodayReadingChapterFraction(bookId, chapter, 0.1);
  }, [bookId, chapter]);

  const scrollVerseIntoReadableCenter = useCallback(
    (el: HTMLElement) => {
      const reduceMotion =
        typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      scrollReadChapterVerseIntoView(el, {
        audioDockVisible: playing && audioMatchesThisChapter,
        behavior: reduceMotion ? "auto" : "smooth",
      });
    },
    [audioMatchesThisChapter, playing],
  );

  const canonicalSearchFocusVerse =
    searchFocusVerse != null ? (verseToPrimary.get(searchFocusVerse) ?? searchFocusVerse) : null;

  useLayoutEffect(() => {
    if (canonicalSearchFocusVerse == null || searchFocusScrolledRef.current) return;
    const idx = displayVerses.findIndex((v) => v.verse === canonicalSearchFocusVerse);
    if (idx < 0) return;
    const el = verseElRefs.current[idx];
    if (!el) return;
    searchFocusScrolledRef.current = true;
    scrollVerseIntoReadableCenter(el);
  }, [canonicalSearchFocusVerse, scrollVerseIntoReadableCenter, displayVerses]);

  const onVerseDoubleClick = useCallback((v: DisplayChapterVerse<LoadedChapterVerse>) => {
    if (highlightModeActive || verseSelectionMode) return;
    void (async () => {
      const ref = {
        bookId,
        bookName,
        chapter,
        verse: v.verse,
        verseEnd: v.verseEnd,
        translationId,
        text: v.text,
      };
      const added = await toggleVerseBookmark(ref);
      if (added) {
        try {
          await navigator.clipboard.writeText(formatScriptureVerseClipboard(ref));
        } catch {
          /* 剪贴板失败不阻断收藏 */
        }
      }
      setBookmarkFeedback(
        added ? t("pages.read.verseBookmarkSaved") : t("pages.read.verseBookmarkRemoved"),
      );
    })();
  }, [bookId, bookName, chapter, highlightModeActive, t, toggleVerseBookmark, translationId, verseSelectionMode]);

  const openVerseActionMenu = useCallback((v: DisplayChapterVerse<LoadedChapterVerse>) => {
    if (highlightModeActive || verseSelectionMode) return;
    setVerseActionMenu({ verse: v.verse, verseEnd: v.verseEnd, verseLabel: v.verseLabel, text: v.text });
  }, [highlightModeActive, verseSelectionMode]);

  const verseActionMenuBookmarked = useMemo(() => {
    if (!verseActionMenu) return false;
    return isBookmarked({
      translationId,
      bookId,
      chapter,
      verse: verseActionMenu.verse,
    });
  }, [bookId, chapter, isBookmarked, translationId, verseActionMenu]);

  const runToggleBookmarkFromMenu = useCallback(() => {
    if (!verseActionMenu) return;
    void (async () => {
      const ref = {
        bookId,
        bookName,
        chapter,
        verse: verseActionMenu.verse,
        verseEnd: verseActionMenu.verseEnd,
        translationId,
        text: verseActionMenu.text,
      };
      const added = await toggleVerseBookmark(ref);
      if (added) {
        try {
          await navigator.clipboard.writeText(formatScriptureVerseClipboard(ref));
        } catch {
          /* 剪贴板失败不阻断收藏 */
        }
      }
      setBookmarkFeedback(
        added ? t("pages.read.verseBookmarkSaved") : t("pages.read.verseBookmarkRemoved"),
      );
      setVerseActionMenu(null);
    })();
  }, [
    bookId,
    bookName,
    chapter,
    t,
    toggleVerseBookmark,
    translationId,
    verseActionMenu,
  ]);

  const verseActionMenuCurrentColor = useMemo(() => {
    if (!verseActionMenu) return null;
    const map = activeHighlightMap.get(verseActionMenu.verse);
    if (!map || map.size === 0) return null;
    return map.values().next().value ?? null;
  }, [activeHighlightMap, verseActionMenu]);

  const runInstantPickColor = useCallback(
    (hex: string | null) => {
      if (!verseActionMenu) return;
      const { verse, text } = verseActionMenu;
      const entries: [number, string][] =
        hex != null ? Array.from({ length: text.length }, (_, idx) => [idx, hex]) : [];
      writeVerseTextHighlightIndices({ translationId, bookId, chapter, verse }, entries);
      const persisted = readChapterVerseTextHighlights({ translationId, bookId, chapter });
      setHighlightedVerseIndexes(persisted);
      if (hex != null) setActiveHighlightColor(hex);
      setBookmarkFeedback(
        hex != null ? t("pages.read.verseHighlightSaved") : t("pages.read.verseHighlightCleared"),
      );
      setVerseActionMenu(null);
    },
    [bookId, chapter, t, translationId, verseActionMenu],
  );

  const openShareCardFromMenu = useCallback(() => {
    if (!verseActionMenu) return;
    const trRow = translationCatalog.find((tr) => tr.id === translationId);
    const trLabel = trRow
      ? locale === "en"
        ? trRow.labelEn
        : locale === "zh-TW"
          ? toZhTwText(trRow.labelZh)
          : trRow.labelZh
      : translationId.toUpperCase();
    const label = verseActionMenu.verseLabel ?? String(verseActionMenu.verse);
    setShareCardPayload({
      reference: `${bookName} ${chapter}:${label}`,
      text: verseActionMenu.text,
      translationName: trLabel,
    });
    setVerseActionMenu(null);
  }, [bookName, chapter, locale, translationCatalog, translationId, verseActionMenu]);

  const runCopyCurrentVerse = () => {
    if (!verseActionMenu) return;
    const ref = {
      bookId,
      bookName,
      chapter,
      verse: verseActionMenu.verse,
      verseEnd: verseActionMenu.verseEnd,
      translationId,
      text: verseActionMenu.text,
    };
    void navigator.clipboard
      .writeText(formatScriptureVerseClipboard(ref))
      .then(() => setBookmarkFeedback(t("pages.read.verseCopied")))
      .catch(() => setBookmarkFeedback(t("pages.read.verseCopyFailed")));
    setVerseActionMenu(null);
  };

  const openMultiCopyMode = () => {
    if (!verseActionMenu) return;
    setVerseSelectionMode(true);
    setSelectedVerses([verseActionMenu.verse]);
    setVerseActionMenu(null);
  };

  const cancelVerseSelectionMode = useCallback(() => {
    setVerseSelectionMode(false);
    setSelectedVerses([]);
  }, []);

  const toggleSelectedVerse = useCallback((verse: number) => {
    setSelectedVerses((prev) =>
      prev.includes(verse) ? prev.filter((v) => v !== verse) : [...prev, verse].sort((a, b) => a - b),
    );
  }, []);

  const copySelectedVerses = useCallback(() => {
    if (selectedVerses.length === 0) {
      setBookmarkFeedback(t("pages.read.verseSelectionEmpty"));
      return;
    }
    const selectedText = selectedVerses
      .map((verse) => {
        const row = displayVerses.find((v) => v.verse === verse);
        return row ? formatScriptureVerseClipboard({
          bookName,
          chapter,
          verse,
          verseEnd: row.verseEnd,
          text: row.text,
        }) : null;
      })
      .filter((x): x is string => Boolean(x))
      .join("\n");
    void navigator.clipboard
      .writeText(selectedText)
      .then(() => setBookmarkFeedback(t("pages.read.verseSelectionCopied", { count: String(selectedVerses.length) })))
      .catch(() => setBookmarkFeedback(t("pages.read.verseCopyFailed")));
    cancelVerseSelectionMode();
  }, [bookName, cancelVerseSelectionMode, chapter, selectedVerses, t, displayVerses]);


  const runOpenHighlightEditor = () => {
    const draft = cloneHighlightMap(highlightedVerseIndexes);
    setHighlightDraftMap(draft);
    highlightDraftMapRef.current = draft;
    setHighlightModeActive(true);
    setVerseActionMenu(null);
  };

  const toggleVerseHighlightUnit = useCallback((
    verse: number,
    start: number,
    end: number,
    color: string,
  ) => {
    if (!highlightModeActive) return;
    const base = cloneHighlightMap(highlightDraftMapRef.current ?? highlightedVerseIndexesRef.current);
    const next = new Map(base.get(verse) ?? []);
    let allSelected = true;
    for (let i = start; i < end; i += 1) {
      if (!next.has(i)) {
        allSelected = false;
        break;
      }
    }
    for (let i = start; i < end; i += 1) {
      if (allSelected) next.delete(i);
      else next.set(i, color);
    }
    if (next.size) base.set(verse, next);
    else base.delete(verse);
    highlightDraftMapRef.current = base;
    setHighlightDraftMap(base);
  }, [highlightModeActive]);

  const paintVerseHighlightUnit = useCallback((
    verse: number,
    start: number,
    end: number,
    mode: "add" | "remove",
    color: string,
  ) => {
    if (!highlightModeActive) return;
    const base = cloneHighlightMap(highlightDraftMapRef.current ?? highlightedVerseIndexesRef.current);
    const verseSet = new Map(base.get(verse) ?? []);
    for (let i = start; i < end; i += 1) {
      if (mode === "add") verseSet.set(i, color);
      else verseSet.delete(i);
    }
    if (verseSet.size) base.set(verse, verseSet);
    else base.delete(verse);
    highlightDraftMapRef.current = base;
    setHighlightDraftMap(base);
  }, [highlightModeActive]);

  const finishHighlightMode = () => {
    const latestDraft = highlightDraftMapRef.current ?? highlightDraftMap ?? highlightedVerseIndexes;
    const nextMap = cloneHighlightMap(latestDraft);
    const savedChars = countHighlightedChars(nextMap);
    setHighlightedVerseIndexes(nextMap);
    setHighlightModeActive(false);
    setHighlightDraftMap(null);
    highlightDraftMapRef.current = null;

    const allVerses = new Set<number>([...highlightedVerseIndexes.keys(), ...nextMap.keys()]);
    for (const verse of Array.from(allVerses).sort((a, b) => a - b)) {
      writeVerseTextHighlightIndices(
        { translationId, bookId, chapter, verse },
        nextMap.get(verse)?.entries() ?? [],
      );
    }

    const persisted = readChapterVerseTextHighlights({ translationId, bookId, chapter });
    const persistedCount = countHighlightedChars(persisted);
    if (persistedCount > 0 || savedChars === 0) setHighlightedVerseIndexes(persisted);
    else setHighlightedVerseIndexes(nextMap);

    setBookmarkFeedback(
      savedChars > 0 ? t("pages.read.verseHighlightSaved") : t("pages.read.verseHighlightCleared"),
    );
  };

  return (
    <div
      data-cjk-scripture={primaryIsCjk ? "1" : undefined}
      onClick={onScriptureTapTogglePure}
      className={[
        "read-chapter-verses-root",
        highlightModeActive ? "read-chapter-verses-root--highlight-mode" : "",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <ReadVerseBookmarkFeedback message={bookmarkFeedback} onClear={() => setBookmarkFeedback(null)} />
      {useParagraphFlowLayout
        ? paragraphGroups.map((group, groupIndex) => {
            const firstVerse = group.verses[0];
            if (!firstVerse) return null;
            const headings = firstVerse.coveredVerses.flatMap((cv) => segmentMeta.headingByVerse.get(cv) ?? []);
            const showParagraphBreak = groupIndex > 0;
            const showParagraphRule = showParagraphBreak && headings.length > 0;
            return (
              <Fragment key={`pg:${firstVerse.verse}`}>
                {showParagraphBreak ? (
                  showParagraphRule ? (
                    <div
                      className="read-chapter-paragraph-break read-chapter-paragraph-break--rule"
                      aria-hidden="true"
                    />
                  ) : (
                    <div className="read-chapter-paragraph-break" aria-hidden="true" />
                  )
                ) : null}
                {headings.map((title, headingIndex) => (
                  <h2
                    key={`${bookId}:${chapter}:${firstVerse.verse}:h:${headingIndex}`}
                    className="read-chapter-segment-heading"
                  >
                    {title}
                  </h2>
                ))}
                <p className="read-chapter-verse-paragraph-flow">
                  {group.verses.map((v) => {
                    const i = displayVerses.findIndex((row) => row.verse === v.verse);
                      const bm = isBookmarked({ translationId, bookId, chapter, verse: v.verse });
                      const isActive = canonicalSearchFocusVerse !== v.verse && !bm && activeIndex !== null && i === activeIndex;
                      return (
                      <ReadChapterInlineVerseChunk
                        key={`pv:${v.verse}`}
                        verse={v}
                        index={i}
                        onVerseRef={registerVerseEl}
                        translationId={translationId}
                        bookId={bookId}
                        chapter={chapter}
                        searchFocus={canonicalSearchFocusVerse === v.verse && !verseHasSearchKeyword(v.text, searchQueryFromUrl)}
                        searchKeyword={
                          canonicalSearchFocusVerse === v.verse && searchQueryFromUrl
                            ? searchQueryFromUrl
                            : null
                        }
                        bookmarked={bm}
                        active={isActive}
                        audioFollowRange={isActive && follow.verse === v.verse ? follow.sentence : null}
                        highlightModeActive={highlightModeActive}
                        highlightedIndexes={activeHighlightMap.get(v.verse) ?? null}
                        activeHighlightColor={activeHighlightColor}
                        xrefBundle={xrefsByVerse?.get(v.verse)}
                        selectionMode={verseSelectionMode}
                        selected={selectedVerses.includes(v.verse)}
                        onToggleSelected={toggleSelectedVerse}
                        onToggleHighlightUnit={toggleVerseHighlightUnit}
                        onPaintHighlightUnit={paintVerseHighlightUnit}
                        onDoubleClick={onVerseDoubleClick}
                        onOpenActionMenu={openVerseActionMenu}
                        onOpenXref={handleOpenXref}
                        t={t}
                        enableLongPress={!isWideScreen}
                      />
                    );
                  })}
                </p>
              </Fragment>
            );
          })
        : displayVerses.map((v, i) => {
          const bm = isBookmarked({ translationId, bookId, chapter, verse: v.verse });
          const isActive = canonicalSearchFocusVerse !== v.verse && !bm && activeIndex !== null && i === activeIndex;
          return (
            <ReadChapterVerseParagraph
              key={`${bookId}:${chapter}:${v.verse}`}
              verse={v}
              index={i}
              bookId={bookId}
              chapter={chapter}
              translationId={translationId}
              headings={v.coveredVerses.flatMap((cv) => segmentMeta.headingByVerse.get(cv) ?? [])}
              showParagraphBreak={i > 0 && v.coveredVerses.some((cv) => segmentMeta.paragraphStarts.has(cv))}
              searchFocus={canonicalSearchFocusVerse === v.verse && !verseHasSearchKeyword(v.text, searchQueryFromUrl)}
              searchKeyword={
                canonicalSearchFocusVerse === v.verse && searchQueryFromUrl ? searchQueryFromUrl : null
              }
              bookmarked={bm}
              active={isActive}
              audioFollowRange={isActive && follow.verse === v.verse ? follow.sentence : null}
              contrastLines={contrastByVerse?.get(v.verse) ?? null}
              xrefBundle={xrefsByVerse?.get(v.verse)}
              highlightModeActive={highlightModeActive}
              highlightedIndexes={activeHighlightMap.get(v.verse) ?? null}
              activeHighlightColor={activeHighlightColor}
              selectionMode={verseSelectionMode}
              selected={selectedVerses.includes(v.verse)}
              onToggleSelected={toggleSelectedVerse}
              onToggleHighlightUnit={toggleVerseHighlightUnit}
              onPaintHighlightUnit={paintVerseHighlightUnit}
              onDoubleClick={onVerseDoubleClick}
              onOpenActionMenu={openVerseActionMenu}
              onOpenXref={handleOpenXref}
              onVerseRef={registerVerseEl}
              t={t}
              enableLongPress={!isWideScreen}
            />
          );
        })}
      <InstantVerseHighlightPopover
        open={verseActionMenu !== null && !highlightModeActive}
        verseNumber={verseActionMenu?.verse ?? 1}
        verseLabel={verseActionMenu?.verseLabel}
        bookmarked={verseActionMenuBookmarked}
        currentColor={verseActionMenuCurrentColor}
        onPickColor={runInstantPickColor}
        onCopy={runCopyCurrentVerse}
        onToggleBookmark={runToggleBookmarkFromMenu}
        onOpenShareCard={openShareCardFromMenu}
        onOpenMultiSelect={openMultiCopyMode}
        onOpenFineBrush={runOpenHighlightEditor}
        onClose={() => setVerseActionMenu(null)}
      />
      <VerseShareCardModal
        payload={shareCardPayload}
        onClose={() => setShareCardPayload(null)}
      />
      {highlightModeActive ? (
        <ReadChapterHighlightModeBar
          activeColor={activeHighlightColor}
          onColorChange={setActiveHighlightColor}
          onDone={finishHighlightMode}
        />
      ) : null}
      {verseSelectionMode ? (
        <div className="read-chapter-selection-bar" role="toolbar" aria-label={t("pages.read.verseSelectionToggle")}>
          <p className="read-chapter-selection-bar-title">
            {t("pages.read.verseSelectionPicked", { count: String(selectedVerses.length) })}
          </p>
          <div className="read-chapter-selection-actions">
            <button type="button" className="read-chapter-selection-btn" onClick={() => setSelectedVerses([])}>
              {t("pages.read.verseSelectionClear")}
            </button>
            <button type="button" className="read-chapter-selection-btn read-chapter-selection-btn--primary" onClick={copySelectedVerses}>
              {t("pages.read.verseSelectionCopy")}
            </button>
            <button type="button" className="read-chapter-selection-btn" onClick={cancelVerseSelectionMode}>
              {t("pages.read.verseSelectionDone")}
            </button>
          </div>
        </div>
      ) : null}
      <ReadChapterVerseXrefSheet
        open={!isWideScreen && xrefSheetVerse != null}
        onClose={() => setXrefSheetVerse(null)}
        translationId={translationId}
        bookName={bookName}
        chapter={chapter}
        verse={xrefSheetVerse ?? 0}
        bundle={xrefSheetBundle}
      />
    </div>
  );
}

