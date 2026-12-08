"use client";

import { Fragment, memo, useCallback, useRef } from "react";
import type { LoadedChapterVerse } from "@/lib/bible/loaded-chapter-verse";
import {
  isSameAsPreviousVerseMarker,
  type DisplayChapterVerse,
} from "@/lib/bible/resolve-same-as-previous-verse";
import { resolveVerseSpeechParts } from "@/lib/bible/resolve-verse-speech-parts";
import type { ScriptureVerseXrefsSerialized } from "@/lib/bible/load-chapter-xrefs";
import type { ScriptureXrefTarget } from "@/lib/bible/scripture-xref-types";
import { ReadChapterVerseText } from "@/components/bible/ReadChapterVerseText";
import { type VerseHighlightMap } from "@/lib/read/read-verse-highlight-utils";
import type { ChapterSegment } from "@/lib/bible/load-chapter-segments";

export function useVerseLongPress(onLongPress: () => void, delayMs = 520) {
  const timerRef = useRef<number | null>(null);
  const activePointerIdRef = useRef<number | null>(null);

  const clear = () => {
    if (timerRef.current != null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    activePointerIdRef.current = null;
  };

  return {
    onPointerDown: (e: React.PointerEvent) => {
      if (e.button !== 0) return;
      if (e.pointerType !== "mouse" && e.pointerType !== "pen" && e.pointerType !== "touch") return;
      clear();
      activePointerIdRef.current = e.pointerId;
      timerRef.current = window.setTimeout(() => {
        timerRef.current = null;
        onLongPress();
      }, delayMs);
    },
    onPointerUp: (e: React.PointerEvent) => {
      if (activePointerIdRef.current != null && activePointerIdRef.current !== e.pointerId) return;
      clear();
    },
    onPointerCancel: (e: React.PointerEvent) => {
      if (activePointerIdRef.current != null && activePointerIdRef.current !== e.pointerId) return;
      clear();
    },
    onPointerLeave: (e: React.PointerEvent) => {
      if (activePointerIdRef.current != null && activePointerIdRef.current !== e.pointerId) return;
      clear();
    },
    onTouchStart: (e: React.TouchEvent) => {
      if (e.touches.length !== 1) return;
      clear();
      timerRef.current = window.setTimeout(onLongPress, delayMs);
    },
    onTouchEnd: clear,
    onTouchMove: clear,
    onTouchCancel: clear,
    onContextMenu: (e: React.MouseEvent) => {
      e.preventDefault();
      onLongPress();
    },
  };
}

export type ContrastVerseLine = { translationId: string; text: string };

export type Props = {
  translationId: string;
  bookId: string;
  bookName: string;
  chapter: number;
  verses: LoadedChapterVerse[];
  segments?: ChapterSegment[] | null;
  /** @deprecated 单对照；请用 `contrasts` */
  contrastVerses?: LoadedChapterVerse[] | null;
  contrasts?: { translationId: string; verses: LoadedChapterVerse[] }[] | null;
  chapterXrefs?: ScriptureVerseXrefsSerialized[] | null;
  /** 经文搜索跳入：高亮该节并滚到视口中央 */
  initialFocusVerse?: number | null;
  /** 经文搜索跳入：节内高亮关键词（服务端 ?q=） */
  initialSearchQuery?: string | null;
};

export type ReadChapterInlineVerseChunkProps = {
  verse: DisplayChapterVerse<LoadedChapterVerse>;
  index: number;
  onVerseRef?: (index: number, node: HTMLElement | null) => void;
  translationId: string;
  bookId: string;
  chapter: number;
  searchFocus: boolean;
  searchKeyword?: string | null;
  bookmarked: boolean;
  active: boolean;
  /** 跟读高亮：当前正在读的那一句在节正文里的字符区间 */
  audioFollowRange: { start: number; end: number } | null;
  highlightModeActive: boolean;
  selectionMode: boolean;
  highlightedIndexes: VerseHighlightMap | null;
  activeHighlightColor: string;
  xrefBundle: ScriptureVerseXrefsSerialized | undefined;
  selected: boolean;
  onToggleSelected: (verse: number) => void;
  onToggleHighlightUnit: (verse: number, start: number, end: number, color: string) => void;
  onPaintHighlightUnit: (
    verse: number,
    start: number,
    end: number,
    mode: "add" | "remove",
    color: string,
  ) => void;
  onDoubleClick: (verse: DisplayChapterVerse<LoadedChapterVerse>) => void;
  onOpenActionMenu: (verse: DisplayChapterVerse<LoadedChapterVerse>) => void;
  onOpenXref: (verse: number) => void;
  t: (path: string, vars?: Record<string, string>) => string;
  enableLongPress: boolean;
};

export const ReadChapterInlineVerseChunk = memo(function ReadChapterInlineVerseChunk({
  verse: v,
  index,
  onVerseRef,
  translationId,
  bookId,
  chapter,
  searchFocus,
  searchKeyword = null,
  bookmarked,
  active,
  audioFollowRange,
  highlightModeActive,
  selectionMode,
  highlightedIndexes,
  activeHighlightColor,
  xrefBundle,
  selected,
  onToggleSelected,
  onToggleHighlightUnit,
  onPaintHighlightUnit,
  onDoubleClick,
  onOpenActionMenu,
  onOpenXref,
  t,
  enableLongPress,
}: ReadChapterInlineVerseChunkProps) {
  const handleOpenActionMenu = useCallback(() => onOpenActionMenu(v), [onOpenActionMenu, v]);
  const handleDoubleClick = useCallback(() => onDoubleClick(v), [onDoubleClick, v]);
  const handleToggleSelected = useCallback(() => onToggleSelected(v.verse), [onToggleSelected, v.verse]);
  const handleOpenXref = useCallback(() => onOpenXref(v.verse), [onOpenXref, v.verse]);
  const handleToggleHighlight = useCallback(
    (start: number, end: number, color: string) => onToggleHighlightUnit(v.verse, start, end, color),
    [onToggleHighlightUnit, v.verse],
  );
  const handlePaintHighlight = useCallback(
    (start: number, end: number, mode: "add" | "remove", color: string) =>
      onPaintHighlightUnit(v.verse, start, end, mode, color),
    [onPaintHighlightUnit, v.verse],
  );
  const bindVerseRef = useCallback(
    (node: HTMLElement | null) => onVerseRef?.(index, node),
    [index, onVerseRef],
  );
  const longPressHandlers = useVerseLongPress(handleOpenActionMenu);
  const hasXref = Boolean(xrefBundle);
  const parts = resolveVerseSpeechParts(v, {
    translationId,
    bookId,
    chapter,
    verse: v.verse,
  });
  return (
    <span
      ref={bindVerseRef}
      data-verse={v.verse}
      data-verse-end={v.verseEnd > v.verse ? v.verseEnd : undefined}
      className={[
        "read-chapter-verse-inline-chunk",
        searchFocus ? "read-chapter-verse-inline-chunk--search-focus" : "",
        active ? "read-chapter-verse-inline-chunk--audio-active" : "",
        selected ? "read-chapter-verse-inline-chunk--selected" : "",
      ]
        .filter(Boolean)
        .join(" ")}
      onDoubleClick={handleDoubleClick}
      onClick={selectionMode ? handleToggleSelected : undefined}
      {...(highlightModeActive || !enableLongPress ? {} : longPressHandlers)}
      onContextMenu={
        highlightModeActive
          ? undefined
          : (e) => {
              e.preventDefault();
              handleOpenActionMenu();
            }
      }
    >
      {hasXref ? (
        <button
          type="button"
          className={`read-chapter-verse-inline-num read-chapter-verse-inline-num--xref${selected ? " read-chapter-verse-num--selected" : ""}`}
          aria-label={`${v.verseLabel}. ${t("pages.read.verseXrefMarkerA11y")}`}
          onPointerDown={(e) => e.stopPropagation()}
          onTouchStart={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            if (selectionMode) {
              handleToggleSelected();
            } else {
              handleOpenXref();
            }
          }}
        >
          {v.verseLabel}
        </button>
      ) : (
        <sup className="read-chapter-verse-inline-num">{v.verseLabel}</sup>
      )}
      <ReadChapterVerseText
        audioFollowRange={audioFollowRange}
        text={v.text}
        parts={parts}
        highlightedCharIndexes={highlightedIndexes}
        highlightEditMode={highlightModeActive}
        activeHighlightColor={activeHighlightColor}
        onToggleHighlightUnit={handleToggleHighlight}
        onPaintHighlightUnit={handlePaintHighlight}
        bookmarkMark={bookmarked}
        searchKeyword={searchKeyword}
      />{" "}
    </span>
  );
});

