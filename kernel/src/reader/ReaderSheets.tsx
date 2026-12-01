import { useEffect, useMemo, useState } from "react";
import type {
  BibleSearchHit,
  BibleTranslationInfo,
  XrefTarget,
} from "../bridge/contracts";
import { bibleRepo, platformBridge } from "../bridge/platform-adapter";
import { SfIcon } from "../components/SfIcons";
import { findBook, SCRIPTURE_BOOKS } from "../data/books";

/* -------------------------------------------------------------------------- */
/* 1. 圣经目录与速查抽屉                                                      */
/* -------------------------------------------------------------------------- */

export interface HistoryEntry {
  bookId: string;
  chapter: number;
}

export function ReaderCatalogSheet({
  currentBookId,
  currentChapter,
  history,
  onSelect,
  onClose,
}: {
  currentBookId: string;
  currentChapter: number;
  history: HistoryEntry[];
  onSelect: (bookId: string, chapter: number) => void;
  onClose: () => void;
}) {
  const [testament, setTestament] = useState<"OT" | "NT">(() => {
    const idx = SCRIPTURE_BOOKS.findIndex((b) => b.bookId === currentBookId);
    return idx >= 39 ? "NT" : "OT";
  });
  const [pickedBookId, setPickedBookId] = useState<string>(currentBookId);
  const [filter, setFilter] = useState("");

  const books = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (q) {
      return SCRIPTURE_BOOKS.filter(
        (b) =>
          b.bookName.toLowerCase().includes(q) ||
          b.bookNameEn.toLowerCase().includes(q) ||
          b.bookId.toLowerCase().includes(q),
      );
    }
    return testament === "OT" ? SCRIPTURE_BOOKS.slice(0, 39) : SCRIPTURE_BOOKS.slice(39);
  }, [testament, filter]);

  const activeBook = findBook(pickedBookId);

  return (
    <div className="ab-sheet-backdrop" onClick={onClose}>
      <div className="ab-sheet-panel" onClick={(e) => e.stopPropagation()}>
        <div className="ab-row-between">
          <h2 className="ab-card-title" style={{ margin: 0 }}>选择书卷与章次</h2>
          <button type="button" className="ab-icon-btn" aria-label="关闭目录" onClick={onClose}>
            <SfIcon name="xmark" size={17} />
          </button>
        </div>

        <input
          type="search"
          aria-label="速查书卷"
          className="ab-input"
          placeholder="输入书卷名或简写（如：诗篇、约、ROM）…"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        />

        {history.length > 0 && !filter.trim() && (
          <div className="ab-row" style={{ overflowX: "auto", flexWrap: "nowrap", paddingBottom: 2 }}>
            <span className="ab-card-meta" style={{ flexShrink: 0 }}>最近：</span>
            {history.slice(0, 6).map((h) => {
              const bk = findBook(h.bookId);
              return (
                <button
                  key={`${h.bookId}-${h.chapter}`}
                  type="button"
                  className="ab-btn"
                  style={{ flexShrink: 0 }}
                  onClick={() => onSelect(h.bookId, h.chapter)}
                >
                  {bk.bookName} {h.chapter}
                </button>
              );
            })}
          </div>
        )}

        {!filter.trim() && (
          <div className="ab-row">
            <button
              type="button"
              className={testament === "OT" ? "ab-btn ab-btn-primary" : "ab-btn"}
              onClick={() => setTestament("OT")}
            >
              旧约 (39)
            </button>
            <button
              type="button"
              className={testament === "NT" ? "ab-btn ab-btn-primary" : "ab-btn"}
              onClick={() => setTestament("NT")}
            >
              新约 (27)
            </button>
          </div>
        )}

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(108px, 1fr))",
            gap: 6,
            maxHeight: 196,
            overflowY: "auto",
          }}
        >
          {books.map((b) => {
            const selected = b.bookId === activeBook.bookId;
            return (
              <button
                key={b.bookId}
                type="button"
                className={selected ? "ab-btn ab-btn-primary" : "ab-btn"}
                style={{ justifyContent: "flex-start" }}
                onClick={() => {
                  void platformBridge.call("shell.haptic", { style: "light" });
                  setPickedBookId(b.bookId);
                }}
              >
                <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {b.bookName}
                </span>
              </button>
            );
          })}
        </div>

        <hr className="ab-divider" style={{ margin: "4px 0" }} />

        <div className="ab-row-between">
          <span style={{ fontSize: 14, fontWeight: 700 }}>
            {activeBook.bookName} · 共 {activeBook.chapters} 章
          </span>
          <span className="ab-card-meta">{activeBook.bookNameEn}</span>
        </div>

        <div className="ab-chapter-num-grid" style={{ maxHeight: 200, overflowY: "auto" }}>
          {Array.from({ length: activeBook.chapters }, (_, i) => i + 1).map((ch) => {
            const isCurrent = activeBook.bookId === currentBookId && ch === currentChapter;
            return (
              <button
                key={ch}
                type="button"
                className={
                  isCurrent
                    ? "ab-chapter-num-btn ab-chapter-num-btn--active"
                    : "ab-chapter-num-btn"
                }
                onClick={() => {
                  void platformBridge.call("shell.haptic", { style: "light" });
                  onSelect(activeBook.bookId, ch);
                }}
              >
                {ch}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 2. 全本经文搜索抽屉（保留最近 10 条单行横滑搜索记录）                      */
/* -------------------------------------------------------------------------- */

const RECENT_SEARCH_KEY = "askbible-recent-searches-v1";
const MAX_RECENT_SEARCHES = 10;

function readRecentSearches(): string[] {
  try {
    const raw = localStorage.getItem(RECENT_SEARCH_KEY);
    if (raw) return (JSON.parse(raw) as string[]).slice(0, MAX_RECENT_SEARCHES);
  } catch {
    // Ignore
  }
  return [];
}

export function ReaderSearchSheet({
  translationId,
  onJump,
  onClose,
}: {
  translationId: string;
  onJump: (bookId: string, chapter: number, verse: number) => void;
  onClose: () => void;
}) {
  const [keyword, setKeyword] = useState("");
  const [hits, setHits] = useState<BibleSearchHit[]>([]);
  const [searching, setSearching] = useState(false);
  const [recents, setRecents] = useState<string[]>(() => readRecentSearches());

  async function executeSearch(term: string) {
    const q = term.trim();
    if (!q) return;
    setSearching(true);
    const res = await bibleRepo.search(translationId, q, 60);
    setHits(res);
    setSearching(false);

    const nextRecents = [q, ...recents.filter((item) => item !== q)].slice(0, MAX_RECENT_SEARCHES);
    setRecents(nextRecents);
    try {
      localStorage.setItem(RECENT_SEARCH_KEY, JSON.stringify(nextRecents));
    } catch {
      // Ignore
    }
  }

  return (
    <div className="ab-sheet-backdrop" onClick={onClose}>
      <div className="ab-sheet-panel" onClick={(e) => e.stopPropagation()}>
        <div className="ab-row-between">
          <h2 className="ab-card-title" style={{ margin: 0 }}>搜索经文</h2>
          <button type="button" className="ab-icon-btn" aria-label="关闭搜索" onClick={onClose}>
            <SfIcon name="xmark" size={17} />
          </button>
        </div>

        <div className="ab-row" style={{ flexWrap: "nowrap" }}>
          <input
            type="search"
            aria-label="输入经文关键词"
            className="ab-input"
            placeholder="输入词句检索全本经文（如：牧者、安息、永生）…"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") void executeSearch(keyword);
            }}
          />
          <button
            type="button"
            className="ab-btn ab-btn-primary"
            style={{ minHeight: 48, flexShrink: 0 }}
            onClick={() => void executeSearch(keyword)}
          >
            检索
          </button>
        </div>

        {recents.length > 0 && (
          <div className="ab-row" style={{ overflowX: "auto", flexWrap: "nowrap", paddingBottom: 2 }}>
            {recents.map((item) => (
              <button
                key={item}
                type="button"
                className="ab-btn"
                style={{ flexShrink: 0 }}
                onClick={() => {
                  setKeyword(item);
                  void executeSearch(item);
                }}
              >
                {item}
              </button>
            ))}
          </div>
        )}

        {searching ? (
          <div className="ab-loading">正在检索经文…</div>
        ) : hits.length > 0 ? (
          <div className="ab-stack" style={{ maxHeight: 340, overflowY: "auto" }}>
            {hits.map((h) => {
              const bk = findBook(h.bookId);
              return (
                <button
                  key={`${h.bookId}-${h.chapter}-${h.verse}`}
                  type="button"
                  className="ab-list-row ab-card-btn"
                  onClick={() => onJump(h.bookId, h.chapter, h.verse)}
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: 13, fontWeight: 700, color: "var(--ab-accent-ink)" }}>
                      {bk.bookName} {h.chapter}:{h.verse}
                    </div>
                    <div className="ab-verse-text" style={{ fontSize: 14, marginTop: 2 }}>
                      {h.text}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        ) : keyword.trim() ? (
          <div className="ab-today-empty">未找到匹配经文，可在设置中离线缓存完整译本后全卷搜索。</div>
        ) : null}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 3. 主译本、双语对照与字号抽屉                                              */
/* -------------------------------------------------------------------------- */

export function ReaderTranslationSheet({
  translations,
  primaryId,
  parallelId,
  fontScale,
  onSelectPrimary,
  onSelectParallel,
  onChangeFontScale,
  onClose,
}: {
  translations: BibleTranslationInfo[];
  primaryId: string;
  parallelId: string | null;
  fontScale: number;
  onSelectPrimary: (id: string) => void;
  onSelectParallel: (id: string | null) => void;
  onChangeFontScale: (next: number) => void;
  onClose: () => void;
}) {
  return (
    <div className="ab-sheet-backdrop" onClick={onClose}>
      <div className="ab-sheet-panel" onClick={(e) => e.stopPropagation()}>
        <div className="ab-row-between">
          <h2 className="ab-card-title" style={{ margin: 0 }}>译本、双语对照与字号</h2>
          <button type="button" className="ab-icon-btn" aria-label="关闭译本面板" onClick={onClose}>
            <SfIcon name="xmark" size={17} />
          </button>
        </div>

        <div>
          <div className="ab-card-meta" style={{ marginBottom: 6 }}>正文字号</div>
          <div className="ab-row">
            {[
              [0.92, "紧凑"],
              [1, "标准"],
              [1.12, "舒朗"],
              [1.26, "大字"],
            ].map(([val, label]) => (
              <button
                key={String(val)}
                type="button"
                className={Math.abs(fontScale - Number(val)) < 0.03 ? "ab-btn ab-btn-primary" : "ab-btn"}
                onClick={() => onChangeFontScale(Number(val))}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <div className="ab-card-meta" style={{ marginBottom: 6 }}>主读译本</div>
          <div className="ab-row">
            {translations.map((t) => (
              <button
                key={t.id}
                type="button"
                className={primaryId === t.id ? "ab-btn ab-btn-primary" : "ab-btn"}
                onClick={() => onSelectPrimary(t.id)}
              >
                {t.name}
              </button>
            ))}
          </div>
        </div>

        <div>
          <div className="ab-card-meta" style={{ marginBottom: 6 }}>
            双语并排对照（节级水平对齐）
          </div>
          <div className="ab-row">
            <button
              type="button"
              className={!parallelId ? "ab-btn ab-btn-primary" : "ab-btn"}
              onClick={() => onSelectParallel(null)}
            >
              单栏专注
            </button>
            {translations
              .filter((t) => t.id !== primaryId)
              .map((t) => (
                <button
                  key={t.id}
                  type="button"
                  className={parallelId === t.id ? "ab-btn ab-btn-primary" : "ab-btn"}
                  onClick={() => onSelectParallel(t.id)}
                >
                  对照 · {t.shortName}
                </button>
              ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 4. 串珠关联经文弹层（直取目标章节经文预览）                                */
/* -------------------------------------------------------------------------- */

export function ReaderXrefSheet({
  sourceRef,
  targets,
  translationId,
  onJump,
  onClose,
}: {
  sourceRef: string;
  targets: XrefTarget[];
  translationId: string;
  onJump: (bookId: string, chapter: number, verse: number) => void;
  onClose: () => void;
}) {
  const [previews, setPreviews] = useState<Record<string, string>>({});

  useEffect(() => {
    let active = true;
    const topTargets = targets.slice(0, 12);
    void Promise.all(
      topTargets.map(async (t) => {
        const ch = await bibleRepo.getChapter(translationId, t.bookId, t.chapter);
        const matched = ch.verses
          .filter((v) => v.verse >= t.verseStart && v.verse <= (t.verseEnd || t.verseStart))
          .map((v) => v.text)
          .join(" ");
        return [`${t.bookId}:${t.chapter}:${t.verseStart}`, matched] as const;
      }),
    ).then((pairs) => {
      if (!active) return;
      const next: Record<string, string> = {};
      for (const [k, txt] of pairs) {
        if (txt) next[k] = txt;
      }
      setPreviews(next);
    });
    return () => {
      active = false;
    };
  }, [targets, translationId]);

  return (
    <div className="ab-sheet-backdrop" onClick={onClose}>
      <div className="ab-sheet-panel" onClick={(e) => e.stopPropagation()}>
        <div className="ab-row-between">
          <h2 className="ab-card-title" style={{ margin: 0 }}>{sourceRef} · 串珠经文</h2>
          <button type="button" className="ab-icon-btn" aria-label="关闭串珠" onClick={onClose}>
            <SfIcon name="xmark" size={17} />
          </button>
        </div>

        <div className="ab-stack" style={{ maxHeight: 360, overflowY: "auto" }}>
          {targets.slice(0, 12).map((t, idx) => {
            const bk = findBook(t.bookId);
            const key = `${t.bookId}:${t.chapter}:${t.verseStart}`;
            const range =
              t.verseEnd && t.verseEnd > t.verseStart
                ? `${t.chapter}:${t.verseStart}-${t.verseEnd}`
                : `${t.chapter}:${t.verseStart}`;
            return (
              <button
                key={`${key}-${idx}`}
                type="button"
                className="ab-list-row ab-card-btn"
                onClick={() => onJump(t.bookId, t.chapter, t.verseStart)}
              >
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 13.5, fontWeight: 700, color: "var(--ab-accent-ink)" }}>
                    {bk.bookName} {range}
                  </div>
                  {previews[key] && (
                    <div className="ab-verse-text" style={{ fontSize: 14, marginTop: 3 }}>
                      {previews[key]}
                    </div>
                  )}
                </div>
                <SfIcon name="chevron-right" size={16} />
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
