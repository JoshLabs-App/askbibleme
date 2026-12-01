import { useEffect, useMemo, useState } from "react";
import type {
  AudioStateSnapshot,
  BibleChapterPayload,
  BibleTranslationInfo,
  ChapterVerseXrefs,
  CompanionChapterEntry,
  PostReadingEditionData,
  VerseTimingCue,
} from "../bridge/contracts";
import { bibleRepo, platformBridge } from "../bridge/platform-adapter";
import { SfIcon } from "../components/SfIcons";
import { findBook } from "../data/books";
import { renderVerseBookmarkDataUrl } from "../reader/bookmark-card";
import { PostReadingSection } from "../reader/PostReadingSection";
import {
  ReaderCatalogSheet,
  ReaderSearchSheet,
  ReaderTranslationSheet,
  ReaderXrefSheet,
  type HistoryEntry,
} from "../reader/ReaderSheets";
import { useGentleVerseFollow } from "../reader/useGentleVerseFollow";
import {
  formatSelectedVerseRange,
  getAdjacentChapter,
  runWhenIdle,
} from "../utils/view-transition";

export type HighlightColor = "gold" | "olive" | "slate" | "garnet";

interface SavedFavoriteItem {
  key: string;
  bookId: string;
  chapter: number;
  verseRange: string;
  text: string;
  savedAt: number;
}

const HIGHLIGHTS_STORAGE_KEY = "askbible-verse-highlights-v2";
const FAVORITES_STORAGE_KEY = "askbible-verse-favorites-v2";
const HISTORY_STORAGE_KEY = "askbible-reading-history-v2";
const PARALLEL_STORAGE_KEY = "askbible-parallel-translation";
const FONT_SCALE_STORAGE_KEY = "askbible-reader-font-scale";

function readJsonStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (raw) return JSON.parse(raw) as T;
  } catch {
    // Ignore
  }
  return fallback;
}

export interface ReaderPageProps {
  bookId: string;
  chapter: number;
  translationId: string;
  audioState?: AudioStateSnapshot | null;
  onChangeChapter: (bookId: string, chapter: number, translationId?: string) => void;
}

