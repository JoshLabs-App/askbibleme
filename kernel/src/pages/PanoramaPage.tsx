import { useEffect, useMemo, useRef, useState } from "react";
import { platformBridge } from "../bridge/platform-adapter";
import { SfIcon } from "../components/SfIcons";
import { loadPanoramaData, type PanoramaData } from "../data/content-repo";
import { SCRIPTURE_BOOKS } from "../data/books";

export interface PanoramaPageProps {
  onOpenReader: (bookId: string, chapter: number) => void;
}

const ACT_SHORT_LABELS: Record<string, string> = {
  creation: "创造",
  fall: "堕落",
  israel: "以色列",
  jesus: "耶稣",
  "church-mission": "教会",
  "new-creation": "新创造",
};

function formatActShortLabel(id: string, title: string): string {
  return ACT_SHORT_LABELS[id] || title.slice(0, 3);
}

function formatTwoDigits(n: number): string {
  return n < 10 ? `0${n}` : `${n}`;
}

export default function PanoramaPage({ onOpenReader }: PanoramaPageProps) {
  const [data, setData] = useState<PanoramaData | null>(null);
  const [activeActId, setActiveActId] = useState<string>("creation");
  const [summaryExpanded, setSummaryExpanded] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let active = true;
    void loadPanoramaData().then((res) => {
      if (active) {
        setData(res);
        if (res.acts.length > 0) {
          setActiveActId((prev) =>
            res.acts.some((a) => a.id === prev) ? prev : res.acts[0].id,
          );
        }
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const activeActIndex = useMemo(() => {
    if (!data || data.acts.length === 0) return 0;
    const idx = data.acts.findIndex((a) => a.id === activeActId);
    return idx >= 0 ? idx : 0;
  }, [data, activeActId]);

  const activeAct = data?.acts[activeActIndex] ?? null;

  const searchResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q || !data) return [];
    return SCRIPTURE_BOOKS.filter((book) => {
      const info = data.books[book.bookId];
      return (
        book.bookName.toLowerCase().includes(q) ||
        book.bookNameEn.toLowerCase().includes(q) ||
        book.bookId.toLowerCase().includes(q) ||
        (info?.summary.toLowerCase().includes(q) ?? false) ||
        (info?.keyVerse.toLowerCase().includes(q) ?? false)
      );
    });
  }, [data, query]);

  function selectAct(actId: string) {
    void platformBridge.call("shell.haptic", { style: "light" });
    setActiveActId(actId);
    setSummaryExpanded(false);
  }

  function toggleSearch() {
    void platformBridge.call("shell.haptic", { style: "light" });
    setSearchOpen((prev) => {
      const next = !prev;
      if (!next) {
        setQuery("");
      } else {
        setTimeout(() => searchInputRef.current?.focus(), 40);
      }
      return next;
    });
  }

  function openBook(bookId: string) {
    void platformBridge.call("shell.haptic", { style: "medium" });
    onOpenReader(bookId, 1);
  }

  const trimmedQuery = query.trim();
  const isSearching = Boolean(trimmedQuery);
  const needsSummaryClamp = (activeAct?.summary.length ?? 0) > 96;

  return (
    <>
      <div className="ab-parchment-backdrop" aria-hidden="true" />

      <div className="ab-today-page">
        <header className="ab-today-header">
          <div style={{ minWidth: 0, flex: 1 }}>
            <h1 className="ab-today-title">圣经全景</h1>
            <p className="ab-today-subtitle">
              {activeAct
                ? `${activeAct.title} · ${activeAct.subtitle}`
                : "六幕救赎历史 · 全 66 卷"}
            </p>
          </div>
          <button
            type="button"
            className={
              searchOpen
                ? "ab-today-pill-btn ab-today-pill-btn--active"
                : "ab-today-pill-btn"
            }
            onClick={toggleSearch}
          >
            <SfIcon name={searchOpen ? "xmark" : "search"} size={14} />
            <span>{searchOpen ? "收起" : "搜书卷"}</span>
          </button>
        </header>

        {searchOpen && (
          <section className="ab-today-panel">
            <div className="ab-today-search-row">
              <SfIcon name="search" size={16} style={{ opacity: 0.6 }} />
              <input
                ref={searchInputRef}
                type="search"
                aria-label="检索 66 卷书"
                className="ab-today-search-input"
                placeholder="输入书卷名、金句或主题（全 66 卷）…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              {query && (
                <button
                  type="button"
                  className="ab-today-search-clear"
                  aria-label="清除搜索"
                  onClick={() => {
                    setQuery("");
                    searchInputRef.current?.focus();
                  }}
                >
                  <SfIcon name="xmark" size={13} />
                </button>
              )}
            </div>
          </section>
        )}

        {!data ? (
          <div className="ab-loading">正在展开圣经全景…</div>
        ) : isSearching ? (
          <>
            <div className="ab-today-section-bar">
              <h2 className="ab-today-section-title">匹配书卷</h2>
              <span className="ab-card-meta">共 {searchResults.length} 卷</span>
            </div>

            {searchResults.length === 0 ? (
              <div className="ab-today-empty">
                没有找到匹配的书卷，请尝试书名或简写（如：约翰、诗篇、ROM）。
              </div>
            ) : (
              <div className="ab-today-list">
                {searchResults.map((b, idx) => {
                  const info = data.books[b.bookId];
                  return (
                    <button
                      key={b.bookId}
                      type="button"
                      className="ab-today-row"
                      onClick={() => openBook(b.bookId)}
                    >
                      <span className="ab-today-row-num">
                        {formatTwoDigits(idx + 1)}
                      </span>
                      <span className="ab-today-row-body">
                        <span className="ab-today-row-title">
                          {info?.title || b.bookName}
                        </span>
                        <span className="ab-today-row-sub">
                          {info?.summary || info?.keyVerse || `${b.bookNameEn} · 第 1 章`}
                        </span>
                      </span>
                      <span className="ab-today-row-circle" aria-hidden="true">
                        <SfIcon name="book-open" size={18} />
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </>
        ) : (
          activeAct && (
            <>
              <section className="ab-today-panel" aria-label="六幕救赎脉络">
                <div className="ab-row-between">
                  <span style={{ fontSize: 14, fontWeight: 700, color: "var(--ab-ink)" }}>
                    第 {activeActIndex + 1} 幕 · {activeAct.title}
                  </span>
                  <span className="ab-card-meta">
                    {activeActIndex + 1} / {data.acts.length} · {activeAct.books.length} 卷
                  </span>
                </div>

                <div className="ab-today-act-strip" role="tablist" aria-label="选择救赎幕次">
                  {data.acts.map((act, idx) => {
                    const selected = act.id === activeAct.id;
                    return (
                      <button
                        key={act.id}
                        type="button"
                        role="tab"
                        aria-selected={selected}
                        className={
                          selected
                            ? "ab-today-act-cell ab-today-act-cell--active"
                            : "ab-today-act-cell"
                        }
                        onClick={() => selectAct(act.id)}
                      >
                        <span className="ab-today-act-num">
                          {formatTwoDigits(idx + 1)}
                        </span>
                        <span className="ab-today-act-label">
                          {formatActShortLabel(act.id, act.title)}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <p
                  className={
                    needsSummaryClamp && !summaryExpanded
                      ? "ab-today-act-summary ab-today-act-summary--clamped"
                      : "ab-today-act-summary"
                  }
                >
                  {activeAct.summary}
                </p>

                {needsSummaryClamp && (
                  <button
                    type="button"
                    className="ab-today-link-btn"
                    onClick={() => setSummaryExpanded((prev) => !prev)}
                  >
                    {summaryExpanded ? "收起导语" : "展开全部导语"}
                  </button>
                )}
              </section>

              <div className="ab-today-section-bar">
                <h2 className="ab-today-section-title">本幕书卷</h2>
                {activeAct.books[0] && (
                  <button
                    type="button"
                    className="ab-today-accent-pill"
                    onClick={() => openBook(activeAct.books[0])}
                  >
                    <SfIcon name="book-open" size={14} />
                    <span>
                      从{data.books[activeAct.books[0]]?.title || activeAct.books[0]}读起
                    </span>
                  </button>
                )}
              </div>

              <div className="ab-today-list">
                {activeAct.books.map((bookId, idx) => {
                  const info = data.books[bookId];
                  return (
                    <button
                      key={`${activeAct.id}-${bookId}`}
                      type="button"
                      className="ab-today-row"
                      onClick={() => openBook(bookId)}
                    >
                      <span className="ab-today-row-num">
                        {formatTwoDigits(idx + 1)}
                      </span>
                      <span className="ab-today-row-body">
                        <span className="ab-today-row-title">
                          {info?.title || bookId}
                        </span>
                        <span className="ab-today-row-sub">
                          {info?.summary || info?.keyVerse || `${bookId} · 第 1 章`}
                        </span>
                      </span>
                      <span className="ab-today-row-circle" aria-hidden="true">
                        <SfIcon name="book-open" size={18} />
                      </span>
                    </button>
                  );
                })}
              </div>
            </>
          )
        )}
      </div>
    </>
  );
}
