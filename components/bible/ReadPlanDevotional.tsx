"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useAskbibleUser } from "@/components/auth/AskbibleUserProvider";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { useMusicShellPlayback } from "@/components/music/MusicShellPlaybackContext";
import { IconPause, IconPlay } from "@/components/ui/MediaPlaybackIcons";
import {
  SOLID_JOYS_CREDIT_AUTHOR,
  SOLID_JOYS_CREDIT_LINK,
  SOLID_JOYS_CREDIT_TRANSLATION_TW,
  SOLID_JOYS_CREDIT_TRANSLATION_ZH,
  SOLID_JOYS_TITLE_TW,
  SOLID_JOYS_TITLE_ZH,
  dateFromDevotionalKey,
  devotionalAudioUrl,
  devotionalAvailable,
  devotionalBrief,
  devotionalDateLabel,
  devotionalKey,
  devotionalMinutesLabel,
  devotionalMonth,
  groupDevotionalDaysByMonth,
  loadDevotional,
  loadDevotionalDays,
  readDevotionalAuto,
  writeDevotionalAuto,
  type DevotionalDay,
} from "@/lib/devotional/solid-joys";
import { setPlanFlowActive } from "@/lib/read/plan-flow-session";
import { writeReadingPlanAudioSession } from "@/lib/read/reading-plan-audio-session";

