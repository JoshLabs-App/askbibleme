import { useEffect, useMemo, useState } from "react";
import type { AudioStateSnapshot } from "../bridge/contracts";
import { platformBridge } from "../bridge/platform-adapter";
import { SfIcon } from "../components/SfIcons";
import {
  loadPlansData,
  parseReadingRef,
  type PlanItem,
  type PlansData,
} from "../data/content-repo";

export interface PlanPageProps {
  audioState?: AudioStateSnapshot | null;
  onOpenReader: (bookId: string, chapter: number) => void;
}

interface DevotionalEntry {
  md: string;
  title: string;
  verse: string;
  ref: string;
  bookId: string;
  chapter: number;
  paragraphs: string[];
  audioUrl?: string;
}

const PLAN_DONE_KEY = "askbible-plan-completed-v1";
const PLAN_DAYS_READ_KEY = "askbible-calendar-days-v1";

const DEVOTIONAL_ENTRIES: DevotionalEntry[] = [
  {
    md: "01-01",
    title: "在神的话语里得着真实的喜乐",
    verse: "惟喜爱耶和华的律法，昼夜思想，这人便为有福。",
    ref: "诗篇 1:2",
    bookId: "PSA",
    chapter: 1,
    paragraphs: [
      "新的一天不是靠匆忙赶路开始，而是先把心安放在神已经说出的话语里。诗篇第一篇把蒙福的人比作栽在溪水旁的树：树不需要自己制造水源，只需要把根深深扎进溪水里。",
      "当我们昼夜思想经文，不是完成一项宗教任务，而是在神不变的应许里重新校准眼目，得着不被环境夺去的安静与笃定。",
    ],
  },
  {
    md: "01-02",
    title: "好牧人亲自领我们经过幽谷",
    verse: "我虽然行过死荫的幽谷，也不怕遭害，因为你与我同在。",
    ref: "诗篇 23:4",
    bookId: "PSA",
    chapter: 23,
    paragraphs: [
      "大卫并没有说跟随牧人就不会经过幽谷，而是说在幽谷最深处，那位牧人从对「他」的谈论变成了面对面的「你」。",
      "平安的根基从来不是道路平坦，而是那位认识每一只羊名字的主亲自同行。",
    ],
  },
  {
    md: "01-03",
    title: "住在葡萄树上的安静结果",
    verse: "你们要常在我里面，我也常在你们里面。",
    ref: "约翰福音 15:4",
    bookId: "JHN",
    chapter: 15,
    paragraphs: [
      "枝子结出果子，不是靠拼命挤压自己，而是靠安静连于葡萄树。主耶稣呼召门徒先「住」在他里面，然后一切事奉与爱心才自然涌流出来。",
    ],
  },
];

const CATEGORY_LABELS: Record<string, string> = {
  featured: "精选计划",
  classic: "经典日课",
};

function toDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function loadSet(key: string): Set<string> {
  try {
    const raw = localStorage.getItem(key);
    if (raw) return new Set(JSON.parse(raw) as string[]);
  } catch {
    // Ignore
  }
  return new Set();
}