export type VerseParagraphProps = {
  verse: DisplayChapterVerse<LoadedChapterVerse>;
  index: number;
  bookId: string;
  chapter: number;
  translationId: string;
  headings: string[];
  showParagraphBreak: boolean;
  searchFocus: boolean;
  searchKeyword?: string | null;
  bookmarked: boolean;
  active: boolean;
  /** 跟读高亮：当前正在读的那一句在节正文里的字符区间 */
  audioFollowRange: { start: number; end: number } | null;
  contrastLines: ContrastVerseLine[] | null;
  xrefBundle: ScriptureVerseXrefsSerialized | undefined;
  highlightModeActive: boolean;
  selectionMode: boolean;
  highlightedIndexes: VerseHighlightMap | null;
  activeHighlightColor: string;
  selected: boolean;
  onToggleSelected: (verse: number) => void;
  onToggleHighlightUnit: (verse: number, start: number, end: number, color: string) => void;
  onPaintHighlightUnit: (
    verse: number,
    start: number,
    end: number,
    mode: "add" | "remove",
    color: string,
  ) => void;
  onDoubleClick: (verse: DisplayChapterVerse<LoadedChapterVerse>) => void;
  onOpenActionMenu: (verse: DisplayChapterVerse<LoadedChapterVerse>) => void;
  onOpenXref: (verse: number) => void;
  onVerseRef: (index: number, node: HTMLElement | null) => void;
  t: (path: string, vars?: Record<string, string>) => string;
  enableLongPress: boolean;
};