function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(Number.isFinite(sec) ? sec : 0));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, "0")}`;
}

function shiftMdByDays(md: string, delta: number): string {
  const d = dateFromDevotionalKey(md);
  d.setDate(d.getDate() + delta);
  return devotionalKey(d);
}

/** 今日同行页底部的「每日灵修」紧凑卡片：写明作者（约翰·派博）、简单标题与 2 行简要，默认开启「读经后接着听」，一屏内完整可见。 */
export function ReadPlanDevotional({
  viewAhead,
  onOpenCatalog,
}: {
  viewAhead: number;
  onOpenCatalog?: (md: string) => void;
}) {
  const { locale } = useLocale();
  const { isAdmin } = useAskbibleUser();
  const allowed = devotionalAvailable(locale, isAdmin);
  const [on, setOn] = useState(true);
  const [day, setDay] = useState<DevotionalDay>();
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const shell = useMusicShellPlayback();
  const tw = locale === "zh-TW";

  const targetMd = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() + viewAhead);
    return devotionalKey(d);
  }, [viewAhead]);

  useEffect(() => setOn(readDevotionalAuto()), []);

  useEffect(() => {
    if (!allowed) return;
    let cancelled = false;
    const date = new Date();
    date.setDate(date.getDate() + viewAhead);
    setDay(undefined);
    setFailed(false);
    void loadDevotional(locale, date)
      .then((d) => {
        if (!cancelled) {
          setDay(d);
          if (!d) setFailed(true);
        }
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [allowed, locale, viewAhead, retry]);

  if (!allowed) return null;

  const src = day ? devotionalAudioUrl(day) : null;
  const mine = !!src && shell.effectiveSrc === src;
  const isPlaying = mine && shell.playing;
  const brief = day ? devotionalBrief(day) : "";
  const minsLabel = day ? devotionalMinutesLabel(day.audioSec, tw) : null;

  const handleOpen = () => {
    if (failed && !day) {
      setRetry((n) => n + 1);
      return;
    }
    onOpenCatalog?.(day?.md ?? targetMd);
  };

  return (
    <section
      aria-label={tw ? "每日靈修" : "每日灵修"}
      className="mt-3 rounded-2xl border border-[var(--ab-c-tan-200)] bg-ab-paper-50/95 px-3.5 py-2.5 text-[var(--ab-c-bark-800)] shadow-sm dark:border-ab-bark-700 dark:bg-ab-bark-800/95 dark:text-[var(--ab-c-cream-200)]"
    >
      <button
        type="button"
        onClick={handleOpen}
        className="block w-full cursor-pointer border-0 bg-transparent p-0 text-left"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="min-w-0 truncate text-[12.5px] font-semibold text-[var(--ab-c-amber-800)] dark:text-[var(--ab-c-amber-300)]">
            {tw ? "每日靈修" : "每日灵修"}
            <span className="font-medium text-[var(--ab-c-umber-500)] dark:text-[var(--ab-c-sand-500)]">
              {tw ? " · 約翰·派博" : " · 约翰·派博"}
              {day ? ` · ${devotionalDateLabel(day.md)}` : ""}
            </span>
          </span>
          <span className="inline-flex shrink-0 items-center gap-0.5 text-[12px] font-semibold text-[var(--ab-c-amber-800)] dark:text-[var(--ab-c-amber-300)]">
            <span>{tw ? "目錄" : "目录"}</span>
            <span aria-hidden>›</span>
          </span>
        </div>

        {day ? (
          <div className="mt-1.5">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="min-w-0 truncate font-serif text-[16.5px] font-bold leading-snug text-[var(--ab-c-bark-800)] dark:text-[var(--ab-c-cream-200)]">
                {day.title}
              </h2>
              {day.ref ? (
                <span className="shrink-0 text-[11.5px] font-medium text-[var(--ab-c-umber-500)] dark:text-[var(--ab-c-sand-500)]">
                  {day.ref}
                </span>
              ) : null}
            </div>
            {brief ? (
              <p className="mt-0.5 line-clamp-2 text-[13px] leading-snug text-ab-umber-700 dark:text-[var(--ab-c-tan-200)]">
                {brief}
              </p>
            ) : null}
          </div>
        ) : failed ? (
          <p className="mt-1.5 text-[13px] text-[var(--ab-c-umber-500)] dark:text-[var(--ab-c-sand-500)]">
            {tw ? "靈修沒有載入，點這裡重試" : "灵修没有载入，点这里重试"}
          </p>
        ) : (
          <p className="mt-1.5 text-[13px] text-[var(--ab-c-umber-500)] dark:text-[var(--ab-c-sand-500)]">
            {tw ? "正在準備每日靈修…" : "正在准备每日靈修…".replace("靈", "灵")}
          </p>
        )}
      </button>

      <div className="mt-2 flex items-center justify-between gap-2 border-t border-ab-cream-200/80 pt-2 dark:border-ab-bark-700">
        <label className="inline-flex min-h-7 cursor-pointer items-center gap-1.5 text-[12.5px] font-medium text-[var(--ab-c-umber-500)] dark:text-[var(--ab-c-sand-500)]">
          <input
            type="checkbox"
            role="switch"
            aria-label={tw ? "讀經後接著聽" : "读经后接着听"}
            checked={on}
            onChange={(e) => {
              setOn(e.target.checked);
              writeDevotionalAuto(e.target.checked);
            }}
            className="peer sr-only"
          />
          <span
            aria-hidden="true"
            className="relative h-4 w-7 shrink-0 rounded-full bg-stone-300 after:absolute after:left-0.5 after:top-0.5 after:h-3 after:w-3 after:rounded-full after:bg-white after:transition-transform peer-checked:bg-[var(--ab-c-amber-600)] peer-checked:after:translate-x-3 dark:bg-stone-700 dark:peer-checked:bg-[var(--ab-c-amber-600)]"
          />
          <span>{tw ? "讀經後接著聽" : "读经后接着听"}</span>
        </label>

        {day && src ? (
          <button
            type="button"
            aria-pressed={isPlaying}
            onClick={() => {
              if (isPlaying) {
                shell.pausePlayback();
                return;
              }
              setPlanFlowActive(false);
              writeReadingPlanAudioSession(null);
              shell.setPlaybackSrc(src, { autoPlay: true });
            }}
            className={[
              "inline-flex min-h-7 shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 text-[12px] font-semibold transition active:scale-[0.98]",
              isPlaying
                ? "border-transparent bg-[var(--ab-c-amber-800)] text-[var(--ab-c-paper-50)] dark:bg-[var(--ab-c-amber-600)]"
                : "border-ab-amber-600/35 bg-ab-amber-600/15 text-[var(--ab-c-amber-800)] hover:bg-ab-amber-600/20 dark:border-ab-amber-300/35 dark:bg-ab-amber-300/15 dark:text-[var(--ab-c-amber-300)]",
            ].join(" ")}
          >
            {isPlaying ? (
              <>
                <IconPause className="h-3 w-3" />
                <span>{tw ? "正在播放" : "正在播放"}</span>
              </>
            ) : (
              <>
                <IconPlay className="h-3 w-3 translate-x-[0.5px]" />
                <span>
                  {minsLabel
                    ? `${tw ? "收聽" : "收听"} · ${minsLabel}`
                    : tw
                      ? "收聽"
                      : "收听"}
                </span>
              </>
            )}
          </button>
        ) : null}
      </div>
    </section>
  );
}

/** 每日灵修全页目录与收听页：置顶当前选定篇 + 搜索框 + 1–12 月分类筛选 + 每日标题与简要列表（点选任意一天来听/读）。 */
export function ReadPlanDevotionalCatalog({
  initialMd,
  onBack,
}: {
  initialMd: string;
  onBack: () => void;
}) {
  const { locale } = useLocale();
  const shell = useMusicShellPlayback();
  const tw = locale === "zh-TW";
  const topAnchorRef = useRef<HTMLDivElement | null>(null);
  const activeMonthPillRef = useRef<HTMLButtonElement | null>(null);

  const [days, setDays] = useState<DevotionalDay[]>([]);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const [selectedMd, setSelectedMd] = useState(initialMd);
  const [selectedMonth, setSelectedMonth] = useState(() => devotionalMonth(initialMd));
  const [query, setQuery] = useState("");
  const [articleExpanded, setArticleExpanded] = useState(false);

  const scrollToTopCard = useCallback(() => {
    topAnchorRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, []);

  useEffect(() => {
    setSelectedMd(initialMd);
    setSelectedMonth(devotionalMonth(initialMd));
  }, [initialMd]);

  useEffect(() => {
    activeMonthPillRef.current?.scrollIntoView({
      inline: "center",
      block: "nearest",
    });
  }, [selectedMonth, days.length]);

  useEffect(() => {
    let cancelled = false;
    setFailed(false);
    void loadDevotionalDays(locale)
      .then((list) => {
        if (!cancelled) setDays(list);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [locale, retry]);

  const byKey = useMemo(() => {
    const map = new Map<string, DevotionalDay>();
    for (const d of days) map.set(d.md, d);
    return map;
  }, [days]);

  const todayMd = useMemo(() => devotionalKey(new Date()), []);
  const selectedDay = byKey.get(selectedMd) ?? days[0];
  const trimmedQuery = query.trim();

  const filteredGroups = useMemo(
    () =>
      groupDevotionalDaysByMonth(days, {
        month: selectedMonth,
        query: trimmedQuery,
      }),
    [days, selectedMonth, trimmedQuery],
  );

  const totalHitCount = useMemo(
    () => filteredGroups.reduce((sum, g) => sum + g.items.length, 0),
    [filteredGroups],
  );

  const playDay = useCallback(
    (item: DevotionalDay) => {
      const src = devotionalAudioUrl(item);
      if (!src) return;
      const mine = shell.effectiveSrc === src;
      if (mine && shell.playing) {
        shell.pausePlayback();
        return;
      }
      setPlanFlowActive(false);
      writeReadingPlanAudioSession(null);
      shell.setPlaybackSrc(src, { autoPlay: true });
    },
    [shell],
  );

  const selectedSrc = selectedDay ? devotionalAudioUrl(selectedDay) : null;
  const selectedMine = !!selectedSrc && shell.effectiveSrc === selectedSrc;
  const selectedPlaying = selectedMine && shell.playing;
  const selectedTotalSec =
    selectedMine && shell.durationSec > 0
      ? shell.durationSec
      : selectedDay?.audioSec ?? 0;
  const selectedPosSec = selectedMine
    ? Math.min(shell.currentSec, Math.max(selectedTotalSec, shell.currentSec))
    : 0;

  return (
    <div className="read-plan-play-screen relative flex min-h-0 flex-1 flex-col">
      <div className="read-plan-play-screen__scroll mx-auto w-full max-w-[460px] flex-1 overflow-y-auto px-4 pb-12 pt-[calc(var(--askbible-safe-top,env(safe-area-inset-top,0px))+0.85rem)]">
        <div ref={topAnchorRef} />

        {/* 顶栏 */}
        <header className="mb-3 flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              onClick={onBack}
              aria-label={tw ? "返回今日同行" : "返回今日同行"}
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-0 bg-transparent text-[22px] font-semibold text-[var(--ab-c-bark-800)] hover:bg-ab-bark-800/5 dark:text-[var(--ab-c-cream-200)] dark:hover:bg-white/5"
            >
              ‹
            </button>
            <div className="min-w-0">
              <h1 className="font-serif text-[21px] font-bold leading-tight text-[var(--ab-c-bark-800)] dark:text-[var(--ab-c-cream-200)]">
                {tw ? "每日靈修" : "每日灵修"}
              </h1>
              <p className="truncate text-[12px] text-[var(--ab-c-umber-500)] dark:text-[var(--ab-c-sand-500)]">
                {tw ? `${SOLID_JOYS_TITLE_TW} · 全年 365 篇` : `${SOLID_JOYS_TITLE_ZH} · 全年 365 篇`}
              </p>
            </div>
          </div>

          {selectedMd !== todayMd ? (
            <button
              type="button"
              onClick={() => {
                setSelectedMd(todayMd);
                setSelectedMonth(devotionalMonth(todayMd));
                scrollToTopCard();
              }}
              className="shrink-0 rounded-full bg-ab-amber-600/15 px-3 py-1.5 text-[12.5px] font-semibold text-[var(--ab-c-amber-800)] dark:bg-ab-amber-300/15 dark:text-[var(--ab-c-amber-300)]"
            >
              {tw ? "回到今日" : "回到今日"}
            </button>
          ) : null}
        </header>

        {days.length === 0 ? (
          <div className="py-16 text-center">
            {failed ? (
              <div className="space-y-3">
                <p className="text-sm text-[var(--ab-c-umber-500)] dark:text-[var(--ab-c-sand-500)]">
                  {tw ? "靈修內容未能載入，請檢查網路後重試" : "灵修内容未能载入，请检查网络后重试"}
                </p>
                <button
                  type="button"
                  onClick={() => setRetry((n) => n + 1)}
                  className="rounded-full bg-[var(--ab-c-amber-800)] px-5 py-2 text-sm font-semibold text-[var(--ab-c-paper-50)] dark:bg-[var(--ab-c-amber-600)]"
                >
                  {tw ? "點這裡重試" : "点这里重试"}
                </button>
              </div>
            ) : (
              <p className="text-sm text-[var(--ab-c-umber-500)] dark:text-[var(--ab-c-sand-500)]">
                {tw ? "正在準備全年靈修目錄…" : "正在准备全年灵修目录…"}
              </p>
            )}
          </div>
        ) : (
          <>
            {/* 置顶当前选定篇卡片 */}
            {selectedDay ? (
              <section className="rounded-2xl border border-ab-amber-600/45 bg-[var(--ab-c-paper-50)] p-4 shadow-sm dark:border-ab-amber-300/40 dark:bg-ab-bark-800">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      aria-label={tw ? "前一天" : "前一天"}
                      onClick={() => setSelectedMd((prev) => shiftMdByDays(prev, -1))}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-full border-0 bg-ab-bark-800/5 text-[16px] font-bold text-[var(--ab-c-umber-500)] dark:bg-white/10 dark:text-[var(--ab-c-sand-500)]"
                    >
                      ‹
                    </button>
                    <span className="text-[14px] font-bold text-[var(--ab-c-amber-800)] dark:text-[var(--ab-c-amber-300)]">
                      {devotionalDateLabel(selectedDay.md)}
                    </span>
                    <button
                      type="button"
                      aria-label={tw ? "後一天" : "后一天"}
                      onClick={() => setSelectedMd((prev) => shiftMdByDays(prev, 1))}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-full border-0 bg-ab-bark-800/5 text-[16px] font-bold text-[var(--ab-c-umber-500)] dark:bg-white/10 dark:text-[var(--ab-c-sand-500)]"
                    >
                      ›
                    </button>
                  </div>

                  {selectedDay.ref ? (
                    selectedDay.refBook && selectedDay.refChapter ? (
                      <Link
                        href={`/read/${encodeURIComponent(selectedDay.refBook)}/${selectedDay.refChapter}`}
                        className="truncate text-[13px] font-semibold text-[var(--ab-c-amber-800)] no-underline hover:underline dark:text-[var(--ab-c-amber-300)]"
                      >
                        （{selectedDay.ref}）
                      </Link>
                    ) : (
                      <span className="truncate text-[13px] font-medium text-[var(--ab-c-umber-500)] dark:text-[var(--ab-c-sand-500)]">
                        （{selectedDay.ref}）
                      </span>
                    )
                  ) : null}
                </div>

                <h2 className="mt-2.5 font-serif text-[21px] font-bold leading-snug text-[var(--ab-c-bark-800)] dark:text-[var(--ab-c-cream-200)]">
                  {selectedDay.title}
                </h2>

                {/* 朗读控制条 */}
                {selectedSrc ? (
                  <div className="mt-3 flex items-center gap-3 rounded-xl border border-[var(--ab-c-tan-200)] bg-ab-cream-200/85 px-3 py-2.5 dark:border-ab-bark-700 dark:bg-ab-ink-900/85">
                    <button
                      type="button"
                      aria-label={selectedPlaying ? (tw ? "暫停朗讀" : "暂停朗读") : (tw ? "播放朗讀" : "播放朗读")}
                      onClick={() => playDay(selectedDay)}
                      className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-0 bg-[var(--ab-c-bark-800)] text-ab-cream-100 transition active:scale-95"
                    >
                      {selectedPlaying ? (
                        <IconPause className="h-4 w-4" />
                      ) : (
                        <IconPlay className="h-4 w-4 translate-x-[0.5px]" />
                      )}
                    </button>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between text-[12.5px]">
                        <span className="font-semibold text-[var(--ab-c-bark-800)] dark:text-[var(--ab-c-cream-200)]">
                          {tw ? "靈修朗讀" : "灵修朗读"}
                        </span>
                        <span className="tabular-nums text-[var(--ab-c-umber-500)] dark:text-[var(--ab-c-sand-500)]">
                          {formatClock(selectedPosSec)} /{" "}
                          {selectedTotalSec > 0 ? formatClock(selectedTotalSec) : "--:--"}
                        </span>
                      </div>
                      {selectedMine && shell.durationSec > 0 ? (
                        <input
                          aria-label={tw ? "播放進度" : "播放进度"}
                          type="range"
                          min={0}
                          max={shell.durationSec}
                          step={1}
                          value={Math.min(shell.currentSec, shell.durationSec)}
                          onChange={(e) =>
                            shell.seekRatio(Number(e.target.value) / shell.durationSec)
                          }
                          className="mt-1.5 h-1.5 w-full cursor-pointer accent-[var(--ab-c-amber-600)] dark:accent-[var(--ab-c-amber-300)]"
                        />
                      ) : (
                        <div className="mt-2 h-1.5 w-full rounded-full bg-ab-bark-800/10 dark:bg-white/15" />
                      )}
                    </div>
                  </div>
                ) : null}

                {articleExpanded ? (
                  <div className="mt-4 space-y-3.5 text-[16px] leading-[1.78] text-ab-bark-850 dark:text-[var(--ab-c-tan-200)]">
                    {selectedDay.verse ? (
                      <blockquote className="border-l-[3px] border-ab-amber-600/55 pl-3.5 text-[15.5px] leading-relaxed text-[var(--ab-c-bark-800)] dark:border-ab-amber-300/55 dark:text-[var(--ab-c-cream-200)]">
                        <p>{selectedDay.verse}</p>
                        {selectedDay.ref ? (
                          <p className="mt-1.5 text-[13px] font-semibold text-[var(--ab-c-amber-800)] dark:text-[var(--ab-c-amber-300)]">
                            — {selectedDay.ref}
                          </p>
                        ) : null}
                      </blockquote>
                    ) : null}
                    {selectedDay.paragraphs.map((p, idx) => (
                      <p key={idx}>{p}</p>
                    ))}
                  </div>
                ) : (
                  <p className="mt-3 line-clamp-2 text-[14.5px] leading-relaxed text-ab-umber-700 dark:text-ab-tan-200">
                    {devotionalBrief(selectedDay)}
                  </p>
                )}

                <button
                  type="button"
                  onClick={() => setArticleExpanded((prev) => !prev)}
                  className="mt-2.5 flex w-full items-center justify-center gap-1 border-0 bg-transparent py-1.5 text-[13.5px] font-semibold text-[var(--ab-c-amber-800)] dark:text-[var(--ab-c-amber-300)]"
                >
                  <span>
                    {articleExpanded
                      ? tw
                        ? "收起全文"
                        : "收起全文"
                      : tw
                        ? "展開閱讀全文"
                        : "展开阅读全文"}
                  </span>
                  <span className="text-[11px]">{articleExpanded ? "▴" : "▾"}</span>
                </button>
              </section>
            ) : null}

            {/* 搜索栏 */}
            <div className="mt-4 flex min-h-[48px] shrink-0 items-center gap-2.5 rounded-xl border border-[var(--ab-c-tan-200)] bg-[var(--ab-c-paper-50)] px-3.5 py-2 dark:border-[var(--ab-c-bark-700)] dark:bg-ab-bark-800">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                className="h-4 w-4 shrink-0 text-[var(--ab-c-umber-500)] dark:text-[var(--ab-c-sand-500)]"
              >
                <circle cx="11" cy="11" r="7" />
                <line x1="20" y1="20" x2="16.2" y2="16.2" />
              </svg>
              <input
                type="text"
                inputMode="search"
                aria-label={tw ? "搜尋靈修" : "搜索灵修"}
                value={query}
                onChange={(e) => {
                  const next = e.target.value;
                  setQuery(next);
                  if (next.trim() && selectedMonth !== 0) {
                    setSelectedMonth(0);
                  }
                }}
                placeholder={
                  tw
                    ? "搜尋標題、內容簡要或經文（如：恩典、詩篇）…"
                    : "搜索标题、内容简要或经文（如：恩典、诗篇）…"
                }
                className="min-w-0 flex-1 border-0 bg-transparent text-[16px] leading-[1.45] text-[var(--ab-c-bark-800)] outline-none placeholder:text-[var(--ab-c-sand-500)] dark:text-[var(--ab-c-cream-200)] dark:placeholder:text-[var(--ab-c-sand-500)]"
              />
              {query ? (
                <button
                  type="button"
                  aria-label={tw ? "清空搜尋" : "清空搜索"}
                  onClick={() => {
                    setQuery("");
                    setSelectedMonth(devotionalMonth(selectedMd));
                  }}
                  className="inline-flex h-7 w-7 items-center justify-center rounded-full border-0 bg-transparent text-[17px] text-[var(--ab-c-umber-500)] dark:text-[var(--ab-c-sand-500)]"
                >
                  ×
                </button>
              ) : null}
            </div>

            {/* 1–12 月分类胶囊条 */}
            <div
              role="tablist"
              aria-label={tw ? "月份分類" : "月份分类"}
              className="mt-3 flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((m) => {
                const active = selectedMonth === m;
                const label = m === 0 ? (tw ? "全部" : "全部") : `${m}月`;
                return (
                  <button
                    key={m}
                    ref={active ? activeMonthPillRef : undefined}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setSelectedMonth(m)}
                    className={[
                      "shrink-0 rounded-full border px-3.5 py-1.5 text-[13px] transition",
                      active
                        ? "border-transparent bg-[var(--ab-c-amber-800)] font-bold text-[var(--ab-c-paper-50)] dark:bg-[var(--ab-c-amber-600)]"
                        : "border-[var(--ab-c-tan-200)] bg-ab-paper-50/90 font-medium text-ab-bark-700 hover:bg-[var(--ab-c-cream-200)] dark:border-ab-bark-700 dark:bg-ab-bark-800 dark:text-ab-tan-200",
                    ].join(" ")}
                  >
                    {label}
                  </button>
                );
              })}
            </div>

            {trimmedQuery ? (
              <p className="mt-2.5 text-[12.5px] font-medium text-[var(--ab-c-umber-500)] dark:text-[var(--ab-c-sand-500)]">
                {tw ? `共找到 ${totalHitCount} 篇靈修` : `共找到 ${totalHitCount} 篇灵修`}
              </p>
            ) : null}

            {/* 按月分类列表 */}
            {filteredGroups.length === 0 ? (
              <div className="py-10 text-center">
                <p className="text-[15px] font-semibold text-[var(--ab-c-bark-800)] dark:text-[var(--ab-c-cream-200)]">
                  {tw ? "沒有找到匹配的靈修篇目" : "没有找到匹配的灵修篇目"}
                </p>
                <p className="mt-1 text-[13px] text-[var(--ab-c-umber-500)] dark:text-[var(--ab-c-sand-500)]">
                  {tw
                    ? "試試搜尋「恩典」「平安」「信心」或切換上方月份"
                    : "试试搜索「恩典」「平安」「信心」或切换上方月份"}
                </p>
              </div>
            ) : (
              <div className="mt-3 space-y-5">
                {filteredGroups.map((group) => (
                  <section key={group.month}>
                    <div className="mb-2 flex items-baseline gap-1.5">
                      <h3 className="font-serif text-[16.5px] font-bold text-[var(--ab-c-bark-800)] dark:text-[var(--ab-c-cream-200)]">
                        {group.month}月
                      </h3>
                      <span className="text-[12.5px] font-medium text-[var(--ab-c-umber-500)] dark:text-[var(--ab-c-sand-500)]">
                        · {group.items.length} 篇
                      </span>
                    </div>

                    <ul className="space-y-2">
                      {group.items.map((item) => {
                        const isSelected = selectedDay?.md === item.md;
                        const itemSrc = devotionalAudioUrl(item);
                        const isPlayingThis =
                          !!itemSrc && shell.effectiveSrc === itemSrc && shell.playing;
                        const snippet = devotionalBrief(item, trimmedQuery);
                        const mins = devotionalMinutesLabel(item.audioSec, tw);

                        return (
                          <li key={item.md}>
                            <div
                              className={[
                                "flex items-center gap-3 rounded-2xl border px-3.5 py-3 transition",
                                isSelected
                                  ? "border-ab-amber-600/50 bg-ab-paper-50 shadow-sm dark:border-ab-amber-300/45 dark:bg-ab-bark-850"
                                  : "border-ab-tan-200 bg-ab-paper-50/80 hover:bg-[var(--ab-c-paper-50)] dark:border-ab-bark-700 dark:bg-ab-bark-800/85",
                              ].join(" ")}
                            >
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedMd(item.md);
                                  setArticleExpanded(true);
                                  scrollToTopCard();
                                }}
                                className="min-w-0 flex-1 border-0 bg-transparent p-0 text-left"
                              >
                                <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[12px]">
                                  <span
                                    className={
                                      isSelected
                                        ? "font-bold text-[var(--ab-c-amber-800)] dark:text-[var(--ab-c-amber-300)]"
                                        : "font-bold text-[var(--ab-c-umber-500)] dark:text-[var(--ab-c-sand-500)]"
                                    }
                                  >
                                    {devotionalDateLabel(item.md)}
                                  </span>
                                  {item.ref ? (
                                    <span className="font-medium text-[var(--ab-c-umber-500)] dark:text-[var(--ab-c-sand-500)]">
                                      · {item.ref}
                                    </span>
                                  ) : null}
                                  {mins ? (
                                    <span className="text-[11.5px] text-[var(--ab-c-sand-500)] dark:text-[var(--ab-c-sand-500)]">
                                      · {mins}
                                    </span>
                                  ) : null}
                                </div>

                                <div className="mt-1 truncate font-serif text-[16.5px] font-bold text-[var(--ab-c-bark-800)] dark:text-[var(--ab-c-cream-200)]">
                                  {item.title}
                                </div>

                                {snippet ? (
                                  <p className="mt-1 line-clamp-2 text-[13.5px] leading-snug text-[var(--ab-c-umber-500)] dark:text-[var(--ab-c-sand-500)]">
                                    {snippet}
                                  </p>
                                ) : null}
                              </button>

                              {itemSrc ? (
                                <button
                                  type="button"
                                  aria-label={
                                    isPlayingThis
                                      ? `${tw ? "暫停" : "暂停"} ${devotionalDateLabel(item.md)}`
                                      : `${tw ? "收聽" : "收听"} ${devotionalDateLabel(item.md)}`
                                  }
                                  aria-pressed={isPlayingThis}
                                  onClick={() => {
                                    setSelectedMd(item.md);
                                    playDay(item);
                                  }}
                                  className={[
                                    "inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border transition active:scale-95",
                                    isPlayingThis
                                      ? "border-transparent bg-[var(--ab-c-amber-800)] text-[var(--ab-c-paper-50)] dark:bg-[var(--ab-c-amber-300)] dark:text-ab-ink-900"
                                      : "border-ab-amber-600/25 bg-ab-amber-600/15 text-[var(--ab-c-amber-800)] hover:bg-ab-amber-600/20 dark:border-ab-amber-300/25 dark:bg-ab-amber-300/15 dark:text-[var(--ab-c-amber-300)]",
                                  ].join(" ")}
                                >
                                  {isPlayingThis ? (
                                    <IconPause className="h-4 w-4" />
                                  ) : (
                                    <IconPlay className="h-4 w-4 translate-x-[0.5px]" />
                                  )}
                                </button>
                              ) : null}
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                ))}
              </div>
            )}

            {/* 版权署名块（授权必留，14px 清楚可读） */}
            <footer className="mt-7 border-t border-[var(--ab-c-tan-200)] pt-4 text-[14px] leading-relaxed text-[var(--ab-c-umber-500)] dark:border-ab-bark-700 dark:text-[var(--ab-c-sand-500)]">
              <p>
                {tw ? "原作：" : "原作："}
                {SOLID_JOYS_CREDIT_AUTHOR}
              </p>
              <p>
                {tw
                  ? `譯文與音頻：${SOLID_JOYS_CREDIT_TRANSLATION_TW}`
                  : `译文与音频：${SOLID_JOYS_CREDIT_TRANSLATION_ZH}`}
              </p>
              <a
                href={SOLID_JOYS_CREDIT_LINK}
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-[var(--ab-c-amber-800)] underline dark:text-[var(--ab-c-amber-300)]"
              >
                befaithful.net
              </a>
            </footer>
          </>
        )}
      </div>
    </div>
  );
}

/** 今日同行页底部灵修播放坞（对齐 Android/iOS `DevotionalDock`，实底羊皮色避免底字透出）。 */
export function ReadDevotionalPlaybackDock({
  md,
  onOpen,
}: {
  md: string;
  onOpen: (md: string) => void;
}) {
  const { locale } = useLocale();
  const shell = useMusicShellPlayback();
  const tw = locale === "zh-TW";
  const [day, setDay] = useState<DevotionalDay>();

  useEffect(() => {
    let cancelled = false;
    void loadDevotionalDays(locale)
      .then((list) => {
        if (!cancelled) {
          setDay(list.find((d) => d.md === md));
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [locale, md]);

  const src = day ? devotionalAudioUrl(day) : null;

  return (
    <div className="pointer-events-auto w-full max-w-[min(100%,var(--read-parchment-column-max,28rem))] px-5 pt-2 pb-1">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => onOpen(md)}
          className="min-w-0 flex-1 border-0 bg-transparent p-0 text-left"
        >
          <div className="text-[12px] text-[var(--ab-c-umber-500)] dark:text-[var(--ab-c-sand-500)]">
            {tw ? SOLID_JOYS_TITLE_TW : SOLID_JOYS_TITLE_ZH}
          </div>
          <div className="truncate text-[15px] font-semibold text-[var(--ab-c-bark-800)] dark:text-[var(--ab-c-cream-200)]">
            {day ? `${devotionalDateLabel(day.md)} · ${day.title}` : devotionalDateLabel(md)}
          </div>
        </button>

        <button
          type="button"
          aria-label={tw ? "關閉靈修播放" : "关闭灵修播放"}
          onClick={() => {
            shell.pausePlayback();
            shell.setPlaybackSrc(null);
          }}
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-0 bg-transparent text-[18px] text-[var(--ab-c-umber-500)] hover:bg-ab-bark-800/5 dark:text-[var(--ab-c-sand-500)]"
        >
          ×
        </button>
      </div>

      <div className="mt-2 flex items-center gap-3">
        <div className="min-w-0 flex-1">
          {shell.durationSec > 0 ? (
            <input
              aria-label={tw ? "播放進度" : "播放进度"}
              type="range"
              min={0}
              max={shell.durationSec}
              step={1}
              value={Math.min(shell.currentSec, shell.durationSec)}
              onChange={(e) => shell.seekRatio(Number(e.target.value) / shell.durationSec)}
              className="h-1.5 w-full cursor-pointer accent-[var(--ab-c-amber-600)] dark:accent-[var(--ab-c-amber-300)]"
            />
          ) : (
            <div className="h-1.5 w-full rounded-full bg-ab-bark-800/10 dark:bg-white/15" />
          )}
          <div className="mt-0.5 flex justify-between text-[11.5px] tabular-nums text-[var(--ab-c-umber-500)] dark:text-[var(--ab-c-sand-500)]">
            <span>{formatClock(shell.currentSec)}</span>
            <span>{shell.durationSec > 0 ? formatClock(shell.durationSec) : "--:--"}</span>
          </div>
        </div>

        <button
          type="button"
          aria-label={shell.playing ? (tw ? "暫停" : "暂停") : (tw ? "播放" : "播放")}
          onClick={() => {
            if (shell.playing) {
              shell.pausePlayback();
            } else if (src) {
              shell.setPlaybackSrc(src, { autoPlay: true });
            }
          }}
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-0 bg-[var(--ab-c-bark-800)] text-ab-cream-100 transition active:scale-95"
        >
          {shell.playing ? (
            <IconPause className="h-4 w-4" />
          ) : (
            <IconPlay className="h-4 w-4 translate-x-[0.5px]" />
          )}
        </button>
      </div>
    </div>
  );
}
