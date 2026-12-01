import { useState } from "react";
import type {
  AudioStateSnapshot,
  CompanionChapterEntry,
  PostReadingEditionData,
  SermonLessonItem,
} from "../bridge/contracts";
import { platformBridge } from "../bridge/platform-adapter";
import { SfIcon } from "../components/SfIcons";
import { SimpleMarkdown } from "../components/SimpleMarkdown";

export interface PostReadingSectionProps {
  bookId: string;
  bookName: string;
  chapter: number;
  editions: PostReadingEditionData;
  companion: CompanionChapterEntry | null;
  isEnglish: boolean;
  audioState: AudioStateSnapshot | null;
  onOpenReader: (bookId: string, chapter: number) => void;
}

/**
 * D-49 章末读后两版去重换芯 + 查到提问 / 听到单章讲道轻模块：
 * - 左卡「陪你探索」：查到精修个人研读版（`role_356f0ffb`），零剧透回到经文；
 * - 右卡「查找资料」：纯留本章概览、历史背景、经文画面与相关经文（`info_edition_v1` / `info_edition_v1_en`）；
 * - 听到单章讲道：默认展示前 3 讲，可展开更多；起播走 `scripture` 流自动互斥背景乐，避免首次点击抢焦点断播。
 */
export function PostReadingSection({
  bookId,
  bookName,
  chapter,
  editions,
  companion,
  isEnglish,
  audioState,
  onOpenReader,
}: PostReadingSectionProps) {
  const [openSpine, setOpenSpine] = useState<"explore" | "info" | null>(null);
  const [showAllSermons, setShowAllSermons] = useState(false);

  const exploreMd = editions.exploreMarkdown;
  const infoMd = isEnglish
    ? editions.infoEnMarkdown || editions.infoMarkdown
    : editions.infoMarkdown || editions.infoEnMarkdown;

  const hasExplore = Boolean(exploreMd || companion?.cd?.qs?.length);
  const hasInfo = Boolean(infoMd);
  const sermons = companion?.td?.ls ?? [];
  const visibleSermons = showAllSermons ? sermons : sermons.slice(0, 3);

  async function toggleSermonAudio(lesson: SermonLessonItem) {
    await platformBridge.call("shell.haptic", { style: "light" });
    const playingThis =
      audioState?.scripture.isPlaying && audioState.scripture.url === lesson.u;
    await platformBridge.call("audio.intent", {
      stream: "scripture",
      action: playingThis ? "pause" : "play",
      payload: {
        title: `${bookName} ${chapter} · ${lesson.t}`,
        url: lesson.u,
        bookId,
        chapter,
      },
      origin: "companion-sermon",
    });
  }

  if (!hasExplore && !hasInfo && sermons.length === 0) {
    return null;
  }

  return (
    <section className="ab-stack" style={{ marginTop: 22 }} aria-label="读后安静伴读">
      {(hasExplore || hasInfo) && (
        <>
          <div className="ab-postread-spines">
            {hasExplore && (
              <button
                type="button"
                className={
                  openSpine === "explore"
                    ? "ab-spine-card ab-spine-card--active"
                    : "ab-spine-card"
                }
                onClick={() => {
                  void platformBridge.call("shell.haptic", { style: "light" });
                  setOpenSpine((prev) => (prev === "explore" ? null : "explore"));
                }}
              >
                <div className="ab-row-between" style={{ width: "100%" }}>
                  <span className="ab-pill">陪你探索</span>
                  <SfIcon
                    name={openSpine === "explore" ? "chevron-up" : "chevron-down"}
                    size={15}
                  />
                </div>
                <div style={{ fontSize: 15, fontWeight: 700, marginTop: 4 }}>
                  {companion?.cd?.t || "带着问题回到字里行间"}
                </div>
                <div className="ab-card-meta">观察 · 脉络 · 安静默想</div>
              </button>
            )}

            {hasInfo && (
              <button
                type="button"
                className={
                  openSpine === "info"
                    ? "ab-spine-card ab-spine-card--active"
                    : "ab-spine-card"
                }
                onClick={() => {
                  void platformBridge.call("shell.haptic", { style: "light" });
                  setOpenSpine((prev) => (prev === "info" ? null : "info"));
                }}
              >
                <div className="ab-row-between" style={{ width: "100%" }}>
                  <span className="ab-pill">查找资料</span>
                  <SfIcon
                    name={openSpine === "info" ? "chevron-up" : "chevron-down"}
                    size={15}
                  />
                </div>
                <div style={{ fontSize: 15, fontWeight: 700, marginTop: 4 }}>
                  {isEnglish ? "Background & Key Images" : "历史背景与经文画面"}
                </div>
                <div className="ab-card-meta">概览 · 背景 · 相关经文</div>
              </button>
            )}
          </div>

          {openSpine === "explore" && (
            <div className="ab-detail-panel ab-edition-prose">
              {exploreMd ? (
                <SimpleMarkdown markdown={exploreMd} onOpenReader={onOpenReader} />
              ) : companion?.cd ? (
                <div className="ab-stack">
                  <div className="ab-card-title">{companion.cd.t}</div>
                  {companion.cd.qs.map((q, idx) => (
                    <div key={idx} className="ab-list-row">
                      <span style={{ fontSize: 14 }}>
                        {idx + 1}. {q}
                      </span>
                    </div>
                  ))}
                </div>
              ) : null}
              <div className="ab-row-between" style={{ marginTop: 12 }}>
                <span className="ab-card-meta">工具只做参考，理念与方法全部公开</span>
                <a
                  href={`https://cd.askbible.me/?book=${encodeURIComponent(bookId)}&chapter=${chapter}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ab-btn"
                >
                  <span>打开查到深读</span>
                  <SfIcon name="chevron-right" size={14} />
                </a>
              </div>
            </div>
          )}

          {openSpine === "info" && infoMd && (
            <div className="ab-detail-panel ab-edition-prose">
              <SimpleMarkdown markdown={infoMd} onOpenReader={onOpenReader} />
            </div>
          )}
        </>
      )}

      {sermons.length > 0 && (
        <div className="ab-card">
          <div className="ab-row-between" style={{ marginBottom: 10 }}>
            <div>
              <div className="ab-card-title" style={{ margin: 0 }}>本章讲道参考 · 听到</div>
              <div className="ab-card-meta">
                共收录 {companion?.td?.total ?? sermons.length} 讲单章释经讲道
              </div>
            </div>
            <a
              href="https://td.askbible.me/"
              target="_blank"
              rel="noopener noreferrer"
              className="ab-btn"
            >
              <span>听到全集</span>
              <SfIcon name="chevron-right" size={14} />
            </a>
          </div>

          <div className="ab-stack">
            {visibleSermons.map((ls) => {
              const isPlaying =
                Boolean(audioState?.scripture.isPlaying) &&
                audioState?.scripture.url === ls.u;
              return (
                <div key={ls.k} className="ab-list-row">
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div
                      style={{
                        fontSize: 14,
                        fontWeight: 600,
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {ls.t}
                    </div>
                    <div className="ab-card-meta">
                      {ls.s}
                      {ls.b ? ` · ${ls.b}` : ""}
                    </div>
                  </div>
                  <div className="ab-row" style={{ flexShrink: 0 }}>
                    <button
                      type="button"
                      className={isPlaying ? "ab-btn ab-btn-primary" : "ab-btn"}
                      onClick={() => void toggleSermonAudio(ls)}
                    >
                      <SfIcon name={isPlaying ? "pause" : "play"} size={14} />
                      <span>{isPlaying ? "暂停" : "收听"}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {sermons.length > 3 && (
            <button
              type="button"
              className="ab-today-link-btn"
              style={{ marginTop: 10 }}
              onClick={() => setShowAllSermons((prev) => !prev)}
            >
              {showAllSermons ? "收起其余讲道" : `展开其余 ${sermons.length - 3} 讲`}
            </button>
          )}
        </div>
      )}
    </section>
  );
}