export const ReadChapterVerseParagraph = memo(function ReadChapterVerseParagraph({
  verse: v,
  index,
  bookId,
  chapter,
  translationId,
  headings,
  showParagraphBreak,
  searchFocus,
  searchKeyword = null,
  bookmarked,
  active,
  audioFollowRange,
  contrastLines,
  xrefBundle,
  highlightModeActive,
  selectionMode,
  highlightedIndexes,
  activeHighlightColor,
  selected,
  onToggleSelected,
  onToggleHighlightUnit,
  onPaintHighlightUnit,
  onDoubleClick,
  onOpenActionMenu,
  onOpenXref,
  onVerseRef,
  t,
  enableLongPress,
}: VerseParagraphProps) {
  const handleOpenActionMenu = useCallback(() => onOpenActionMenu(v), [onOpenActionMenu, v]);
  const handleDoubleClick = useCallback(() => onDoubleClick(v), [onDoubleClick, v]);
  const handleToggleSelected = useCallback(() => onToggleSelected(v.verse), [onToggleSelected, v.verse]);
  const handleOpenXref = useCallback(() => onOpenXref(v.verse), [onOpenXref, v.verse]);
  const handleToggleHighlight = useCallback(
    (start: number, end: number, color: string) => onToggleHighlightUnit(v.verse, start, end, color),
    [onToggleHighlightUnit, v.verse],
  );
  const handlePaintHighlight = useCallback(
    (start: number, end: number, mode: "add" | "remove", color: string) =>
      onPaintHighlightUnit(v.verse, start, end, mode, color),
    [onPaintHighlightUnit, v.verse],
  );
  const bindVerseRef = useCallback(
    (node: HTMLElement | null) => onVerseRef(index, node),
    [index, onVerseRef],
  );
  const longPressHandlers = useVerseLongPress(handleOpenActionMenu);
  const hasXref = Boolean(xrefBundle);
  const parts = resolveVerseSpeechParts(v, {
    translationId,
    bookId,
    chapter,
    verse: v.verse,
  });

  return (
    <Fragment>
      {showParagraphBreak ? <div className="read-chapter-paragraph-break" aria-hidden="true" /> : null}
      {headings.map((title, headingIndex) => (
        <h2
          key={`${bookId}:${chapter}:${v.verse}:h:${headingIndex}`}
          className="read-chapter-segment-heading"
        >
          {title}
        </h2>
      ))}
      <p
        ref={bindVerseRef}
        data-verse={v.verse}
        data-verse-end={v.verseEnd > v.verse ? v.verseEnd : undefined}
        onDoubleClick={handleDoubleClick}
        {...(highlightModeActive || !enableLongPress ? {} : longPressHandlers)}
        onContextMenu={
          highlightModeActive
            ? undefined
            : (e) => {
                e.preventDefault();
                handleOpenActionMenu();
              }
        }
        aria-current={searchFocus || active || bookmarked ? "location" : undefined}
        className={[
          "read-chapter-verse",
          searchFocus ? "read-chapter-verse--search-focus" : "",
          active ? "read-chapter-verse--audio-active" : "",
          highlightModeActive ? "read-chapter-verse--highlight-mode" : "",
          selected ? "read-chapter-verse--selected" : "",
        ]
          .filter(Boolean)
          .join(" ")}
        onClick={selectionMode ? handleToggleSelected : undefined}
      >
        {hasXref ? (
          <button
            type="button"
            className={`read-chapter-verse-num read-chapter-verse-num--xref${selected ? " read-chapter-verse-num--selected" : ""}`}
            aria-label={`${v.verseLabel}. ${t("pages.read.verseXrefMarkerA11y")}`}
            onPointerDown={(e) => e.stopPropagation()}
            onTouchStart={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              if (selectionMode) {
                handleToggleSelected();
              } else {
                handleOpenXref();
              }
            }}
          >
            {v.verseLabel}
          </button>
        ) : (
          <span className={`read-chapter-verse-num${selected ? " read-chapter-verse-num--selected" : ""}`}>{v.verseLabel}</span>
        )}
        <span className="read-chapter-verse-primary">
          <ReadChapterVerseText
            audioFollowRange={audioFollowRange}
            text={v.text}
            parts={parts}
            highlightedCharIndexes={highlightedIndexes}
            highlightEditMode={highlightModeActive}
            activeHighlightColor={activeHighlightColor}
            onToggleHighlightUnit={handleToggleHighlight}
            onPaintHighlightUnit={handlePaintHighlight}
            bookmarkMark={bookmarked}
            searchKeyword={searchKeyword}
          />
        </span>
        {contrastLines?.map((row) => (
          <span
            key={`${v.verse}:${row.translationId}`}
            data-cjk-contrast={/[\u3400-\u9FFF]/.test(row.text) ? "1" : undefined}
            className="read-chapter-verse-contrast"
          >
            {row.text}
          </span>
        ))}
      </p>
    </Fragment>
  );
});