export default function PlanPage({ onOpenReader }: PlanPageProps) {
  const today = useMemo(() => new Date(), []);
  const todayKey = useMemo(() => toDateKey(today), [today]);

  const [data, setData] = useState<PlansData | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string>("全部");
  const [selectedPlanId, setSelectedPlanId] = useState<string>("");
  const [completed, setCompleted] = useState<Set<string>>(() => loadSet(PLAN_DONE_KEY));
  const [calendarDone, setCalendarDone] = useState<Set<string>>(() => loadSet(PLAN_DAYS_READ_KEY));
  const [selectedDateKey, setSelectedDateKey] = useState<string>(todayKey);
  const [devotionalIdx, setDevotionalIdx] = useState<number>(() => today.getDate() % DEVOTIONAL_ENTRIES.length);
  const [devotionalOpen, setDevotionalOpen] = useState<boolean>(false);
  const [audioMsg, setAudioMsg] = useState<string>("");

  useEffect(() => {
    let active = true;
    void loadPlansData().then((res) => {
      if (active) {
        setData(res);
        if (res.plans.length > 0) {
          setSelectedPlanId((prev) => prev || res.plans[0].id);
        }
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const monthDays = useMemo(() => {
    const year = today.getFullYear();
    const month = today.getMonth();
    const total = new Date(year, month + 1, 0).getDate();
    return Array.from({ length: total }, (_, idx) => {
      const dayNum = idx + 1;
      const key = `${year}-${String(month + 1).padStart(2, "0")}-${String(dayNum).padStart(2, "0")}`;
      return { dayNum, key };
    });
  }, [today]);

  const categories = useMemo(() => {
    if (!data) return ["全部"];
    return ["全部", ...Array.from(new Set(data.plans.map((p) => p.category)))];
  }, [data]);

  const filteredPlans = useMemo(() => {
    if (!data) return [];
    if (selectedCategory === "全部") return data.plans;
    return data.plans.filter((p) => p.category === selectedCategory);
  }, [data, selectedCategory]);

  const activePlan: PlanItem | null = useMemo(() => {
    if (!filteredPlans.length) return null;
    return filteredPlans.find((p) => p.id === selectedPlanId) ?? filteredPlans[0];
  }, [filteredPlans, selectedPlanId]);

  const currentDevo = DEVOTIONAL_ENTRIES[devotionalIdx];

  function toggleEntry(entryKey: string) {
    void platformBridge.call("shell.haptic", { style: "success" });
    setCompleted((prev) => {
      const next = new Set(prev);
      if (next.has(entryKey)) next.delete(entryKey);
      else next.add(entryKey);
      try {
        localStorage.setItem(PLAN_DONE_KEY, JSON.stringify(Array.from(next)));
      } catch {
        // Ignore
      }
      return next;
    });

    setCalendarDone((prev) => {
      const next = new Set(prev);
      next.add(selectedDateKey);
      try {
        localStorage.setItem(PLAN_DAYS_READ_KEY, JSON.stringify(Array.from(next)));
      } catch {
        // Ignore
      }
      return next;
    });
  }

  async function playReadingAudio(rawReading: string) {
    const parsed = parseReadingRef(rawReading);
    await platformBridge.call("shell.haptic", { style: "medium" });
    await platformBridge.call("audio.intent", {
      stream: "scripture",
      action: "play",
      payload: {
        title: `${parsed.bookName} 第 ${parsed.chapter} 章`,
        bookId: parsed.bookId,
        chapter: parsed.chapter,
      },
      origin: "kernel-plan-audio",
    });
    setAudioMsg(`正在朗读：${parsed.bookName} 第 ${parsed.chapter} 章`);
  }

  if (!data) {
    return <div className="ab-loading">正在展开读经计划…</div>;
  }

  return (
    <div className="ab-stack">
      <div className="ab-parchment-backdrop" aria-hidden="true" />

      <div style={{ position: "relative", zIndex: 1 }}>
        <h1 className="ab-page-title">今日同行</h1>
        <p className="ab-page-subtitle">没有打卡焦虑，停了再回来也不用补读，只陪你安静走过每一段。</p>
      </div>

      {/* D-8 月历进度：黄色仅表示已读，描边表示正在看，下划线表示今天 */}
      <section className="ab-card" style={{ position: "relative", zIndex: 1 }}>
        <div className="ab-row-between" style={{ marginBottom: 10 }}>
          <span style={{ fontSize: 15, fontWeight: 700 }}>
            {today.getFullYear()} 年 {today.getMonth() + 1} 月 · 已安静同行 {calendarDone.size} 天
          </span>
          <div className="ab-row" style={{ gap: 10 }}>
            <span className="ab-card-meta">下划线：今天</span>
            <span className="ab-card-meta">黄底：已读</span>
            <span className="ab-card-meta">描边：正在看</span>
          </div>
        </div>

        <div className="ab-calendar-grid">
          {monthDays.map((d) => {
            const isDone = calendarDone.has(d.key);
            const isSelected = selectedDateKey === d.key;
            const isToday = todayKey === d.key;
            const cls = [
              "ab-calendar-cell",
              isDone ? "ab-calendar-cell--done" : "",
              isSelected ? "ab-calendar-cell--selected" : "",
              isToday ? "ab-calendar-cell--today" : "",
            ]
              .filter(Boolean)
              .join(" ");
            return (
              <button
                key={d.key}
                type="button"
                className={cls}
                onClick={() => {
                  void platformBridge.call("shell.haptic", { style: "light" });
                  setSelectedDateKey(d.key);
                  setDevotionalIdx(d.dayNum % DEVOTIONAL_ENTRIES.length);
                }}
              >
                {d.dayNum}
              </button>
            );
          })}
        </div>
      </section>

      {/* 今日灵修轻卡片（O-7 / D-8 规范：约翰·派博每日灵修，前后翻天 + 经文直达） */}
      <section className="ab-detail-panel ab-stack" style={{ position: "relative", zIndex: 1 }}>
        <div className="ab-row-between">
          <div>
            <div className="ab-row" style={{ gap: 6, marginBottom: 4 }}>
              <span className="ab-pill">今日灵修</span>
              <span className="ab-card-meta">约 3 分钟</span>
            </div>
            <h2 className="ab-card-title" style={{ margin: 0 }}>{currentDevo.title}</h2>
          </div>

          <div className="ab-row" style={{ gap: 6 }}>
            <button
              type="button"
              className="ab-icon-btn"
              aria-label="前一篇灵修"
              onClick={() =>
                setDevotionalIdx((prev) => (prev - 1 + DEVOTIONAL_ENTRIES.length) % DEVOTIONAL_ENTRIES.length)
              }
            >
              <SfIcon name="chevron-left" size={16} />
            </button>
            <button
              type="button"
              className="ab-icon-btn"
              aria-label="后一篇灵修"
              onClick={() => setDevotionalIdx((prev) => (prev + 1) % DEVOTIONAL_ENTRIES.length)}
            >
              <SfIcon name="chevron-right" size={16} />
            </button>
            <button
              type="button"
              className="ab-btn"
              onClick={() => setDevotionalOpen((prev) => !prev)}
            >
              <span>{devotionalOpen ? "收起" : "展开阅读"}</span>
            </button>
          </div>
        </div>

        <blockquote className="ab-verse-quote" style={{ margin: 0 }}>
          <div className="ab-verse-text">{currentDevo.verse}</div>
          <button
            type="button"
            className="ab-today-link-btn"
            onClick={() => onOpenReader(currentDevo.bookId, currentDevo.chapter)}
          >
            {currentDevo.ref} · 翻开本章
          </button>
        </blockquote>

        {devotionalOpen && (
          <div className="ab-devotional-body ab-stack" style={{ gap: 12 }}>
            {currentDevo.paragraphs.map((p, idx) => (
              <p key={idx} className="ab-md-p" style={{ fontSize: 15.5, lineHeight: 1.85 }}>
                {p}
              </p>
            ))}
            <div className="ab-card-meta" style={{ fontSize: 13 }}>
              约翰·派博每日灵修 · John Piper / Desiring God（忠信福音事工译）
            </div>
          </div>
        )}
      </section>

      {/* 计划筛选与详情 */}
      <div className="ab-row" style={{ position: "relative", zIndex: 1 }}>
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            className={selectedCategory === cat ? "ab-btn ab-btn-primary" : "ab-btn"}
            onClick={() => {
              void platformBridge.call("shell.haptic", { style: "light" });
              setSelectedCategory(cat);
            }}
          >
            {CATEGORY_LABELS[cat] || cat}
          </button>
        ))}
      </div>

      <section className="ab-grid-2" style={{ position: "relative", zIndex: 1 }}>
        {filteredPlans.map((plan) => {
          const isActive = activePlan?.id === plan.id;
          const doneCount = plan.sampleReadings.filter((_, idx) =>
            completed.has(`${plan.id}:${idx}`),
          ).length;
          const total = Math.max(1, plan.sampleReadings.length);
          const pct = Math.round((doneCount / total) * 100);

          return (
            <button
              key={plan.id}
              type="button"
              className={isActive ? "ab-detail-panel ab-card-btn" : "ab-card ab-card-btn"}
              onClick={() => {
                void platformBridge.call("shell.haptic", { style: "light" });
                setSelectedPlanId(plan.id);
              }}
            >
              <div className="ab-row-between" style={{ marginBottom: 6, width: "100%" }}>
                <span className="ab-pill">{CATEGORY_LABELS[plan.category] || plan.category}</span>
                <span className="ab-card-meta">
                  共 {plan.days} 天 · 已读 {doneCount}/{plan.sampleReadings.length}
                </span>
              </div>
              <div className="ab-card-title">{plan.title}</div>
              <div className="ab-muted" style={{ marginBottom: 10 }}>{plan.subtitle}</div>
              <div className="ab-progress-track">
                <div className="ab-progress-fill" style={{ width: `${pct}%` }} />
              </div>
            </button>
          );
        })}
      </section>

      {activePlan && (
        <section className="ab-detail-panel ab-stack" style={{ position: "relative", zIndex: 1 }}>
          <div className="ab-row-between">
            <div>
              <h2 className="ab-card-title">{activePlan.title}</h2>
              <div className="ab-card-meta">
                {activePlan.titleEn} · 计划共 {activePlan.days} 天
              </div>
            </div>
            {activePlan.sampleReadings[0] && (
              <button
                type="button"
                className="ab-btn ab-btn-primary"
                onClick={() => void playReadingAudio(activePlan.sampleReadings[0])}
              >
                <SfIcon name="play" size={14} />
                <span>朗读今日首段</span>
              </button>
            )}
          </div>

          <p style={{ margin: 0, fontSize: 14 }}>{activePlan.description}</p>
          {audioMsg && <div className="ab-pill ab-pill-ok">{audioMsg}</div>}

          <div className="ab-stack">
            {activePlan.sampleReadings.map((raw, idx) => {
              const entryKey = `${activePlan.id}:${idx}`;
              const isDone = completed.has(entryKey);
              const parsed = parseReadingRef(raw);
              return (
                <div key={entryKey} className="ab-list-row">
                  <button
                    type="button"
                    className={isDone ? "ab-btn ab-btn-ok" : "ab-btn"}
                    onClick={() => toggleEntry(entryKey)}
                  >
                    <SfIcon name="check" size={14} />
                    <span>{isDone ? "已读" : "记为已读"}</span>
                  </button>

                  <button
                    type="button"
                    className="ab-btn-ghost"
                    style={{ flex: 1, textAlign: "left" }}
                    onClick={() => {
                      void platformBridge.call("shell.haptic", { style: "light" });
                      onOpenReader(parsed.bookId, parsed.chapter);
                    }}
                  >
                    <div style={{ fontSize: 14, fontWeight: 600 }}>
                      计划第 {idx + 1} 天 · {raw}
                    </div>
                    <div className="ab-card-meta">
                      翻开 {parsed.bookName} 第 {parsed.chapter} 章
                    </div>
                  </button>

                  <button
                    type="button"
                    className="ab-icon-btn"
                    aria-label={`朗读 ${raw}`}
                    onClick={() => void playReadingAudio(raw)}
                  >
                    <SfIcon name="headphones" size={16} />
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
