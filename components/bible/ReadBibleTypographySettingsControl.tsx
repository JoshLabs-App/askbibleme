"use client";

import { ShellUserSheetContent } from "@/components/shell/ShellUserSheetContent";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { ReadChapterAudioVoiceSettingsFields } from "@/components/bible/ReadChapterAudioVoiceSettingsFields";
import {
  useReadBibleTranslationSettings,
  useReadBibleTypography,
} from "@/components/bible/ReadBibleTypographyProvider";
import { useLocale } from "@/components/i18n/LocaleProvider";
import type { AppLocale } from "@/lib/i18n/config";
import { toZhTwText } from "@/lib/i18n/zh-tw-text";
import { ShellMaterialIcon } from "@/components/shell/ShellMaterialIcon";
import { ReadBibleTranslationPickerOverlay } from "@/components/bible/ReadBibleTranslationPickerOverlay";

function translationOptionLabel(
  tr: { labelZh: string; labelEn: string },
  locale: AppLocale,
): string {
  if (locale === "en") return tr.labelEn;
  if (locale === "zh-TW") return toZhTwText(tr.labelZh);
  return tr.labelZh;
}
const HIT =
  "flex h-11 w-11 min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-full transition active:scale-[0.97]";

function IconGear(props: { className?: string; size?: number; useCurrentColor?: boolean }) {
  const stroke = props.useCurrentColor ? "currentColor" : "var(--ab-c-white)";
  return (
    <svg viewBox="0 0 24 24" fill="none" width={props.size} height={props.size} className={props.className} aria-hidden>
      <path
        d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z"
        stroke={stroke}
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path
        d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.6a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.604.852.997 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z"
        stroke={stroke}
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}

const sizeBtnClass = "read-parchment-chip-btn";

type SettingsMenu = "primary" | "contrast" | "audioVoice" | null;

const layoutBtnClass = "read-parchment-chip-btn px-2 text-[13px]";

type Props = {
  buttonSize?: number;
  iconSize?: number;
  triggerVariant?: "gear" | "aaPill" | "translationPill";
};

/** 圣经 /read 系路由顶栏右上：译本、对照、字号。 */
export function ReadBibleTypographySettingsControl({
  buttonSize = 44,
  iconSize = 15,
  triggerVariant = "gear",
}: Props = {}) {
  const { t, locale } = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const { sizeAtMin, sizeAtMax, sizeAtDefault, sizeAtLargePreset, bumpSize, resetSizeToDefault, setSizeToLargePreset, typography, setVerseParagraphFlow, setChapterSegmentMode, setScriptureFont } =
    useReadBibleTypography();
  const {
    translation,
    translationCatalog,
    translationCatalogReady,
    selectedTranslationIds,
    contrastPaused,
    setPrimaryTranslationId,
    setContrastTranslationIds,
    setSelectedTranslationIds,
    setContrastPaused,
    contrastTranslationIds,
  } = useReadBibleTranslationSettings();
  const [open, setOpen] = useState(false);
  const [openMenu, setOpenMenu] = useState<SettingsMenu>(null);
  const [themeMode, setThemeMode] = useState<"system" | "light" | "dark">("system");
  const [translationPickerMode, setTranslationPickerMode] = useState<"multi" | "primary" | null>(null);
  const [dragState, setDragState] = useState<{
    fromIndex: number;
    overIndex: number;
    offsetY: number;
  } | null>(null);
  const rowRefs = useRef<(HTMLDivElement | null)[]>([]);
  const rootRef = useRef<HTMLDivElement>(null);
  const titleId = useId();

  const showTranslation = pathname?.startsWith("/read") ?? false;
  const isExploreRoute = pathname === "/explore" || (pathname?.startsWith("/explore/") ?? false);
  const onChapterRoute = /^\/read\/[^/]+\/\d+\/?$/.test(pathname ?? "");

  useEffect(() => {
    if (!open) setOpenMenu(null);
  }, [open]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const readSavedThemeMode = (): "system" | "light" | "dark" => {
      try {
        const raw = window.localStorage.getItem("askbible-theme-mode");
        if (raw === "dark" || raw === "light" || raw === "system") return raw;
      } catch {
        // Ignore storage error
      }
      return "system";
    };
    setThemeMode(readSavedThemeMode());
    const onThemeChange = () => setThemeMode(readSavedThemeMode());
    window.addEventListener("ab-theme-mode-change", onThemeChange);
    return () => window.removeEventListener("ab-theme-mode-change", onThemeChange);
  }, []);

  const selectThemeMode = (next: "system" | "light" | "dark") => {
    setThemeMode(next);
    try {
      window.localStorage.setItem("askbible-theme-mode", next);
    } catch {
      // Ignore storage error
    }
    const syncFn = (window as Window & { __abSyncThemeMode?: (mode?: string) => void }).__abSyncThemeMode;
    if (typeof syncFn === "function") {
      syncFn(next);
    } else {
      const dark =
        next === "dark" ||
        (next !== "light" && Boolean(window.matchMedia?.("(prefers-color-scheme: dark)").matches));
      document.documentElement.classList.toggle("dark", dark);
      document.documentElement.style.colorScheme = dark ? "dark" : "light";
    }
  };

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const refreshChapterIfNeeded = () => {
    if (onChapterRoute) router.refresh();
  };

  const primaryOptions = useMemo(
    () =>
      translationCatalog.map((tr) => ({
        id: tr.id,
        label: translationOptionLabel(tr, locale),
        language: tr.language,
      })),
    [translationCatalog, locale],
  );

  const primaryDisplay =
    primaryOptions.find((o) => o.id === translation.primaryTranslationId)?.label ?? "";

  const startDragReorder = (fromIndex: number, e: React.PointerEvent<HTMLButtonElement>) => {
    if (selectedTranslationIds.length < 2) return;
    e.preventDefault();
    e.stopPropagation();
    const startY = e.clientY;
    const rects = selectedTranslationIds.map((_, idx) => {
      const el = rowRefs.current[idx];
      if (!el) return { midY: 0, height: 36 };
      const r = el.getBoundingClientRect();
      return { midY: r.top + r.height / 2, height: r.height };
    });
    let latestOver = fromIndex;
    setDragState({ fromIndex, overIndex: fromIndex, offsetY: 0 });

    const onMove = (ev: PointerEvent) => {
      const dy = ev.clientY - startY;
      const draggedMid = rects[fromIndex].midY + dy;
      let nextOver = fromIndex;
      for (let i = 0; i < rects.length; i++) {
        if (i < fromIndex && draggedMid < rects[i].midY + rects[i].height * 0.15) {
          nextOver = i;
          break;
        }
        if (i > fromIndex && draggedMid > rects[i].midY - rects[i].height * 0.15) {
          nextOver = i;
        }
      }
      latestOver = nextOver;
      setDragState({ fromIndex, overIndex: nextOver, offsetY: dy });
    };

    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      setDragState(null);
      if (latestOver !== fromIndex) {
        const next = [...selectedTranslationIds];
        const [moved] = next.splice(fromIndex, 1);
        next.splice(latestOver, 0, moved);
        setSelectedTranslationIds(next);
        refreshChapterIfNeeded();
      }
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  };

  const iconBtn = isExploreRoute
    ? `${HIT} text-ink/85 hover:bg-ink/[0.06]`
    : `${HIT} text-white transition active:scale-[0.97] [filter:drop-shadow(0_1px_6px_rgba(0,0,0,0.55))_drop-shadow(0_0_1px_rgba(0,0,0,0.8))]`;
  const shortPrimaryLabel =
    primaryDisplay.split(/[（(]/)[0]?.trim() ||
    (locale === "en" ? "Bible" : locale === "zh-TW" ? "譯本" : "译本");
  return (
    <>
    <div className="relative" ref={rootRef}>
      {triggerVariant === "aaPill" ? (
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-label={t("pages.read.typography.ariaOpen")}
          aria-expanded={open}
          aria-haspopup="dialog"
          aria-controls={open ? titleId : undefined}
          className="inline-flex h-9 items-center justify-center rounded-full border border-[var(--ab-read-control-border)] bg-[var(--ab-read-control-fill)] px-3 font-serif text-[14px] font-bold tracking-tight text-[var(--ab-ink)] shadow-sm backdrop-blur-sm transition hover:bg-[var(--ab-accent-soft)] active:scale-[0.97]"
        >
          Aa
        </button>
      ) : triggerVariant === "translationPill" ? (
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-label={t("pages.read.typography.ariaOpen")}
          aria-expanded={open}
          aria-haspopup="dialog"
          aria-controls={open ? titleId : undefined}
          className="inline-flex h-9 max-w-[11rem] items-center gap-1.5 rounded-full border border-[var(--ab-read-control-border)] bg-[var(--ab-read-control-fill)] px-3 text-[12.5px] font-semibold text-[var(--ab-ink)] shadow-sm transition hover:bg-[var(--ab-accent-soft)] active:scale-[0.97]"
        >
          <span className="truncate">{shortPrimaryLabel}</span>
          <span className="text-[10px] opacity-70">▾</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-label={t("pages.read.typography.ariaOpen")}
          aria-expanded={open}
          aria-haspopup="dialog"
          aria-controls={open ? titleId : undefined}
          className={iconBtn}
          style={{ width: buttonSize, height: buttonSize }}
        >
          <IconGear className="opacity-100" size={iconSize} useCurrentColor={isExploreRoute} />
        </button>
      )}
      {open ? (
        <div
          id={titleId}
          role="dialog"
          aria-label={t("pages.read.typography.dialogTitle")}
          className="read-bible-settings-sheet parchment-control-sheet absolute right-0 top-[calc(100%-0.25rem)] z-[60] max-h-[min(34rem,72vh)] overflow-y-auto overscroll-y-contain text-left text-[var(--ab-ink)] [-webkit-overflow-scrolling:touch]"
        >
          {showTranslation ? (
            <div className="read-bible-settings-row">
              <ShellMaterialIcon name="menu_book" size={18} color="var(--ab-ink-secondary)" className="mt-[26px] shrink-0" />
              <div className="min-w-0 flex-1">
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <p className="read-bible-settings-field-label !m-0 min-w-0">
                    {t("pages.read.typography.primaryTranslation")}
                  </p>
                  <div className="flex shrink-0 items-center gap-1.5">
                    {selectedTranslationIds.length > 1 ? (
                      <button
                        type="button"
                        role="switch"
                        aria-checked={contrastPaused}
                        onClick={() => {
                          setContrastPaused(!contrastPaused);
                          refreshChapterIfNeeded();
                        }}
                        className={[
                          "inline-flex h-6 shrink-0 items-center rounded-full border px-2.5 text-[11px] font-medium transition",
                          contrastPaused
                            ? "border-[var(--ab-accent)] bg-[var(--ab-accent-soft)] text-[var(--ab-accent-ink)]"
                            : "border-[var(--ab-read-control-border)] bg-[var(--ab-read-control-fill)] text-[var(--ab-ink-secondary)] hover:bg-[var(--ab-accent-soft)]",
                        ].join(" ")}
                      >
                        {locale === "en"
                          ? contrastPaused
                            ? "Main only"
                            : "Parallel"
                          : locale === "zh-TW"
                            ? contrastPaused
                              ? "僅主版本"
                              : "對照中"
                            : contrastPaused
                              ? "仅主版本"
                              : "对照中"}
                      </button>
                    ) : null}
                    <button
                      type="button"
                      disabled={!translationCatalogReady || primaryOptions.length === 0}
                      onClick={() => setTranslationPickerMode("multi")}
                      className="inline-flex h-6 shrink-0 items-center rounded-full border border-[var(--ab-read-control-border)] bg-[var(--ab-read-control-fill)] px-2.5 text-[11px] font-medium text-[var(--ab-ink-secondary)] transition hover:bg-[var(--ab-accent-soft)] disabled:opacity-45"
                    >
                      {locale === "en" ? "+ Add" : "+ 添加"}
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  {selectedTranslationIds.map((tid, idx) => {
                    const label = primaryOptions.find((o) => o.id === tid)?.label ?? tid;
                    const isPrimary = idx === 0;
                    const isPausedSecondary = contrastPaused && idx > 0;
                    const isDragging = dragState?.fromIndex === idx;
                    let shiftY = 0;
                    if (dragState && dragState.fromIndex !== idx) {
                      if (dragState.fromIndex < dragState.overIndex && idx > dragState.fromIndex && idx <= dragState.overIndex) {
                        shiftY = -40;
                      } else if (dragState.fromIndex > dragState.overIndex && idx < dragState.fromIndex && idx >= dragState.overIndex) {
                        shiftY = 40;
                      }
                    }
                    return (
                      <div
                        key={tid}
                        ref={(el) => {
                          rowRefs.current[idx] = el;
                        }}
                        style={{
                          transform: isDragging
                            ? `translateY(${dragState.offsetY}px)`
                            : shiftY
                              ? `translateY(${shiftY}px)`
                              : undefined,
                          transition: isDragging ? "none" : "transform 160ms ease",
                          zIndex: isDragging ? 10 : undefined,
                        }}
                        className={[
                          "relative flex min-h-[34px] items-center gap-1.5 rounded-lg border px-2 py-1 text-[13px]",
                          "border-[var(--ab-read-control-border)] bg-[var(--ab-read-control-fill)] text-[var(--ab-ink)]",
                          isDragging ? "shadow-md" : "",
                          isPausedSecondary ? "opacity-45" : "",
                        ].join(" ")}
                      >
                        {selectedTranslationIds.length > 1 ? (
                          <button
                            type="button"
                            onPointerDown={(e) => startDragReorder(idx, e)}
                            aria-label={locale === "en" ? "Drag to reorder" : locale === "zh-TW" ? "按住拖動排序" : "按住拖动排序"}
                            className="flex h-6 w-6 shrink-0 cursor-grab touch-none items-center justify-center rounded text-[var(--ab-ink-secondary)] active:cursor-grabbing"
                          >
                            <svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor" aria-hidden>
                              <circle cx="9" cy="6" r="1.5" />
                              <circle cx="15" cy="6" r="1.5" />
                              <circle cx="9" cy="12" r="1.5" />
                              <circle cx="15" cy="12" r="1.5" />
                              <circle cx="9" cy="18" r="1.5" />
                              <circle cx="15" cy="18" r="1.5" />
                            </svg>
                          </button>
                        ) : null}
                        {isPrimary ? (
                          /* 对齐安卓：点主版本这一行直接弹版本列表换版本 */
                          <button
                            type="button"
                            disabled={!translationCatalogReady || primaryOptions.length === 0}
                            onClick={() => setTranslationPickerMode("primary")}
                            aria-label={`${t("pages.read.typography.primaryTranslation")} ${label}`}
                            className="flex min-w-0 flex-1 items-center gap-1 text-left font-semibold"
                          >
                            <span className="min-w-0 flex-1 truncate">{label}</span>
                            <ShellMaterialIcon name="expand_more" size={18} color="var(--ab-ink-secondary)" />
                          </button>
                        ) : (
                          <span className="min-w-0 flex-1 truncate">{label}</span>
                        )}
                        {isPrimary && selectedTranslationIds.length > 1 ? (
                          <span className="shrink-0 rounded bg-[var(--ab-accent-soft)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--ab-accent-ink)]">
                            {locale === "en" ? "Main" : "主"}
                          </span>
                        ) : null}
                        {selectedTranslationIds.length > 1 ? (
                          <button
                            type="button"
                            onClick={() => {
                              const next = selectedTranslationIds.filter((id) => id !== tid);
                              setSelectedTranslationIds(next);
                              refreshChapterIfNeeded();
                            }}
                            aria-label={locale === "en" ? "Remove version" : "移除版本"}
                            className="flex h-6 w-6 shrink-0 items-center justify-center rounded text-[var(--ab-ink-secondary)] hover:text-[var(--ab-ink)]"
                          >
                            <ShellMaterialIcon name="close" size={14} color="currentColor" />
                          </button>
                        ) : null}
                      </div>
                    );
                  })}
                </div>

                {selectedTranslationIds.length > 1 ? (
                  <p className="mt-1.5 text-[11px] leading-snug text-[var(--ab-ink-secondary)]">
                    {locale === "en"
                      ? "Drag handle to reorder · First is main"
                      : locale === "zh-TW"
                        ? "拖動左側把手調序 · 第 1 位為主版本"
                        : "拖动左侧把手调序 · 第 1 位为主版本"}
                  </p>
                ) : null}
              </div>
            </div>
          ) : null}

          {showTranslation ? (
            <div className="read-bible-settings-row border-t border-[var(--ab-hairline)] pt-2.5 read-bible-settings-audio-row">
              <ShellMaterialIcon name="record_voice_over" size={18} color="var(--ab-ink-secondary)" className="mt-[24px] shrink-0" />
              <div className="min-w-0 flex-1">
                <ReadChapterAudioVoiceSettingsFields
                  open={openMenu === "audioVoice"}
                  onOpenChange={(next) => setOpenMenu(next ? "audioVoice" : null)}
                />
              </div>
            </div>
          ) : null}

          <div className="read-bible-settings-row border-t border-[var(--ab-hairline)] pt-2.5">
            <ShellMaterialIcon name="format_size" size={18} color="var(--ab-ink-secondary)" className="mt-[22px] shrink-0" />
            <div className="min-w-0 flex-1 space-y-2.5">
              <div>
                <p className="read-bible-settings-field-label !mt-0">
                  {locale === "en" ? "Layout" : "排版"}
                  {contrastTranslationIds.length > 0 ? (
                    <span className="ml-1.5 font-normal opacity-75">
                      {locale === "en" ? "· Paragraph flow single-version only" : locale === "zh-TW" ? "· 段落連排僅單版可用" : "· 段落连排仅单版可用"}
                    </span>
                  ) : null}
                </p>
                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={typography.chapterSegmentMode === "t1"}
                    aria-label={t("pages.read.typography.chapterSegmentModeT1Aria")}
                    className={[
                      "flex h-8 items-center justify-center gap-1 rounded-lg border px-2 text-[12.5px] font-medium transition",
                      typography.chapterSegmentMode === "t1"
                        ? "border-[var(--ab-accent)] bg-[var(--ab-accent-soft)] text-[var(--ab-accent-ink)]"
                        : "border-[var(--ab-read-control-border)] bg-[var(--ab-read-control-fill)] text-[var(--ab-ink)] hover:bg-[var(--ab-accent-soft)]",
                    ].join(" ")}
                    onClick={() =>
                      setChapterSegmentMode(typography.chapterSegmentMode === "t1" ? "default" : "t1")
                    }
                  >
                    <span>{locale === "en" ? "Section titles" : locale === "zh-TW" ? "分段標題" : "分段标题"}</span>
                  </button>
                  <button
                    type="button"
                    role="switch"
                    disabled={contrastTranslationIds.length > 0}
                    aria-checked={typography.verseParagraphFlow && contrastTranslationIds.length === 0}
                    aria-label={t("pages.read.typography.verseParagraphFlowLabel")}
                    className={[
                      "flex h-8 items-center justify-center gap-1 rounded-lg border px-2 text-[12.5px] font-medium transition disabled:opacity-45",
                      typography.verseParagraphFlow && contrastTranslationIds.length === 0
                        ? "border-[var(--ab-accent)] bg-[var(--ab-accent-soft)] text-[var(--ab-accent-ink)]"
                        : "border-[var(--ab-read-control-border)] bg-[var(--ab-read-control-fill)] text-[var(--ab-ink)] hover:bg-[var(--ab-accent-soft)]",
                    ].join(" ")}
                    onClick={() => setVerseParagraphFlow(!typography.verseParagraphFlow)}
                  >
                    <ShellMaterialIcon name="subject" size={14} color="currentColor" />
                    <span>{locale === "en" ? "Paragraphs" : locale === "zh-TW" ? "段落連排" : "段落连排"}</span>
                  </button>
                  <button
                    type="button"
                    aria-label={locale === "en" ? "Scripture font" : locale === "zh-TW" ? "經文字體" : "经文字体"}
                    className="flex h-8 items-center justify-center gap-1 rounded-lg border border-[var(--ab-read-control-border)] bg-[var(--ab-read-control-fill)] px-2 text-[12.5px] font-medium text-[var(--ab-ink)] transition hover:bg-[var(--ab-accent-soft)]"
                    style={{ fontFamily: "var(--read-scripture-font-family, var(--ab-font-serif))" }}
                    onClick={() => setScriptureFont(typography.scriptureFont === "sans" ? "serif" : "sans")}
                  >
                    <span>
                      {typography.scriptureFont === "sans"
                        ? locale === "en" ? "Sans" : locale === "zh-TW" ? "黑體" : "黑体"
                        : locale === "en" ? "Serif" : locale === "zh-TW" ? "宋體" : "宋体"}
                    </span>
                  </button>
                </div>
              </div>

              <div>
                <p className="read-bible-settings-field-label !mt-0">{t("pages.read.typography.sizeLabel")}</p>
                <div className="grid grid-cols-4 gap-1.5">
                  <button
                    type="button"
                    disabled={sizeAtMin}
                    aria-label={t("pages.read.typography.sizeSmallerAria")}
                    className="flex h-8 items-center justify-center rounded-lg border border-[var(--ab-read-control-border)] bg-[var(--ab-read-control-fill)] text-[13px] font-medium text-[var(--ab-ink)] transition hover:bg-[var(--ab-accent-soft)] disabled:opacity-40"
                    onClick={() => bumpSize(-1)}
                  >
                    A−
                  </button>
                  <button
                    type="button"
                    aria-label={t("pages.read.typography.sizeResetDefaultAria")}
                    className={[
                      "flex h-8 items-center justify-center rounded-lg border text-[12.5px] font-medium transition",
                      sizeAtDefault
                        ? "border-[var(--ab-accent)] bg-[var(--ab-accent-soft)] text-[var(--ab-accent-ink)]"
                        : "border-[var(--ab-read-control-border)] bg-[var(--ab-read-control-fill)] text-[var(--ab-ink)] hover:bg-[var(--ab-accent-soft)]",
                    ].join(" ")}
                    onClick={resetSizeToDefault}
                  >
                    {t("pages.read.typography.sizeResetDefault")}
                  </button>
                  <button
                    type="button"
                    aria-label={t("pages.read.typography.sizeLargePresetAria")}
                    className={[
                      "flex h-8 items-center justify-center rounded-lg border text-[12.5px] font-medium transition",
                      sizeAtLargePreset
                        ? "border-[var(--ab-accent)] bg-[var(--ab-accent-soft)] text-[var(--ab-accent-ink)]"
                        : "border-[var(--ab-read-control-border)] bg-[var(--ab-read-control-fill)] text-[var(--ab-ink)] hover:bg-[var(--ab-accent-soft)]",
                    ].join(" ")}
                    onClick={setSizeToLargePreset}
                  >
                    {locale === "en" ? "Large" : "大字"}
                  </button>
                  <button
                    type="button"
                    disabled={sizeAtMax}
                    aria-label={t("pages.read.typography.sizeLargerAria")}
                    className="flex h-8 items-center justify-center rounded-lg border border-[var(--ab-read-control-border)] bg-[var(--ab-read-control-fill)] text-[13px] font-medium text-[var(--ab-ink)] transition hover:bg-[var(--ab-accent-soft)] disabled:opacity-40"
                    onClick={() => bumpSize(1)}
                  >
                    A+
                  </button>
                </div>
              </div>

              <div>
                <p className="read-bible-settings-field-label !mt-0">
                  {locale === "en" ? "Appearance" : locale === "zh-TW" ? "外觀" : "外观"}
                </p>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      {
                        id: "system",
                        label: locale === "en" ? "System" : locale === "zh-TW" ? "跟隨系統" : "跟随系统",
                      },
                      {
                        id: "light",
                        label: locale === "en" ? "Light" : locale === "zh-TW" ? "淺色" : "浅色",
                      },
                      {
                        id: "dark",
                        label: locale === "en" ? "Dark" : locale === "zh-TW" ? "深色" : "深色",
                      },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={themeMode === opt.id}
                      onClick={() => selectThemeMode(opt.id)}
                      className={[
                        "flex h-8 items-center justify-center rounded-lg border px-2 text-[12.5px] font-medium transition",
                        themeMode === opt.id
                          ? "border-[var(--ab-accent)] bg-[var(--ab-accent-soft)] text-[var(--ab-accent-ink)]"
                          : "border-[var(--ab-read-control-border)] bg-[var(--ab-read-control-fill)] text-[var(--ab-ink)] hover:bg-[var(--ab-accent-soft)]",
                      ].join(" ")}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* 界面：全站字号 + 界面语言（原圣经页右上角设置图标的内容，JOSHUA 2026-12-10「合并进这个里面来」） */}
              <div>
                <p className="read-bible-settings-field-label !mt-0">
                  {locale === "en" ? "App" : locale === "zh-TW" ? "介面" : "界面"}
                </p>
                <ShellUserSheetContent part="prefs" onClose={() => setOpen(false)} />
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
    <ReadBibleTranslationPickerOverlay
      open={translationPickerMode !== null}
      mode={translationPickerMode ?? "multi"}
      title={t("pages.read.typography.primaryTranslation")}
      options={primaryOptions}
      primaryValue={translation.primaryTranslationId}
      contrastValues={contrastTranslationIds}
      multiValues={selectedTranslationIds}
      noneLabel={t("pages.read.typography.contrastNone")}
      confirmLabel={locale === "en" ? "Confirm" : locale === "zh-TW" ? toZhTwText("确认") : "确认"}
      onClose={() => setTranslationPickerMode(null)}
      onSelectPrimary={(id) => {
        setPrimaryTranslationId(id);
        refreshChapterIfNeeded();
      }}
      onConfirmContrast={(ids) => setContrastTranslationIds(ids)}
      onConfirmMulti={(ids) => {
        setSelectedTranslationIds(ids);
        refreshChapterIfNeeded();
      }}
    />
    </>
  );
}