/**
 * 搜索跳进来：那节里找得到关键词就只标关键词，不铺整节框（Josh 2026-09-26「不要整个四方格高亮」）；
 * 找不到（在线译本借内置译本搜的）才退回整节框。
 */
export function verseHasSearchKeyword(text: string, query: string | null | undefined): boolean {
  const q = (query ?? "").trim().toLowerCase();
  return q.length > 0 && text.toLowerCase().includes(q);
}

export function buildContrastByVerse(
  contrasts: Props["contrasts"],
  contrastVerses: Props["contrastVerses"],
  displayVerses?: readonly Pick<DisplayChapterVerse<LoadedChapterVerse>, "verse" | "coveredVerses">[],
): Map<number, ContrastVerseLine[]> | null {
  const rows =
    contrasts && contrasts.length > 0
      ? contrasts
      : contrastVerses?.length
        ? [{ translationId: "contrast", verses: contrastVerses }]
        : [];
  if (!rows.length) return null;
  const m = new Map<number, ContrastVerseLine[]>();
  if (displayVerses?.length) {
    for (const row of rows) {
      const byVerse = new Map<number, string>();
      for (const v of row.verses) byVerse.set(v.verse, v.text);
      for (const dv of displayVerses) {
        const parts = dv.coveredVerses
          .map((cv) => byVerse.get(cv)?.trim() ?? "")
          .filter((t) => Boolean(t) && !isSameAsPreviousVerseMarker(t));
        if (!parts.length) continue;
        const hasHan = parts.some((t) => /[\u3400-\u9FFF]/.test(t));
        const bucket = m.get(dv.verse) ?? [];
        bucket.push({ translationId: row.translationId, text: parts.join(hasHan ? "" : " ") });
        m.set(dv.verse, bucket);
      }
    }
    return m.size ? m : null;
  }
  for (const row of rows) {
    for (const v of row.verses) {
      const text = v.text.trim();
      if (!text || isSameAsPreviousVerseMarker(text)) continue;
      const bucket = m.get(v.verse) ?? [];
      bucket.push({ translationId: row.translationId, text });
      m.set(v.verse, bucket);
    }
  }
  return m.size ? m : null;
}

