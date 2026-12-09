"use client";

import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createPortal, flushSync } from "react-dom";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { useMusicShellPlayback } from "@/components/music/MusicShellPlaybackContext";
import { pauseNativeShellAudioStreams } from "@/hooks/useShellScriptureNowPlaying";
import { toZhTwText } from "@/lib/i18n/zh-tw-text";
import { shellPlaybackUrlsEqual } from "@/lib/music-companion/shell-playback-storage";
import { isKandaoMessageOrigin, parseKandaoOpenScriptureMessage, resolveKandaoTarget } from "@/lib/read/kandao-index";
import {
  loadBookCompanionChapter,
  registerCompanionSermonAudio,
  toggleCompanionModule,
  useCompanionModulesPrefs,
  useCompanionSidebarTab,
  writeCompanionSidebarTab,
  type CompanionChapterEntry,
  type CompanionTingdaoLesson,
} from "@/lib/read/companion-modules-prefs";
import { CompanionEditionCard } from "@/components/bible/ReadChapterCompanion-editions";
import { CompanionSheetPanel } from "@/components/bible/ReadChapterCompanionSheet";
import {
  type Props,
  getCompanionModuleItems,
  SfPlusIcon,
  SfCheckIcon,
  SfPlayIcon,
  SfPauseIcon,
  SfDocIcon,
  SERMON_RATES,
  CHADAO_PREVIEW,
  SERMON_PREVIEW,
  SermonPlaybackBar,
  SfExpandIcon,
  SfChevronVerticalIcon,
  CHADAO_DOWNLOAD_URL,
  buildTingdaoAppOrDownloadHref,
  buildChadaoAppOrDownloadHref,
  type CompanionSheetSpec,
  AppIdentityHead,
  CompanionGroupDivider,
  isCompanionGroupStart,
} from "@/components/bible/ReadChapterCompanion-parts";
export function ReadChapterCompanionModules({ bookId, chapter, mode = "inline" }: Props) {
  const { locale } = useLocale();
  const router = useRouter();
  const storedPrefs = useCompanionModulesPrefs();
  const sidebarTab = useCompanionSidebarTab();
  /** 宽屏伴读栏：一次只显示当前标签那一个模块；手机 / 窄屏仍按叠加开关 */
  const prefs =
    mode === "sidebar"
      ? {
          ...storedPrefs,
          guide: sidebarTab === "guide",
          info: sidebarTab === "info",
          chadao: sidebarTab === "chadao",
          tingdao: sidebarTab === "tingdao",
          kandao: sidebarTab === "kandao",
        }
      : storedPrefs;
  const {
    effectiveSrc,
    playing,
    setPlaybackSrc,
    pausePlayback,
    seekRatio,
    getAudioElement,
    getPlaybackProgress,
  } = useMusicShellPlayback();
  // 讲道语速只作用于当前音频，不写入读经语速偏好
  const [sermonRate, setSermonRate] = useState(1);
  useEffect(() => {
    const a = getAudioElement();
    if (a && a.playbackRate !== sermonRate) a.playbackRate = sermonRate;
  }, [getAudioElement, sermonRate, effectiveSrc, playing]);
  const skipSermon = useCallback(
    (delta: number) => {
      const a = getAudioElement();
      if (!a || !Number.isFinite(a.duration)) return;
      a.currentTime = Math.max(0, Math.min(a.duration, a.currentTime + delta));
    },
    [getAudioElement],
  );
  const cycleSermonRate = useCallback(() => {
    setSermonRate((r) => SERMON_RATES[(SERMON_RATES.indexOf(r as (typeof SERMON_RATES)[number]) + 1) % SERMON_RATES.length]);
  }, []);

  const [entry, setEntry] = useState<CompanionChapterEntry | null>(null);
  const [sermonsExpanded, setSermonsExpanded] = useState(false);
  const [chadaoExpanded, setChadaoExpanded] = useState(false);
  const [activeSheet, setActiveSheet] = useState<CompanionSheetSpec | null>(null);
  const [sheetFrameState, setSheetFrameState] = useState<"loading" | "ready" | "offline">("loading");
  const [sheetReloadKey, setSheetReloadKey] = useState(0);
  const anyEnabled =
    prefs.guide || prefs.info || prefs.chadao || prefs.tingdao || prefs.kandao;
  const needRemoteCompanion = prefs.chadao || prefs.tingdao;

  const zhText = useCallback(
    (text: string) => (locale === "zh-TW" ? toZhTwText(text) : text),
    [locale],
  );
  const moduleItems = getCompanionModuleItems(locale, zhText);

  useEffect(() => {
    setSermonsExpanded(false);
    setActiveSheet(null);
  }, [bookId, chapter]);

  useEffect(() => {
    if (!activeSheet) return;
    if (
      (activeSheet.module === "chadao" && !prefs.chadao) ||
      (activeSheet.module === "tingdao" && !prefs.tingdao)
    ) {
      setActiveSheet(null);
    }
  }, [prefs.chadao, prefs.tingdao, activeSheet]);

  useEffect(() => {
    if (!activeSheet || activeSheet.module !== "kandao" || typeof window === "undefined") return;
    const onMessage = (ev: MessageEvent) => {
      if (!isKandaoMessageOrigin(ev.origin)) return;
      const parsed = parseKandaoOpenScriptureMessage(ev.data);
      if (!parsed) return;
      setActiveSheet(null);
      router.push(`/read/${encodeURIComponent(parsed.bookId)}/${parsed.chapter}`);
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [activeSheet, router]);

  useEffect(() => {
    if (!activeSheet || typeof window === "undefined") return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      setSheetFrameState("offline");
    } else {
      setSheetFrameState("loading");
    }

    const timeoutId = window.setTimeout(() => {
      setSheetFrameState((prev) => (prev === "loading" ? "offline" : prev));
    }, 14000);

    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") {
        setActiveSheet(null);
      }
    };
    const onOnline = () => {
      setSheetFrameState((prev) => {
        if (prev === "offline") {
          setSheetReloadKey((k) => k + 1);
          return "loading";
        }
        return prev;
      });
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("online", onOnline);
    return () => {
      window.clearTimeout(timeoutId);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("online", onOnline);
      document.body.style.overflow = prevOverflow;
    };
  }, [activeSheet, sheetReloadKey]);

  useEffect(() => {
    if (!needRemoteCompanion) return;
    let cancelled = false;
    void loadBookCompanionChapter(bookId, chapter).then((res) => {
      if (!cancelled) setEntry(res);
    });
    return () => {
      cancelled = true;
    };
  }, [needRemoteCompanion, bookId, chapter]);

  const handleToggleSermonPlay = (lesson: CompanionTingdaoLesson) => {
    const src = lesson.u.trim();
    if (!src) return;
    const isCurrent = Boolean(effectiveSrc && shellPlaybackUrlsEqual(effectiveSrc, src));
    if (isCurrent && playing) {
      pausePlayback();
      return;
    }
    pauseNativeShellAudioStreams();
    registerCompanionSermonAudio(src, {
      title: zhText(lesson.t),
      speaker: zhText(lesson.s),
      bookId,
      chapter,
    });
    flushSync(() => {
      setPlaybackSrc(src, { autoPlay: true });
    });
  };

  const refParam = `${bookId}.${chapter}`;
  const chadaoEmbedUrl = `https://cd.askbible.me/app/#/${encodeURIComponent(bookId)}/${chapter}?tab=study&from=askbible&ref=${encodeURIComponent(refParam)}`;
  const chadaoAppFallbackHref = `${CHADAO_DOWNLOAD_URL}?from=askbible&ref=${encodeURIComponent(refParam)}`;
  const kandaoResolved = resolveKandaoTarget(bookId, chapter, locale, refParam);
  const normBookUpper = kandaoResolved.bookId;
  const kandaoBook = kandaoResolved.book;
  const kandaoScene = kandaoResolved.scene;
  const kandaoEmbedUrl = kandaoResolved.embedUrl;

  const openKandaoSheet = () => {
    if (!kandaoBook) return;
    setActiveSheet({
      module: "kandao",
      key: `kandao-${normBookUpper}-${chapter}`,
      brand: locale === "en" ? "SeeBible · 3D Atlas" : zhText("看到 · 圣经世界"),
      subtitle: kandaoScene
        ? locale === "en"
          ? kandaoScene.titleEn
          : zhText(kandaoScene.title)
        : zhText(kandaoBook.place),
      iframeUrl: kandaoEmbedUrl,
      iframeTitle: locale === "en" ? "SeeBible 3D Bible Atlas" : zhText("看到 · 圣经世界"),
      loadingText:
        locale === "en"
          ? "Loading 3D Holy Land terrain & routes…"
          : zhText("正在载入 3D 圣地高程与历史路线…"),
      offlineTitle:
        locale === "en"
          ? "3D Bible Atlas requires an internet connection"
          : zhText("3D 圣地地图需联网加载"),
      offlineDesc:
        locale === "en"
          ? "Scripture and the historical summary on the chapter page remain available offline."
          : zhText("经文与章末的历史地理摘要仍可离线安静阅读，联网后可随时重试。"),
    });
  };

  const openChadaoSheet = (themeTitle?: string) => {
    setActiveSheet({
      module: "chadao",
      key: `chadao-${normBookUpper}-${chapter}`,
      brand: locale === "en" ? "Chadao · Study Guide" : zhText("查到 · 完整讲义"),
      subtitle: themeTitle
        ? zhText(themeTitle)
        : locale === "en"
          ? `${normBookUpper} ${chapter}`
          : zhText(`第 ${chapter} 章查经讲义`),
      iframeUrl: chadaoEmbedUrl,
      iframeTitle: locale === "en" ? "Chadao Bible Study" : zhText("查到 · 小组查经"),
      loadingText:
        locale === "en"
          ? "Loading Chadao study guide…"
          : zhText("正在载入查到完整讲义…"),
      offlineTitle:
        locale === "en"
          ? "Full study guide requires an internet connection"
          : zhText("完整查经讲义需联网加载"),
      offlineDesc:
        locale === "en"
          ? "Scripture and chapter study questions remain available offline."
          : zhText("经文与章末思考提问仍可离线阅读，联网后可随时重试。"),
      appBar: {
        icon: "/site/sibling-chadao.png",
        title: locale === "en" ? "Full version in Chadao App" : zhText("完整版本，请下载「查到」App"),
        hint: locale === "en" ? "Opens directly if installed" : zhText("已安装将直接打开 App"),
        ctaLabel: locale === "en" ? "Open / Download" : zhText("打开 / 下载"),
        href: chadaoAppFallbackHref,
        resolveClickHref: () => buildChadaoAppOrDownloadHref(bookId, chapter, refParam),
      },
    });
  };

  const openTingdaoSheet = (opts: { key: string; subtitle: string; queryWithoutLeadingQuestionMark: string }) => {
    const embedUrl = `https://td.askbible.me/?${opts.queryWithoutLeadingQuestionMark}`;
    const fallbackHref = `https://td.askbible.me/?${opts.queryWithoutLeadingQuestionMark}&install_if_missing=1`;
    setActiveSheet({
      module: "tingdao",
      key: `tingdao-${opts.key}`,
      brand: locale === "en" ? "Tingdao · Sermons" : zhText("听到 · 讲道伴听"),
      subtitle: opts.subtitle,
      iframeUrl: embedUrl,
      iframeTitle: locale === "en" ? "Tingdao Sermons" : zhText("听到 · 讲道伴听"),
      loadingText:
        locale === "en"
          ? "Loading Tingdao sermon & transcript…"
          : zhText("正在载入听到讲道与文稿…"),
      offlineTitle:
        locale === "en"
          ? "Sermon notes require an internet connection"
          : zhText("讲道文稿与列表需联网加载"),
      offlineDesc:
        locale === "en"
          ? "Scripture remains available offline. Retry once connected."
          : zhText("经文仍可离线安静阅读，联网后可随时重试。"),
      appBar: {
        icon: "/site/sibling-tingdao.png",
        title: locale === "en" ? "Full version in Tingdao App" : zhText("完整版本，请下载「听到」App"),
        hint: locale === "en" ? "Opens directly if installed" : zhText("已安装将直接打开 App"),
        ctaLabel: locale === "en" ? "Open / Download" : zhText("打开 / 下载"),
        href: fallbackHref,
        resolveClickHref: () => buildTingdaoAppOrDownloadHref(opts.queryWithoutLeadingQuestionMark),
        pauseAudioBeforeOpen: true,
      },
    });
  };

  /** 宽屏伴读栏：所有模块内容直接全部展开，不先只露一部分 */
  const fullView = mode === "sidebar";
  const cd = prefs.chadao ? entry?.cd : undefined;
  const td = prefs.tingdao ? entry?.td : undefined;

  const wrapRef = useRef<HTMLElement>(null);
  /** 宽屏右侧伴读栏里：查到讲义 / 听到讲道就地在栏内展开，不另盖一整页；地图仍用大浮层（栏太窄） */
  const sheetInline = mode === "sidebar" && activeSheet !== null && activeSheet.module !== "kandao";
  const sheetPanel = activeSheet ? (
    <CompanionSheetPanel
      sheet={activeSheet}
      inline={sheetInline}
      frameState={sheetFrameState}
      reloadKey={sheetReloadKey}
      onClose={() => setActiveSheet(null)}
      onFrameLoad={() => setSheetFrameState("ready")}
      onRetry={() => {
        setSheetFrameState("loading");
        setSheetReloadKey((k) => k + 1);
      }}
      onBeforeOpenApp={() => {
        if (playing) pausePlayback();
      }}
    />
  ) : null;

  // 栏内展开讲义时回到栏顶，讲义从头看
  useEffect(() => {
    if (!sheetInline) return;
    const scroller = wrapRef.current?.closest(".read-wide-sidebar-scroll");
    if (scroller) scroller.scrollTop = 0;
  }, [sheetInline, activeSheet?.key]);

  return (
    <section
      ref={wrapRef}
      className="read-companion-wrap"
      data-companion-mode={mode}
      data-sheet-inline={sheetInline ? "1" : undefined}
      aria-label={
        anyEnabled
          ? locale === "en"
            ? "Chapter companion modules"
            : zhText("本章伴读轻模块")
          : locale === "en"
            ? "Optional companion modules"
            : zhText("可选伴读轻模块")
      }
    >
      {!anyEnabled ? (
        <div className="read-companion-quiet-optin">
          {kandaoScene ? (
            <button
              type="button"
              className="read-companion-toggle-pill"
              onClick={openKandaoSheet}
            >
              <SfExpandIcon />
              <span>
                {locale === "en"
                  ? `3D Scene: ${kandaoScene.titleEn}`
                  : zhText(`本章含 3D 历史实景 · ${kandaoScene.title}`)}
              </span>
            </button>
          ) : null}
          <span className="read-companion-quiet-optin-label">
            {locale === "en" ? "Companion modules (optional)" : zhText("自由组合伴读轻模块")}
          </span>
          <div className="read-companion-pill-group">
            {moduleItems.map((item) => (
              <Fragment key={item.key}>
                {isCompanionGroupStart(item.key) ? <CompanionGroupDivider /> : null}
              <button
                type="button"
                className="read-companion-toggle-pill"
                aria-pressed={false}
                onClick={() => toggleCompanionModule(item.key)}
              >
                <SfPlusIcon />
                <span>{item.optInLabel}</span>
              </button>
              </Fragment>
            ))}
          </div>
        </div>
      ) : (
        <>
          <div className="read-companion-toolbar">
            <span className="read-companion-toolbar-title">
              {locale === "en" ? "Companion modules" : zhText("伴读轻模块")}
            </span>
            <div className="read-companion-pill-group" role={mode === "sidebar" ? "tablist" : undefined}>
              {mode === "sidebar"
                ? moduleItems.map((item) => {
                    const selected = sidebarTab === item.key;
                    return (
                      <Fragment key={item.key}>
                        {isCompanionGroupStart(item.key) ? <CompanionGroupDivider /> : null}
                      <button
                        type="button"
                        role="tab"
                        aria-selected={selected}
                        className="read-companion-toggle-pill read-companion-tab-pill"
                        data-selected={selected ? "1" : undefined}
                        onClick={() => {
                          setActiveSheet(null);
                          writeCompanionSidebarTab(item.key);
                        }}
                      >
                        <span>{item.toolbarLabel}</span>
                      </button>
                      </Fragment>
                    );
                  })
                : moduleItems.map((item) => {
                const pressed = prefs[item.key];
                return (
                  <Fragment key={item.key}>
                    {isCompanionGroupStart(item.key) ? <CompanionGroupDivider /> : null}
                  <button
                    type="button"
                    className="read-companion-toggle-pill"
                    aria-pressed={pressed}
                    onClick={() => toggleCompanionModule(item.key)}
                  >
                    {pressed ? <SfCheckIcon /> : <SfPlusIcon />}
                    <span>{item.toolbarLabel}</span>
                  </button>
                  </Fragment>
                );
              })}
              {mode !== "sidebar" && !prefs.kandao && kandaoScene ? (
                <button
                  type="button"
                  className="read-companion-toggle-pill"
                  onClick={openKandaoSheet}
                >
                  <SfExpandIcon />
                  <span>{locale === "en" ? "3D Scene" : zhText("3D 实景")}</span>
                </button>
              ) : null}
            </div>
          </div>

      {prefs.guide ? (
        <CompanionEditionCard
          side="guide"
          bookId={bookId}
          chapter={chapter}
          fullyExpanded={fullView}
        />
      ) : null}

      {prefs.info ? (
        <CompanionEditionCard
          side="info"
          bookId={bookId}
          chapter={chapter}
          fullyExpanded={fullView}
        />
      ) : null}

      {prefs.chadao && cd && cd.qs.length > 0 ? (
        <div className="read-companion-card" data-companion-module="chadao">
          <AppIdentityHead
            icon="/site/sibling-chadao.png"
            name={locale === "en" ? "Chadao" : zhText("查到")}
            sub={locale === "en" ? "Inductive Study · this chapter" : zhText("本章思考提问")}
            appLabel={locale === "en" ? "App" : "App"}
          />
          {cd.t ? <p className="read-companion-card-theme">{zhText(cd.t)}</p> : null}
          <ol className="read-companion-questions">
            {(chadaoExpanded || fullView ? cd.qs : cd.qs.slice(0, CHADAO_PREVIEW)).map((q, idx) => (
              <li key={idx}>{zhText(q)}</li>
            ))}
          </ol>
          {!fullView && cd.qs.length > CHADAO_PREVIEW ? (
            <div className="read-companion-card-foot">
              <button
                type="button"
                className="read-companion-expand-btn"
                aria-expanded={chadaoExpanded}
                onClick={() => setChadaoExpanded((prev) => !prev)}
              >
                <span>
                  {chadaoExpanded
                    ? locale === "en"
                      ? "Show fewer questions"
                      : zhText("收起提问")
                    : locale === "en"
                      ? `Show ${cd.qs.length - CHADAO_PREVIEW} more questions`
                      : zhText(`展开更多提问（还有 ${cd.qs.length - CHADAO_PREVIEW} 条）`)}
                </span>
                <SfChevronVerticalIcon up={chadaoExpanded} />
              </button>
            </div>
          ) : null}
          <div className="read-companion-card-foot">
            <button
              type="button"
              className="read-companion-foot-link read-companion-foot-btn"
              onClick={() => openChadaoSheet(cd.t)}
            >
              <span>
                {locale === "en"
                  ? "View full study guide here"
                  : zhText("展开本章完整讲义")}
              </span>
              <SfExpandIcon />
            </button>
          </div>
        </div>
      ) : null}

      {prefs.tingdao ? (
        <div className="read-companion-card" data-companion-module="tingdao">
          <AppIdentityHead
            icon="/site/sibling-tingdao.png"
            name={locale === "en" ? "Tingdao" : zhText("听到")}
            sub={locale === "en" ? "Chapter sermons" : zhText("本章讲道伴听")}
            appLabel="App"
          />
          {td && td.ls.length > 0 ? (
            <>
              <div className="read-companion-sermon-list">
                {(sermonsExpanded || fullView ? td.ls : td.ls.slice(0, SERMON_PREVIEW)).map((lesson) => {
                  const isCurrent = Boolean(effectiveSrc && shellPlaybackUrlsEqual(effectiveSrc, lesson.u));
                  const isPlayingNow = isCurrent && playing;
                  const enQuery = lesson.b === "英文原声" ? "&en=1" : "";
                  const metaParts = [
                    lesson.s ? zhText(lesson.s) : "",
                    lesson.b ? zhText(lesson.b) : "",
                    isCurrent
                      ? ""
                      : lesson.ts
                        ? locale === "en"
                          ? "Transcript available"
                          : zhText("附文字版")
                        : "",
                  ].filter(Boolean);

                  return (
                    <div key={lesson.k} className="read-companion-sermon-row" data-current={isCurrent ? "true" : undefined}>
                      <div className="read-companion-sermon-head">
                        <button
                          type="button"
                          className="read-companion-play-btn"
                          data-playing={isPlayingNow ? "true" : "false"}
                          aria-label={
                            isPlayingNow
                              ? locale === "en"
                                ? "Pause sermon"
                                : zhText("暂停讲道")
                              : locale === "en"
                                ? "Play sermon"
                                : zhText("播放本章讲道")
                          }
                          onClick={() => handleToggleSermonPlay(lesson)}
                        >
                          {isPlayingNow ? <SfPauseIcon /> : <SfPlayIcon />}
                        </button>
                        <button
                          type="button"
                          className="read-companion-sermon-main read-companion-sermon-main-btn"
                          onClick={() => handleToggleSermonPlay(lesson)}
                        >
                          <span className="read-companion-sermon-title">{zhText(lesson.t)}</span>
                          {metaParts.length > 0 ? (
                            <span className="read-companion-sermon-meta">{metaParts.join(" · ")}</span>
                          ) : null}
                        </button>
                        <button
                          type="button"
                          className="read-companion-doc-btn"
                          aria-label={locale === "en" ? "Transcript & Notes" : zhText("文稿与笔记")}
                          title={locale === "en" ? "Transcript & Notes" : zhText("文稿与笔记")}
                          onClick={() => {
                            const sec = isCurrent ? getPlaybackProgress().currentSec : 0;
                            const seekQuery = sec > 3 ? `&t=${Math.floor(sec)}` : "";
                            openTingdaoSheet({
                              key: `lesson-${lesson.k}`,
                              subtitle: zhText(lesson.t),
                              queryWithoutLeadingQuestionMark: `l=${encodeURIComponent(lesson.k)}&from=askbible&ref=${encodeURIComponent(refParam)}${seekQuery}${enQuery}&open=transcript`,
                            });
                          }}
                        >
                          <SfDocIcon />
                        </button>
                      </div>
                      {isCurrent ? (
                        <SermonPlaybackBar
                          playing={playing}
                          rate={sermonRate}
                          locale={locale}
                          onToggle={() => handleToggleSermonPlay(lesson)}
                          onSeekRatio={seekRatio}
                          onSkip={skipSermon}
                          onCycleRate={cycleSermonRate}
                        />
                      ) : null}
                    </div>
                  );
                })}
              </div>
              {td.ls.length > SERMON_PREVIEW ? (
                <div className="read-companion-card-foot">
                  {fullView ? null : (
                  <button
                    type="button"
                    className="read-companion-expand-btn"
                    aria-expanded={sermonsExpanded}
                    onClick={() => setSermonsExpanded((prev) => !prev)}
                  >
                    <span>
                      {sermonsExpanded
                        ? locale === "en"
                          ? "Show fewer sermons"
                          : zhText("收起更多讲道")
                        : locale === "en"
                          ? `Show ${td.ls.length - SERMON_PREVIEW} more sermons`
                          : zhText(`展开更多讲道（还有 ${td.ls.length - SERMON_PREVIEW} 篇）`)}
                    </span>
                    <SfChevronVerticalIcon up={sermonsExpanded} />
                  </button>
                  )}
                  {(sermonsExpanded || fullView) && td.total > td.ls.length && td.bk ? (
                    <button
                      type="button"
                      className="read-companion-foot-link read-companion-foot-btn"
                      onClick={() =>
                        openTingdaoSheet({
                          key: `chapter-${td.bk}-${chapter}`,
                          subtitle:
                            locale === "en"
                              ? `All ${td.total} sermons`
                              : zhText(`本章全部 ${td.total} 篇讲道`),
                          queryWithoutLeadingQuestionMark: `b=${encodeURIComponent(td.bk)}&ch=${chapter}&from=askbible&ref=${encodeURIComponent(refParam)}`,
                        })
                      }
                    >
                      <span>
                        {locale === "en"
                          ? `View all ${td.total} sermons here`
                          : zhText(`查看本章全部 ${td.total} 篇讲道`)}
                      </span>
                      <SfExpandIcon />
                    </button>
                  ) : null}
                </div>
              ) : null}
            </>
          ) : (
            <div className="read-companion-card-foot" style={{ marginTop: 0, paddingTop: 0, borderTop: 0 }}>
              <button
                type="button"
                className="read-companion-foot-link read-companion-foot-btn"
                onClick={() =>
                  openTingdaoSheet({
                    key: `browse-${normBookUpper}-${chapter}`,
                    subtitle: locale === "en" ? "Browse by book & topic" : zhText("按书卷与专题收听"),
                    queryWithoutLeadingQuestionMark: `from=askbible&ref=${encodeURIComponent(refParam)}`,
                  })
                }
              >
                <span>
                  {locale === "en"
                    ? "Browse sermons by book & topic"
                    : zhText("按书卷与专题查看讲道")}
                </span>
                <SfExpandIcon />
              </button>
            </div>
          )}
        </div>
      ) : null}

      {prefs.kandao && kandaoBook ? (
        <div className="read-companion-card" data-companion-module="kandao">
          <AppIdentityHead
            icon="/site/sibling-kandao.png"
            name={locale === "en" ? "SeeBible" : zhText("看到")}
            sub={
              locale === "en"
                ? "3D Bible Atlas · this chapter"
                : zhText(kandaoScene ? "圣经世界 · 本章含 3D 历史实景" : "圣经世界 · 3D 圣地高程与路线")
            }
            appLabel={locale === "en" ? "3D Atlas" : zhText("圣经世界")}
          />
          <p className="read-companion-card-theme">
            {kandaoScene
              ? locale === "en"
                ? kandaoScene.titleEn
                : zhText(kandaoScene.title)
              : locale === "en"
                ? `${kandaoBook.place} · ${kandaoBook.year}`
                : zhText(`${kandaoBook.place}（${kandaoBook.year}）`)}
          </p>
          {kandaoBook.world ? (
            <p className="read-companion-sermon-meta">
              {locale === "en"
                ? `${kandaoBook.routes} historical route${kandaoBook.routes === 1 ? "" : "s"} · ${kandaoBook.world}`
                : zhText(
                    `${kandaoBook.routes > 0 ? `关联 ${kandaoBook.routes} 条历史路线 · ` : ""}同期世界：${kandaoBook.world}`,
                  )}
            </p>
          ) : null}
          <div className="read-companion-card-foot">
            <button
              type="button"
              className="read-companion-foot-link read-companion-foot-btn"
              onClick={openKandaoSheet}
            >
              <span>
                {kandaoScene
                  ? locale === "en"
                    ? "Explore 3D scene here"
                    : zhText("展开本章 3D 历史实景")
                  : locale === "en"
                    ? "Explore 3D map & routes"
                    : zhText("展开本卷 3D 地形与路线")}
              </span>
              <SfExpandIcon />
            </button>
          </div>
        </div>
      ) : null}
        </>
      )}
      {sheetInline ? sheetPanel : null}
      {sheetPanel && !sheetInline && typeof document !== "undefined"
        ? createPortal(
            <div
              className="read-kandao-sheet-scrim"
              role="presentation"
              onClick={(ev) => {
                if (ev.target === ev.currentTarget) setActiveSheet(null);
              }}
            >
              {sheetPanel}
            </div>,
            document.body,
          )
        : null}
    </section>
  );
}
