"use client";

import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { ShellMaterialIcon } from "@/components/shell/ShellMaterialIcon";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { getAppShellPortalRoot } from "@/lib/shell/app-shell-portal-root";

type Option = { id: string; label: string; language?: string };

type Props = {
  open: boolean;
  mode: "primary" | "contrast" | "multi";
  title: string;
  options: Option[];
  primaryValue: string;
  contrastValues: string[];
  multiValues?: string[];
  noneLabel: string;
  confirmLabel: string;
  onClose: () => void;
  onSelectPrimary: (id: string) => void;
  onConfirmContrast: (ids: string[]) => void;
  onConfirmMulti?: (ids: string[]) => void;
};

/** 对齐 App：译本不在设置卡片内展开，进入独立的窄栏羊皮选择页。 */
export function ReadBibleTranslationPickerOverlay({
  open,
  mode,
  title,
  options,
  primaryValue,
  contrastValues,
  multiValues,
  noneLabel,
  confirmLabel,
  onClose,
  onSelectPrimary,
  onConfirmContrast,
  onConfirmMulti,
}: Props) {
  const [draft, setDraft] = useState<string[]>(mode === "multi" ? (multiValues ?? [primaryValue]) : contrastValues);
  const [searchText, setSearchText] = useState("");
  const [viewMode, setViewMode] = useState<"common" | "all">("common");
  const [activeLanguage, setActiveLanguage] = useState("");

  const { locale } = useLocale();
  const languageLabel = (language: string) => {
    const lang = language.toLowerCase();
    if (locale === "en") {
      if (lang.startsWith("zh-hant")) return "Chinese (Traditional)";
      if (lang.startsWith("zh")) return "Chinese (Simplified)";
      if (lang.startsWith("en")) return "English";
      if (lang.startsWith("es")) return "Spanish";
      if (lang.startsWith("he")) return "Hebrew";
      return "Other";
    }
    if (locale === "zh-TW") {
      if (lang.startsWith("zh-hant")) return "中文（繁體）";
      if (lang.startsWith("zh")) return "中文（簡體）";
      if (lang.startsWith("en")) return "英文";
      if (lang.startsWith("es")) return "西班牙語";
      if (lang.startsWith("he")) return "希伯來語";
      return "其他";
    }
    if (lang.startsWith("zh-hant")) return "中文（繁體）";
    if (lang.startsWith("zh")) return "中文（简体）";
    if (lang.startsWith("en")) return "英文";
    if (lang.startsWith("es")) return "西班牙语";
    if (lang.startsWith("he")) return "希伯来语";
    return "其他";
  };

  const pinnedOptions = useMemo(
    () => options.filter((option) => !option.id || option.id.startsWith("__")),
    [options],
  );
  const regularOptions = useMemo(
    () => options.filter((option) => option.id && !option.id.startsWith("__")),
    [options],
  );
  const languageGroups = useMemo(() => {
    const groups = new Map<string, Option[]>();
    for (const option of regularOptions) {
      const language = option.language?.trim() || "other";
      groups.set(language, [...(groups.get(language) ?? []), option]);
    }
    return [...groups.entries()].map(([language, items]) => ({ language, items }));
  }, [regularOptions]);
  const query = searchText.trim().toLowerCase();
  const filterOptions = (items: Option[]) =>
    query ? items.filter((option) => `${option.id} ${option.label}`.toLowerCase().includes(query)) : items;
  const visiblePinned = filterOptions(pinnedOptions);
  const filteredGroups = languageGroups
    .map((group) => ({ ...group, items: filterOptions(group.items) }))
    .filter((group) => group.items.length > 0);
  const currentLanguage = filteredGroups.some((group) => group.language === activeLanguage)
    ? activeLanguage
    : filteredGroups[0]?.language ?? "";
  const commonOptions = filterOptions(regularOptions.slice(0, 10));
  const visibleOptions =
    viewMode === "common"
      ? commonOptions
      : filteredGroups.find((group) => group.language === currentLanguage)?.items ?? [];

  useEffect(() => {
    if (open) {
      setDraft(mode === "multi" ? (multiValues && multiValues.length > 0 ? multiValues : [primaryValue]) : contrastValues);
      setSearchText("");
      setViewMode("common");
      const selected = regularOptions.find((option) => option.id === primaryValue);
      setActiveLanguage(selected?.language?.trim() || languageGroups[0]?.language || "");
    }
  }, [contrastValues, languageGroups, mode, multiValues, open, primaryValue, regularOptions]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose, open]);

  // Portal target only exists client-side; defer to an effect (rather than a synchronous
  // `typeof document` check) so the first client render still matches the SSR output of `null`.
  const [bodyPortalReady, setBodyPortalReady] = useState(false);
  useEffect(() => {
    setBodyPortalReady(true);
  }, []);

  const portalTarget = bodyPortalReady ? getAppShellPortalRoot() ?? document.body : null;
  if (!open || !portalTarget) return null;

  const toggleContrast = (id: string) => {
    setDraft((current) => {
      if (current.includes(id)) {
        if (mode === "multi" && current.length <= 1) return current;
        return current.filter((item) => item !== id);
      }
      return [...current, id];
    });
  };

  return createPortal(
    <div className="fixed inset-0 z-[120] flex items-center justify-center bg-ab-ink-900/[0.45] px-3 pt-[calc(var(--askbible-safe-top,env(safe-area-inset-top,0px))+0.75rem)] pb-[calc(var(--ab-native-chrome-clear,calc(env(safe-area-inset-bottom,0px)+2.5rem))+0.5rem)] dark:bg-black/65">
      <button type="button" className="absolute inset-0" aria-label="关闭译本选择" onClick={onClose} />
      <section
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="read-parchment-modal-surface relative z-10 flex h-full max-h-[42rem] w-[min(22.5rem,calc(100%-1.5rem))] flex-col overflow-hidden rounded-xl border border-ab-amber-800/[0.42] bg-[var(--ab-c-paper-50)] text-[var(--ab-c-ink-900)] shadow-[0_8px_30px_rgb(var(--ab-c-ink-900-rgb)/0.2)] dark:border-[var(--ab-c-bark-700)] dark:bg-ab-bark-800 dark:text-[var(--ab-c-cream-100)] dark:shadow-[0_12px_36px_rgb(var(--ab-c-black-rgb)/0.55)]"
      >
        <header className="flex min-h-[68px] items-start border-b border-ab-amber-800/[0.2] px-2 py-2 dark:border-ab-bark-700">
          <button
            type="button"
            onClick={onClose}
            className="flex h-11 w-11 items-center justify-center rounded-full text-[var(--ab-c-umber-700)] dark:text-ab-tan-200"
            aria-label="返回阅读设置"
          >
            <ShellMaterialIcon name="arrow_back_ios_new" size={20} color="currentColor" />
          </button>
          <div className="min-w-0 flex-1 pr-11 text-center">
            <h2 className="text-[18px] font-semibold text-[var(--ab-c-ink-900)] dark:text-[var(--ab-c-cream-100)]">{title}</h2>
            <p className="mt-0.5 text-[12px] text-[var(--ab-c-umber-500)] dark:text-ab-sand-500">先选语言，再选这个语言里的版本。</p>
          </div>
        </header>

        <div className="shrink-0 border-b border-ab-amber-800/[0.16] px-3 py-3 dark:border-ab-bark-700">
          <label className="flex min-h-[46px] items-center gap-2 rounded-full border border-ab-amber-800/[0.25] bg-ab-paper-50/[0.75] px-3.5 py-2 text-ab-umber-500 dark:border-ab-bark-700 dark:bg-ab-bark-850 dark:text-ab-sand-500">
            <ShellMaterialIcon name="search" size={18} color="currentColor" />
            <input
              value={searchText}
              onChange={(event) => setSearchText(event.target.value)}
              placeholder="搜索译本"
              className="min-w-0 flex-1 bg-transparent text-[16px] leading-[1.45] text-[var(--ab-c-ink-900)] outline-none placeholder:text-ab-umber-500 dark:text-[var(--ab-c-cream-100)] dark:placeholder:text-ab-sand-500"
            />
            {searchText ? (
              <button type="button" onClick={() => setSearchText("")} aria-label="清除搜索" className="text-ab-umber-500 dark:text-ab-sand-500">
                <ShellMaterialIcon name="close" size={16} color="currentColor" />
              </button>
            ) : null}
          </label>
          <div className="mt-3 flex gap-2">
            {(["common", "all"] as const).map((modeKey) => {
              const active = viewMode === modeKey;
              return (
                <button
                  key={modeKey}
                  type="button"
                  onClick={() => setViewMode(modeKey)}
                  className={[
                    "min-w-[70px] rounded-full border px-4 py-1.5 text-[14px] font-semibold",
                    active
                      ? "border-[var(--ab-c-amber-600)] bg-ab-amber-600/[0.14] text-ab-amber-800 dark:border-[var(--ab-c-gold)] dark:bg-ab-gold/[0.18] dark:text-[var(--ab-c-gold)]"
                      : "border-ab-amber-800/[0.24] bg-ab-paper-50/[0.55] text-[var(--ab-c-umber-500)] dark:border-ab-bark-700 dark:bg-ab-bark-850 dark:text-ab-tan-200",
                  ].join(" ")}
                >
                  {modeKey === "common" ? "常用" : "全部"}
                </button>
              );
            })}
          </div>
          {viewMode === "all" ? (
            <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
              {filteredGroups.map((group) => {
                const active = group.language === currentLanguage;
                return (
                  <button
                    key={group.language}
                    type="button"
                    onClick={() => setActiveLanguage(group.language)}
                    className={[
                      "shrink-0 rounded-full border px-3 py-1.5 text-[13px] font-medium",
                      active
                        ? "border-[var(--ab-c-amber-600)] bg-ab-amber-600/[0.14] text-ab-amber-800 dark:border-[var(--ab-c-gold)] dark:bg-ab-gold/[0.18] dark:text-[var(--ab-c-gold)]"
                        : "border-ab-amber-800/[0.22] bg-ab-paper-50/[0.55] text-[var(--ab-c-umber-500)] dark:border-ab-bark-700 dark:bg-ab-bark-850 dark:text-ab-tan-200",
                    ].join(" ")}
                  >
                    {languageLabel(group.language)} · {group.items.length}
                  </button>
                );
              })}
            </div>
          ) : (
            <p className="mt-3 text-[13px] font-medium text-ab-umber-500 dark:text-ab-sand-500">常用版本</p>
          )}
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-3 py-3">
          {mode === "contrast" ? (
            <button
              type="button"
              onClick={() => setDraft([])}
              className={[
                "mb-2 flex min-h-[48px] w-full items-center justify-between rounded-lg border px-3 text-left text-[15px]",
                draft.length === 0
                  ? "border-[var(--ab-c-amber-600)] bg-ab-amber-600/[0.12] font-semibold text-[var(--ab-c-ink-900)] dark:border-[var(--ab-c-gold)] dark:bg-ab-gold/[0.16] dark:text-[var(--ab-c-gold)]"
                  : "border-ab-amber-800/[0.22] bg-ab-paper-50/[0.65] text-[var(--ab-c-ink-900)] dark:border-ab-bark-700 dark:bg-ab-bark-850 dark:text-[var(--ab-c-cream-100)]",
              ].join(" ")}
            >
              <span>{noneLabel}</span>
              {draft.length === 0 ? <ShellMaterialIcon name="check" size={20} color="var(--ab-c-amber-600)" /> : null}
            </button>
          ) : null}

          <div className="space-y-2">
            {[...visiblePinned, ...visibleOptions].map((option) => {
              const selected =
                mode === "primary" ? option.id === primaryValue : draft.includes(option.id);
              return (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => {
                    if (mode === "primary") {
                      onSelectPrimary(option.id);
                      onClose();
                    } else {
                      toggleContrast(option.id);
                    }
                  }}
                  className={[
                    "flex min-h-[48px] w-full items-center justify-between gap-3 rounded-lg border px-3 text-left text-[15px]",
                    selected
                      ? "border-[var(--ab-c-amber-600)] bg-ab-amber-600/[0.12] font-semibold text-[var(--ab-c-ink-900)] dark:border-[var(--ab-c-gold)] dark:bg-ab-gold/[0.16] dark:text-[var(--ab-c-gold)]"
                      : "border-ab-amber-800/[0.22] bg-ab-paper-50/[0.65] text-[var(--ab-c-ink-900)] dark:border-ab-bark-700 dark:bg-ab-bark-850 dark:text-[var(--ab-c-cream-100)]",
                  ].join(" ")}
                >
                  <span className="min-w-0 flex-1">{option.label}</span>
                  {selected ? <ShellMaterialIcon name="check" size={20} color="var(--ab-c-amber-600)" /> : null}
                </button>
              );
            })}
            {visiblePinned.length === 0 && visibleOptions.length === 0 ? (
              <div className="py-10 text-center">
                <p className="font-semibold text-[var(--ab-c-ink-900)] dark:text-[var(--ab-c-cream-100)]">没有找到匹配结果</p>
                <p className="mt-1 text-[13px] text-ab-umber-500 dark:text-ab-sand-500">换个关键词，或者清除搜索。</p>
              </div>
            ) : null}
          </div>
        </div>

        {mode === "contrast" || mode === "multi" ? (
          <footer className="border-t border-ab-amber-800/[0.2] p-3 dark:border-ab-bark-700">
            <button
              type="button"
              onClick={() => {
                if (mode === "multi") {
                  onConfirmMulti?.(draft);
                } else {
                  onConfirmContrast(draft);
                }
                onClose();
              }}
              className="min-h-[46px] w-full rounded-lg border border-ab-amber-800/[0.36] bg-ab-amber-600/[0.16] text-[15px] font-semibold text-[var(--ab-c-ink-900)] dark:border-ab-gold/65 dark:bg-[var(--ab-c-gold)] dark:text-ab-ink-900"
            >
              {confirmLabel}
            </button>
          </footer>
        ) : null}
      </section>
    </div>,
    portalTarget,
  );
}