function dedupeXrefTargets(targets: readonly ScriptureXrefTarget[]): ScriptureXrefTarget[] {
  const seen = new Set<string>();
  const out: ScriptureXrefTarget[] = [];
  for (const item of targets) {
    const key = `${item.bookId}:${item.chapter}:${item.verseStart}:${item.verseEnd ?? item.verseStart}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(item);
  }
  return out;
}

export function buildXrefsByVerse(
  chapterXrefs: Props["chapterXrefs"],
  displayVerses?: readonly Pick<DisplayChapterVerse<LoadedChapterVerse>, "verse" | "coveredVerses">[],
): Map<number, ScriptureVerseXrefsSerialized> | null {
  if (!chapterXrefs?.length) return null;
  const rawByVerse = new Map<number, ScriptureVerseXrefsSerialized>();
  for (const row of chapterXrefs) {
    if (row.incoming.length || row.outgoing.length) rawByVerse.set(row.verse, row);
  }
  if (!rawByVerse.size) return null;
  if (!displayVerses?.length) return rawByVerse;

  const m = new Map<number, ScriptureVerseXrefsSerialized>();
  for (const dv of displayVerses) {
    if (dv.coveredVerses.length === 1) {
      const hit = rawByVerse.get(dv.verse);
      if (hit) m.set(dv.verse, hit);
      continue;
    }
    const incoming: ScriptureXrefTarget[] = [];
    const outgoing: ScriptureXrefTarget[] = [];
    for (const cv of dv.coveredVerses) {
      const hit = rawByVerse.get(cv);
      if (!hit) continue;
      incoming.push(...hit.incoming);
      outgoing.push(...hit.outgoing);
    }
    if (incoming.length || outgoing.length) {
      m.set(dv.verse, {
        verse: dv.verse,
        incoming: dedupeXrefTargets(incoming),
        outgoing: dedupeXrefTargets(outgoing),
      });
    }
  }
  return m.size ? m : null;
}