export default function ReaderPage({
  bookId,
  chapter,
  translationId,
  audioState = null,
  onChangeChapter,
}: ReaderPageProps) {
  const currentBook = findBook(bookId);

  // 同步命中内存缓存，已预热邻章切页 0ms 上屏零骨架闪烁
  const [payload, setPayload] = useState<BibleChapterPayload | null>(() =>
    bibleRepo.peekChapterSync(translationId, currentBook.bookId, chapter),
  );
  const [parallelId, setParallelId] = useState<string | null>(() =>
    readJsonStorage<string | null>(PARALLEL_STORAGE_KEY, null),
  );
  const [parallelPayload, setParallelPayload] = useState<BibleChapterPayload | null>(() =>
    parallelId ? bibleRepo.peekChapterSync(parallelId, currentBook.bookId, chapter) : null,
  );
  const [translations, setTranslations] = useState<BibleTranslationInfo[]>([]);
  const [fontScale, setFontScale] = useState<number>(() =>
    readJsonStorage<number>(FONT_SCALE_STORAGE_KEY, 1),
  );

  // D-48 整节点选（冷蓝）与持久荧光笔（四色暖底）严格分离
  const [selectedVerses, setSelectedVerses] = useState<Set<number>>(() => new Set());
  const [highlightMap, setHighlightMap] = useState<Record<string, HighlightColor>>(() =>
    readJsonStorage<Record<string, HighlightColor>>(HIGHLIGHTS_STORAGE_KEY, {}),
  );
  const [favorites, setFavorites] = useState<SavedFavoriteItem[]>(() =>
    readJsonStorage<SavedFavoriteItem[]>(FAVORITES_STORAGE_KEY, []),
  );
  const [history, setHistory] = useState<HistoryEntry[]>(() =>
    readJsonStorage<HistoryEntry[]>(HISTORY_STORAGE_KEY, []),
  );

  // 串珠、逐节音频时间戳、读后双版与听到伴读
  const [xrefs, setXrefs] = useState<ChapterVerseXrefs[]>([]);
  const [timingCues, setTimingCues] = useState<VerseTimingCue[]>([]);
  const [editions, setEditions] = useState<PostReadingEditionData>({});
  const [companion, setCompanion] = useState<CompanionChapterEntry | null>(null);

  // 抽屉开关
  const [catalogOpen, setCatalogOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [translationOpen, setTranslationOpen] = useState(false);
  const [favoritesOpen, setFavoritesOpen] = useState(false);
  const [activeXrefVerse, setActiveXrefVerse] = useState<ChapterVerseXrefs | null>(null);
  const [toastMsg, setToastMsg] = useState("");

  useEffect(() => {
    bibleRepo.getTranslations().then(setTranslations).catch(() => {});
  }, []);

  // 主经文加载 + 邻章（前/后章）空闲帧静默预热
  useEffect(() => {
    let active = true;
    setSelectedVerses(new Set());
    const syncHit = bibleRepo.peekChapterSync(translationId, currentBook.bookId, chapter);
    if (syncHit) {
      setPayload(syncHit);
    }
    bibleRepo
      .getChapter(translationId, currentBook.bookId, chapter)
      .then((res) => {
        if (active) setPayload(res);
      })
      .catch(() => {});

    // 记录最近阅读历史（去重保序）
    setHistory((prev) => {
      const next = [
        { bookId: currentBook.bookId, chapter },
        ...prev.filter((h) => !(h.bookId === currentBook.bookId && h.chapter === chapter)),
      ].slice(0, 12);
      try {
        localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore
      }
      return next;
    });

    const cancelPrefetch = runWhenIdle(() => {
      const prev = getAdjacentChapter(currentBook.bookId, chapter, -1);
      const next = getAdjacentChapter(currentBook.bookId, chapter, 1);
      if (prev) {
        bibleRepo.prefetchChapter(translationId, prev.bookId, prev.chapter);
        if (parallelId) bibleRepo.prefetchChapter(parallelId, prev.bookId, prev.chapter);
      }
      if (next) {
        bibleRepo.prefetchChapter(translationId, next.bookId, next.chapter);
        if (parallelId) bibleRepo.prefetchChapter(parallelId, next.bookId, next.chapter);
      }
    }, 320);

    return () => {
      active = false;
      cancelPrefetch();
    };
  }, [translationId, currentBook.bookId, chapter, parallelId]);

  // 双语对照译本加载
  useEffect(() => {
    if (!parallelId || parallelId === translationId) {
      setParallelPayload(null);
      return;
    }
    let active = true;
    const syncHit = bibleRepo.peekChapterSync(parallelId, currentBook.bookId, chapter);
    if (syncHit) setParallelPayload(syncHit);
    bibleRepo
      .getChapter(parallelId, currentBook.bookId, chapter)
      .then((res) => {
        if (active) setParallelPayload(res);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [parallelId, translationId, currentBook.bookId, chapter]);

  // 串珠、音频时间戳与章末伴读异步挂载（不阻塞首帧经文渲染）
  useEffect(() => {
    let active = true;
    setXrefs([]);
    setTimingCues([]);
    setEditions({});
    setCompanion(null);

    void bibleRepo.getXrefs(currentBook.bookId, chapter).then((r) => {
      if (active) setXrefs(r);
    });
    void bibleRepo.getVerseTimings(currentBook.bookId, chapter).then((r) => {
      if (active) setTimingCues(r);
    });
    void bibleRepo.getPostReadingEditions(currentBook.bookId, chapter).then((r) => {
      if (active) setEditions(r);
    });
    void bibleRepo.getCompanionChapter(currentBook.bookId, chapter).then((r) => {
      if (active) setCompanion(r);
    });

    return () => {
      active = false;
    };
  }, [currentBook.bookId, chapter]);

  const verses = payload?.verses ?? [];
  const parallelByVerse = useMemo(() => {
    const map = new Map<number, string>();
    for (const v of parallelPayload?.verses ?? []) {
      map.set(v.verse, v.text);
    }
    return map;
  }, [parallelPayload]);

  const xrefByVerse = useMemo(() => {
    const map = new Map<number, ChapterVerseXrefs>();
    for (const item of xrefs) {
      if (item.outgoing.length > 0) map.set(item.verse, item);
    }
    return map;
  }, [xrefs]);

  const { activeReadingVerse, autoFollowPaused, resumeAutoFollow, registerVerseRef } =
    useGentleVerseFollow({
      bookId: currentBook.bookId,
      chapter,
      verses,
      cues: timingCues,
      audioState,
    });

  const isPlayingChapterAudio = Boolean(
    audioState?.scripture.isPlaying &&
      audioState.scripture.bookId?.toUpperCase() === currentBook.bookId &&
      audioState.scripture.chapter === chapter,
  );

  function showToast(msg: string) {
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((cur) => (cur === msg ? "" : cur));
    }, 2400);
  }

  function toggleSelectVerse(verseNum: number) {
    void platformBridge.call("shell.haptic", { style: "light" });
    setSelectedVerses((prev) => {
      const next = new Set(prev);
      if (next.has(verseNum)) next.delete(verseNum);
      else next.add(verseNum);
      return next;
    });
  }

  function applyHighlightColor(color: HighlightColor | null) {
    void platformBridge.call("shell.haptic", { style: "light" });
    setHighlightMap((prev) => {
      const next = { ...prev };
      for (const v of selectedVerses) {
        const k = `${currentBook.bookId}:${chapter}:${v}`;
        if (color) next[k] = color;
        else delete next[k];
      }
      try {
        localStorage.setItem(HIGHLIGHTS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore
      }
      return next;
    });
    setSelectedVerses(new Set());
  }

  function buildSelectedCopyPayload(): { refLabel: string; body: string; full: string } {
    const sorted = [...selectedVerses].sort((a, b) => a - b);
    const refLabel = `${currentBook.bookName} ${formatSelectedVerseRange(chapter, sorted)}`;
    const body = verses
      .filter((v) => selectedVerses.has(v.verse))
      .map((v) => `${sorted.length > 1 ? `[${v.verse}] ` : ""}${v.text}`)
      .join("\n");
    return { refLabel, body, full: `${body}\n—— ${refLabel}` };
  }

  async function handleCopySelected() {
    const { refLabel, full } = buildSelectedCopyPayload();
    await platformBridge.call("shell.haptic", { style: "success" });
    if (navigator.clipboard) {
      await navigator.clipboard.writeText(full).catch(() => {});
    }
    setSelectedVerses(new Set());
    showToast(`已复制 ${refLabel}`);
  }

  function handleSaveFavorite() {
    const { refLabel, body } = buildSelectedCopyPayload();
    void platformBridge.call("shell.haptic", { style: "success" });
    const entry: SavedFavoriteItem = {
      key: `${currentBook.bookId}:${chapter}:${[...selectedVerses].sort((a, b) => a - b).join(",")}`,
      bookId: currentBook.bookId,
      chapter,
      verseRange: refLabel,
      text: body,
      savedAt: Date.now(),
    };
    setFavorites((prev) => {
      const next = [entry, ...prev.filter((item) => item.key !== entry.key)].slice(0, 200);
      try {
        localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore
      }
      return next;
    });
    applyHighlightColor("gold");
    showToast(`已收藏 ${refLabel}`);
  }

  async function handleShareBookmarkCard() {
    const { refLabel, body, full } = buildSelectedCopyPayload();
    await platformBridge.call("shell.haptic", { style: "medium" });
    const dataUrl = renderVerseBookmarkDataUrl(refLabel, body);
    const res = await platformBridge.call("sys.shareImage", { dataUrl, text: full });
    setSelectedVerses(new Set());
    showToast(res.method === "clipboard" ? "书签文字已复制" : "已打开书签分享");
  }

  async function toggleChapterAudio() {
    await platformBridge.call("shell.haptic", { style: "medium" });
    await platformBridge.call("audio.intent", {
      stream: "scripture",
      action: isPlayingChapterAudio ? "pause" : "play",
      payload: {
        title: `${currentBook.bookName} 第 ${chapter} 章`,
        bookId: currentBook.bookId,
        chapter,
        translationId,
      },
      origin: "reader-topbar-audio",
    });
  }

  const prevTarget = getAdjacentChapter(currentBook.bookId, chapter, -1);
  const nextTarget = getAdjacentChapter(currentBook.bookId, chapter, 1);
  const verseFontPx = Math.round(18 * fontScale);
  const isEnglishPrimary =
    translationId === "web-en" || translationId === "ust-en" || translationId === "kjv";

  return (
    <div
      className="ab-stack"
      style={{ ["--ab-verse-font-size" as string]: `${verseFontPx}px` }}
    >
      <div className="ab-parchment-backdrop" aria-hidden="true" />

      {/* 顶部常驻直接图标栏（对齐 D-45 安卓羊皮卷实底胶囊，不折叠进菜单） */}
      <div className="ab-reader-topbar">
        <button
          type="button"
          className="ab-btn"
          style={{ fontWeight: 700, fontSize: 15 }}
          onClick={() => {
            void platformBridge.call("shell.haptic", { style: "light" });
            setCatalogOpen(true);
          }}
        >
          <span>
            {currentBook.bookName} {chapter}
          </span>
          <SfIcon name="chevron-down" size={15} />
        </button>

        <div className="ab-row" style={{ gap: 6, flexWrap: "nowrap" }}>
          <button
            type="button"
            className={isPlayingChapterAudio ? "ab-icon-btn ab-icon-btn--active" : "ab-icon-btn"}
            aria-label={isPlayingChapterAudio ? "暂停朗读" : "朗读本章"}
            title={isPlayingChapterAudio ? "暂停朗读" : "朗读本章"}
            onClick={() => void toggleChapterAudio()}
          >
            <SfIcon name={isPlayingChapterAudio ? "pause" : "headphones"} size={17} />
          </button>

          <button
            type="button"
            className={parallelId ? "ab-icon-btn ab-icon-btn--active" : "ab-icon-btn"}
            aria-label="译本与双语对照"
            title="译本与双语对照"
            onClick={() => setTranslationOpen(true)}
          >
            <SfIcon name="columns" size={17} />
          </button>

          <button
            type="button"
            className="ab-icon-btn"
            aria-label="搜索经文"
            title="搜索经文"
            onClick={() => setSearchOpen(true)}
          >
            <SfIcon name="search" size={17} />
          </button>

          <button
            type="button"
            className="ab-icon-btn"
            aria-label="收藏夹"
            title="收藏夹"
            onClick={() => setFavoritesOpen(true)}
          >
            <SfIcon name="bookmark" size={17} />
          </button>
        </div>
      </div>

      {toastMsg && (
        <div className="ab-pill ab-pill-ok" style={{ alignSelf: "center", zIndex: 20 }}>
          {toastMsg}
        </div>
      )}

      {isPlayingChapterAudio && autoFollowPaused && (
        <div style={{ display: "flex", justifyContent: "center", zIndex: 16 }}>
          <button
            type="button"
            className="ab-btn ab-btn-primary"
            onClick={resumeAutoFollow}
          >
            <SfIcon name="headphones" size={14} />
            <span>回到朗读处</span>
          </button>
        </div>
      )}

      {/* 精装书羊皮纸阅读主画幅 */}
      <article className="ab-reader-paper ab-scripture-surface">
        <header className="ab-row-between" style={{ marginBottom: 16 }}>
          <div>
            <h1 className="ab-chapter-heading">
              {isEnglishPrimary
                ? `${currentBook.bookNameEn} ${chapter}`
                : `${currentBook.bookName} 第 ${chapter} 章`}
            </h1>
            <div className="ab-card-meta">
              {currentBook.bookNameEn} · {verses.length || "…"} 节
              {parallelId ? ` · 双语对照 (${parallelId.toUpperCase()})` : ""}
            </div>
          </div>

          <div className="ab-row" style={{ gap: 6 }}>
            <button
              type="button"
              className="ab-icon-btn"
              disabled={!prevTarget}
              aria-label="上一章"
              onClick={() => prevTarget && onChangeChapter(prevTarget.bookId, prevTarget.chapter)}
            >
              <SfIcon name="chevron-left" size={17} />
            </button>
            <button
              type="button"
              className="ab-icon-btn"
              disabled={!nextTarget}
              aria-label="下一章"
              onClick={() => nextTarget && onChangeChapter(nextTarget.bookId, nextTarget.chapter)}
            >
              <SfIcon name="chevron-right" size={17} />
            </button>
          </div>
        </header>

        {!payload ? (
          <div className="ab-loading">正在展开经卷…</div>
        ) : parallelId && parallelPayload ? (
          /* 双语 CSS Subgrid 节级顶边严格对齐 */
          <div className="ab-bilingual-grid">
            {verses.map((v) => {
              const hl = highlightMap[`${currentBook.bookId}:${chapter}:${v.verse}`];
              const isSelected = selectedVerses.has(v.verse);
              const isReading = activeReadingVerse === v.verse;
              const rowCls = [
                "ab-bilingual-row",
                hl ? `ab-hl--${hl}` : "",
                isSelected ? "ab-verse--selected" : "",
                isReading ? "ab-verse--reading" : "",
              ]
                .filter(Boolean)
                .join(" ");
              return (
                <div
                  key={v.verse}
                  ref={(el) => registerVerseRef(v.verse, el)}
                  className={rowCls}
                  onClick={() => toggleSelectVerse(v.verse)}
                >
                  <div className="ab-verse-text" style={{ fontFamily: "var(--ab-font-serif)", fontSize: "var(--ab-verse-font-size)", lineHeight: "var(--ab-verse-line-height)" }}>
                    <span className="ab-verse-num">{v.verse}</span>
                    <span>{v.text}</span>
                  </div>
                  <div className="ab-verse-secondary ab-verse-text">
                    <span className="ab-verse-num">{v.verse}</span>
                    <span>{parallelByVerse.get(v.verse) ?? ""}</span>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          /* 单栏精装排版 */
          <div className="ab-verse-flow">
            {verses.map((v) => {
              const hl = highlightMap[`${currentBook.bookId}:${chapter}:${v.verse}`];
              const isSelected = selectedVerses.has(v.verse);
              const isReading = activeReadingVerse === v.verse;
              const xrefItem = xrefByVerse.get(v.verse);
              const cls = [
                "ab-verse-block",
                "ab-verse-text",
                hl ? `ab-hl--${hl}` : "",
                isSelected ? "ab-verse--selected" : "",
                isReading ? "ab-verse--reading" : "",
              ]
                .filter(Boolean)
                .join(" ");

              return (
                <div
                  key={v.verse}
                  ref={(el) => registerVerseRef(v.verse, el)}
                  className={cls}
                  onClick={() => toggleSelectVerse(v.verse)}
                >
                  <span className="ab-verse-num">{v.verse}</span>
                  <span>{v.text}</span>
                  {xrefItem && (
                    <button
                      type="button"
                      className="ab-xref-badge"
                      aria-label={`查看第 ${v.verse} 节串珠经文`}
                      onClick={(e) => {
                        e.stopPropagation();
                        void platformBridge.call("shell.haptic", { style: "light" });
                        setActiveXrefVerse(xrefItem);
                      }}
                    >
                      <SfIcon name="link" size={11} />
                      <span>{xrefItem.outgoing.length}</span>
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* 章末上/下一章安静翻页栏 */}
        <footer className="ab-row-between" style={{ marginTop: 24, paddingTop: 14, borderTop: "1px solid var(--ab-hairline)" }}>
          {prevTarget ? (
            <button
              type="button"
              className="ab-btn"
              onClick={() => onChangeChapter(prevTarget.bookId, prevTarget.chapter)}
            >
              <SfIcon name="chevron-left" size={15} />
              <span>
                {prevTarget.bookName} {prevTarget.chapter}
              </span>
            </button>
          ) : (
            <span />
          )}

          {nextTarget ? (
            <button
              type="button"
              className="ab-btn ab-btn-primary"
              onClick={() => onChangeChapter(nextTarget.bookId, nextTarget.chapter)}
            >
              <span>
                下一章 · {nextTarget.bookName} {nextTarget.chapter}
              </span>
              <SfIcon name="chevron-right" size={15} />
            </button>
          ) : (
            <span className="ab-card-meta">已读至全书末章</span>
          )}
        </footer>
      </article>

      {/* D-49 章末读后双卡（陪你探索 / 查找资料）+ 听到单章讲道 */}
      <PostReadingSection
        bookId={currentBook.bookId}
        bookName={currentBook.bookName}
        chapter={chapter}
        editions={editions}
        companion={companion}
        isEnglish={isEnglishPrimary}
        audioState={audioState}
        onOpenReader={(b, c) => onChangeChapter(b, c)}
      />

      {/* D-48 整节点选固定底栏（颜色行与操作按钮分层，不透明实底防误点） */}
      {selectedVerses.size > 0 && (
        <div className="ab-selection-bar" role="toolbar" aria-label="已选经文操作">
          <div className="ab-row-between">
            <span style={{ fontSize: 13, fontWeight: 700 }}>
              已选 {currentBook.bookName} {formatSelectedVerseRange(chapter, selectedVerses)}
            </span>
            <div className="ab-row" style={{ gap: 8 }}>
              {(
                [
                  ["gold", "var(--ab-pigment-gold)", "暖金"],
                  ["olive", "var(--ab-pigment-olive)", "橄榄"],
                  ["slate", "var(--ab-pigment-slate)", "石青"],
                  ["garnet", "var(--ab-pigment-garnet)", "赭红"],
                ] as const
              ).map(([c, bgVar, label]) => (
                <button
                  key={c}
                  type="button"
                  className="ab-color-swatch"
                  style={{ backgroundColor: bgVar }}
                  aria-label={`标记${label}荧光色`}
                  onClick={() => applyHighlightColor(c)}
                />
              ))}
              <button
                type="button"
                className="ab-btn"
                style={{ padding: "4px 10px", fontSize: 12 }}
                onClick={() => applyHighlightColor(null)}
              >
                擦除
              </button>
            </div>
          </div>

          <div className="ab-row-between">
            <div className="ab-row" style={{ gap: 8 }}>
              <button type="button" className="ab-btn ab-btn-primary" onClick={() => void handleCopySelected()}>
                <SfIcon name="copy" size={14} />
                <span>复制</span>
              </button>
              <button type="button" className="ab-btn" onClick={handleSaveFavorite}>
                <SfIcon name="bookmark" size={14} />
                <span>收藏</span>
              </button>
              <button type="button" className="ab-btn" onClick={() => void handleShareBookmarkCard()}>
                <SfIcon name="share" size={14} />
                <span>书签图</span>
              </button>
            </div>
            <button
              type="button"
              className="ab-btn-ghost"
              onClick={() => setSelectedVerses(new Set())}
            >
              收起
            </button>
          </div>
        </div>
      )}

      {catalogOpen && (
        <ReaderCatalogSheet
          currentBookId={currentBook.bookId}
          currentChapter={chapter}
          history={history}
          onSelect={(b, c) => {
            setCatalogOpen(false);
            onChangeChapter(b, c);
          }}
          onClose={() => setCatalogOpen(false)}
        />
      )}

      {searchOpen && (
        <ReaderSearchSheet
          translationId={translationId}
          onJump={(b, c) => {
            setSearchOpen(false);
            onChangeChapter(b, c);
          }}
          onClose={() => setSearchOpen(false)}
        />
      )}

      {translationOpen && (
        <ReaderTranslationSheet
          translations={translations}
          primaryId={translationId}
          parallelId={parallelId}
          fontScale={fontScale}
          onSelectPrimary={(id) => {
            onChangeChapter(currentBook.bookId, chapter, id);
          }}
          onSelectParallel={(id) => {
            setParallelId(id);
            try {
              localStorage.setItem(PARALLEL_STORAGE_KEY, JSON.stringify(id));
            } catch {
              // Ignore
            }
          }}
          onChangeFontScale={(s) => {
            setFontScale(s);
            try {
              localStorage.setItem(FONT_SCALE_STORAGE_KEY, JSON.stringify(s));
            } catch {
              // Ignore
            }
          }}
          onClose={() => setTranslationOpen(false)}
        />
      )}

      {activeXrefVerse && (
        <ReaderXrefSheet
          sourceRef={`${currentBook.bookName} ${chapter}:${activeXrefVerse.verse}`}
          targets={activeXrefVerse.outgoing}
          translationId={translationId}
          onJump={(b, c) => {
            setActiveXrefVerse(null);
            onChangeChapter(b, c);
          }}
          onClose={() => setActiveXrefVerse(null)}
        />
      )}

      {favoritesOpen && (
        <div className="ab-sheet-backdrop" onClick={() => setFavoritesOpen(false)}>
          <div className="ab-sheet-panel" onClick={(e) => e.stopPropagation()}>
            <div className="ab-row-between">
              <h2 className="ab-card-title" style={{ margin: 0 }}>收藏经文 ({favorites.length})</h2>
              <button
                type="button"
                className="ab-icon-btn"
                aria-label="关闭收藏"
                onClick={() => setFavoritesOpen(false)}
              >
                <SfIcon name="xmark" size={17} />
              </button>
            </div>
            {favorites.length === 0 ? (
              <div className="ab-today-empty">点选任意一节或多节经文后，点「收藏」即可安静留存。</div>
            ) : (
              <div className="ab-stack" style={{ maxHeight: 360, overflowY: "auto" }}>
                {favorites.map((fav) => (
                  <button
                    key={fav.key}
                    type="button"
                    className="ab-list-row ab-card-btn"
                    onClick={() => {
                      setFavoritesOpen(false);
                      onChangeChapter(fav.bookId, fav.chapter);
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: 13, fontWeight: 700, color: "var(--ab-accent-ink)" }}>
                        {fav.verseRange}
                      </div>
                      <div className="ab-verse-text" style={{ fontSize: 14, marginTop: 2 }}>
                        {fav.text}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
